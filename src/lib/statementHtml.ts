import { defaultSchema } from 'rehype-sanitize';
import type { Options } from 'rehype-sanitize';
import { defaultUrlTransform } from 'react-markdown';
import type { CSSProperties } from 'react';
import {
  imageAlignment,
  normalizeImageWidth,
  normalizeNativeImageDimension,
} from './statementImages';

export const statementSchema: Options = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames || []),
    'u',
    'small',
    'sup',
    'sub',
    'cite',
    'caption',
    'figure',
    'figcaption',
    'dl',
    'dt',
    'dd',
  ],
  strip: [
    ...(defaultSchema.strip || []),
    'script',
    'style',
    'iframe',
    'object',
    'embed',
    'form',
  ],
  attributes: {
    ...defaultSchema.attributes,
    code: [['className', /^language-./, 'math-inline', 'math-display']],
    div: [
      [
        'className',
        /^zoj-tex-(?:table(?:-ruled)?|center|flushleft|flushright|caption)$/,
      ],
    ],
    span: [
      [
        'className',
        /^zoj-tex-(?:smallcaps|roman|sans|size-(?:tiny|scriptsize|footnotesize|small|normalsize|large|Large|LARGE|huge|Huge))$/,
      ],
    ],
    td: [
      ...(defaultSchema.attributes?.td || []),
      'colSpan',
      'rowSpan',
      ['align', 'left', 'center', 'right'],
    ],
    th: [
      ...(defaultSchema.attributes?.th || []),
      'colSpan',
      'rowSpan',
      ['align', 'left', 'center', 'right'],
    ],
    img: [
      ...(defaultSchema.attributes?.img || []),
      'dataTexWidth',
      'dataTexHeight',
      'dataTexScale',
      ['dataZojAlign', 'left', 'center', 'right'],
      'dataZojWidth',
    ],
  },
  protocols: {
    ...defaultSchema.protocols,
    href: ['http', 'https', 'mailto', 'asset'],
    src: ['http', 'https', 'asset', 'blob', 'data'],
  },
};

export function statementUrl(value: string, key = 'href') {
  const url = value.trim();
  if (
    key === 'src' &&
    (/^blob:/i.test(url) ||
      /^data:image\/(?:png|gif|jpe?g|webp|avif);base64,[a-z\d+/=\s]+$/i.test(
        url,
      ))
  )
    return url;
  return defaultUrlTransform(url);
}

export function statementImageStyle(
  properties: Record<string, unknown>,
): CSSProperties {
  const dimension = (value: unknown) => {
    const match = /^(\d+(?:\.\d+)?)(px|%)$/.exec(String(value || ''));
    return match
      ? `${Math.min(match[2] === '%' ? 100 : 4096, Math.max(1, Number(match[1])))}${match[2]}`
      : undefined;
  };
  const width = normalizeImageWidth(properties['data-zoj-width']);
  const raw = width ? 1 : Number(properties['data-tex-scale']);
  const scale =
    Number.isFinite(raw) && raw > 0 ? Math.min(4, Math.max(0.1, raw)) : 1;
  const align = imageAlignment(properties['data-zoj-align']);
  const authoredWidth =
    width ??
    dimension(properties['data-tex-width']) ??
    normalizeNativeImageDimension(properties.width);
  const authoredHeight =
    dimension(properties['data-tex-height']) ??
    normalizeNativeImageDimension(properties.height);
  return {
    width: authoredWidth,
    height: width ? 'auto' : authoredHeight,
    maxWidth:
      authoredWidth || authoredHeight || scale !== 1
        ? `${100 / Math.max(1, scale)}%`
        : 'clamp(70%, calc(40% + 288px), 100%)',
    zoom: scale === 1 ? undefined : scale,
    ...(align
      ? {
          display: 'block',
          marginLeft: align === 'left' ? '0' : 'auto',
          marginRight: align === 'right' ? '0' : 'auto',
        }
      : {}),
  };
}
