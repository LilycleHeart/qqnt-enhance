'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const http = require('node:http');
const https = require('node:https');
const tls = require('node:tls');
const { setTimeout: delay } = require('node:timers/promises');

const IMG_EXT = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp']);
const MAX_DEPTH = 4;
const MAX_IMAGE_BYTES = 50 * 1024 * 1024;
const MAX_BATCH_IMAGES = 60;
const MAX_BATCH_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_API_RETRIES = 2;
const META = '.qq-enhance-meta.json';
const HASH = /^[a-f0-9]{40}$/;
const CONFLICT = '远端有更新的提交，请先点击“从云端拉取”后再保存';
const extOf = name => path.extname(name).slice(1).toLowerCase();
const imageExt = name => IMG_EXT.has(extOf(name));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

class SyncError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

function normalizeRepo(input) {
  const value = String(input ?? '').trim();
  if (!value) return '';
  const slug = value.replace(/^(?:https:\/\/github\.com\/|git@github\.com:)/i, '').replace(/\/$/, '');
  const parts = slug.split('/');
  const owner = parts[0];
  const repo = (parts[1] || '').replace(/\.git$/i, '');
  if (parts.length !== 2 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(owner) || owner.length > 39 ||
      !/^[a-z0-9_.-]{1,100}$/i.test(repo) || repo === '.' || repo === '..' || /\.git$/i.test(repo)) {
    throw new SyncError('GitHub 仓库格式无效，请使用 owner/repo');
  }
  return owner + '/' + repo;
}

function validSegment(name) {
  return typeof name === 'string' && name !== '' && name !== '.' && name !== '..' &&
    !/[\\/:*?"<>|\x00-\x1f\x7f]/.test(name) && !/[ .]$/.test(name) &&
    !/^(?:con|prn|aux|nul|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³]) *(?:\.|$)/i.test(name);
}

function normalizeSubPath(input) {
  const value = String(input ?? '').trim().replace(/^\/+|\/+$/g, '').replace(/\/{2,}/g, '/');
  if (value && !value.split('/').every(validSegment)) throw new SyncError('仓库子目录无效，请使用 / 分隔且不要使用 .. 或反斜杠');
  return value;
}

function normalizeBranch(input) {
  const branch = String(input ?? '').trim() || 'main';
  if (branch === '@' || branch.startsWith('-') || branch.endsWith('.') || branch.includes('..') ||
      branch.includes('@{') || /[~^:?*\[\\\x00-\x20\x7f]/.test(branch) ||
      branch.split('/').some(part => !part || part.startsWith('.') || part.endsWith('.lock'))) {
    throw new SyncError('GitHub 分支名称无效');
  }
  return branch;
}

function normalizeProxy(input) {
  const value = String(input ?? '').trim();
  if (!value) return '';
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/' || url.search || url.hash) throw new Error();
    decodeURIComponent(url.username);
    decodeURIComponent(url.password);
    return value;
  } catch (_) {
    throw new SyncError('代理地址无效，请使用 http://主机:端口 或 https://主机:端口');
  }
}

function inside(root, file) {
  const rel = path.relative(path.resolve(root), path.resolve(file));
  return !!rel && rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel);
}

function safePath(root, relative, io = fs) {
  const parts = relative.split('/');
  const file = path.resolve(root, ...parts);
  if (!parts.every(validSegment) || !inside(root, file)) throw new SyncError('表情路径越界或包含非法名称');
  let current = path.resolve(root);
  for (const part of parts) {
    current = path.join(current, part);
    try {
      const info = io.lstatSync(current);
      if (info.isSymbolicLink()) throw new SyncError('表情目录包含符号链接，无法安全同步');
    } catch (err) {
      if (err.code === 'ENOENT') break;
      throw err;
    }
  }
  return file;
}

function gitBlobSha(buf) {
  return crypto.createHash('sha1').update('blob ' + buf.length + '\0').update(buf).digest('hex');
}

function writeAtomic(io, file, data) {
  const temporary = path.join(path.dirname(file), '.qqe-' + crypto.randomUUID() + '.tmp');
  try {
    io.writeFileSync(temporary, data, { flag: 'wx', mode: 0o600 });
    io.renameSync(temporary, file);
  } finally {
    try { io.unlinkSync(temporary); } catch (_) {}
  }
}

function scanImages(io, root) {
  const files = new Map();
  function scan(dir, prefix, depth) {
    let entries;
    try {
      entries = io.readdirSync(dir, { withFileTypes: true });
    } catch (err) {
      if (err.code === 'ENOENT' && depth === 0) return;
      throw err;
    }
    for (const entry of entries) {
      if (!validSegment(entry.name)) continue;
      const rel = prefix + entry.name;
      const file = path.join(dir, entry.name);
      if (entry.isFile() && imageExt(entry.name)) files.set(rel, io.statSync(file));
      if (entry.isDirectory() && depth < MAX_DEPTH && !entry.name.startsWith('.')) scan(file, rel + '/', depth + 1);
    }
  }
  scan(root, '', 0);
  return files;
}

