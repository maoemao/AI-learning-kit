// 和网页提交同一个 /api/turn，连接已经启动的本机助手。
const question = process.argv.slice(2).join(' ').trim();
const base = 'http://127.0.0.1:' + (process.env.PORT || '4317');
try {
  if (!question) throw Error('请输入一个问题，例如 npm run lab:ask -- "iPhone 17 用什么芯片？"');
  const response = await fetch(base + '/api/turn', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question }), signal: AbortSignal.timeout(150_000) });
  if (!response.ok) throw Error(`网页服务返回 HTTP ${response.status}`);
  // 服务完成整轮对话后一次性返回 trace。下面从这份记录中取出模型选择的工具和 MCP 实际收发的消息。
  const turn = await response.json();
  console.log('问题　' + question);
  for (const step of turn.trace) {
    if (step.node === 'model') console.log(step.title, JSON.stringify(step.detail.output));
    if (step.node === 'tools') {
      console.log('执行工具　' + step.title);
      for (const line of step.detail.mcp ?? []) console.log('  ' + line);
    }
    if (step.node === 'stop' || step.node === 'discovery') console.log(step.title, step.detail?.reason ?? '');
  }
  console.log('网页助手回答　' + turn.answer);
  if (turn.status !== 'ok') process.exitCode = 1;
} catch (error) {
  console.error(error instanceof TypeError ? `无法连接 ${base}。请先在另一终端运行 npm run dev，确认两个终端使用相同 PORT。` : String(error));
  process.exitCode = 1;
}
