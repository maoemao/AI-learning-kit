import { querySpecService } from '../src/spec-client.ts';

const args = process.argv.slice(2);
const listOnly = args.length === 1 && args[0] === '--list';
if (!listOnly && args.length !== 2) {
  console.error('用法：npm run lab:mcp -- --list 或 npm run lab:mcp -- iphone-17 芯片');
  process.exitCode = 1;
} else {
  // --list 只看服务公布的工具。传入型号和字段时，沿用网页的客户端，握手和发现之后再发 tools/call。
  const params = listOnly ? undefined : { model: args[0], field: args[1] };
  try { await querySpecService(params, (direction, message) => console.log(direction, message)); }
  catch (error) { console.error(error instanceof Error ? error.message : '规格查询失败'); process.exitCode = 1; }
}
