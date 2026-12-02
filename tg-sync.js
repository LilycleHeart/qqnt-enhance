'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFile } = require('node:child_process');
const {
  createTransport, normalizeProxy, resolveEnvProxy, safePath, validSegment, writeAtomic, MAX_IMAGE_BYTES,
} = require('./cloud-sync.js');

const HOST = 'api.telegram.org';
const PACK_NAME = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const BOT_TOKEN = /^\d{5,20}:[A-Za-z0-9_-]{20,128}$/;
const FORMATS = ['static', 'video', 'animated'];
const EXISTING = /^(tg_[A-Za-z0-9_-]+)\.(webp|gif|png|jpg|jpeg|bmp)$/i;
const PROXY_HINT = '在中国大陆访问 Telegram API 通常需要代理，例如 http://127.0.0.1:7897';

class TgError extends Error {}

function parsePackName(input) {
  const value = String(input ?? '').trim();
  let name = value.split(/[?#]/, 1)[0].replace(/\/+$/, '');
  if (/^[a-z][a-z\d+.-]*:\/\//i.test(value)) {
    try {
      const url = new URL(value);
      if (url.username || url.password || url.port || /[\x00-\x20\\]/.test(value)) return '';
      if (url.protocol === 'https:' && /^(t|telegram)\.me$/i.test(url.hostname)) {
        // Match the original path so URL dot-segment normalization cannot hide extra components.
        name = /^https:\/\/[^/?#]+\/addstickers\/([^/?#]+)\/?(?:[?#].*)?$/i.exec(value)?.[1] || '';
      } else if (url.protocol === 'tg:' && url.hostname === 'addstickers' && ['', '/'].includes(url.pathname) &&
          url.searchParams.getAll('set').length === 1) {
        name = url.searchParams.get('set');
      } else return '';
    } catch (_) { return ''; }
  }
  return PACK_NAME.test(name) ? name : '';
}

function parsePackBatch(text) {
  const names = new Map();
  for (const input of String(text ?? '').trim().split(/[\s,，]+/u).filter(Boolean)) {
    const name = parsePackName(input);
    if (!name) throw new TgError('贴纸包链接或短名无效，请使用 t.me/addstickers 链接或贴纸包短名');
    if (!names.has(name.toLowerCase())) names.set(name.toLowerCase(), name);
  }
  return [...names.values()];
}

const validGroup = name => validSegment(name) && !name.startsWith('.') && name.length <= 80 && !/[\x80-\x9f]/.test(name);
const cleanTitle = input => typeof input === 'string'
  ? input.replace(/\d{5,20}:[A-Za-z0-9_-]{20,128}/g, '…').slice(0, 256).trim()
  : '';

function sanitizeGroupName(title, fallbackName) {
  const name = cleanTitle(title).replace(/[\\/:*?"<>|\x00-\x1f\x7f-\x9f]/g, '_')
    .trim().replace(/^[. ]+/, '').slice(0, 80).replace(/[\uD800-\uDBFF]$/, '').replace(/[. ]+$/, '');
  if (validGroup(name)) return name;
  return PACK_NAME.test(fallbackName || '') && validGroup(fallbackName) ? fallbackName : 'Telegram 贴纸';
}

function normalizeTgPacks(value) {
  if (!Array.isArray(value)) return [];
  const packs = new Map();
  for (const pack of value) {
    if (typeof pack?.name !== 'string' || !PACK_NAME.test(pack.name) || !validGroup(pack.group)) continue;
    const key = pack.name.toLowerCase();
    if (!packs.has(key)) packs.set(key, {
      name: pack.name, title: cleanTitle(pack.title) || pack.name, group: pack.group, enabled: pack.enabled === true,
    });
  }
  return [...packs.values()];
}

function checkGroup(value) {
  const group = typeof value === 'string' ? value.trim() : '';
  if (!validGroup(group)) throw new TgError('分组名无效，请使用 1 至 80 个字符的单级文件夹名');
  return group;
}

function mediaInfo(data) {
  if (data.length >= 12 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') {
    const end = data.readUInt32LE(4) + 8;
    if (end < 20 || end > data.length) return {};
    let hasImage = false;
    let animation = false;
    let offset = 12;
    for (; offset + 8 <= end;) {
      const tag = data.toString('ascii', offset, offset + 4);
      const length = data.readUInt32LE(offset + 4);
      offset += 8 + length + (length % 2);
      if (offset > end) return {};
      if (tag === 'VP8 ' || tag === 'VP8L') hasImage = true;
      if (tag === 'ANIM') animation = true;
    }
    if (offset === end && (hasImage || animation)) return { ext: 'webp', animation };
    return {};
  }
  if (data.length > 13 && ['GIF87a', 'GIF89a'].includes(data.toString('ascii', 0, 6))) return { ext: 'gif' };
  if (data.length > 8 && data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return { ext: 'png' };
  if (data.length > 4 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return { ext: 'jpg' };
  return {};
}

function stickerFormat(sticker) {
  if (sticker?.is_video === true) return 'video';
  if (sticker?.is_animated === true) return 'animated';
  return 'static';
}

function stickerBase(sticker) {
  const id = String(sticker.file_unique_id ?? '').replace(/[^A-Za-z0-9_-]/g, '');
  return 'tg_' + (id && id.length <= 128 ? id : crypto.createHash('sha256').update(sticker.file_id).digest('hex').slice(0, 16));
}

function apiError(status, method) {
  if (status === 401 || (status === 404 && method === 'getMe')) return new TgError('Telegram Bot Token 无效，请重新设置');
  if ((status === 400 || status === 404) && method === 'getStickerSet') return new TgError('找不到该 Telegram 贴纸包，请检查链接或短名');
  if (status === 429) return new TgError('Telegram API 请求过于频繁，请稍后再试');
  return new TgError('Telegram 请求失败（HTTP ' + status + '）');
}

function createTgSync({ dataDir, fs: io = fs, requestImpl = createTransport({ hostname: HOST, port: 443, service: 'Telegram' }),
  safeStorage, convertImpl, log = () => {}, env = process.env, timeout = 30000, now = () => new Date() }) {
  const tokenFile = path.join(dataDir, 'tg-token.dat');
  const packsFile = path.join(dataDir, 'tg-packs.json');
  const stateFile = path.join(dataDir, 'tg-sync-state.json');
  const python = path.join(dataDir, 'tg-venv', 'Scripts', 'python.exe');
  const script = path.join(__dirname, 'tg-convert.py');
  let syncing = false;
  let progress = null;
  let toolCheck;
  let checkedAt = 0;
  const readJson = file => JSON.parse(io.readFileSync(file, 'utf8'));
  const runConverter = convertImpl || ((...args) => new Promise((resolve, reject) => {
    execFile(python, ['-B', script, ...args], { windowsHide: true, timeout: args[0] === '--check' ? 20000 : 200000,
      maxBuffer: 64 * 1024 }, (error, stdout) => error ? reject(error) : resolve(stdout));
  }));

  function store(file, value) {
    io.mkdirSync(dataDir, { recursive: true });
    writeAtomic(io, file, JSON.stringify(value, null, 2));
  }

  function tokenRecord() {
    try {
      const record = readJson(tokenFile);
      const bytes = Buffer.from(record.data, 'base64');
      const encrypted = record.enc === 'safeStorage';
      let token = '';
      if (encrypted && safeStorage?.isEncryptionAvailable()) token = safeStorage.decryptString(bytes);
      else if (record.enc === 'plain') token = bytes.toString('utf8');
      if (BOT_TOKEN.test(token)) return { token, encrypted };
    } catch (_) {}
    return { token: '', encrypted: false };
  }

  function getTokenStatus() {
    const { token, encrypted } = tokenRecord();
    return { hasToken: !!token, encrypted, masked: token ? token.split(':', 1)[0] + '…' + token.slice(-4) : '' };
  }

  function setToken(input) {
    if (typeof input !== 'string') throw new TgError('无法读取 Telegram Bot Token 输入');
    const token = input.trim();
    if (token && !BOT_TOKEN.test(token)) throw new TgError('Telegram Bot Token 格式无效');
    try {
      if (!token) {
        try { io.unlinkSync(tokenFile); } catch (error) { if (error.code !== 'ENOENT') throw error; }
      } else {
        const encrypted = !!safeStorage?.isEncryptionAvailable();
        const bytes = encrypted ? safeStorage.encryptString(token) : Buffer.from(token, 'utf8');
        store(tokenFile, { enc: encrypted ? 'safeStorage' : 'plain', data: bytes.toString('base64') });
      }
    } catch (_) { throw new TgError(token ? '无法保存 Telegram Bot Token' : '无法清除 Telegram Bot Token'); }
    return getTokenStatus();
  }

  function listPacks() {
    let saved;
    try { saved = readJson(packsFile); } catch (error) {
      if (error.code === 'ENOENT') return [];
      throw new TgError('无法读取 Telegram 贴纸包清单');
    }
    if (!Array.isArray(saved)) throw new TgError('Telegram 贴纸包清单格式无效');
    const details = new Map(saved.filter(pack => typeof pack?.name === 'string').map(pack => [pack.name, pack]));
    return normalizeTgPacks(saved).map(pack => {
      const detail = details.get(pack.name);
      const lastSyncAt = typeof detail.lastSyncAt === 'string' ? Date.parse(detail.lastSyncAt) : NaN;
      return {
        ...pack, count: Number.isSafeInteger(detail.count) && detail.count >= 0 ? detail.count : 0,
        formats: FORMATS.filter(format => Array.isArray(detail.formats) && detail.formats.includes(format)),
        lastSyncAt: Number.isFinite(lastSyncAt) ? new Date(lastSyncAt).toISOString() : '',
        lastSummary: cleanTitle(detail.lastSummary),
      };
    });
  }

  function getState() {
    try { return readJson(stateFile); } catch (_) { return null; }
  }

  function getCloudPacks() {
    try { return io.existsSync(packsFile) ? normalizeTgPacks(listPacks()) : undefined; }
    catch (_) { return undefined; }
  }

  function storeState(packs, result) {
    try {
      const last = getState();
      store(stateFile, { packs: normalizeTgPacks(packs), time: result?.time || last?.time || '',
        summary: result?.summary || last?.summary || '', ok: result?.ok ?? last?.ok ?? null });
    } catch (_) {
      try { log('无法写入 Telegram 同步状态'); } catch (_) {}
    }
  }

  function storePacks(packs) {
    try { store(packsFile, packs); } catch (_) { throw new TgError('无法保存 Telegram 贴纸包清单'); }
    storeState(packs);
  }

  function apiFor(cfg) {
    const proxy = normalizeProxy(cfg?.tgProxy) || normalizeProxy(cfg?.cloudProxy) || resolveEnvProxy(env, log, HOST);
    const { token } = tokenRecord();
    if (!token) throw new TgError('请先保存 Telegram Bot Token');
    return async (method, query, file) => {
      const endpoint = file ? '/file/bot' + token + '/' + file : '/bot' + token + '/' + method +
        (query ? '?' + new URLSearchParams(query).toString() : '');
      let response;
      try {
        response = await requestImpl({ method: 'GET', path: endpoint, headers: { 'User-Agent': 'qq-enhance-tg-sync' },
          proxy, timeout });
      } catch (error) {
        const message = String(error?.message || '');
        if (/代理认证/.test(message)) throw new TgError('Telegram 代理认证失败，请检查代理用户名和密码');
        const reason = /超时|timed?\s*out/i.test(message) || error?.code === 'ETIMEDOUT' ? '连接 Telegram 超时' : '连接 Telegram 失败';
        throw new TgError(reason + '。' + PROXY_HINT);
      }
      const status = response?.status;
      if (!Number.isInteger(status)) throw new TgError('Telegram 返回了无效响应');
      if (status < 200 || status >= 300) throw apiError(status, method);
      if (file) {
        if (!Buffer.isBuffer(response.body) || !response.body.length || response.body.length > MAX_IMAGE_BYTES) {
          throw new TgError('Telegram 文件为空或超过大小限制');
        }
        return response.body;
      }
      let json;
      try { json = JSON.parse(response.body); } catch (_) { throw new TgError('Telegram 返回了无效响应'); }
      if (json?.ok !== true) throw apiError(Number.isInteger(json?.error_code) ? json.error_code : status, method);
      return json.result;
    };
  }

  function checkTools(force = false) {
    if (toolCheck && !checkedAt) return toolCheck;
    if (!force && toolCheck && Date.now() - checkedAt < 60000) return toolCheck;
    checkedAt = 0;
    toolCheck = (async () => {
      const tools = { ffmpeg: false, rlottie: false, pillow: false };
      try {
        const raw = await runConverter('--check');
        const output = typeof raw === 'object' && !Buffer.isBuffer(raw) ? raw : JSON.parse(raw);
        for (const key of Object.keys(tools)) tools[key] = output?.[key] === true;
      } catch (_) {}
      checkedAt = Date.now();
      return { ok: Object.values(tools).every(Boolean), ...tools };
    })();
    return toolCheck;
  }

  async function testConnection(cfg) {
    const tools = checkTools(true);
    try {
      const bot = await apiFor(cfg)('getMe');
      if (typeof bot?.username !== 'string' || !/^[A-Za-z0-9_]{1,64}$/.test(bot.username)) {
        throw new TgError('Telegram 返回了无效的 Bot 信息');
      }
      const username = '@' + bot.username;
      return { ok: true, username, tools: await tools, summary: 'Telegram 连接成功，Bot ' + username };
    } catch (error) {
      return { ok: false, tools: await tools, error: error.message };
    }
  }

  async function fetchSet(api, name) {
    const set = await api('getStickerSet', { name });
    if (!Array.isArray(set?.stickers)) throw new TgError('Telegram 返回了无效的贴纸包');
    const realName = typeof set.name === 'string' && PACK_NAME.test(set.name) && set.name.toLowerCase() === name.toLowerCase()
      ? set.name : name;
    const formats = new Set(set.stickers.map(stickerFormat));
    return { name: realName, title: cleanTitle(set.title) || realName, stickers: set.stickers,
      count: set.stickers.length, formats: FORMATS.filter(format => formats.has(format)) };
  }

  function fetchStickerSet(cfg, input) {
    const name = parsePackName(input);
    if (!name) throw new TgError('贴纸包链接或短名无效');
    return fetchSet(apiFor(cfg), name);
  }

  function ensureIdle() {
    if (syncing) throw new TgError('正在同步 Telegram 贴纸包，请稍候');
  }

  async function addPack(cfg, { input, group } = {}) {
    ensureIdle();
    const custom = group == null || (typeof group === 'string' && !group.trim()) ? '' : checkGroup(group);
    const { name, title, count, formats } = await fetchStickerSet(cfg, input);
    ensureIdle();
    const packs = listPacks();
    const prior = packs.find(pack => pack.name.toLowerCase() === name.toLowerCase());
    const targetGroup = custom || prior?.group || sanitizeGroupName(title, name);
    const sameGroup = prior?.group === targetGroup;
    const next = {
      name, title, group: targetGroup, enabled: prior?.enabled ?? true, count, formats,
      lastSyncAt: sameGroup ? prior.lastSyncAt : '', lastSummary: sameGroup ? prior.lastSummary : '',
    };
    if (prior) packs[packs.indexOf(prior)] = next;
    else packs.push(next);
    storePacks(packs);
    return next;
  }

  function updatePack(name, patch) {
    ensureIdle();
    const packs = listPacks();
    const target = packs.find(pack => pack.name.toLowerCase() === String(name).toLowerCase());
    if (!target) throw new TgError('贴纸包不在同步清单中');
    if (Object.hasOwn(patch || {}, 'group')) {
      const group = checkGroup(patch.group);
      if (group !== target.group) Object.assign(target, { group, lastSyncAt: '', lastSummary: '' });
    }
    if (typeof patch?.enabled === 'boolean') target.enabled = patch.enabled;
    storePacks(packs);
    return target;
  }

  function removePack(name) {
    ensureIdle();
    const packs = listPacks();
    const remaining = packs.filter(pack => pack.name.toLowerCase() !== String(name).toLowerCase());
    if (remaining.length !== packs.length) storePacks(remaining);
    return remaining;
  }

  function setCloudPacks(packs) {
    ensureIdle();
    const old = new Map(listPacks().map(pack => [pack.name.toLowerCase(), pack]));
    storePacks(normalizeTgPacks(packs).map(pack => {
      const previous = old.get(pack.name.toLowerCase());
      const sameGroup = previous?.group === pack.group;
      return {
        ...pack, count: previous?.count || 0, formats: previous?.formats || [],
        lastSyncAt: sameGroup ? previous.lastSyncAt : '', lastSummary: sameGroup ? previous.lastSummary : '',
      };
    }));
  }

  async function download(api, id) {
    const file = await api('getFile', { file_id: id });
    const parts = typeof file?.file_path === 'string' && file.file_path.length <= 1024 ? file.file_path.split('/') : [];
    if (!parts.length || !parts.every(validSegment)) throw new TgError('Telegram 返回了无效的文件路径');
    return api('download', null, parts.map(encodeURIComponent).join('/'));
  }

  async function convert(command, extension, data) {
    const dir = io.mkdtempSync(path.join(dataDir, '.tg-work-'));
    const input = path.join(dir, 'input.' + extension);
    const output = path.join(dir, 'output.gif');
    try {
      io.writeFileSync(input, data);
      await runConverter(command, input, output);
      const gif = io.readFileSync(output);
      if (gif.length > MAX_IMAGE_BYTES || mediaInfo(gif).ext !== 'gif') throw new Error();
      return gif;
    } catch (_) { throw new TgError('贴纸转码失败，请检查文件和 Telegram 转码环境（' + command + '）'); }
    finally { io.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); }
  }

  async function stickerImage(api, sticker) {
    const data = await download(api, sticker.file_id);
    const format = stickerFormat(sticker);
    if (format === 'video') return { ext: 'gif', data: await convert('webm2gif', 'webm', data) };
    if (format === 'animated') return { ext: 'gif', data: await convert('tgs2gif', 'tgs', data) };
    const { ext, animation } = mediaInfo(data);
    if (!ext) throw new TgError('贴纸图片格式无效或文件已损坏');
    if (animation) return { ext: 'gif', data: await convert('webp2gif', 'webp', data) };
    return { ext, data };
  }

  const describe = ({ added, skipped, failed }) => '新增 ' + added + ' 张，跳过 ' + skipped + ' 张，失败 ' + failed + ' 项';
  const errorText = error => error instanceof TgError ? error.message : '同步失败，请检查表情目录和文件权限';

  async function syncPacks(cfg, ctx = {}) {
    const result = { ok: false, syncedPacks: 0, added: 0, skipped: 0, failed: 0, failedDetails: [],
      summary: '', time: '' };
    if (syncing) {
      result.error = result.summary = '正在同步 Telegram 贴纸包，请稍候';
      result.time = now().toISOString();
      return result;
    }
    syncing = true;
    function report(stage, pack, current, total, message) {
      progress = { action: 'sync', stage, pack, current, total, message };
      try { ctx.onProgress?.(progress); } catch (_) {}
    }
    function fail(error, pack, index, counts) {
      result.failed++;
      counts.failed++;
      result.failedDetails.push({ pack: pack.name, index, reason: errorText(error) });
    }
    function ensureCurrent() {
      if (ctx.isCurrent && !ctx.isCurrent()) throw new TgError('本地表情目录已更换，请重新同步');
    }
    let packs;
    try {
      packs = listPacks();
      const names = ctx.names === undefined ? null : new Set(
        (Array.isArray(ctx.names) ? ctx.names : []).map(name => String(name).toLowerCase()));
      if (names && [...names].some(name => !packs.some(pack => pack.name.toLowerCase() === name))) {
        throw new TgError('指定的贴纸包不在同步清单中');
      }
      const selected = packs.filter(pack => names ? names.has(pack.name.toLowerCase()) : pack.enabled);
      if (!selected.length) throw new TgError('请先添加并勾选要同步的贴纸包');
      if (!ctx.stickerRoot) throw new TgError('未设置本地表情目录');
      const root = path.resolve(ctx.stickerRoot);
      let api;
      try { api = apiFor(cfg); } catch (error) { throw new TgError(error.message); }
      report('start', '', 0, selected.length, '正在同步 Telegram 贴纸包…');
      for (const pack of selected) {
        ensureCurrent();
        const counts = { added: 0, skipped: 0, failed: 0 };
        report('pack', pack.name, 0, pack.count, '正在读取贴纸包 ' + pack.title + '…');
        try {
          const dir = safePath(root, pack.group, io);
          const set = await fetchSet(api, pack.name);
          ensureCurrent();
          io.mkdirSync(safePath(root, pack.group, io), { recursive: true });
          const existing = new Set(io.readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isFile())
            .map(entry => EXISTING.exec(entry.name)?.[1]?.toLowerCase()).filter(Boolean));
          Object.assign(pack, { title: set.title, count: set.count, formats: set.formats });
          for (const [index, sticker] of set.stickers.entries()) {
            ensureCurrent();
            report('sticker', pack.name, index + 1, set.count, pack.title + ' ' + (index + 1) + '/' + set.count);
            try {
              if (typeof sticker?.file_id !== 'string' || !sticker.file_id) throw new TgError('Telegram 贴纸缺少文件编号');
              const base = stickerBase(sticker);
              if (existing.has(base.toLowerCase())) {
                counts.skipped++;
                result.skipped++;
                continue;
              }
              const image = await stickerImage(api, sticker);
              ensureCurrent();
              const target = safePath(root, pack.group + '/' + base + '.' + image.ext, io);
              writeAtomic(io, target, image.data);
              existing.add(base.toLowerCase());
              counts.added++;
              result.added++;
            } catch (error) {
              ensureCurrent();
              fail(error, pack, index + 1, counts);
            }
          }
          result.syncedPacks++;
        } catch (error) {
          ensureCurrent();
          fail(error, pack, null, counts);
        }
        pack.lastSyncAt = now().toISOString();
        pack.lastSummary = describe(counts);
        storePacks(packs);
      }
      result.ok = result.failed === 0 || result.added + result.skipped > 0;
      result.summary = 'Telegram 同步完成，' + describe(result);
      if (!result.ok) result.error = result.failedDetails[0]?.reason || result.summary;
    } catch (error) {
      result.error = errorText(error);
      result.summary = result.added || result.skipped ? result.error + '，' + describe(result) : result.error;
    } finally {
      result.time = now().toISOString();
      if (packs) storeState(packs, result);
      report('done', '', result.syncedPacks, result.syncedPacks, result.summary);
      progress = null;
      syncing = false;
    }
    return result;
  }

  return { listPacks, addPack, updatePack, removePack, getCloudPacks, setCloudPacks, getTokenStatus, setToken, getState,
    testConnection, checkTools, fetchStickerSet, syncPacks, isBusy: () => syncing, getProgress: () => progress };
}

module.exports = { createTgSync, parsePackName, parsePackBatch, sanitizeGroupName, normalizeTgPacks };
