'use strict';

// Exercise the real SnowLora entry point, with no QQ, filesystem writes or network calls.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const path = require('node:path');
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const script = path.join(__dirname, '..', 'main.js');
const source = fs.readFileSync(script, 'utf8');

async function boot(stored = {}) {
  const sent = [];
  const logs = [];
  const writes = [];
  const app = Object.assign(new EventEmitter(), { getPath: () => 'profile' });
  const ipcMain = Object.assign(new EventEmitter(), { handle() {} });
  const onBeforeRequest = () => assert.fail('must leave the existing network listener alone');
  const wc = Object.assign(new EventEmitter(), {
    id: 1, isDestroyed: () => false, isLoading: () => true,
    session: { webRequest: { onBeforeRequest } },
    send(...args) { sent.push(args); return 'delivered'; },
    postMessage() {}
  });
  const originalPost = wc.postMessage;
  const originalHandle = ipcMain.handle;
  const win = { webContents: wc };
  const mockRequire = name => {
    if (name === 'electron') return { app, ipcMain, BrowserWindow: { getAllWindows: () => [win] } };
    if (name === 'node:path' || name === 'node:crypto') return require(name);
    if (name === 'node:fs') return {
      existsSync: () => false, mkdirSync() {},
      appendFileSync: (_, data) => logs.push(data),
      readFileSync: file => path.basename(file) === 'config.json' ? JSON.stringify(stored) : '{}',
      writeFileSync: (file, data) => writes.push([path.basename(file), JSON.parse(data)])
    };
    if (name === './cloud-sync.js') return { createCloudSync: () => ({}) };
    if (path.basename(name) === 'tg-sync.js') return { createTgSync: () => ({}) };
    throw new Error('Unexpected dependency ' + name);
  };
  const host = { env: {}, versions: {}, getBuiltinModule: () => ({ createRequire: () => mockRequire }) };
  const run = new AsyncFunction('snowlora', 'process', 'globalThis', source + '\nreturn methods;');
  const methods = await run({ script }, host, {});
  assert.equal(wc.postMessage, originalPost);
  assert.equal(ipcMain.handle, originalHandle);
  assert.equal(app.listenerCount('session-created'), 0);
  assert.equal(app.listenerCount('web-contents-created'), 0);
  const firstSend = wc.send;
  app.emit('browser-window-created', null, win);
  assert.equal(wc.send, firstSend, 'the same window must not be wrapped twice');
  assert.equal(wc.listenerCount('console-message'), 1);
  function push(payload, cmdName = 'nodeIKernelUnitedConfigListener/onUnitedConfigUpdate') {
    const meta = { callbackId: 'unrelated' };
    const packet = { cmdName, payload, untouched: 1 };
    assert.equal(wc.send('RM_IPCFROM_MAIN1', meta, packet), 'delivered');
    const [channel, observedMeta, observed] = sent.pop();
    assert.equal(channel, 'RM_IPCFROM_MAIN1');
    assert.equal(observedMeta, meta);
    assert.equal(observed.cmdName, cmdName);
    assert.equal(observed.untouched, 1);
    return observed.payload;
  }
  return { methods, push, wc, sent, logs, writes };
}

test('starts without a global electron; old settings never opt the user in', async () => {
  for (const old of [{}, { noUpdate: true }, { pauseAutoUpdate: 'true' }]) {
    const { methods, push, writes } = await boot(old);
    assert.equal(methods.getConfig().pauseAutoUpdate, false);
    const value = { qqUpdateSwitch: true };
    assert.equal(push(value), value);
    assert.deepEqual(writes, []);
  }
});

test('slash search is opt-in and preserves independent sticker and update preferences on restart', async () => {
  const { methods, writes } = await boot({ stickerSearch: 'true' });
  assert.equal(methods.getConfig().stickerSearch, false);
  methods.setConfig([{ stickerSearch: true }]);
  methods.setConfig([{ stickers: false }]);
  const [file, saved] = writes.at(-1);
  assert.equal(file, 'config.json');
  const restored = (await boot(saved)).methods.getConfig();
  assert.equal(restored.stickerSearch, true);
  assert.equal(restored.stickers, false);
  assert.equal(restored.pauseAutoUpdate, false);
});

