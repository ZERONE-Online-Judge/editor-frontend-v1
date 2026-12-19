import { formatStatementIO } from '@zoj/problem-workspace-ui';
import '@zoj/problem-workspace-ui/styles.css';
import ReactMarkdown from 'react-markdown';
import type { Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import { useMemo } from 'react';
import { statementSchema, statementUrl } from '../lib/statementHtml';
import './statementLatex.css';
import StatementImage from './StatementImage';
import 'katex/dist/katex.min.css';
import { latexToMarkdown } from '../lib/latex';

// Keep image component identity stable when print options or layout rerender.
// Remounting would revoke the authenticated blob URL just before printing.
const statementComponents: Components = {
  img: ({ src = '', alt = '', ...properties }) => (
    <StatementImage src={src} alt={alt} properties={properties} />
  ),
};

export default function Markdown({
  children,
  ioFormat = false,
  assets = {},
}: {
  children: string;
  ioFormat?: boolean;
  assets?: Record<string, string>;
}) {
  const source = useMemo(() => latexToMarkdown(children), [children]);
  const resolve = (url: string) => {
    let name = url;
    try {
      name = decodeURIComponent(url);
    } catch {
      /* Preserve malformed URLs for the safe URL filter. */
    }
    return assets[name] || assets[name.replace(/^\.\//, '')] || url;
  };
  return (
    <div className="markdown zoj-statement">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        urlTransform={(url, key) => statementUrl(resolve(url), key)}
        components={statementComponents}
        rehypePlugins={[
          rehypeRaw,
          [rehypeSanitize, statementSchema],
          ...(ioFormat ? [formatStatementIO] : []),
          [
            rehypeKatex,
            { throwOnError: false, trust: false, maxExpand: 1000, maxSize: 20 },
          ],
        ]}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
