'use strict';
// Offline QQ settings fixture. Nothing is sent to QQ, GitHub or Telegram.
// node dev/settings-browser.cjs [playwright module] [browser executable] [optional output directory]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.argv[2] || process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8').replace(/\r\n/g, '\n');
const source = read('renderer.js');
assert(source.endsWith(read('settings-ui.js')), 'settings entry and renderer bundle must stay in sync');
const executablePath = process.argv[3] || process.env.CHROMIUM_EXECUTABLE || undefined;
const out = process.argv[4];
if (out) fs.mkdirSync(out, { recursive: true });
const html = '<!DOCTYPE html><meta charset="utf-8"><style>' +
  '*{box-sizing:border-box}html,body,#app,.setting-layout,.setting-main,.setting-main__content,.q-scroll-view{margin:0;height:100%}' +
  'body{font:14px "Microsoft YaHei UI",system-ui;background:#f3f5f9;color:#213040}body[q-theme=dark]{background:#17191e;color:#eef0f4}' +
  'body[data-liuli-dark="0"]{--ll-brand:#1465a5;--ll-on-brand:#fff;--ll-on-glass:#172431;--ll-app-bg:#f6f9fc;' +
    'background:radial-gradient(ellipse at 92% 100%,#c6d9e2,transparent 68%),linear-gradient(135deg,#dbe6ef,#e7eaf1 56%,#d5dfea)}' +
  'body[data-liuli-dark="1"]{--ll-brand:#ffbc78;--ll-on-brand:#432807;--ll-on-glass:#f4ebe1;--ll-app-bg:#211d19;' +
    'background:radial-gradient(ellipse at 90% 97%,#47342e,transparent 70%),linear-gradient(125deg,#252930,#292226)}' +
  '.setting-tab,.setting-title{position:fixed;left:-1200px}</style>' +
  '<div id="app"><div class="setting-layout"><div class="setting-tab"><div class="nav-bar">' +
  '<div class="nav-item nav-item-active"><span class="name">通用</span></div></div></div>' +
  '<section class="setting-main"><div class="setting-title"><div class="icon-area"></div> 通用 </div>' +
  '<div class="setting-main__content"><div class="q-scroll-view"></div></div></section></div></div>';

