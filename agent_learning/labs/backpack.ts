import { readSheet, sheetIds, specRows } from '../src/spec-materials.ts';

type Receipt = { id: string; value: string; source: string };
const rules = '规则：用规格原文回答。缺少证据就说明未收录。';
// 这里用 Unicode 码点计算书包容量，汉字、空格和换行都占位置。真实模型的 token 数要用对应的分词器计算。
const chars = (text: string) => [...text].length;

function pack(history: Receipt[], question: string, budget: number, reread?: Receipt) {
  const lines = history.map(row => `[${row.id}]`);
  const render = () => [rules, '本次追问：' + question, '旧工具回执：', ...lines].join('\n');
  const fullLine = (row: Receipt) => `[${row.id}] ${row.value} 来源 ${row.source}`;
  if (reread) lines[history.findIndex(row => row.id === reread.id)] = fullLine(reread);
  // 先称一次最轻的书包：规则、问题和每张资料的编号都在里面。若是回读后的第二次装包，点名的原文也已放好。
  let used = chars(render());
  if (used > budget) throw Error(`本轮至少需要 ${used} 字符才能保留规则、问题、编号${reread ? '和回读的证据' : ''}。当前预算 ${budget}，停止回答。`);
  // 先留全部编号，再从最新的一张开始装原文。追问点名的回执优先保留。
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].id === reread?.id) continue;
    const line = fullLine(history[i]);
    // 编号已经占了位置。例如编号行占 12 个字符，完整回执占 80 个，换成完整回执只需再占 68 个。
    const extra = chars(line) - chars(lines[i]);
    if (used + extra <= budget) { lines[i] = line; used += extra; }
  }
  const input = render();
  console.log(`\n交给离线回答脚本的输入（${chars(input)}/${budget} 字符）\n${input}`);
  return input;
}

function main(args: string[]) {
  const budget = Number(args[0] ?? 320);
  const id = args[1] ?? 'iphone-17/屏幕';
  const [model, field] = id.split('/');
  const sheetId = sheetIds.find(item => item === model);
  if (args.length > 2 || !Number.isSafeInteger(budget) || budget < 1 || !sheetId || !field || id !== model + '/' + field) {
    throw Error('用法：npm run lab:backpack -- 正整数字符预算 iphone-17/屏幕（也可换型号和字段）');
  }
  const question = id === 'iphone-17/屏幕' ? 'iPhone 17 的 6.3 英寸是怎么量的？' : `${model} 的${field}在原文里怎么写？`;
  let input = pack(specRows, question, budget);
  const prefix = `[${id}]`;
  // 只有编号的一行到右括号就结束了。有原文的行，右括号后还有一个空格，所以这次查找能区分两种情况。
  const answerLine = (text: string) => text.split('\n').find(line => line.startsWith(prefix + ' '));
  if (answerLine(input)) console.log('\n原文已经在包内，回读 0 次。');
  else if (input.split('\n').includes(prefix)) {
    console.log(`\n包内只有编号 ${prefix}，从 materials/${sheetId}.json 回读「${field}」。`);
    const sheet = readSheet(sheetId);
    if (!Object.hasOwn(sheet.specs, field)) throw Error('编号对应的原文已撤下，停止回答。');
    // 再按同一预算装包。最后一行“回答”只从这次装好的输入取原文，所以能检查回读的内容是否真正进了书包。
    input = pack(specRows, question, budget, { id, value: sheet.specs[field], source: sheet.source });
  }
  console.log('回答　' + (answerLine(input) ?? `本地回执没有 ${prefix}，无法从资料确认。`));
}

try { main(process.argv.slice(2)); }
catch (error) { console.error(error instanceof Error ? error.message : '书包实验失败'); process.exitCode = 1; }
