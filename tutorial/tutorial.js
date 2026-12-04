const $ = id => document.getElementById(id);
const phases = [['read','理解原理'], ['practice','动手练习'], ['review','自测验收']];
const progressKey = 'ai-handbook-50:v1';
const positionKey = 'ai-50-tutorial:position';
const pad = n => String(n).padStart(2, '0');
const route = (n, part) => '#lesson/' + n + '/' + part;
let data, lesson, phase;
let saved = { version:1, done:{}, notes:{}, quiz:{} };
let auth = { authenticated:false, username:null };
let syncTimer = null;
const executions = new Map();

function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function link(text, href, cls) {
  const node = el('a', text, cls);
  node.href = href;
  return node;
}
function resource(text, href) {
  const node = link(text, href);
  node.target = '_blank'; node.rel = 'noopener';
  return node;
}
function button(text, action, cls) {
  const node = el('button', text, cls);
  node.type = 'button'; node.addEventListener('click', action);
  return node;
}
function storageWarning(msg) {
  $('storage-warning').hidden = false;
  $('storage-warning').textContent = msg || '浏览器无法读取或保存进度，当前页面仍可学习。';
}
function emptySaved() {
  return { version:1, done:{}, notes:{}, quiz:{} };
}
function hasAnyProgress(state) {
  return Object.values(state.done || {}).some(Boolean)
    || Object.values(state.notes || {}).some(v => String(v || '').trim())
    || Object.values(state.quiz || {}).some(v => String(v || '').trim());
}
function readLocalProgress() {
  try {
    const raw = localStorage.getItem(progressKey);
    if (!raw) return emptySaved();
    const state = JSON.parse(raw);
    if (state.version !== 1 || !state.done || !state.notes || !state.quiz) throw Error();
    return state;
  } catch { return emptySaved(); }
}
async function pushProgressToServer() {
  if (!auth.authenticated) return;
  try {
    const res = await fetch('/api/progress', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(saved),
    });
    if (res.status === 401) {
      auth = { authenticated:false, username:null };
      updateAuthUI();
      openLogin('登录状态已过期，请重新登录以保存进度。');
    } else if (!res.ok) {
      storageWarning('云端进度保存失败，请检查网络连接。');
    } else {
      $('storage-warning').hidden = true;
    }
  } catch {
    storageWarning('云端进度保存失败，请检查网络连接。');
  }
}
async function loadProgress() {
  if (!auth.authenticated) {
    saved = emptySaved();
    return;
  }
  try {
    const res = await fetch('/api/progress');
    if (res.ok) {
      const remote = await res.json();
      const local = readLocalProgress();
      if (!hasAnyProgress(remote) && hasAnyProgress(local)) {
        saved = local;
        await pushProgressToServer();
      } else {
        saved = remote;
        try { localStorage.setItem(progressKey, JSON.stringify(saved)); } catch {}
      }
      return;
    }
  } catch {}
  saved = readLocalProgress();
}
function write(kind, n, value, immediate = false) {
  if (!auth.authenticated) {
    openLogin('游客模式仅支持浏览，请登录后答题并保存进度。');
    return;
  }
  saved[kind][n] = value;
  saved.updated = new Date().toISOString();
  try { localStorage.setItem(progressKey, JSON.stringify(saved)); } catch {}
  clearTimeout(syncTimer);
  if (immediate) pushProgressToServer();
  else syncTimer = setTimeout(pushProgressToServer, 400);
}
function updateAuthUI() {
  const userEl = $('auth-user');
  const btn = $('auth-btn');
  if (auth.authenticated) {
    userEl.textContent = auth.username;
    userEl.hidden = false;
    btn.textContent = '退出';
  } else {
    userEl.hidden = true;
    btn.textContent = '登录';
  }
}
function openLogin(hintText) {
  const dialog = $('login-dialog');
  $('login-hint').textContent = hintText || '登录后可运行终端练习、使用练习室，并在云端保存答题与学习进度。';
  $('login-error').hidden = true;
  $('login-password').value = '';
  if (!dialog.open) dialog.showModal();
  ($('login-username').value ? $('login-password') : $('login-username')).focus();
}
async function checkAuth() {
  try {
    const res = await fetch('/api/auth/me');
    if (res.ok) auth = await res.json();
  } catch {}
  updateAuthUI();
}
function currentPosition() {
  const match = /^#lesson\/(\d+)\/(read|practice|review|notes)$/.exec(location.hash);
  if (match) {
    const selected = data.lessons.find(l => l.n === Number(match[1]));
    if (selected) return [selected, match[2] === 'notes' ? 'read' : match[2]];
  }
  return [data.lessons[0], 'read'];
}
function progress() {
  const count = data.lessons.filter(l => saved.done[l.n] === true).length;
  $('progress').value = count;
  $('progress-count').textContent = count + ' / ' + data.lessons.length;
  for (const a of $('course-menu').querySelectorAll('a')) {
    const done = saved.done[a.dataset.n] === true;
    a.querySelector('.tick').hidden = !done;
  }
}
function buildMenu() {
  const menu = $('course-menu');
  for (const [from,to,title] of data.stages) {
    const spine = el('span', pad(from), 'spine');
    spine.dataset.from = from;
    $('shelf').append(spine);
    const group = el('details', undefined, 'stage');
    const summary = el('summary');
    summary.append(el('span', pad(from) + ' – ' + pad(to) + ' 课', 'range'), document.createTextNode(title));
    group.append(summary);
    for (const l of data.lessons.filter(l => l.n >= from && l.n <= to)) {
      const a = link('', route(l.n, 'read'));
      const tick = el('span', '✓', 'tick');
      tick.setAttribute('aria-label','已完成');
      a.dataset.n = l.n; a.title = l.title;
      a.append(el('span',pad(l.n),'number'), el('span',l.title.split('：')[0]), tick);
      group.append(a);
    }
    menu.append(group);
  }
}
function labURL(n, question = '') {
  const params = new URLSearchParams({ lesson:String(n) });
  if (question) params.set('question', question);
  return '/lab/#' + params;
}
function suggestedQuestion(l) {
  const cmds = data.commands[l.n];
  const ask = cmds.find(q => q.startsWith('npm run lab:ask'));
  if (ask) return ask.split('"')[1];
  const field = cmds.map(q => q.match(/^npm run specs -- (.+)$/)?.[1]).find(Boolean);
  if (field) return 'iPhone 17 的' + field + '是什么？';
  if (l.n === 45 || l.n === 46) return '用银行卡买一部苹果手机，预算 20000 元。';
  if ([18,34,43].includes(l.n)) return '以后只看支付宝';
  if (cmds.some(q => /lab:(mcp|search)|npm run specs/.test(q))) return 'iPhone 17 用什么芯片？';
  return '我的全部钱包有多少钱？';
}
function resources(l) {
  const row = el('div',undefined,'lesson-sources');
  const files = new Set([...l.files, ...(l.architectureLab?.files ?? [])]);
  for (const name of files) {
    const panel = el('details',undefined,'source-preview');
    panel.dataset.source = name;
    const pre = el('pre');
    pre.tabIndex = 0;
    pre.setAttribute('aria-label',name + ' 源码');
    pre.append(el('code',data.sources[name]));
    const copy = button('复制完整文件',async () => {
      try { await navigator.clipboard.writeText(data.sources[name]); copy.textContent='已复制'; }
      catch { copy.textContent='请选中下方源码复制'; }
    });
    panel.append(el('summary',name),copy,pre);
    row.append(panel);
  }
  return row;
}
function studyNote(n) {
  const panel = el('details', undefined, 'study-note');
  const title = el('summary', '本课学习笔记');
  const body = el('div', undefined, 'note-body');
  const close = button('收起笔记', () => { panel.open = false; title.focus(); }, 'note-close');
  panel.append(title, body, close);
  let loaded = false, loading = false;
  panel.addEventListener('toggle', async () => {
    if (!panel.open) {
      if (location.hash === route(n,'notes')) history.replaceState(null,'',route(n,'read'));
      return;
    }
    if (loaded || loading) return;
    loading = true;
    body.textContent = '正在读取笔记…';
    try {
      const res = await fetch('/notes/lesson-' + pad(n) + '-notes.md?inline');
      if (!res.ok) throw Error();
      body.innerHTML = await res.text();
      loaded = true;
    } catch { body.textContent = '笔记读取失败，请收起后再展开重试。'; }
    finally { loading = false; }
  });
  body.addEventListener('click', event => {
    const link = event.target.closest('a[data-note-source]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const file = [...$('pane').querySelectorAll('.source-preview')].find(item => item.dataset.source === link.dataset.noteSource);
    if (file) { event.preventDefault(); file.open = true; file.querySelector('summary').focus(); }
  });
  return panel;
}
function read(l, pane) {
  l.theory.split('\n').filter(Boolean).forEach((paragraph,i) => pane.append(el('p',paragraph,i === 0 ? 'analogy' : '')));
  const flow = el('ol',undefined,'flow');
  for (const item of l.flow) { const node=el('li'); node.append(el('span',item)); flow.append(node); }
  pane.append(el('h3','思路拆解'),flow,el('h3','对照源码'),resources(l));
  const refs = el('div',undefined,'resources');
  const [name,url] = data.refs[l.source];
  refs.append(resource(name,url));
  for (const [name,url] of l.reading ?? []) refs.append(resource(name,url));
  pane.append(studyNote(l.n),el('h3','继续阅读'),refs);
}

function commandBox(l, line) {
  const box = el('div', undefined,'command-box');
  const ask = /^npm run lab:ask -- "(.+)"$/.exec(line);
  const starts = /^(MODEL_MODE=demo )?npm run dev$/.test(line);
  // 在终端重做 lab:ask 时，把请求送回教程正在使用的端口。
  const copyText = ask ? 'PORT=' + location.port + ' ' + line : line;
  box.append(el('code',copyText,'command'));
  const actions = el('div',undefined,'buttons');
  const status = el('span','','status');
  status.setAttribute('role','status');
  const output = el('pre',undefined,'command-result');
  output.hidden = true;
  if (ask || starts) {
    actions.append(link('打开网页练习',labURL(l.n, ask?.[1] ?? suggestedQuestion(l)), 'action primary'));
  } else {
    const id = data.commands[l.n].indexOf(line);
    const key = l.n + '/' + id;
    function paint() {
      const run = executions.get(key);
      runButton.disabled = !!run?.busy;
      runButton.textContent = run?.busy ? '正在运行…' : run ? '再运行一次' : '运行本条练习';
      status.textContent = run?.status ?? '';
      output.hidden = !run?.output;
      output.textContent = run?.output ?? '';
    }
    const runButton = button('运行本条练习', async () => {
      if (!auth.authenticated) {
        openLogin('游客仅支持浏览，请先登录后再运行终端练习。');
        return;
      }
      if (executions.get(key)?.busy) return;
      executions.set(key,{ busy:true, status:'正在 agent_learning 中执行…' });
      refresh();
      try {
        const res = await fetch('/api/lessons/' + l.n + '/exercises/' + id, { method:'POST', headers:{'Content-Type':'application/json'}, body:'{}' });
        const result = await res.json();
        if (res.status === 401) {
          auth = { authenticated:false, username:null };
          updateAuthUI();
          executions.delete(key);
          refresh();
          openLogin(result.error || '请先登录后再运行练习。');
          return;
        }
        if (!res.ok) throw Error(result.error || '练习未能启动');
        const expected = (line.includes('eval:broken') && result.output.includes('6/7 个场景通过'))
          || (line.includes('lab:mcp -- iphone-99') && result.output.includes('参数无效'))
          || (line.includes('lab:backpack -- 280 ') && result.output.includes('停止回答'));
        const status = result.code === 0 ? '已完成 · 退出码 0'
          : expected && result.code === 1 ? '已复现本题的失败情形 · 退出码 1' : '运行结束 · ' + (result.code === null ? '进程已停止' : '退出码 ' + result.code);
        executions.set(key,{ status, output:result.output });
      } catch (e) { executions.set(key,{ status:'运行失败', output:e.message }); }
      refresh();
    }, 'primary');
    // 同一条命令有时同时出现在本课作业和对照案例中，两个按钮显示同一次运行。
    function refresh() {
      for (const item of document.querySelectorAll('[data-exercise]')) {
        if (item.dataset.exercise === key) item.dispatchEvent(new Event('result'));
      }
    }
    box.dataset.exercise = key;
    box.addEventListener('result',paint);
    actions.append(runButton); paint();
  }
  actions.append(button('复制命令',async () => {
    try { await navigator.clipboard.writeText(copyText); status.textContent='命令已复制'; }
    catch { status.textContent='可选中上方命令手动复制。'; }
  }),status);
  box.append(actions,output);
  return box;
}
function commandGroup(l, parent, command) {
  for (const line of command.split('\n').filter(Boolean)) parent.append(commandBox(l,line));
}
function showSteps(l, parent, steps) {
  for (const step of steps) {
    parent.append(el('h4',step.title),el('p',step.explanation));
    commandGroup(l,parent,step.command);
  }
}
function practice(l,pane) {
  pane.append(el('p','可以直接运行本课命令看输出，也可以复制到 agent_learning 目录的终端重做。','hint intro-line'));
  if (data.commands[l.n].some(q => q.endsWith('npm run dev'))) {
    pane.append(el('p','教程已启动配套助手。遇到启动网页的命令，点击「打开网页练习」即可，页面顶部会显示当前模型模式。','analogy'));
  }
  if (l.architectureLab) {
    const a = l.architectureLab;
    const block = el('section',undefined,'lab-section');
    block.append(el('h3',a.title),el('h4','先猜结果'),el('p',a.guess));
    showSteps(l,block,a.steps);
    block.append(el('h4','记录与验收'),el('p',a.check),resource('参考项目对应章节',a.url));
    pane.append(block);
  }
  const standard = el('section',undefined,'lab-section');
  standard.append(el('h3',l.steps ? '先猜结果' : '本课作业'),el('p',l.task.replace(/^先猜结果。/,'')));
  if (l.steps) showSteps(l,standard,l.steps);
  else {
    standard.append(el('p',l.commandExplanation));
    commandGroup(l,standard,l.command);
  }
  pane.append(standard);
  for (const p of data.practiceCases.filter(p => p.lesson === l.n)) {
    const section = el('section',undefined,'lab-section');
    section.append(el('h3',p.title),el('p',p.question),el('p',p.steps));
    commandGroup(l,section,p.command);
    section.append(el('p',p.check)); pane.append(section);
  }
}
function field(l,kind,title) {
  const label = el('label',title);
  const input = el('textarea');
  input.id = 'field-' + kind;
  label.htmlFor=input.id; input.maxLength=100000;
  input.value=saved[kind][l.n] ?? '';
  if (!auth.authenticated) {
    input.disabled = true;
    input.placeholder = '登录后可在此填写并保存…';
  }
  input.addEventListener('input',()=>write(kind,l.n,input.value));
  return [label,input];
}
function review(l,pane) {
  if (!auth.authenticated) {
    const banner = el('div', undefined, 'guest-banner');
    banner.append(
      el('span', '当前为游客浏览模式：仅可阅读题目与参考答案，登录后才可答题并云端保存进度。'),
      button('立即登录', () => openLogin(), 'primary')
    );
    pane.append(banner);
  }
  pane.append(el('h3','验收标准'),el('p',l.accept,'analogy'),el('h3','常见误区'),el('p',l.pitfall),el('h3','课后自测'));
  pane.append(...field(l,'quiz',l.quiz));
  const answer=el('details',undefined,'answer');
  answer.append(el('summary','展开参考答案'),el('p',l.answer)); pane.append(answer);
  pane.append(...field(l,'notes','我的实验记录'),el('p', auth.authenticated ? '测验和记录自动保存到云端账号。' : '登录后自动云端保存测验与实验记录。','hint'));
  const label=el('label');
  const check=el('input'); check.type='checkbox'; check.checked=saved.done[l.n] === true;
  check.id='done';
  if (!auth.authenticated) check.disabled = true;
  check.onchange=()=>{write('done',l.n,check.checked,true);progress();pager();};
  label.append(check,document.createTextNode(' 已完成本课')); pane.append(label);
}
function pager() {
  const bar=$('pager'), n=lesson.n, i=phases.findIndex(([id])=>id===phase);
  bar.replaceChildren();
  if (i > 0) bar.append(link('上一步',route(n,phases[i-1][0]),'action'));
  else if (n>1) bar.append(link('上一课',route(n-1,'review'),'action'));
  if (i<2) bar.append(link('下一步 · '+phases[i+1][1],route(n,phases[i+1][0]),'action primary next'));
  else if (n<data.lessons.length) {
    if (!auth.authenticated) {
      bar.append(link('浏览下一课', route(n+1,'read'), 'action primary next'));
    } else {
      const next=button(saved.done[n] ? '进入下一课' : '完成并进入下一课',()=>{
        write('done',n,true,true); location.hash=route(n+1,'read');
      },'primary next');
      bar.append(next);
    }
  } else if (!auth.authenticated) {
    bar.append(button('登录后记录完课进度', () => openLogin(), 'primary next'));
  } else if (!saved.done[n]) bar.append(button('完成第 50 课',()=>{write('done',n,true,true);render();},'primary next'));
  else bar.append(el('span','已完成第 50 课 · 共学完 '+data.lessons.filter(l=>saved.done[l.n]).length+' 课','status next'));
}
function render() {
  [lesson,phase]=currentPosition();
  const l=lesson, stage=data.stages.find(([from,to])=>l.n>=from && l.n<=to);
  document.title='第 '+pad(l.n)+' 课 · '+l.title+' | AI 应用开发';
  $('stage-name').textContent=stage[2];
  for (const spine of $('shelf').children) spine.toggleAttribute('data-current',Number(spine.dataset.from) === stage[0]);
  $('lesson-no').textContent='第 '+pad(l.n)+' 课  /  共 '+data.lessons.length+' 课';
  $('title').textContent=l.title; $('goal').textContent=l.goal;
  const memoryExercise = data.commands[l.n].some(command => command.startsWith('npm run lab:memory '));
  $('top-lab').href = memoryExercise ? route(l.n,'practice') : labURL(l.n,suggestedQuestion(l));
  $('top-lab').textContent = memoryExercise ? '打开本课实验' : '打开练习室';
  for (const a of $('course-menu').querySelectorAll('a')) {
    if (Number(a.dataset.n)===l.n) { a.setAttribute('aria-current','page'); a.closest('details').open=true; }
    else a.removeAttribute('aria-current');
  }
  const stepNav=$('step-nav'); stepNav.replaceChildren();
  for (const [i,[id,label]] of phases.entries()) {
    const a=link('',route(l.n,id));
    if (id===phase) a.setAttribute('aria-current','step');
    a.append(el('span',pad(i+1),'step-no'),document.createTextNode(label)); stepNav.append(a);
  }
  const pane=$('pane'), heading=el('h2',phases.find(([key])=>key===phase)[1]);
  heading.id='pane-heading'; pane.replaceChildren(heading);
  ({read,practice,review})[phase](l,pane);
  if (phase !== 'read') pane.append(studyNote(l.n));
  progress(); pager(); $('course').hidden=false;
  if (location.hash === route(l.n,'notes')) {
    const note = pane.querySelector('.study-note');
    note.open = true;
    note.querySelector('summary').focus();
    note.scrollIntoView({ block:'start' });
  }
  try { localStorage.setItem(positionKey,route(l.n,phase)); } catch { storageWarning(); }
}

try {
  const res=await fetch('/api/courses');
  if (!res.ok) throw Error();
  data=await res.json();
  if (!location.hash) {
    let position;
    try { position=localStorage.getItem(positionKey); } catch { storageWarning(); }
    history.replaceState(null,'',/^#lesson\/\d+\/(read|practice|review)$/.test(position || '') ? position : route(1,'read'));
  }
  await checkAuth();
  await loadProgress();
  buildMenu(); render();
  $('auth-btn').addEventListener('click', async () => {
    if (!auth.authenticated) { openLogin(); return; }
    await fetch('/api/auth/logout', { method:'POST' });
    auth = { authenticated:false, username:null };
    saved = emptySaved();
    updateAuthUI();
    render();
  });
  $('login-cancel').addEventListener('click', () => $('login-dialog').close());
  $('login-form').addEventListener('submit', async e => {
    e.preventDefault();
    $('login-error').hidden = true;
    $('login-submit').disabled = true;
    try {
      const res = await fetch('/api/auth/login', {
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body: JSON.stringify({
          username: $('login-username').value.trim(),
          password: $('login-password').value,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw Error(body.error || '登录失败');
      auth = body;
      updateAuthUI();
      await loadProgress();
      $('login-dialog').close();
      render();
    } catch (err) {
      $('login-error').textContent = err.message;
      $('login-error').hidden = false;
    } finally {
      $('login-submit').disabled = false;
    }
  });
  document.querySelector('.skip').onclick=e=>{
    e.preventDefault(); $('reader').focus(); $('reader').scrollIntoView();
  };
  window.addEventListener('hashchange',()=>{
    if (location.hash==='#reader') return;
    render();
    if (location.hash !== route(lesson.n,'notes')) { $('reader').focus({preventScroll:true}); window.scrollTo(0,0); }
  });
  window.addEventListener('pageshow',async e=>{if(e.persisted){await checkAuth();await loadProgress();render();}});
  function menu(open) {
    document.querySelector('.sidebar').classList.toggle('open',open);
    $('toggle-menu').setAttribute('aria-expanded',String(open)); $('toggle-menu').textContent=open ? '收起目录' : '展开目录';
  }
  $('toggle-menu').onclick=()=>menu($('toggle-menu').getAttribute('aria-expanded')!=='true');
  $('course-menu').onclick=e=>{if(e.target.closest('a')) menu(false);};
} catch {
  $('load-error').textContent='课程数据读取失败。请确认在学习包根目录运行了 npm start，然后刷新页面。';
  $('load-error').hidden=false;
}
