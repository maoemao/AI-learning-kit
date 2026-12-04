import { specRows } from '../src/spec-materials.ts';

// 每个坐标代表一个字或字母。查询和八条证据共用一份字表，不引入同义词规则。
function characterVectors(texts: string[]): number[][] {
  const tokens = texts.map(text => text.toLowerCase().match(/[\p{L}\p{N}]/gu) ?? []);
  const alphabet = [...new Set(tokens.flat())];
  const coordinates = new Map(alphabet.map((token, index) => [token, index]));
  return tokens.map(row => {
    const vector = Array<number>(alphabet.length).fill(0);
    for (const token of row) vector[coordinates.get(token)!]++;
    return vector;
  });
}

async function ollamaVectors(texts: string[]) {
  const model = process.env.EMBED_MODEL || 'nomic-embed-text';
  const url = new URL('/api/embed', process.env.OLLAMA_URL || 'http://127.0.0.1:11434');
  // 对 nomic-embed-text，首条标为查询，其余标为待检索文档。前缀只用于生成向量，展示给学员的原文取自 specRows。
  const input = model.split(':')[0] === 'nomic-embed-text'
    ? texts.map((text, index) => (index === 0 ? 'search_query: ' : 'search_document: ') + text)
    : texts;
  let response: Response;
  try {
    response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, input, truncate: false }), signal: AbortSignal.timeout(120_000) });
  } catch {
    throw Error('连接 Ollama 失败或超时。请打开 Ollama，确认 OLLAMA_URL 指向正在运行的服务后重试。');
  }
  if (!response.ok) throw Error(`Ollama 返回 HTTP ${response.status}，请检查模型 ${model} 是否已下载并支持嵌入。`);
  const { model: actual, embeddings } = await response.json();
  if (!Array.isArray(embeddings) || embeddings.length !== texts.length) throw Error('Ollama 返回的向量数量与输入不符。');
  return { label: `Ollama 实测 · ${actual || model}`, vectors: embeddings as number[][] };
}

async function main(args: string[]) {
  let live = false;
  let top = 3;
  const words: string[] = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--ollama') live = true;
    else if (args[i] === '--top') top = Number(args[++i]);
    else if (args[i].startsWith('--')) throw Error(`未知选项 ${args[i]}`);
    else words.push(args[i]);
  }
  const query = words.join(' ').trim();
  if (!query || !Number.isInteger(top) || top < 1 || top > specRows.length) {
    throw Error(`用法：npm run lab:search -- [--ollama] [--top 1至${specRows.length}] 查询词`);
  }
  console.log(`问题　${query}\n一、字段名完全相同的证据`);
  const exact = specRows.filter(row => row.field === query);
  if (!exact.length) console.log('无同名字段');
  for (const row of exact) console.log(`[${row.id}] ${row.value} ${row.source}`);

  const texts = [query, ...specRows.map(row => `${row.model} ${row.field} ${row.value}`)];
  const { label, vectors } = live ? await ollamaVectors(texts)
    : { label: '离线字频 · 本批次共享字表', vectors: characterVectors(texts) };
  const dimensions = vectors[0]?.length;
  // 每个向量除以自己的长度，缩到单位长度。接下来逐坐标相乘再求和，就得到两个方向的余弦相似度。
  const unit = vectors.map(vector => {
    if (!Array.isArray(vector) || !dimensions || vector.length !== dimensions || !vector.every(Number.isFinite)) {
      throw Error('向量维度或数值无效。');
    }
    const length = Math.hypot(...vector);
    if (!length) throw Error('向量为零，请输入含汉字或字母的查询词。');
    return vector.map(value => value / length);
  });
  // 第 0 个向量对应问题，第 i 条资料对应第 i+1 个向量。--top 改变展示条数，每次仍会给每条资料打分。
  const ranked = specRows.map((row, i) => ({
    row, score: unit[0].reduce((sum, value, j) => sum + value * unit[i + 1][j], 0),
  })).sort((a, b) => b.score - a.score);
  console.log(`二、${label} · ${dimensions} 维 · 逐条计算余弦 · 前 ${top}/${ranked.length} 条`);
  for (const { row, score } of ranked.slice(0, top)) {
    console.log(`${score.toFixed(4)}  [${row.id}] ${row.value} ${row.source}`);
  }
  console.log('核对原文：原文能回答你的问题吗？同分按资料顺序列出；即使全为零也展示候选，方便观察。');
}

main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
