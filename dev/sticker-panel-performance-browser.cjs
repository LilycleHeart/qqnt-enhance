'use strict';

// node dev/sticker-panel-performance-browser.cjs [baseline Git ref]
// PLAYWRIGHT_MODULE and CHROMIUM_EXECUTABLE can point to an existing installation.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const root = path.join(__dirname, '..');
const source = readFileSync(path.join(root, 'renderer.js'), 'utf8');
const panelMarkup = `<div class="expression-panel">
  <div class="sticker-panel">
    <div class="sticker-panel__pages">QQ</div>
    <div class="sticker-panel__bar"><div class="tabs-container">
      <div class="tabs-container-item tabs-container-item-active" aria-label="搜索表情" data-v-fixture></div>
      <div class="tabs-container-item" aria-label="默认表情"></div>
      <div class="tabs-container-item" aria-label="我的收藏"></div>
    </div></div>
  </div>
</div>`;
const fixture = `<!doctype html><meta charset="utf-8"><style>
  .expression-panel { display: none; }
  .chat-input-area { position: absolute; left: 320px; top: 120px; }
  .sticker-panel { box-sizing: border-box; width: 360px; height: 300px; }
  .expression-panel.transform-closed { transform: scale(.1); }
  .expression-panel.transform-animated { transition: transform 140ms ease 120ms; }
  .sticker-panel__bar, .tabs-container { display: flex; }
  .tabs-container-item { width: 36px; height: 36px; }
  #lists { display: flex; gap: 10px; }
  .scroll-list { width: 140px; height: 90px; overflow: auto; }
  .scroll-list > div { height: 24px; }
</style>
<div class="chat-input-area">
  <div class="chat-func-bar"><button class="icon-item" aria-label="表情">表情</button></div>
</div>
<div id="lists">
  <div id="sessions" class="scroll-list recent-contact-list"></div>
  <div id="messages" class="scroll-list chat-msg-area"></div>
</div>`;
const imageFixture = '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="100"><rect width="160" height="100" fill="purple"/></svg>';
const noWork = { ensure: 0, rects: 0, retries: 0 };

async function setup(browser, bundle, hasPanel = true) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('http://sticker-fixture.test/**', route => {
        if (new URL(route.request().url()).pathname === '/image.svg') {
            return route.fulfill({ contentType: 'image/svg+xml', body: imageFixture });
        }
        return route.fulfill({ contentType: 'text/html; charset=utf-8', body: fixture });
    });
    await page.goto('http://sticker-fixture.test/');
    await page.evaluate(markup => {
        if (markup) document.querySelector('.chat-input-area').insertAdjacentHTML('beforeend', markup);
        localStorage.setItem('qq-enhance-sticker-last', '1');
        window.counts = { ensure: 0, rects: 0, retries: 0 };
        const readRect = Element.prototype.getBoundingClientRect;
        Element.prototype.getBoundingClientRect = function() {
            if (this.matches('.sticker-panel')) counts.rects++;
            return readRect.call(this);
        };
        const schedule = window.setTimeout;
        window.setTimeout = function(fn, delay, ...args) {
            if (delay === 60) counts.retries++;
            return schedule.call(this, fn, delay, ...args);
        };
        // Chromium lacks QQ's appimg protocol. Keep production URL generation and map it to a fixture image.
        const src = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
        Object.defineProperty(HTMLImageElement.prototype, 'src', {
            ...src,
            set(url) { src.set.call(this, url.startsWith('appimg://') ? '/image.svg' : url); }
        });
        const sticker = 'C:/stickers/测试表情.png';
        const config = { stickers: true, showEmojiSearch: true, showEmojiDefault: true, showEmojiFav: true };
        window.qq_enhance = {
            getConfig: async () => config,
            onConfigChanged: cb => {
                window.changeConfig = patch => cb(Object.assign(config, patch));
            },
            onRecalled() {},
            recalledList: async () => [],
            stickerList: async () => ({ groups: [{ name: '测试分组', files: [sticker] }], favs: [sticker], root: '' })
        };
    }, hasPanel ? panelMarkup : '');

    const signature = 'function ensureTab() {';
    assert.equal(bundle.split(signature).length, 2, 'Missing or ambiguous ensureTab instrumentation point');
    const instrumented = bundle.replace(signature, signature + ' window.counts.ensure++;');
    await page.addScriptTag({ content: `if (!window.__qqeRendererLoaded) {
        window.__qqeRendererLoaded = true;
        ${instrumented}
    }` });
    return { page, errors };
}

