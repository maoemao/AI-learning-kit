import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { execFile } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { handleLabRequest } from '../agent_learning/server.ts';
import { noteDocument, renderNote } from './lesson-notes.mjs';
import { getAuthUser, handleAuthAndProgress, isSameOrigin } from './auth.ts';

const labDir = new URL('../agent_learning/', import.meta.url);
const kitDir = new URL('../', import.meta.url);
const handbookPath = new URL('AI应用开发深入学习-50期离线手册.html', kitDir);
const embedded = readFileSync(handbookPath, 'utf8').match(/<script\b[^>]*\bid="bookData"[^>]*>([\s\S]*?)<\/script>/);
if (!embedded) throw Error('离线手册缺少 bookData 课程数据');
type Step = { command: string };
type Lesson = { n: number; command?: string; steps?: Step[]; architectureLab?: { steps: Step[] } };
const { lessons, stages, refs, practiceCases, sources } = JSON.parse(embedded[1]) as {
  lessons: Lesson[]; stages: unknown[]; refs: object; practiceCases: (Step & { lesson: number })[]; sources: Record<string, string>;
};

// 课程里的命令先编成固定的参数表。浏览器只选择“第几课、第几个练习”，子进程直接启动 Node。
const scripts = new Map(Object.entries({
  specs: 'src/specs.ts', eval: 'eval/run.ts', 'eval:broken': 'eval/run.ts',
  'lab:search': 'labs/search.ts', 'lab:trace': 'labs/trace.ts', 'lab:mcp': 'labs/mcp-client.ts',
  'lab:retry': 'labs/retry.ts', 'lab:backpack': 'labs/backpack.ts',
  'lab:memory': 'labs/memory-source.ts',
}));
const tests = readdirSync(new URL('tests/', labDir)).filter(f => f.endsWith('.test.ts')).sort().map(f => 'tests/' + f);
function argumentsFor(command: string) {
  if (command === 'npm test') return ['--test', '--test-reporter=spec', ...tests];
  const test = command.match(/^node --test --test-name-pattern="([^"]+)" tests\/runtime\.test\.ts$/);
  if (test) return ['--test', '--test-reporter=spec', '--test-name-pattern=' + test[1], 'tests/runtime.test.ts'];
  const run = command.match(/^npm run ([\w:-]+)(?: -- (.+))?$/);
  const script = run && scripts.get(run[1]);
  if (!script || !run) return null;
  const args = run[2]?.split(/\s+/) ?? [];
  if (run[1] === 'eval:broken') args.unshift('--ignore-memory');
  return [script, ...args];
}
const commands = new Map(lessons.map(lesson => {
  const items = [lesson, ...(lesson.steps ?? []), ...(lesson.architectureLab?.steps ?? []),
    ...practiceCases.filter(item => item.lesson === lesson.n)];
  return [lesson.n, [...new Set(items.flatMap(item => item.command?.split('\n') ?? []))]];
}));
const compiled = new Map([...commands].map(([n, rows]) => [n, rows.map(argumentsFor)]));
const courseData = JSON.stringify({ lessons, stages, refs, practiceCases, sources, commands: Object.fromEntries(commands) });

