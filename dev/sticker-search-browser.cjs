'use strict';

// Standalone QQ composer fixture. All images, configuration and sends stay in memory.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const source = fs.readFileSync(path.join(__dirname, '..', 'renderer.js'), 'utf8');
const editor = '.chat-input-area .ProseMirror';
const popup = '#qe-sticker-search';
const fixture = '<!doctype html><meta charset="utf-8"><style>body{margin:0}.chat-input-area{position:fixed;left:8px;right:8px;bottom:8px}.ProseMirror{height:46px;border:1px solid}p{margin:0}</style>' +
    '<div class="aio"><div class="chat-msg-area"></div><div class="chat-input-area">' +
    '<div class="ProseMirror" contenteditable="true"><p><br class="ProseMirror-trailingBreak"></p></div></div></div>';
async function setup(page, settings = false) {
    await page.route('**/*', route => {
        assert.equal(route.request().url(), 'http://sticker.test/');
        return route.fulfill({ contentType: 'text/html; charset=utf-8', body: fixture });
    });
    await page.goto('http://sticker.test/' + (settings ? '#/setting' : '#/main/message'));
    await page.evaluate(() => {
        const image = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
        Object.defineProperty(HTMLImageElement.prototype, 'src', { ...image, set(url) {
            this.dataset.original = url;
            image.set.call(this, 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="63" height="71"><rect width="63" height="71" fill="orange"/></svg>'));
        } });
        window.peer = { chatType: 2, peerUid: '123', guildId: 'fixture' };
        document.querySelector('.chat-msg-area').__VUE__ = [{ props: { peer } }];
        window.sent = [];
        window.nativeKeys = [];
        window.reads = 0;
        const config = { stickers: true, stickerSearch: false };
        const data = {
            root: 'C:\\Stickers',
            groups: [
                { name: '动物', files: ['C:\\Stickers\\动物\\猫猫.gif', 'C:\\Stickers\\动物\\猫.png', 'C:\\Stickers\\动物\\Cat.PNG'] },
                { name: '表情', files: ['C:\\Stickers\\表情\\猫.png', 'C:\\Stickers\\表情\\子组\\小猫 & #1.png'] },
                { name: '未分组', files: Array.from({length: 22}, (_, i) => 'C:\\Stickers\\test-' + i + '.webp') }
            ],
            favs: ['C:\\Stickers\\表情\\猫.png']
        };
        window.qq_enhance = {
            getConfig: async () => config,
            onConfigChanged: fn => { window.configure = patch => fn(Object.assign(config, patch)); },
            setConfig: async patch => { configure(patch); return config; },
            onRecalled() {}, recalledList: async () => [], stats: async () => ({ bytes:0, saved:0, recalled:0 }),
            stickerList: async () => {
                ++reads;
                if (window.waitList) await new Promise(resolve => { window.resolveList = resolve; });
                return data;
            },
            stickerSend: async (peer, file, hint) => {
                sent.push({ peer, file, hint });
                if (window.waitSend) await new Promise(resolve => { window.resolveSend = resolve; });
                return window.response || { result: 0 };
            }
        };
        document.addEventListener('keydown', e => {
            if (e.key === 'Enter') {
                nativeKeys.push(e.key);
                e.preventDefault(); // QQ would handle the draft here.
            }
        });
    });
    await page.addScriptTag({ content: 'if (!window.__qqeRendererLoaded) {window.__qqeRendererLoaded=true;\n' + source + '\n}' });
}

async function exercise(page) {
    const field = page.locator(editor), list = page.locator(popup), rows = list.locator('[role="option"]');
    const select = async () => { await list.waitFor(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); };
    const type = async text => {
        await field.evaluate(el => {
            el.innerHTML = '<p><br class="ProseMirror-trailingBreak"></p>';
            el.focus();
            getSelection().collapse(el.firstChild, 0);
            el.dispatchEvent(new InputEvent('input', {bubbles:true}));
        });
        await page.keyboard.insertText(text);
    };
    const absent = async () => { await page.waitForTimeout(130); assert.equal(await list.count(), 0); };
    await type('/猫');
    await absent();
    await page.evaluate(() => configure({ stickerSearch:true }));
    for (const text of ['hello /猫', '/', '//猫', '/ 文件', '/unknown']) {
        await type(text); await absent();
    }
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => nativeKeys.length), 1);
    await type('/猫');
    await list.waitFor();
    assert.equal(await rows.count(), 4);
    assert.deepEqual(await rows.locator('span').allTextContents(), ['猫.png', '猫.png', '猫猫.gif', '小猫 & #1.png']);
    assert.deepEqual(await rows.locator('small').allTextContents(), ['★ 表情', '动物', '动物', '表情 / 子组']);
    assert((await rows.last().locator('img').getAttribute('data-original')).includes('%231'));
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => nativeKeys.length), 2);
    assert.equal(await page.evaluate(() => sent.length), 0);
    await select();
    await list.waitFor({state:'detached'});
    const first = await page.evaluate(() => sent[0]);
    assert.equal(first.file, 'C:\\Stickers\\表情\\猫.png');
    assert.deepEqual(first.peer, { chatType:2, peerUid:'123', guildId:'fixture' });
    assert.equal(await field.textContent(), '');
    await type('/CAT'); await rows.first().click();
    assert.equal((await page.evaluate(() => sent.at(-1))).file, 'C:\\Stickers\\动物\\Cat.PNG');
    await type('/test'); await list.waitFor(); assert.equal(await rows.count(), 16);
    await page.keyboard.press('ArrowUp');
    assert.equal(await rows.last().getAttribute('aria-selected'), 'true');
    await page.keyboard.press('Escape');
    await absent(); assert.equal(await field.textContent(), '/test');
    assert.equal(await field.getAttribute('aria-activedescendant'), null);
    console.log('PASS ranking, same names, group paths, special characters, keyboard and click, disabled and native Enter');

    await field.evaluate(el => {
        el.dispatchEvent(new CompositionEvent('compositionstart', {bubbles:true}));
        el.innerHTML = '<p>/猫</p>';
        getSelection().collapse(el.firstChild.firstChild, 2);
        el.dispatchEvent(new InputEvent('input', { bubbles:true, isComposing:true }));
    });
    await absent();
    await field.evaluate(el => el.dispatchEvent(new CompositionEvent('compositionend', {bubbles:true})));
    await list.waitFor();
    for (const html of ['<p>/猫</p><p></p>', '<p>/猫<img></p>', '<div class="editor-el__reply-wrapper"></div><p>/猫</p>']) {
        await field.evaluate((el, html) => {
            el.innerHTML = html;
            getSelection().collapse(el.querySelector('p').firstChild, 2);
            el.dispatchEvent(new InputEvent('input', {bubbles:true}));
        }, html);
        await absent();
    }
    await field.evaluate(el => el.setAttribute('aria-expanded','true'));
    await type('/猫'); await absent();
    await field.evaluate(el => el.removeAttribute('aria-expanded'));
    await page.evaluate(() => { window.waitList = true; window.reads = 0; });
    await type('/c');
    await page.waitForFunction(() => window.resolveList);
    await page.keyboard.insertText('at');
    await page.evaluate(() => { window.waitList = false; resolveList(); });
    await list.waitFor();
    assert.equal(await rows.count(), 1);
    assert.equal(await page.evaluate(() => reads), 1);
    await page.evaluate(() => { peer.peerUid='456'; });
    await list.waitFor({state:'detached'});
    assert.equal(await page.evaluate(() => sent.length), 2);
    await type('/猫');
    await list.waitFor();
    await field.evaluate(el => el.replaceWith(el.cloneNode(true)));
    await list.waitFor({state:'detached'});
    console.log('PASS IME, rich drafts, native completion, pending reads, peer and composer replacement');

    await page.evaluate(() => { window.response = { error:'offline' }; });
    await type('/猫'); await rows.first().click();
    await absent(); assert.equal(await field.textContent(), '/猫');
    await page.evaluate(() => { window.response = { pending:true }; });
    await type('/猫'); await select();
    await absent(); assert.equal(await field.textContent(), '/猫');
    await page.evaluate(() => { window.waitSend = true; window.response = null; });
    await type('/猫'); await list.waitFor(); await select(); await page.keyboard.press('Enter');
    await page.waitForFunction(() => window.resolveSend);
    assert.equal(await page.evaluate(() => sent.length), 5);
    assert.equal(await page.evaluate(() => nativeKeys.length), 2);
    await page.keyboard.insertText('新的修改');
    await page.evaluate(() => { resolveSend(); window.waitSend = false; });
    await absent(); assert.equal(await field.textContent(), '/猫新的修改');
    await type('/猫'); await list.waitFor();
    const stale = await rows.first().boundingBox();
    await page.evaluate(() => { peer.peerUid = 'different'; });
    // A stale menu never sends to either peer, even before a scheduled refresh.
    await page.mouse.click(stale.x + 20, stale.y + 20);
    await absent(); assert.equal(await page.evaluate(() => sent.length), 5);
    await type('/猫'); await list.waitFor();
    await page.evaluate(() => configure({stickers:false})); await absent();
    await page.evaluate(() => configure({stickers:true})); await type('/猫'); await list.waitFor();
    await page.evaluate(() => configure({stickerSearch:false})); await absent();
    await type('/猫'); await absent();
    await page.evaluate(() => configure({stickerSearch:true})); await type('/猫'); await list.waitFor();
    await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide')));
    await absent(); await type('/猫'); await absent();
    assert.equal(await page.evaluate(() => sent.length), 5);
    console.log('PASS failure, uncertain receipt, duplicate Enter, draft changes, config toggle and page cleanup');
}

(async () => {
    const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE || undefined });
    try {
        const page = await browser.newPage({ viewport: { width: 460, height: 400 } });
        const errors = [];
        page.setDefaultTimeout(3500);
        page.on('pageerror', e => errors.push(e.message));
        await setup(page);
        await exercise(page);
        assert.deepEqual(errors, []);
        const settings = await browser.newPage();
        settings.setDefaultTimeout(3500);
        settings.on('pageerror', e => errors.push(e.message));
        await setup(settings, true);
        await settings.evaluate(async () => {
            const view = document.createElement('div');
            view.className = 'qe-settings-view';
            document.body.appendChild(view);
            await window.__qeRenderSettings(view);
        });
        await settings.getByRole('tab', { name: '本地表情', exact: true }).click();
        const toggle = settings.locator('.qe-features setting-item').filter({hasText: '斜杠搜索本地表情'}).locator('setting-switch');
        for (const enabled of [true,false]) {
            await toggle.click();
            assert.equal(await settings.evaluate(async () => (await window.qq_enhance.getConfig()).stickerSearch), enabled);
        }
        assert.deepEqual(errors, []);
        console.log('PASS real settings switch round trip');
    } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