function mockHost({ dark, themed }) {
  document.body.setAttribute('q-theme', dark ? 'dark' : 'light');
  if (themed) document.body.dataset.liuliDark = String(Number(dark));
  const config = {
    antiRecall: true, chatPos: true, repeat: true, quoteNoAt: true, pokeNoCd: false, pangu: true,
    arkExternal: true, stickers: true, stickerSearch: false, stickerDir: 'D:\\Pictures\\Stickers', showEmojiSearch: true,
    showEmojiDefault: false, showEmojiFav: true, pauseAutoUpdate: false, cloudRepo: 'example/emoji-pack',
    cloudPath: 'stickers', cloudBranch: 'main', cloudProxy: '', tgProxy: '', cloudMirrorDelete: false,
    cloudAutoPull: true, tgAutoPush: true
  };
  const packs = [
    { name: 'WindowCats', title: '窗边小猫', count: 36, enabled: true, formats: ['static'], group: '小猫', lastSummary: '已同步 36 张' },
    { name: 'OrbitStars', title: '星球日常', count: 12, enabled: false, formats: ['animated'], group: '星球', lastSummary: '' }
  ];
  const events = { config: [], cloud: [], tg: [] };
  const emit = (name, data) => events[name].forEach(fn => fn(data));
  const credentials = { cloud: true, tg: true };
  const tokenState = kind => ({ hasToken: credentials[kind], encrypted: true, masked: '••••1234' });
  const calls = [];
  const stats = { saved: 1254, recalled: 46, bytes: 9437184 };
  window.mock = { calls, config, packs, emit, credentials };
  window.qq_enhance = {
    getConfig: async () => {
      if (mock.hold) await new Promise(resolve => { mock.resolve = resolve; });
      return { ...config };
    },
    setConfig: async patch => {
      calls.push(['config', Object.keys(patch)]);
      if (mock.failSave) throw Error('本次保存失败');
      Object.assign(config, patch);
      emit('config', { ...config });
      return { ...config };
    },
    onConfigChanged: fn => events.config.push(fn),
    onRecalled() {}, recalledList: async () => ({}),
    stickerList: async () => ({
      root: config.stickerDir || 'D:\\QQ\\Stickers', isDefault: !config.stickerDir,
      groups: Array.from({ length: 12 }, () => ({ files: Array(23) })), favs: Array(18)
    }),
    stickerOpenDir: async () => { calls.push(['open']); return ''; },
    stickerPickDir: async () => qq_enhance.setConfig({ stickerDir: 'D:\\Pictures\\' + '很长的路径'.repeat(40) }),
    stats: async () => stats,
    clearSaved: async () => { calls.push(['clear']); const count = stats.saved; stats.saved = stats.recalled = stats.bytes = 0; return count; },
    cloudStatus: async () => ({ ...tokenState('cloud'), configured: true, busy: false, state: {} }),
    onCloudProgress: fn => events.cloud.push(fn),
    cloudSetToken: async value => {
      calls.push(['token', !!value]);
      if (mock.failToken) throw Error('无效的 Token ' + value);
      credentials.cloud = !!value;
      return tokenState('cloud');
    },
    cloudTest: async () => { calls.push(['test']); return { summary: '连接成功' }; },
    cloudPull: async () => { calls.push(['pull']); return { summary: '已拉取 3 张' }; },
    cloudPush: async () => { calls.push(['push']); return { summary: '已上传 2 张' }; },
    tgStatus: async () => ({
      ...tokenState('tg'), cloudConfigured: credentials.cloud, packs: structuredClone(packs), state: { summary: '上次同步成功' },
      tools: { rlottie: true, ffmpeg: true, pillow: false }, busy: false
    }),
    onTgProgress: fn => events.tg.push(fn),
    tgSetToken: async value => { calls.push(['bot', !!value]); credentials.tg = !!value; return tokenState('tg'); },
    tgTest: async () => { calls.push(['tg-test']); return { summary: '机器人可用', tools: { ffmpeg: true, rlottie: true, pillow: true } }; },
    tgAddPack: async ({ input, group }) => {
      calls.push(['add']);
      packs.push({ title: input, name: input, enabled: true, count: 3, formats: ['static'], group });
      return { added: [input], failed: [] };
    },
    tgUpdatePack: async (name, patch) => {
      calls.push(['pack', name]);
      return Object.assign(packs.find(x => x.name === name), patch);
    },
    tgRemovePack: async name => { calls.push(['remove', name]); packs.splice(packs.findIndex(x => x.name === name), 1); },
    tgSyncPacks: async options => { calls.push(['tg-sync', options]); return { summary: '已同步' }; }
  };
}

const errors = [];
async function setup(browser, dark, themed = true, defer = false) {
  const page = await browser.newPage({ viewport: { width: 820, height: 830 }, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce' });
  page.setDefaultTimeout(3800);
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    if (!route.request().url().startsWith('https://fixture.test/')) {
      errors.push('unexpected network request');
      return route.abort();
    }
    return route.fulfill({ contentType: 'text/html', body: html });
  });
  await page.goto('https://fixture.test/#/setting/settings/common');
  await page.evaluate(mockHost, { dark, themed });
  if (themed && process.env.QE_TEST_LIULI) {
    await page.addStyleTag({ path: path.join(process.env.QE_TEST_LIULI, 'assets', 'settings-page.css') });
  }
  const bundle = 'if (!window.__qqeRendererLoaded) {window.__qqeRendererLoaded=true;\n' + source + '\n}';
  await page.addScriptTag({ content: bundle });
  await page.addScriptTag({ content: bundle });
  assert.equal(await page.locator('.qe-nav-item').count(), 1);
  if (defer) return page;
  await page.locator('.qe-nav-item').evaluate(node => node.click());
  await page.locator('.qe-settings-view[data-ready="1"]').waitFor();
  return page;
}
const tab = (page, name) => page.getByRole('tab', { name, exact: true });
async function layouts(browser, dark, themed = true) {
  const page = await setup(browser, dark, themed);
  const mode = (themed ? '' : 'standalone-') + (dark ? 'dark' : 'light');
  for (const [label, key] of [['功能','features'],['本地表情','stickers'],['云同步','cloud'],['Telegram','telegram'],['数据','data']]) {
    await tab(page, label).click();
    const widths = themed ? [820, 620, 480, 390, 320] : [820, 390];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 830 });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const geometry = await page.locator('.qe-app').evaluate(app => {
        const boxes = app.querySelectorAll('.qe-content,.qe-toolbar,.qe-tabs,setting-section,setting-item,.qe-actions,.qe-cloud-fields,.qe-metrics,.qe-tg-pack,.qe-job,button');
        return [...boxes].filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 1).map(el => [el.className || el.tagName, el.scrollWidth - el.clientWidth]);
      });
      if (out && [820, 390].includes(width)) await page.screenshot({ path: path.join(out, mode + '-' + width + '-' + key + '.png') });
      if (geometry.length) errors.push(mode + ' ' + key + ' ' + width + ' horizontal overflow ' + JSON.stringify(geometry));
    }
  }
  assert.deepEqual(await page.evaluate(() => mock.calls), [], 'browsing must not save or sync');
  await page.close();
}