const exec = promisify(execFile);
let running = 0;
function send(res: ServerResponse, status: number, type: string, value: string | Buffer) {
  res.writeHead(status, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
  res.end(value);
}
function json(res: ServerResponse, status: number, value: unknown) {
  send(res, status, 'application/json', JSON.stringify(value));
}
async function exercise(req: IncomingMessage, res: ServerResponse, n: number, i: number) {
  if (!isSameOrigin(req)) return json(res, 403, { error: '请从当前教程页面发起练习。' });
  if (!getAuthUser(req)) return json(res, 401, { error: '游客仅支持浏览，请先登录后再运行练习。' });
  if (req.headers['content-type'] !== 'application/json') return json(res, 415, { error: '需要 JSON 请求。' });
  const args = compiled.get(n)?.[i];
  if (!args) return json(res, 404, { error: '本课没有这项终端练习。' });
  if (running >= 3) return json(res, 429, { error: '已有三个练习运行中，稍后再试。' });
  running++;
  try {
    const result = await exec(process.execPath, args, { cwd: fileURLToPath(labDir), timeout: 135000, maxBuffer: 1024 * 1024 });
    json(res, 200, { code: 0, output: result.stdout + result.stderr });
  } catch (error) {
    const e = error as { code?: number | string; killed?: boolean; stdout?: string; stderr?: string };
    json(res, 200, { code: typeof e.code === 'number' ? e.code : null,
      output: [e.stdout, e.stderr, e.killed ? '运行超过时限，已停止。' : ''].filter(Boolean).join('\n') || '启动练习失败。' });
  } finally { running--; }
}

const pages = new Map([['/', ['index.html','text/html']], ['/tutorial.css', ['tutorial.css','text/css']], ['/note.css', ['note.css','text/css']], ['/tutorial.js', ['tutorial.js','text/javascript']]]);
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const path = url.pathname;
    if (await handleAuthAndProgress(req, res, path)) return;
    const run = /^\/api\/lessons\/(\d+)\/exercises\/(\d+)$/.exec(path);
    if (req.method === 'POST' && run) return await exercise(req, res, Number(run[1]), Number(run[2]));
    if (req.method === 'POST' && path === '/api/turn' && !getAuthUser(req)) {
      return json(res, 401, { error: '游客仅支持浏览，请先登录后再在练习室提问。' });
    }
    if (req.method === 'GET' && path === '/api/session' && !getAuthUser(req)) {
      return json(res, 200, { mode: process.env.MODEL_MODE ?? 'demo', memory: null, authenticated: false });
    }
    if (req.method === 'GET') {
      if (path === '/api/courses') return send(res, 200, 'application/json', courseData);
      if (path === '/handbook') return send(res, 200, 'text/html', readFileSync(handbookPath));
      const asset = pages.get(path);
      if (asset) return send(res, 200, asset[1], readFileSync(new URL(asset[0], import.meta.url)));
      // 以前保存的笔记书签也能找到迁入本课的实验。
      const retiredNote = /^\/archive\/element-plus-lab\/docs\/(?:learning-notes|lesson-(0[1-9]|[1-4]\d|50)-notes|lesson-(08)-experiment)\.md$/.exec(path);
      if (retiredNote) {
        const lesson = Number(retiredNote[1] ?? retiredNote[2]);
        res.writeHead(301, { Location: lesson ? '/#lesson/' + lesson + '/notes' : '/notes/learning-notes.md' });
        return res.end();
      }
      if (/^\/notes\/(?:learning-notes|lesson-(?:0[1-9]|[1-4]\d|50)-notes)\.md$/.test(path)) {
        const markdown = readFileSync(new URL(path.slice(1), kitDir), 'utf8');
        if (url.searchParams.has('inline')) return send(res, 200, 'text/html', renderNote(markdown, { embedded: true }));
        if (req.headers.accept?.includes('text/html')) return send(res, 200, 'text/html', noteDocument(markdown));
        return send(res, 200, 'text/plain', markdown);
      }
      if (path === '/reports/' + encodeURIComponent('验证报告.json'))
        return send(res, 200, 'application/json', readFileSync(new URL('reports/验证报告.json', kitDir)));
      if (path === '/lab') { res.writeHead(302, { Location: '/lab/' }); return res.end(); }
      if (path === '/lab/') req.url = '/';
    }
    await handleLabRequest(req, res);
  } catch { json(res, 500, { error: '本机服务暂时无法完成请求。' }); }
});
const port = Number(process.env.TUTORIAL_PORT || 4320);
server.on('error', (error: NodeJS.ErrnoException) => {
  console.error(error.code === 'EADDRINUSE' ? '教程端口已被占用。可用 TUTORIAL_PORT=4321 npm start 换一个端口。' : error.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  const address = server.address();
  if (address && typeof address === 'object') console.log('教程网站  http://127.0.0.1:' + address.port + '/');
});