function imageRelative(rel) {
  const parts = rel.split('/');
  return parts.length <= MAX_DEPTH + 1 && parts.every(validSegment) &&
    !parts.slice(0, -1).some(name => name.startsWith('.')) && imageExt(rel);
}

function normalizeOrder(value) {
  return [...new Set(Array.isArray(value) ? value.filter(name => validSegment(name) && !name.startsWith('.')) : [])];
}

function localMeta(root, ctx, io) {
  const favs = [];
  for (const file of ctx.favs || []) {
    if (typeof file !== 'string' || !inside(root, file)) continue;
    const rel = path.relative(root, file).split(path.sep).join('/');
    if (!imageRelative(rel)) continue;
    try {
      if (io.statSync(safePath(root, rel, io)).isFile()) favs.push(rel);
    } catch (_) {}
  }
  const meta = { favs: [...new Set(favs)], groupOrder: normalizeOrder(ctx.groupOrder) };
  if (Array.isArray(ctx.tgPacks)) meta.tgPacks = require('./tg-sync.js').normalizeTgPacks(ctx.tgPacks);
  return meta;
}

function parseMeta(buf) {
  try {
    const meta = JSON.parse(buf);
    if (meta.version !== 1 || !Array.isArray(meta.favs) || !Array.isArray(meta.groupOrder)) throw new Error();
    return {
      favs: [...new Set(meta.favs.filter(rel => typeof rel === 'string' && imageRelative(rel)))],
      groupOrder: normalizeOrder(meta.groupOrder),
      ...(Array.isArray(meta.tgPacks) ? { tgPacks: require('./tg-sync.js').normalizeTgPacks(meta.tgPacks) } : {}),
    };
  } catch (_) {
    throw new SyncError('云端表情元数据格式无效');
  }
}

