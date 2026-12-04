import { readFileSync } from 'node:fs';

type SpecSheet = { id: string; model: string; intro: string; source: string; specs: Record<string, string> };

export const sheetIds = ['iphone-8', 'iphone-17'] as const;
export function readSheet(id: typeof sheetIds[number]): SpecSheet {
  // 从本文件的位置找资料。通过网页、命令行或测试进入，读到的都是 materials 里的同一份 JSON。
  const file = new URL(`../materials/${id}.json`, import.meta.url);
  return JSON.parse(readFileSync(file, 'utf8'));
}
export const sheets = sheetIds.map(readSheet);

// 一款手机的一项规格占一行。例如 iphone-17/屏幕 同时给出资料文件名和字段名，书包实验靠它找回那一段原文。
export const specRows = sheets.flatMap(sheet => Object.entries(sheet.specs).map(([field, value]) => ({
  id: `${sheet.id}/${field}`, model: sheet.model, field, value, source: sheet.source,
})));
