import { readFileSync } from 'node:fs';
import MarkdownIt from './vendor/markdown-it/markdown-it.cjs';

const md = new MarkdownIt({ html: true });
const escape = md.utils.escapeHtml;

// 只接受笔记里的原生折叠标题（参考答案、扩展阅读）。其余手写 HTML 作为文字显示。
md.renderer.rules.html_block = (tokens, i) => {
  const raw = tokens[i].content.trim();
  if (raw === '</details>') return '</details>\n';
  const summary = /^<details><summary>([^<>]+)<\/summary>$/.exec(raw);
  return summary ? '<details class="note-answer"><summary>' + escape(summary[1]) + '</summary>\n' : escape(tokens[i].content);
};
md.renderer.rules.html_inline = (tokens, i) => escape(tokens[i].content);
md.renderer.rules.table_open = () => '<div class="note-table" tabindex="0"><table>\n';
md.renderer.rules.table_close = () => '</table></div>\n';
for (const type of ['heading_open', 'heading_close']) {
  md.renderer.rules[type] = (tokens, i, options, env, renderer) => {
    const token = tokens[i];
    const depth = Number(token.tag.slice(1));
    if (type === 'heading_open') token.attrSet('class', 'note-h' + depth);
    token.tag = 'h' + Math.min(depth + (env.embedded ? 2 : 0), 6);
    return renderer.renderToken(tokens, i, options);
  };
}

md.renderer.rules.link_open = (tokens, i, options, env, renderer) => {
  const token = tokens[i];
  const href = token.attrGet('href');
  const next = /^lesson-(\d{2})-notes\.md$/.exec(href);
  if (href.startsWith('../agent_learning/')) {
    const name = href.slice('../agent_learning/'.length);
    token.attrSet('data-note-source', name);
    token.attrSet('href', (env.offline ? '' : '/handbook') + '#code-' + name);
  } else if (href.split('#')[0] === '../' + encodeURI('AI应用开发深入学习-50期离线手册.html')) {
    const fragment = href.split('#')[1] || 'main';
    token.attrSet('href', (env.offline ? '' : '/handbook') + '#' + fragment);
  } else if (next) {
    token.attrSet('href', env.offline ? '#study-note-' + Number(next[1]) : '/#lesson/' + Number(next[1]) + '/notes');
  } else if (href === 'learning-notes.md') {
    token.attrSet('href', env.offline ? '#course-directory' : 'notes/learning-notes.md');
  }
  return renderer.renderToken(tokens, i, options);
};
export function renderNote(markdown, options = {}) {
  return md.render(markdown, options);
}
export function readLessonNote(n) {
  return readFileSync(new URL('../notes/lesson-' + String(n).padStart(2, '0') + '-notes.md', import.meta.url), 'utf8');
}
export function noteDocument(markdown) {
  const title = escape(markdown.split('\n')[0].replace(/^#+\s*/, ''));
  return '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + title
    + '</title><link rel="stylesheet" href="../appearance.css"><link rel="stylesheet" href="../note.css"><main class="standalone-note note-body">'
    + renderNote(markdown) + '</main></html>';
}