async function churn(page) {
    return page.evaluate(async () => {
        counts = { ensure: 0, rects: 0, retries: 0 };
        for (let batch = 0; batch < 12; batch++) {
            for (const [id, rowClass] of [['messages', 'ml-item message'], ['sessions', 'recent-contact-item']]) {
                const list = document.getElementById(id);
                list.innerHTML = Array.from({ length: 20 }, (_, i) => `<div class="${rowClass}"><span>${batch}:${i}</span></div>`).join('');
                list.classList.toggle('scrolling', batch % 2 === 0);
                list.style.opacity = batch % 2 ? '.99' : '1';
                list.scrollTop = 12 * (batch + 1);
                if (!list.scrollTop) throw new Error(id + ' fixture is not scrolling');
            }
            await new Promise(resolve => setTimeout(resolve, 25));
        }
        await new Promise(resolve => setTimeout(resolve, 800));
        return { ...counts };
    });
}

async function setDisplay(page, display) {
    // Change only a CSSOM rule so this path relies on the ResizeObserver notification.
    await page.evaluate(display => { document.styleSheets[0].cssRules[0].style.display = display; }, display);
}

async function checkPreview(page) {
    const sticker = page.locator('#qe-sticker-view.is-open .qe-sp-cell');
    const preview = page.locator('#qe-sticker-preview');
    await sticker.hover();
    await preview.waitFor({ state: 'visible' });
    await page.waitForFunction(() => document.querySelector('#qe-sticker-preview img').naturalWidth === 160);
    assert.equal(await preview.locator('.qe-sp-preview-name').textContent(), '测试表情');
    assert((await preview.boundingBox()).width > (await sticker.boundingBox()).width);
    return preview;
}

