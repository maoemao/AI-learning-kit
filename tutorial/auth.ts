import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';

const COOKIE_NAME = 'tony_sso';
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
const MAX_BODY_BYTES = 2 * 1024 * 1024; // 2MB for progress JSON

const authUser = (process.env.SSO_USER || process.env.AUTH_USER || 'tony').trim();
const authPass = process.env.SSO_PASS || process.env.AUTH_PASS || 'ai50';
const authSecret = process.env.SSO_SECRET || process.env.AUTH_SECRET || createHash('sha256').update(`ai50:${authUser}:${authPass}`).digest('hex');
const cookieDomain = (process.env.SSO_COOKIE_DOMAIN || process.env.AUTH_COOKIE_DOMAIN || '').trim();

if (!process.env.SSO_PASS && !process.env.AUTH_PASS) {
  console.warn('[auth] 未配置 SSO_PASS/AUTH_PASS，当前使用默认密码 ai50；上线前请在共享环境变量或 .env.local 中设置。');
}

const dataDir = new URL('../agent_learning/data/', import.meta.url);
mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(fileURLToPath(new URL('progress.sqlite', dataDir)));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS user_progress (
    username TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    updated TEXT NOT NULL
  );
`);

export type ProgressData = {
  version: 1;
  done: Record<string, boolean>;
  notes: Record<string, string>;
  quiz: Record<string, string>;
  updated?: string;
};

const emptyProgress = (): ProgressData => ({ version: 1, done: {}, notes: {}, quiz: {} });

function safeEqual(a: string, b: string) {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

function sign(payload: string) {
  return createHmac('sha256', authSecret).update(payload).digest('base64url');
}

function createToken(username: string) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  const payload = Buffer.from(JSON.stringify({ u: username, exp })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!safeEqual(sign(payload), sig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { u?: string; exp?: number };
    if (typeof parsed.u !== 'string' || typeof parsed.exp !== 'number') return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed.u;
  } catch {
    return null;
  }
}

function parseCookies(header?: string) {
  const map = new Map<string, string>();
  if (!header) return map;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    map.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim());
  }
  return map;
}

export function getAuthUser(req: IncomingMessage): string | null {
  const token = parseCookies(req.headers.cookie).get(COOKIE_NAME);
  return token ? verifyToken(token) : null;
}

export function isSameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function isHttps(req: IncomingMessage): boolean {
  return req.headers['x-forwarded-proto'] === 'https' || req.headers.origin?.startsWith('https://') === true;
}

function cookieAttrs(req: IncomingMessage, maxAge: number) {
  const secure = isHttps(req) ? '; Secure' : '';
  const domain = cookieDomain && !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '') ? `; Domain=${cookieDomain}` : '';
  return `HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${domain}${secure}`;
}

function sendJson(res: ServerResponse, status: number, body: unknown, extraHeaders: Record<string, string> = {}) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(JSON.stringify(body));
}

async function readJsonBody(req: IncomingMessage, maxBytes = 8192): Promise<unknown> {
  let bytes = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > maxBytes) throw Object.assign(new Error('请求体过大'), { status: 413 });
    chunks.push(chunk as Buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('JSON 格式错误'), { status: 400 });
  }
}

// 简单内存限流：同一 IP 1 分钟内最多 10 次失败尝试
const attempts = new Map<string, { count: number; resetAt: number }>();
function clientIp(req: IncomingMessage) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}
function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt <= now) return true;
  return entry.count < 10;
}
function recordFailure(ip: string) {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt <= now) attempts.set(ip, { count: 1, resetAt: now + 60_000 });
  else entry.count++;
}

function readProgress(username: string): ProgressData {
  const row = db.prepare('SELECT data FROM user_progress WHERE username = ?').get(username) as { data: string } | undefined;
  if (!row) return emptyProgress();
  try {
    const parsed = JSON.parse(row.data) as ProgressData;
    if (parsed.version === 1 && parsed.done && parsed.notes && parsed.quiz) return parsed;
  } catch { /* fall through */ }
  return emptyProgress();
}

function saveProgress(username: string, data: ProgressData) {
  const updated = new Date().toISOString();
  const normalized: ProgressData = {
    version: 1,
    done: data.done ?? {},
    notes: data.notes ?? {},
    quiz: data.quiz ?? {},
    updated,
  };
  db.prepare(
    'INSERT INTO user_progress(username, data, updated) VALUES(?, ?, ?) ON CONFLICT(username) DO UPDATE SET data = excluded.data, updated = excluded.updated'
  ).run(username, JSON.stringify(normalized), updated);
  return normalized;
}

export async function handleAuthAndProgress(req: IncomingMessage, res: ServerResponse, path: string): Promise<boolean> {
  if (req.method === 'GET' && path === '/api/auth/me') {
    const user = getAuthUser(req);
    sendJson(res, 200, { authenticated: Boolean(user), username: user });
    return true;
  }

  if (req.method === 'POST' && path === '/api/auth/login') {
    if (!isSameOrigin(req)) { sendJson(res, 403, { error: '非法来源请求。' }); return true; }
    const ip = clientIp(req);
    if (!checkRateLimit(ip)) { sendJson(res, 429, { error: '登录尝试过于频繁，请 1 分钟后再试。' }); return true; }
    try {
      const body = (await readJsonBody(req, 4096)) as { username?: unknown; password?: unknown };
      const username = typeof body?.username === 'string' ? body.username.trim() : '';
      const password = typeof body?.password === 'string' ? body.password : '';
      if (!safeEqual(username, authUser) || !safeEqual(password, authPass)) {
        recordFailure(ip);
        sendJson(res, 401, { error: '账号或密码错误。' });
        return true;
      }
      attempts.delete(ip);
      const token = createToken(authUser);
      sendJson(
        res,
        200,
        { authenticated: true, username: authUser },
        { 'Set-Cookie': `${COOKIE_NAME}=${token}; ${cookieAttrs(req, SESSION_MAX_AGE)}` }
      );
    } catch (e) {
      const err = e as { status?: number; message?: string };
      sendJson(res, err.status || 400, { error: err.message || '登录请求无效。' });
    }
    return true;
  }

  if (req.method === 'POST' && path === '/api/auth/logout') {
    if (!isSameOrigin(req)) { sendJson(res, 403, { error: '非法来源请求。' }); return true; }
    sendJson(
      res,
      200,
      { authenticated: false, username: null },
      { 'Set-Cookie': `${COOKIE_NAME}=; ${cookieAttrs(req, 0)}` }
    );
    return true;
  }

  if (req.method === 'GET' && path === '/api/progress') {
    const user = getAuthUser(req);
    if (!user) { sendJson(res, 401, { error: '请先登录后读取学习进度。' }); return true; }
    sendJson(res, 200, readProgress(user));
    return true;
  }

  if (req.method === 'PUT' && path === '/api/progress') {
    if (!isSameOrigin(req)) { sendJson(res, 403, { error: '非法来源请求。' }); return true; }
    const user = getAuthUser(req);
    if (!user) { sendJson(res, 401, { error: '游客仅支持浏览，登录后才可保存进度。' }); return true; }
    try {
      const body = (await readJsonBody(req, MAX_BODY_BYTES)) as Partial<ProgressData>;
      if (body?.version !== 1 || typeof body.done !== 'object' || typeof body.notes !== 'object' || typeof body.quiz !== 'object') {
        sendJson(res, 400, { error: '进度数据格式无效。' });
        return true;
      }
      const saved = saveProgress(user, body as ProgressData);
      sendJson(res, 200, saved);
    } catch (e) {
      const err = e as { status?: number; message?: string };
      sendJson(res, err.status || 400, { error: err.message || '保存进度失败。' });
    }
    return true;
  }

  return false;
}
