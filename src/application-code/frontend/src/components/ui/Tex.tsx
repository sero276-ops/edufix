import katex from 'katex';
import { memo, useMemo } from 'react';

interface Props {
  tex: string;
  display?: boolean;
  className?: string;
}

/** KaTeX-рендер. При ошибке разбора показывает исходный текст, а не падает. */
export const Tex = memo(function Tex({ tex, display = false, className }: Props) {
  const html = useMemo(
    () =>
      katex.renderToString(tex, {
        displayMode: display,
        throwOnError: false,
        strict: 'ignore',
        trust: false,
        output: 'htmlAndMathml',
      }),
    [tex, display],
  );
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
});

/** Проверка, что строка разбирается KaTeX без ошибок. */
export function isValidTex(tex: string) {
  try {
    katex.renderToString(tex, { throwOnError: true, strict: 'ignore' });
    return true;
  } catch {
    return false;
  }
}