function proxyBypassed(env, hostname = 'api.github.com') {
  const list = String(env.NO_PROXY || env.no_proxy || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  const host = hostname.toLowerCase();
  return list.some(item => {
    if (item === '*') return true;
    const bare = item.replace(/^\[|\]$/g, '').replace(/:\d+$/, '').replace(/^\./, '');
    return bare && (host === bare || host.endsWith('.' + bare));
  });
}

function resolveEnvProxy(env, log, hostname) {
  if (proxyBypassed(env, hostname)) return '';
  for (const raw of [env.HTTPS_PROXY, env.https_proxy, env.HTTP_PROXY, env.http_proxy]) {
    const value = String(raw ?? '').trim();
    if (!value) continue;
    try { return normalizeProxy(value); } catch (_) {
      try { log('忽略不支持的环境变量代理协议或格式'); } catch (_) {}
    }
  }
  return '';
}

function createTransport({ hostname = 'api.github.com', port = 443, ca, service = 'GitHub' } = {}) {
  return ({ method, path: requestPath, headers, body, proxy, timeout }) => new Promise((resolve, reject) => {
    let req, tunnel, socket, agent;
    let done = false;
    const timer = setTimeout(() => finish(new SyncError('连接 ' + service + ' 超时，请检查网络或代理')), timeout);
    function finish(err, result) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (err) {
        req?.destroy();
        tunnel?.destroy();
        socket?.destroy();
      }
      agent?.destroy();
      if (err) reject(err);
      else resolve(result);
    }
    const networkError = () => finish(new SyncError(proxy ? '连接 ' + service + ' 代理失败，请检查代理地址和网络' :
      '连接 ' + service + ' 失败，请检查网络或代理'));
    function send() {
      req = https.request({ hostname, port, method, path: requestPath, headers, agent, ca }, res => {
        const chunks = [];
        let bytes = 0;
        res.on('data', chunk => {
          bytes += chunk.length;
          if (bytes > 150 * 1024 * 1024) finish(new SyncError(service + ' 响应过大'));
          else chunks.push(chunk);
        });
        res.on('error', networkError);
        res.on('aborted', networkError);
        res.on('end', () => finish(null, { status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
      });
      req.on('error', networkError);
      req.end(body);
    }
    if (!proxy) {
      send();
      return;
    }
    const url = new URL(proxy);
    const target = hostname + ':' + port;
    const proxyHeaders = { Host: target };
    if (url.username || url.password) {
      const credentials = decodeURIComponent(url.username) + ':' + decodeURIComponent(url.password);
      proxyHeaders['Proxy-Authorization'] = 'Basic ' + Buffer.from(credentials).toString('base64');
    }
    const client = url.protocol === 'https:' ? https : http;
    tunnel = client.request({
      hostname: url.hostname.replace(/^\[|\]$/g, ''), port: url.port || (client === https ? 443 : 80),
      method: 'CONNECT', path: target, headers: proxyHeaders, agent: false,
    });
    tunnel.on('error', networkError);
    tunnel.on('connect', (res, connection, head) => {
      if (done || res.statusCode !== 200) {
        connection.destroy();
        finish(new SyncError(res.statusCode === 407 ? '代理认证失败，请检查代理用户名和密码' :
          '代理拒绝连接 ' + service + '（HTTP ' + res.statusCode + '）'));
        return;
      }
      if (head.length) connection.unshift(head);
      socket = tls.connect({ socket: connection, servername: hostname, ca });
      socket.on('error', networkError);
      socket.once('secureConnect', () => {
        agent = new https.Agent({ keepAlive: false });
        agent.createConnection = () => socket;
        send();
      });
    });
    tunnel.end();
  });
}

function rateLimited(status, headers, body) {
  return status === 429 || (status === 403 && (String(headers['x-ratelimit-remaining']) === '0' ||
    headers['retry-after'] || /rate limit|abuse detection/i.test(body?.message || '')));
}

function retryDelay(headers, limited, attempt) {
  const now = Date.now();
  const retryAfter = String(headers['retry-after'] ?? '').trim();
  const after = /^\d+$/.test(retryAfter) ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - now;
  const reset = String(headers['x-ratelimit-remaining']) === '0' ? Number(headers['x-ratelimit-reset']) * 1000 - now : 0;
  const backoff = (limited && !Number.isFinite(after) && !(reset > 0) ? 60000 : 500) * 2 ** attempt;
  return Math.max(backoff, Number.isNaN(after) ? 0 : after, Number.isNaN(reset) ? 0 : reset);
}

function githubError(status, headers, body, refUpdate) {
  if (status === 401) return new SyncError('GitHub Token 无效或已过期，请重新设置', status);
  if (rateLimited(status, headers, body)) {
    return new SyncError('GitHub API 请求已被限流，请稍后再试', status);
  }
  if (status === 403) return new SyncError('GitHub 拒绝访问，请检查 Token 的仓库和 Contents 权限', status);
  if (status === 404) return new SyncError('GitHub 仓库或分支不存在，或 Token 无权访问', status);
  if (status === 409) return new SyncError('云端仓库为空，请先保存到云端', status);
  if (status === 422 && refUpdate && /fast.forward|reference already exists/i.test(body?.message || '')) {
    return new SyncError(CONFLICT, status);
  }
  if (status === 422) return new SyncError('GitHub 无法处理请求，请检查分支保护、文件路径和权限', status);
  return new SyncError('GitHub 请求失败（HTTP ' + status + '）', status);
}

function imageBatches(jobs) {
  const batches = [];
  let batch = [];
  let bytes = 0;
  for (const job of jobs) {
    if (batch.length && (batch.length >= MAX_BATCH_IMAGES || bytes + job.size > MAX_BATCH_IMAGE_BYTES)) {
      batches.push(batch);
      batch = [];
      bytes = 0;
    }
    batch.push(job);
    bytes += job.size;
  }
  if (batch.length || !batches.length) batches.push(batch);
  return batches;
}

async function mapConcurrent(items, work) {
  let next = 0;
  let failure;
  await Promise.all(Array.from({ length: Math.min(4, items.length) }, async () => {
    while (!failure && next < items.length) {
      const index = next++;
      try { await work(items[index]); } catch (err) { failure ||= err; }
    }
  }));
  if (failure) throw failure;
}

function createCloudSync({ dataDir, fs: io = fs, safeStorage, requestImpl = createTransport(),
  log = () => {}, env = process.env, timeout = 30000, now = () => new Date(), wait = delay }) {
  const tokenFile = path.join(dataDir, 'cloud-token.dat');
  const stateFile = path.join(dataDir, 'cloud-sync-state.json');
  let busy = '';
  let progress = null;
  const readJson = file => JSON.parse(io.readFileSync(file, 'utf8'));
  const readFile = file => io.promises?.readFile(file) || io.readFileSync(file);
  function store(file, value) {
    io.mkdirSync(dataDir, { recursive: true });
    writeAtomic(io, file, JSON.stringify(value, null, 2));
  }
  function tokenRecord() {
    try {
      const record = readJson(tokenFile);
      const bytes = Buffer.from(record.data, 'base64');
      if (record.enc === 'plain') return { token: bytes.toString('utf8'), encrypted: false };
      if (record.enc === 'safeStorage' && safeStorage?.isEncryptionAvailable()) {
        return { token: safeStorage.decryptString(bytes), encrypted: true };
      }
    } catch (_) {}
    return { token: '', encrypted: false };
  }
  const getToken = () => tokenRecord().token;
  function getTokenStatus() {
    const { token, encrypted } = tokenRecord();
    const prefix = /^(?:gh[pousr]_|github_pat_)/.exec(token)?.[0] || '';
    const masked = token ? (token.length > prefix.length + 4 ? prefix + '…' + token.slice(-4) : '…') : '';
    return { hasToken: !!token, masked, encrypted };
  }
  function clearToken() {
    try { io.unlinkSync(tokenFile); } catch (err) {
      if (err.code !== 'ENOENT') throw new SyncError('无法清除 GitHub Token');
    }
    return getTokenStatus();
  }
  function setToken(input) {
    const token = typeof input === 'string' ? input.trim() : '';
    if (!token) return clearToken();
    if (!/^[A-Za-z0-9_]{1,512}$/.test(token)) throw new SyncError('GitHub Token 格式无效');
    try {
      const encrypted = !!safeStorage?.isEncryptionAvailable();
      const bytes = encrypted ? safeStorage.encryptString(token) : Buffer.from(token, 'utf8');
      store(tokenFile, { enc: encrypted ? 'safeStorage' : 'plain', data: bytes.toString('base64') });
    } catch (_) {
      throw new SyncError('无法保存 GitHub Token');
    }
    return getTokenStatus();
  }
  function getState() {
    try { return readJson(stateFile); } catch (_) { return null; }
  }
  function apiFor(cfg, token) {
    const repo = normalizeRepo(cfg.cloudRepo);
    if (!repo) throw new SyncError('请先到「QQ 设置 → QQ 增强」配置 GitHub 仓库');
    const branch = normalizeBranch(cfg.cloudBranch);
    const subPath = normalizeSubPath(cfg.cloudPath);
    const proxy = normalizeProxy(cfg.cloudProxy) || resolveEnvProxy(env, log);
    const prefix = '/repos/' + repo;
    const secrets = token ? [token, Buffer.from(token).toString('base64')] : [];
    function clean(value) {
      if (typeof value !== 'string') return '';
      let text = value.replace(/[\p{Cc}\p{Cf}]/gu, ' ');
      for (const secret of secrets) text = text.split(secret).join('[已脱敏]');
      return text.replace(/\b(?:github_pat_|gh[pousr]_)[a-z0-9_]+/gi, '[已脱敏]').replace(/\s+/g, ' ').trim().slice(0, 240);
    }
    return {
      repo, branch, subPath,
      async call(method, endpoint, data) {
        const headers = {
          Accept: 'application/vnd.github+json', 'User-Agent': 'qq-enhance-cloud-sync',
          'X-GitHub-Api-Version': '2022-11-28',
        };
        if (token) headers.Authorization = 'Bearer ' + token;
        const body = data === undefined ? undefined : JSON.stringify(data);
        if (body !== undefined) {
          headers['Content-Type'] = 'application/json';
          headers['Content-Length'] = Buffer.byteLength(body);
        }
        for (let attempt = 0; ; attempt++) {
          let res;
          try { res = await requestImpl({ method, path: prefix + endpoint, headers, body, proxy, timeout }); }
          catch (err) {
            if (err instanceof SyncError) throw err;
            throw new SyncError('连接 GitHub 失败，请检查网络或代理');
          }
          const { status } = res;
          const responseHeaders = res.headers || {};
          const succeeded = status >= 200 && status < 300;
          let parsed = res.body;
          if (typeof parsed === 'string' || Buffer.isBuffer(parsed)) {
            try { parsed = JSON.parse(parsed); } catch (_) {
              const message = String(parsed).trim();
              parsed = !succeeded && message.length <= 512 && !message.startsWith('<') ? { message } : null;
            }
          }
          if (succeeded) return parsed;
          const limited = rateLimited(status, responseHeaders, parsed);
          if (attempt < MAX_API_RETRIES && (limited || (status >= 500 && status < 600))) {
            const ms = retryDelay(responseHeaders, limited, attempt);
            if (ms <= 1800000) {
              await wait(ms);
              continue;
            }
          }
          const refUpdate = endpoint.startsWith('/git/refs');
          const error = githubError(status, responseHeaders, parsed, refUpdate);
          if (![401, 403, 404, 409, 429].includes(status) && error.message !== CONFLICT) {
            const location = clean(method + ' ' + prefix + endpoint);
            const reason = clean(parsed?.message);
            const errors = Array.isArray(parsed?.errors) ? parsed.errors.slice(0, 3).map(item =>
              clean(typeof item === 'string' ? item : [item?.resource, item?.field, item?.code, item?.message]
                .filter(value => typeof value === 'string').join(' '))).filter(Boolean) : [];
            const requestId = clean(responseHeaders['x-github-request-id']);
            try {
              log('GitHub ' + location + ' HTTP ' + status + (requestId ? '（请求 ID ' + requestId + '）' : '') +
                (reason ? '：' + reason : '') + (errors.length ? '；' + errors.join('；') : ''));
            } catch (_) {}
            const explanation = reason || errors[0];
            error.message += '（' + location + '）' + (explanation ? '：' + explanation : '');
          }
          throw error;
        }
      },
    };
  }

  const ref = branch => '/git/ref/heads/' + branch.split('/').map(encodeURIComponent).join('/');
  function hash(value) {
    if (!HASH.test(value)) throw new SyncError('GitHub 返回的 Git 对象标识无效');
    return value;
  }
  async function readBranch(api) {
    try {
      return { sha: hash((await api.call('GET', ref(api.branch)))?.object?.sha) };
    } catch (err) {
      if (err.status === 409) return { empty: true };
      if (err.status !== 404) throw err;
      try {
        const branches = await api.call('GET', '/branches?per_page=1');
        if (!Array.isArray(branches)) throw new SyncError('GitHub 返回的分支列表无效');
        return branches.length ? { missing: true } : { empty: true };
      } catch (branchErr) {
        if (branchErr.status === 409) return { empty: true };
        throw branchErr;
      }
    }
  }

  async function readTree(api, treeSha) {
    const url = '/git/trees/' + hash(treeSha);
    const tree = await api.call('GET', url + '?recursive=1');
    if (!tree?.truncated && Array.isArray(tree?.tree)) return tree.tree;
    if (!tree?.truncated) throw new SyncError('GitHub 返回的目录树无效');
    const all = [];
    const stack = [{ sha: treeSha, prefix: '' }];
    while (stack.length) {
      const { sha, prefix } = stack.pop();
      const part = await api.call('GET', '/git/trees/' + hash(sha));
      if (part?.truncated || !Array.isArray(part?.tree)) throw new SyncError('GitHub 单层目录树过大，无法完整同步');
      for (const entry of part.tree) {
        if (typeof entry.path !== 'string' || entry.path.includes('/')) throw new SyncError('GitHub 返回的目录树路径无效');
        const fullPath = prefix + entry.path;
        if (entry.type === 'tree') stack.push({ sha: entry.sha, prefix: fullPath + '/' });
        all.push({ ...entry, path: fullPath });
      }
    }
    return all;
  }

  function remoteFiles(entries, subPath) {
    const prefix = subPath ? subPath + '/' : '';
    const images = new Map();
    const seen = new Set();
    let meta;
    for (const entry of entries) {
      if (entry.type !== 'blob' || typeof entry.path !== 'string' || !entry.path.startsWith(prefix) ||
          (entry.mode && !['100644', '100755'].includes(entry.mode))) continue;
      const rel = entry.path.slice(prefix.length);
      if (rel === META) meta = { sha: hash(entry.sha) };
      else if (imageRelative(rel)) {
        const key = fileKey(rel);
        if (seen.has(key)) throw new SyncError('云端存在本地无法区分的表情路径');
        seen.add(key);
        images.set(rel, { sha: hash(entry.sha), mode: entry.mode || '100644' });
      }
    }
    return { prefix, images, meta };
  }
  const fileKey = rel => process.platform === 'win32' ? rel.toLowerCase() : rel;

  function verifyEdits(entries, jobs) {
    const paths = new Map(entries.map(entry => [entry.path, entry.type]));
    for (const { path: name } of entries) {
      if (typeof name !== 'string' || name.startsWith('/')) continue;
      for (let parent = path.posix.dirname(name); parent !== '.' && !paths.has(parent); parent = path.posix.dirname(parent)) {
        paths.set(parent, 'tree');
      }
    }
    for (const { entry, replacing } of jobs) {
      if (paths.has(entry.path) && !replacing) throw new SyncError('云端已有同名目录或非表情文件，请更换路径后重试');
      for (let parent = path.posix.dirname(entry.path); parent !== '.'; parent = path.posix.dirname(parent)) {
        if (paths.has(parent) && paths.get(parent) !== 'tree') {
          throw new SyncError('云端目标目录与现有文件重名，请更换路径后重试');
        }
      }
    }
  }

  async function blob(api, sha) {
    const result = await api.call('GET', '/git/blobs/' + hash(sha));
    if (result?.encoding !== 'base64' || typeof result.content !== 'string') throw new SyncError('GitHub 图片内容格式无效');
    const buffer = Buffer.from(result.content, 'base64');
    if (gitBlobSha(buffer) !== sha) throw new SyncError('GitHub 文件校验失败，请重试');
    return buffer;
  }

  function report(ctx, stage, current, total, message) {
    progress = { action: busy, stage, current, total, message };
    try { ctx.onProgress?.(progress); } catch (_) {}
  }

  async function run(action, cfg, ctx, execute) {
    if (busy) return { ok: false, error: '正在进行云端操作，请稍候' };
    busy = action;
    let result;
    let lastCommit;
    try {
      report(ctx, 'start', 0, 0, { test: '正在测试 GitHub 连接…', pull: '正在读取云端表情…', push: '正在比较本地和云端表情…' }[action]);
      const token = getToken();
      const api = apiFor(cfg, token);
      const value = await execute(api, token, sha => { lastCommit = sha; });
      result = { ok: true, ...value };
    } catch (err) {
      result = { ok: false, error: err instanceof SyncError ? err.message : '表情同步失败，请检查文件及目录权限' };
    } finally {
      try {
        const time = now().toISOString();
        result.time = time;
        const prior = getState();
        store(stateFile, {
          lastAction: action, lastTime: time, lastCommit: result.commitSha || lastCommit || prior?.lastCommit || '',
          summary: result.summary || '', error: result.error || '',
        });
      } catch (_) {
        try { log('无法写入云端同步状态'); } catch (_) {}
      } finally {
        busy = '';
        progress = null;
      }
      try { ctx.onProgress?.({ action, stage: 'done', message: result.error || result.summary, ok: result.ok }); } catch (_) {}
    }
    return result;
  }

  const testConnection = (cfg, ctx = {}) => run('test', cfg, ctx, async (api, token) => {
    const repo = await api.call('GET', '');
    const branch = await readBranch(api);
    const canPush = !!(token && repo.permissions?.push);
    const summary = (repo.private ? '私有仓库' : '公开仓库') + '连接成功，' +
      (branch.empty ? '云端仓库为空，可先保存到云端初始化' : branch.missing ? '找不到所配置的分支' : '分支可读取') +
      '；' + (canPush ? 'GitHub 报告账号具备推送权限' : '未检测到推送权限');
    return { exists: true, private: !!repo.private, canPush, branchExists: !!branch.sha, empty: !!branch.empty,
      commitSha: branch.sha, summary };
  });

  function resolveRoot(ctx) {
    if (!ctx.stickerRoot) throw new SyncError('未设置本地表情目录');
    return path.resolve(ctx.stickerRoot);
  }

  function ensureCurrent(ctx) {
    if (ctx.isCurrent && !ctx.isCurrent()) throw new SyncError('本地表情目录已更换，请重新同步');
  }

  const pullFromCloud = (cfg, ctx = {}) => run('pull', cfg, ctx, async api => {
    const root = resolveRoot(ctx);
    const head = await readBranch(api);
    if (!head.sha) throw githubError(head.empty ? 409 : 404, {}, null);
    const commit = await api.call('GET', '/git/commits/' + head.sha);
    const remote = remoteFiles(await readTree(api, commit?.tree?.sha), api.subPath);
    const meta = remote.meta && parseMeta(await blob(api, remote.meta.sha));
    const local = scanImages(io, root);
    const byKey = new Map([...local.keys()].map(rel => [fileKey(rel), rel]));
    const wanted = new Set();
    const jobs = [];
    const counts = { added: 0, updated: 0, skipped: 0, deleted: 0 };
    for (const [rel, entry] of remote.images) {
      const key = fileKey(rel);
      wanted.add(key);
      const existing = byKey.get(key);
      const target = existing || rel;
      const file = safePath(root, target, io);
      if (existing && gitBlobSha(await readFile(file)) === entry.sha) counts.skipped++;
      else jobs.push({ rel: target, entry, existing });
    }
    let complete = 0;
    await mapConcurrent(jobs, async ({ rel, entry, existing }) => {
      const buffer = await blob(api, entry.sha);
      ensureCurrent(ctx);
      const file = safePath(root, rel, io);
      io.mkdirSync(path.dirname(file), { recursive: true });
      writeAtomic(io, file, buffer);
      counts[existing ? 'updated' : 'added']++;
      report(ctx, 'download', ++complete, jobs.length, '正在下载表情 ' + complete + '/' + jobs.length);
    });
    ensureCurrent(ctx);
    if (cfg.cloudMirrorDelete === true) {
      const parents = new Set();
      for (const [rel, info] of local) {
        if (wanted.has(fileKey(rel))) continue;
        const file = safePath(root, rel, io);
        try {
          const current = io.lstatSync(file);
          if (!current.isFile() || current.ino !== info.ino || current.size !== info.size || current.mtimeMs !== info.mtimeMs) continue;
          io.unlinkSync(file);
        } catch (err) {
          if (err.code === 'ENOENT') continue;
          throw err;
        }
        counts.deleted++;
        for (let dir = path.dirname(file); inside(root, dir); dir = path.dirname(dir)) parents.add(dir);
      }
      for (const dir of [...parents].sort((a, b) => b.length - a.length)) {
        try { io.rmdirSync(dir); } catch (err) {
          if (!['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(err.code)) throw err;
        }
      }
    }
    let metaSynced = false;
    let tgPacksSynced = false;
    if (meta && (ctx.setMeta || (meta.tgPacks && ctx.setTgPacks))) {
      const latest = ctx.getMeta?.() || ctx;
      const prior = localMeta(root, latest, io);
      const mirror = cfg.cloudMirrorDelete === true;
      if (ctx.setMeta) {
        const rels = mirror ? meta.favs : [...new Set([...prior.favs, ...meta.favs])];
        const finalPaths = new Map([...scanImages(io, root).keys()].map(rel => [fileKey(rel), rel]));
        const favs = [...new Set(rels.map(rel => finalPaths.get(fileKey(rel))).filter(Boolean))]
          .map(rel => safePath(root, rel, io));
        const groupOrder = mirror ? meta.groupOrder : normalizeOrder([...meta.groupOrder, ...prior.groupOrder]);
        metaSynced = !same(favs, latest.favs || []) || !same(groupOrder, latest.groupOrder || []) ||
          (mirror && latest.orderPersisted === false);
        if (metaSynced) await ctx.setMeta({ favs, groupOrder });
      }
      if (meta.tgPacks && ctx.setTgPacks) {
        const localPacks = prior.tgPacks || [];
        const keys = new Set(localPacks.map(pack => pack.name.toLowerCase()));
        const packs = mirror ? meta.tgPacks : [...localPacks, ...meta.tgPacks.filter(pack => !keys.has(pack.name.toLowerCase()))];
        tgPacksSynced = !same(packs, localPacks);
        if (tgPacksSynced) {
          ensureCurrent(ctx);
          await ctx.setTgPacks(packs);
        }
      }
    }
    return { ...counts, metaSynced: metaSynced || tgPacksSynced, commitSha: head.sha,
      summary: summarize('已从云端拉取', counts) + (metaSynced ? '，已更新收藏和分组顺序' : '') +
        (tgPacksSynced ? '，已更新 Telegram 贴纸包清单' : '') };
  });

  function summarize(action, counts) {
    return action + '，新增 ' + counts.added + ' 张，更新 ' + counts.updated + ' 张，跳过 ' +
      counts.skipped + ' 张，删除 ' + counts.deleted + ' 张';
  }

  async function initialize(api, metaPath, metadata) {
    const endpoint = '/contents/' + metaPath.split('/').map(encodeURIComponent).join('/');
    const payload = { message: '初始化 QQ 增强表情库', content: metadata.toString('base64') };
    const repo = await api.call('GET', '');
    const defaultBranch = repo.default_branch;
    const prepared = await api.call('PUT', endpoint, { ...payload, branch: defaultBranch || api.branch });
    const sha = hash(prepared?.commit?.sha);
    if (defaultBranch && defaultBranch !== api.branch) {
      await api.call('POST', '/git/refs', { ref: 'refs/heads/' + api.branch, sha });
    }
    return { sha, tree: hash(prepared?.commit?.tree?.sha) };
  }

  const pushToCloud = (cfg, ctx = {}) => run('push', cfg, ctx, async (api, token, recordCommit) => {
    if (!token) throw new SyncError('保存到云端需要 GitHub Token，请先在设置中保存 Token');
    const root = resolveRoot(ctx);
    const local = scanImages(io, root);
    const metadata = localMeta(root, ctx.getMeta?.() || ctx, io);
    const encodeMeta = (value = metadata) => Buffer.from(JSON.stringify({ version: 1, ...value, updatedAt: now().toISOString() }, null, 2) + '\n');
    let freshMeta = encodeMeta();
    const metaPath = api.subPath ? api.subPath + '/' + META : META;
    let head = await readBranch(api);
    if (head.missing) throw githubError(404, {}, null);
    const initialized = !!head.empty;
    let tree = initialized ? null : (await api.call('GET', '/git/commits/' + head.sha))?.tree?.sha;
    const entries = initialized ? [] : await readTree(api, tree);
    const remote = remoteFiles(entries, api.subPath);
    const remoteByKey = new Map([...remote.images].map(([rel, entry]) => [fileKey(rel), { rel, ...entry }]));
    const localKeys = new Set();
    const edits = [];
    const jobs = [];
    const counts = { added: 0, updated: 0, skipped: 0, deleted: 0 };
    let oversized = 0;
    for (const [rel, info] of local) {
      const key = fileKey(rel);
      if (localKeys.has(key)) throw new SyncError('本地存在无法区分的表情路径');
      localKeys.add(key);
      const previous = remoteByKey.get(key);
      if (info.size > MAX_IMAGE_BYTES) { oversized++; counts.skipped++; continue; }
      const buffer = await readFile(safePath(root, rel, io));
      const sha = gitBlobSha(buffer);
      if (previous?.sha === sha) { counts.skipped++; continue; }
      jobs.push({ rel, sha, size: buffer.length, replacing: !!previous,
        entry: { path: remote.prefix + (previous?.rel || rel), mode: previous?.mode || '100644', type: 'blob', sha } });
      counts[previous ? 'updated' : 'added']++;
    }
    if (cfg.cloudMirrorDelete === true) {
      for (const rel of remote.images.keys()) {
        if (localKeys.has(fileKey(rel))) continue;
        edits.push({ path: remote.prefix + rel, mode: '100644', type: 'blob', sha: null });
        counts.deleted++;
      }
    }
    const batches = imageBatches(jobs);
    const initialMeta = { favs: [], groupOrder: [] };
    const deferMeta = initialized && batches.length > 1 && !same(metadata, initialMeta);
    let updateMeta = !remote.meta && (!initialized || deferMeta);
    if (remote.meta && remote.meta.sha !== gitBlobSha(freshMeta)) {
      try {
        const prior = parseMeta(await blob(api, remote.meta.sha));
        if (metadata.tgPacks === undefined && prior.tgPacks !== undefined) {
          metadata.tgPacks = prior.tgPacks;
          freshMeta = encodeMeta();
        }
        updateMeta = !same(metadata, prior);
      } catch (err) {
        if (err.message !== '云端表情元数据格式无效') throw err;
        updateMeta = true;
      }
    }
    let metaJob;
    if (updateMeta) {
      const sha = gitBlobSha(freshMeta);
      metaJob = { buffer: freshMeta, sha, replacing: !!remote.meta, entry: { path: metaPath, mode: '100644', type: 'blob', sha } };
    }
    verifyEdits(entries, metaJob ? [...jobs, metaJob] : jobs);
    ensureCurrent(ctx);
    if (initialized) {
      head = await initialize(api, metaPath, deferMeta ? encodeMeta(initialMeta) : freshMeta);
      tree = head.tree;
      recordCommit(head.sha);
    }
    const warning = oversized ? '；已跳过 ' + oversized + ' 张超过 50 MB 的图片' : '';
    if (!jobs.length && !edits.length && !metaJob) {
      return { ...counts, oversized, unchanged: !initialized, commitSha: head.sha,
        summary: (initialized ? '已初始化云端表情库' : '云端已是最新，无需保存') + warning };
    }
    let complete = 0;
    const total = jobs.length + Number(!!metaJob);
    let commitSha = head.sha;
    for (const [index, batch] of batches.entries()) {
      const final = index === batches.length - 1;
      const uploads = final && metaJob ? [...batch, metaJob] : batch;
      await mapConcurrent(uploads, async job => {
        ensureCurrent(ctx);
        const buffer = job.buffer || await readFile(safePath(root, job.rel, io));
        if (gitBlobSha(buffer) !== job.sha) throw new SyncError('同步期间本地图片已更改，请重新保存到云端');
        const result = await api.call('POST', '/git/blobs', { content: buffer.toString('base64'), encoding: 'base64' });
        if (result?.sha !== job.sha) throw new SyncError('GitHub 上传校验失败，请重试');
        report(ctx, 'upload', ++complete, total, '正在上传文件 ' + complete + '/' + total);
      });
      ensureCurrent(ctx);
      const changes = uploads.map(job => job.entry);
      const createdTree = await api.call('POST', '/git/trees', { base_tree: hash(tree), tree: final ? [...edits, ...changes] : changes });
      tree = hash(createdTree?.sha);
      const commit = await api.call('POST', '/git/commits', {
        message: '同步 QQ 增强本地表情', tree, parents: [commitSha],
      });
      const nextSha = hash(commit?.sha);
      ensureCurrent(ctx);
      await api.call('PATCH', ref(api.branch).replace('/git/ref/', '/git/refs/'), { sha: nextSha, force: false });
      commitSha = nextSha;
      recordCommit(commitSha);
      if (batches.length > 1) report(ctx, 'commit', index + 1, batches.length, '已保存批次 ' + (index + 1) + '/' + batches.length);
    }
    return { ...counts, oversized, commitSha, commits: batches.length, summary: summarize('已保存到云端', counts) + warning };
  });

  return { getToken, hasToken: () => !!getToken(), setToken, clearToken, getTokenStatus, getState,
    isBusy: () => !!busy, getProgress: () => progress, testConnection, pullFromCloud, pushToCloud };
}

module.exports = { createCloudSync, createTransport, normalizeRepo, normalizeSubPath, normalizeProxy, normalizeBranch,
  normalizeOrder, resolveEnvProxy, safePath, inside, gitBlobSha, writeAtomic, validSegment, IMG_EXT, MAX_DEPTH, MAX_IMAGE_BYTES };
