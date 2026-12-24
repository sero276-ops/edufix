import { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';

/** Gemini иногда пишет формулы как \( … \) и \[ … \] — приводим к $…$ для remark-math. */
function normalizeMath(src: string) {
  return (
    src
      .replace(/\\\[([\s\S]+?)\\\]/g, (_, m) => `\n$$\n${m.trim()}\n$$\n`)
      .replace(/\\\(([\s\S]+?)\\\)/g, (_, m) => `$${m.trim()}$`)
      // строка целиком из $$…$$ — это блочная формула, remark-math ждёт $$ на отдельных строках
      .replace(/^[ \t]*\$\$([^\n]+?)\$\$[ \t]*$/gm, (_, m) => `$$\n${m.trim()}\n$$`)
  );
}

export const RichText = memo(function RichText({ children, className }: { children: string; className?: string }) {
  return (
    <div className={['rich', className].filter(Boolean).join(' ')}>
      <ReactMarkdown
        remarkPlugins={[remarkMath, remarkGfm]}
        rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: 'ignore' }]]}
      >
        {normalizeMath(children)}
      </ReactMarkdown>
    </div>
  );
});