test('setting takes effect on the next push and restores normal forwarding when disabled', async () => {
  const { methods, push, writes } = await boot();
  const input = Object.freeze({ qqUpdateSwitch: true, qqUpdateInstallSwitch: 1 });
  methods.setConfig([{ pauseAutoUpdate: true }]);
  assert.equal(writes.at(-1)[0], 'config.json');
  assert.equal(writes.at(-1)[1].pauseAutoUpdate, true);
  assert.deepEqual(push(input), { qqUpdateSwitch: false, qqUpdateInstallSwitch: 0 });
  assert.deepEqual(input, { qqUpdateSwitch: true, qqUpdateInstallSwitch: 1 });
  methods.setConfig([{ pauseAutoUpdate: false }]);
  assert.equal(push(input), input);
});

test('only explicit QQ automatic-update flags on configuration pushes are changed', async () => {
  const { push, logs } = await boot({ pauseAutoUpdate: true, antiRecall: false });
  const media = { jumpUrl: 'app://link', downloadUrl: 'resource', newVersion: 'v1', needUpdate: true };
  const bytes = Buffer.from([1, 2]);
  const config = Object.freeze({
    nodes: Object.freeze([media, JSON.stringify({ qqUpdateInstallSwitch: '1', label: 'keep-me' })]),
    bytes, releaseVersion: '1.0', hasUpdaterInfo: true
  });
  const out = push(config);
  assert.equal(out.nodes[0], media);
  assert.equal(out.bytes, bytes);
  assert.equal(out.releaseVersion, '1.0');
  assert.equal(out.hasUpdaterInfo, true);
  assert.deepEqual(JSON.parse(out.nodes[1]), { qqUpdateInstallSwitch: '0', label: 'keep-me' });
  assert.equal(JSON.parse(config.nodes[1]).qqUpdateInstallSwitch, '1');
  assert(!logs.some(line => line.includes('keep-me')));
  assert.equal(push(config, 'nodeIKernelMsgListener/onRecvMsg'), config);
  assert.equal(push(config, 'nodeIKernelUpdateService/checkUpdate'), config);
});

test('unrelated messages, forced updates and invalid configuration remain intact', async () => {
  const { push, wc, sent } = await boot({ pauseAutoUpdate: true });
  const chat = { text: 'onUnitedConfigUpdate', qqUpdateSwitch: true };
  wc.send('chat', chat);
  assert.equal(sent.pop()[1], chat);
  for (const payload of [
    '{qqUpdateSwitch', '  { "unrelated": 1 }  ', new Map([['qqUpdateSwitch', true]]),
    { qqUpdateSwitch: false }, { qqUpdateSwitch: { opaque: 'keep' } },
    { forceUpdate: true, qqUpdateSwitch: true },
    { qqUpdateSwitch: 'unknown', downloadUrl: '/patch/' }
  ]) assert.equal(push(payload), payload);
});

test('direct configuration notifications retain unrelated fields and invalid inputs', async () => {
  const { wc, sent } = await boot({ pauseAutoUpdate: true });
  const notice = Object.freeze({ qqUpdateSwitch: 'true', ordinary: 3 });
  for (const channel of ['unitedConfig', 'onUnitedConfigUpdate']) {
    wc.send(channel, notice, 'extra');
    assert.deepEqual(sent.pop(), [channel, { qqUpdateSwitch: 'false', ordinary: 3 }, 'extra']);
    wc.send(channel, '{"qqUpdateSwitch":true,"large":9007199254740993}');
    assert.equal(sent.pop()[1], '{"qqUpdateSwitch":true,"large":9007199254740993}');
    wc.send(channel);
    assert.deepEqual(sent.pop(), [channel]);
  }
});