async function run(browser) {
    const baseline = process.argv[2];
    if (baseline) {
        const oldSource = execFileSync('git', ['show', baseline + ':renderer.js'], { cwd: root, encoding: 'utf8' });
        const { page, errors } = await setup(browser, oldSource);
        const before = await churn(page);
        assert(before.ensure > 0 && before.rects > 0 && before.retries > 0, JSON.stringify(before));
        assert.deepEqual(errors, []);
        console.log('Baseline hidden panel:', before);
        await page.close();
    }

    const absent = await setup(browser, source, false);
    assert.deepEqual(await churn(absent.page), noWork, 'Scrolling woke the sticker module before its first mount');
    await setDisplay(absent.page, 'block');
    await absent.page.evaluate(markup => {
        document.querySelector('.chat-input-area').insertAdjacentHTML('beforeend', '<section>' + markup + '</section>');
    }, panelMarkup);
    await absent.page.locator('#qe-sticker-view.is-open').waitFor();
    assert.deepEqual(absent.errors, []);
    await absent.page.close();
    console.log('Never-mounted panel: no work during scroll and first mount restores the local tab');

    const { page, errors } = await setup(browser, source);
    const localTab = page.locator('.qe-st-tab');
    const overlay = page.locator('#qe-sticker-view.is-open');
    const nativeTab = page.getByLabel('默认表情', { exact: true });
    await localTab.waitFor({ state: 'attached' });
    const neverOpened = await churn(page);
    assert.deepEqual(neverOpened, noWork);
    console.log('Persistent panel before first open:', neverOpened);

    await setDisplay(page, 'block');
    await overlay.waitFor();
    assert.deepEqual(await overlay.boundingBox(), await page.locator('.sticker-panel').boundingBox());
    await page.getByTitle('测试分组（拖动可调整顺序）').click();
    const title = overlay.locator('.qe-sp-title');
    assert.equal(await title.textContent(), '测试分组 · 1');
    const titleBox = await title.boundingBox();
    const cellBox = await overlay.locator('.qe-sp-cell').boundingBox();
    assert(titleBox.height < 32 && cellBox.y - titleBox.y - titleBox.height === 4, 'Group title should occupy a compact row');
    const preview = await checkPreview(page);
    await page.getByRole('button', { name: '表情', exact: true }).evaluate(button => {
        button.addEventListener('click', () => { document.styleSheets[0].cssRules[0].style.display = 'none'; }, { once: true });
        button.click();
    });
    await overlay.waitFor({ state: 'hidden' });
    await preview.waitFor({ state: 'hidden' });
    const closedAfterUse = await churn(page);
    assert.deepEqual(closedAfterUse, noWork);
    console.log('Persistent panel after use:', closedAfterUse);

    await setDisplay(page, 'block');
    await overlay.waitFor();
    await nativeTab.evaluate(node => node.click());
    await overlay.waitFor({ state: 'hidden' });
    const beforeNativeClose = await page.evaluate(() => counts.ensure);
    await setDisplay(page, 'none');
    await page.waitForFunction(previous => counts.ensure > previous, beforeNativeClose);
    await setDisplay(page, 'block');
    await nativeTab.waitFor();
    assert.equal(await overlay.count(), 0, 'Opening the panel should preserve the switch to QQ tabs');
    await localTab.click();
    await overlay.waitFor();
    await page.evaluate(() => changeConfig({ stickers: false, showEmojiDefault: false }));
    assert.equal(await localTab.count(), 0);
    assert.equal(await nativeTab.evaluate(node => getComputedStyle(node).display), 'none');
    await page.evaluate(() => changeConfig({ stickers: true, showEmojiDefault: true }));
    await overlay.waitFor();

    await page.evaluate(() => {
        counts = { ensure: 0, rects: 0, retries: 0 };
        document.querySelector('.expression-panel').classList.add('transform-closed');
    });
    await overlay.waitFor({ state: 'hidden' });
    await page.waitForTimeout(800);
    const transformWork = await page.evaluate(() => ({ ...counts }));
    assert(transformWork.retries > 0 && transformWork.retries <= 10, JSON.stringify(transformWork));
    const transformClosed = await churn(page);
    assert.deepEqual(transformClosed, noWork);
    console.log('Transform-closed panel after bounded retries:', transformClosed);
    await page.evaluate(() => document.querySelector('.expression-panel').classList.add('transform-animated'));
    await page.waitForTimeout(800);
    await page.evaluate(() => {
        counts = { ensure: 0, rects: 0, retries: 0 };
        document.querySelector('.expression-panel').classList.remove('transform-closed');
    });
    await overlay.waitFor();
    assert((await page.evaluate(() => counts.retries)) > 0, 'Opening transition did not exercise the retry');
    await page.evaluate(() => document.querySelector('.expression-panel').classList.remove('transform-animated'));
    await page.evaluate(() => { document.querySelector('.chat-input-area').style.transform = 'scale(.1)'; });
    await overlay.waitFor({ state: 'hidden' });
    await page.evaluate(() => { document.querySelector('.chat-input-area').style.transform = ''; });
    await overlay.waitFor();

    await page.evaluate(markup => { document.querySelector('.expression-panel').outerHTML = markup; }, panelMarkup);
    await overlay.waitFor();
    await localTab.evaluate(node => node.remove());
    await localTab.waitFor({ state: 'attached' });
    assert(await localTab.evaluate(node => node === node.parentElement.firstElementChild));
    await checkPreview(page);
    console.log('Display and transform reopening, native selection, Vue replacement and hover preview passed');

    await page.evaluate(() => {
        dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
        document.querySelector('.icon-item[aria-label="表情"]').click();
    });
    await overlay.waitFor();
    await page.evaluate(() => {
        dispatchEvent(new PageTransitionEvent('pagehide'));
        document.querySelector('.icon-item[aria-label="表情"]').click();
        document.querySelector('.expression-panel').style.transform = 'scale(.1)';
    });
    assert.equal(await page.locator('#qe-sticker-view, #qe-sticker-preview, #qq-enhance-sticker-style, .qe-st-tab').count(), 0);
    assert.deepEqual(await churn(page), noWork, 'Sticker work continued after pagehide');
    assert.deepEqual(errors, []);
    console.log('Page cleanup cancels pending checks and removes both overlays');
}

(async () => {
    const executablePath = process.env.CHROMIUM_EXECUTABLE || undefined;
    const browser = await chromium.launch({ executablePath });
    try {
        await run(browser);
    } finally {
        await browser.close();
    }
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