async function detachedSettings(browser) {
  const page = await setup(browser, true, false, true);
  const qe = page.locator('.qe-nav-item');
  const native = page.locator('.setting-tab .nav-item:not(.qe-nav-item)');
  const view = page.locator('.qe-settings-view');
  await page.evaluate(() => { mock.hold = true; });
  await qe.press('Enter');
  await page.waitForFunction(() => !!mock.resolve);
  await native.evaluate(n => n.click());
  await page.evaluate(() => mock.resolve());
  await page.waitForFunction(() => document.querySelector('.qe-settings-view')?.dataset.ready === '1');
  assert.equal(await view.isVisible(), false, 'a late settings response must not steal the native page');
  assert.equal((await page.locator('.setting-title').textContent()).trim(), '通用');
  await qe.press('Space');
  await tab(page, '功能').waitFor();
  assert.equal(await view.locator('.qe-toolbar').count(), 1);
  assert.equal(await qe.getAttribute('aria-current'), 'page');
  await page.setViewportSize({ width: 320, height: 720 });
  await tab(page, '云同步').click();
  await tab(page, 'Telegram').click();
  await page.evaluate(() => {
    mock.packs[0].title = 'VeryLongPackName'.repeat(30);
    mock.packs[0].group = 'Group'.repeat(16);
    mock.packs[0].lastSummary = 'x'.repeat(280);
    mock.emit('tg', { stage: 'done' });
  });
  await page.waitForFunction(() => document.querySelector('.qe-tg-title').textContent.length > 280);
  assert(await view.locator('.qe-content').evaluate(e => e.clientWidth >= e.scrollWidth - 1));
  await page.keyboard.press('Control+k');
  await view.getByRole('combobox').fill('VeryLongPackName');
  assert.equal(await view.getByRole('option').count(), 0);
  await page.close();
  console.log('PASS late mount, keyboard navigation, long pack names and privacy at 320px');
}
async function actions(browser) {
  const page = await setup(browser, false);
  const view = page.locator('.qe-settings-view');
  const q = selector => view.locator(selector);
  const search = view.getByRole('combobox', { name: '搜索设置' });
  const feature = key => q('[data-feature=' + key + ']');
  const pressed = (node, value) => node.getAttribute('aria-checked').then(actual => assert.equal(actual, String(value)));
  const config = key => page.evaluate(k => mock.config[k], key);
  const called = method => page.evaluate(m => mock.calls.filter(([name]) => name === m).length, method);
  const screenshot = async name => {
    if (out) await page.screenshot({ path: path.join(out, name + '.png') });
  };
  assert.equal(await q('[data-feature]').count(), 13);
  assert.equal(await q('setting-switch:not([aria-checked])').count(), 0);
  await tab(page, '功能').press('ArrowRight');
  assert.equal(await tab(page, '本地表情').getAttribute('aria-selected'), 'true');
  await feature('stickerSearch').press('Space');
  await feature('stickers').press('Enter');
  await pressed(feature('stickerSearch'), true);
  assert.equal(await feature('stickerSearch').getAttribute('aria-disabled'), 'true');
  await feature('stickerSearch').press('Space');
  assert.equal(await config('stickerSearch'), true, 'disabled search preference must be retained');
  await feature('showEmojiFav').click();
  assert.equal(await config('showEmojiFav'), false, 'native tabs are independent');
  await feature('stickers').click();
  assert.equal(await feature('stickerSearch').getAttribute('aria-disabled'), 'false');
  await feature('stickerSearch').click();
  assert.equal(await config('stickerSearch'), false);
  await q('.qe-st-open').click();
  assert.equal(await called('open'), 1);
  await q('.qe-st-pick').click();
  await q('.qe-st-dir').filter({ hasText: '很长的路径' }).waitFor();
  await page.setViewportSize({ width: 320, height: 740 });
  await q('.qe-path').click();
  assert.equal(await q('.qe-path').getAttribute('aria-expanded'), 'true');
  assert(await q('.qe-path').evaluate(e => e.scrollWidth <= e.clientWidth + 1));
  await q('.qe-st-reset').click();
  await q('.qe-st-reset').waitFor({ state: 'hidden' });
  assert.equal(await config('stickerDir'), '');
  await tab(page, '本地表情').press('Home');
  await page.evaluate(() => { mock.failSave = true; });
  await feature('antiRecall').click();
  await pressed(feature('antiRecall'), true);
  await q('.qe-feedback').filter({ hasText: '保存' }).waitFor();
  await page.evaluate(() => { mock.failSave = false; });
  await feature('antiRecall').click();
  assert.equal(await config('antiRecall'), false);
  await page.setViewportSize({ width: 820, height: 830 });
  console.log('PASS keyboard switches, dependencies, editable paths, failed-save recovery');

  await page.keyboard.press('Control+k');
  assert(await search.evaluate(e => e === document.activeElement));
  await search.fill('同步');
  assert(await q('.qe-results [role=option]').count() > 4);
  await page.keyboard.press('ArrowDown');
  assert.equal(await search.getAttribute('aria-activedescendant'), 'qe-result-1');
  await screenshot('search-820');
  await search.press('Escape');
  assert.equal(await search.inputValue(), '');
  await search.fill('GitHub 分支');
  await search.press('Enter');
  assert(await q('.qe-cloud-branch').evaluate(e => e === document.activeElement));
  assert.equal(await called('test'), 0);
  await q('#qe-cloud-repo').fill('example/mine');
  await q('#qe-cloud-repo').press('Enter');
  assert.equal(await config('cloudRepo'), 'example/mine');
  await q('.qe-cloud-branch').fill('next');
  await q('.qe-cloud-save-fields').click();
  assert.equal(await config('cloudBranch'), 'next');
  await q('[data-cloud-toggle=cloudMirrorDelete]').press('Space');
  assert.equal(await config('cloudMirrorDelete'), true);
  const token = 'fixtureCredential' + 'x'.repeat(200);
  await q('#qe-cloud-token').fill(token);
  await q('#qe-cloud-proxy').fill('http://account:privatePlaceholder@proxy.test/' + 'a'.repeat(480));
  assert.equal(await q('#qe-cloud-token').getAttribute('type'), 'password');
  assert.equal(await q('#qe-cloud-proxy').getAttribute('type'), 'password');
  await q('[aria-label="显示GitHub Token"]').click();
  assert.equal(await q('#qe-cloud-token').getAttribute('type'), 'text');
  await page.keyboard.press('Control+k');
  assert.equal(await q('#qe-cloud-token').getAttribute('type'), 'password');
  for (const needle of ['fixtureCredential', 'privatePlaceholder', 'example/mine', 'WindowCats', 'Pictures']) {
    await search.fill(needle);
    assert.equal(await q('.qe-results [role=option]').count(), 0);
    assert(!(await q('.qe-results').textContent()).includes(needle));
  }
  await search.press('Escape');
  await page.evaluate(() => { mock.failToken = true; });
  await q('[data-cloud-token=save]').click();
  assert(!(await view.textContent()).includes(token));
  assert.equal(await q('.qe-cloud-token-info').getAttribute('data-tone'), 'error');
  await page.evaluate(() => { mock.failToken = false; });
  await q('#qe-cloud-token').press('Enter');
  assert.equal(await q('#qe-cloud-token').inputValue(), '');
  await q('[data-cloud-token=clear]').click();
  assert.equal(await q('.qe-cloud-token-info').innerText(), '未设置');
  await page.evaluate(() => mock.emit('cloud', { stage: 'run', message: '正在同步' }));
  assert(await q('[data-cloud-action=pull]').isDisabled());
  await page.evaluate(() => mock.emit('cloud', { stage: 'done', message: '同步完成' }));
  for (const method of ['test','pull','push']) {
    await q('[data-cloud-action=' + method + ']').click();
    assert.equal(await called(method), 1);
  }
  console.log('PASS private search, header shortcuts, GitHub token, proxy masking, sync events and actions');

  await search.fill('Telegram 贴纸包');
  await q('.qe-results [role=option]').filter({ hasText: '添加贴纸包' }).click();
  assert(await q('#qe-tg-input').evaluate(e => e === document.activeElement));
  await q('#qe-tg-token').fill('fixtureBotToken');
  await q('.qe-tg-token-form button[type=submit]').click();
  assert.equal(await called('bot'), 1);
  assert.equal(await q('#qe-tg-token').inputValue(), '');
  await q('#qe-tg-proxy').fill('http://proxy.test:7890');
  await q('[data-tg-action=test]').click();
  assert.equal(await config('tgProxy'), 'http://proxy.test:7890');
  assert.equal(await called('tg-test'), 1);
  await q('.qe-tg-tools').filter({ hasText: '就绪' }).waitFor();
  await q('[data-tg-action=clear]').click();
  assert.equal(await called('bot'), 2);
  await q('#qe-tg-input').fill('OfflineSet');
  await q('#qe-tg-group').fill('离线测试');
  await q('.qe-tg-add-form button').click();
  const pack = q('[data-tg-pack=OfflineSet]');
  await pack.waitFor();
  await pack.locator('.qe-tg-enabled').uncheck();
  assert.equal(await page.evaluate(() => mock.packs.at(-1).enabled), false);
  await pack.locator('.qe-tg-group').fill('改名示例');
  await pack.locator('[data-tg-pack-action=group]').click();
  assert.equal(await page.evaluate(() => mock.packs.at(-1).group), '改名示例');
  await pack.locator('[data-tg-pack-action=sync]').click();
  await q('#qe-tg-auto-push').click();
  assert.equal(await config('tgAutoPush'), false);
  await q('[data-tg-action=sync]').click();
  const syncs = await page.evaluate(() => mock.calls.filter(x => x[0] === 'tg-sync').map(x => [x[1].names || null, x[1].autoPush]));
  assert.deepEqual(syncs, [[['OfflineSet'], true], [null, false]]);
  await page.evaluate(() => mock.emit('tg', { stage: 'run', message: '正在同步' }));
  assert(await q('[data-tg-action=sync]').isDisabled());
  await page.evaluate(() => mock.emit('tg', { stage: 'done', message: '已完成' }));
  await pack.locator('[data-tg-pack-action=remove]').click();
  await pack.waitFor({ state: 'detached' });
  assert.equal(await called('remove'), 1);
  await q('.qe-tg-settings .qe-jump').click();
  assert(await q('#qe-cloud-repo').evaluate(e => e === document.activeElement));
  await search.fill('清空');
  await search.press('Enter');
  assert.equal(await called('clear'), 0, 'finding a destructive action must only focus it');
  await q('.qe-clear').click();
  assert.equal(await called('clear'), 0);
  await tab(page, '功能').click();
  await tab(page, '数据').click();
  await q('.qe-clear').click();
  assert.equal(await called('clear'), 0);
  await q('.qe-clear').click();
  assert.equal(await called('clear'), 1);
  assert.equal(await q('.qe-saved').innerText(), '0');
  await page.locator('.setting-tab .nav-item:not(.qe-nav-item)').evaluate(n => n.click());
  assert.equal(await view.isVisible(), false);
  assert.equal((await page.locator('.setting-title').textContent()).trim(), '通用');
  await page.close();
  console.log('PASS Telegram controls, tools, grouping, status, data confirmation and return to QQ settings');
}
(async () => {
  const browser = await chromium.launch({ headless: true, executablePath });
  try {
    await detachedSettings(browser);
    await actions(browser);
    for (const dark of [false, true]) {
      await layouts(browser, dark);
      await layouts(browser, dark, false);
    }
    assert.deepEqual(errors, []);
    console.log('PASS QQ Enhance settings, theme and standalone, narrow and wide');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
