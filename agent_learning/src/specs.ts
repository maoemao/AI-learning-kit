import { sheets } from './spec-materials.ts';

// 运行 npm run specs -- 芯片 时，跳过 Node 和脚本路径后读到“芯片”。省略参数就列出两部手机的全部字段。
const field = process.argv.slice(2).join(' ').trim();
for (const sheet of sheets) {
  console.log(sheet.model);
  if (!field) console.log(sheet.intro);
  // 指定字段时按资料里的名称逐字匹配。可把“芯片”换成“处理器”，与网页助手的字段映射做对照。
  const rows = Object.entries(sheet.specs).filter(([label]) => !field || label === field);
  if (!rows.length) console.log(`本地资料未收录「${field}」。可查字段：${Object.keys(sheet.specs).join('、')}。`);
  for (const [label, value] of rows) console.log(`  [${sheet.id}/${label}] ${value}`);
  console.log(`  Apple 官方来源　${sheet.source}\n`);
}
