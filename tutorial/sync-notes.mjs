// 将排版后的笔记嵌进单文件手册，双击 HTML 时不需要请求相邻的 Markdown 文件。
import { readFileSync, writeFileSync } from 'node:fs';
import { readLessonNote, renderNote } from './lesson-notes.mjs';

const path = new URL('../AI应用开发深入学习-50期离线手册.html', import.meta.url);
const original = readFileSync(path, 'utf8');
const css = readFileSync(new URL('note.css', import.meta.url), 'utf8');
const appearance = readFileSync(new URL('../agent_learning/web/appearance.css', import.meta.url), 'utf8');
const styles = /(<style id="note-styles">)[\s\S]*?(<\/style>)/;
if (!styles.test(original)) throw Error('未找到学习笔记样式入口');
let html = original.replace(styles, (_, start, end) => start + '\n' + css + end);
html = html.replace(/(<style id="appearance">)[\s\S]*?(<\/style>)/, (_, start, end) => start + '\n' + appearance + end);
const seen = new Set();
html = html.replace(/<!--study-note:(\d+)-->[\s\S]*?<!--\/study-note-->/g, (_, number) => {
  const n = Number(number);
  if (n < 1 || n > 50 || seen.has(n)) throw Error('笔记编号无效 ' + n);
  seen.add(n);
  const body = renderNote(readLessonNote(n), { embedded: true, offline: true });
  return '<!--study-note:' + n + '--><details class="study-note" id="study-note-' + n + '"><summary>本期学习笔记</summary>\n'
    + '<div class="note-body">' + body + '</div><button type="button" class="note-close">收起笔记</button></details><!--/study-note-->';
});
if (seen.size !== 50) throw Error('手册中的笔记入口数不等于 50');
if (html !== original) writeFileSync(path, html);
console.log('已同步 50 课 Markdown 笔记。');
