/**
 * Markdown seguro por construção: o conteúdo do usuário/modelo é parseado
 * em blocos e segmentos de texto renderizados por interpolação Angular
 * (escape automático). Nunca há innerHTML nem bypassSecurityTrustHtml, logo
 * HTML embutido (script, onerror, iframe) vira texto visível e inerte.
 * Links só viram âncora com http/https/mailto ou caminho interno; esquemas
 * perigosos (javascript:, data:, vbscript:) viram texto. Imagens não são
 * carregadas (sem rastreamento externo): mostra-se o texto alternativo.
 * LaTeX ($...$ e $$...$$) é exibido como texto matemático em <code>,
 * sem executar nada — renderização tipográfica fica para fase futura.
 */
export type InlineSegment =
  | { kind: 'text'; text: string }
  | { kind: 'strong'; text: string }
  | { kind: 'em'; text: string }
  | { kind: 'code'; text: string }
  | { kind: 'math'; text: string }
  | { kind: 'link'; text: string; href: string };

export type MarkdownBlock =
  | { kind: 'heading'; level: 2 | 3 | 4; segments: InlineSegment[] }
  | { kind: 'paragraph'; segments: InlineSegment[] }
  | { kind: 'list'; ordered: boolean; items: InlineSegment[][] }
  | { kind: 'quote'; segments: InlineSegment[] }
  | { kind: 'code'; language: string | null; text: string }
  | { kind: 'math'; text: string }
  | { kind: 'rule' };

export function safeHref(raw: string): string | null {
  const href = raw.trim();
  if (/^(https?:\/\/|mailto:)/i.test(href)) {
    return href;
  }
  if (href.startsWith('/') && !href.startsWith('//')) {
    return href;
  }
  return null;
}

const INLINE_PATTERN =
  /(\*\*([^*]+)\*\*)|(\*([^*\n]+)\*)|(__([^_]+)__)|(_([^_\n]+)_)|(`([^`\n]+)`)|(\$([^$\n]+)\$)|(!\[([^\]]*)\]\(((?:[^()\s]|\([^()\s]*\))+)\))|(\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)\))/g;

export function parseInline(text: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(INLINE_PATTERN)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      segments.push({ kind: 'text', text: text.slice(lastIndex, index) });
    }
    if (match[2] !== undefined || match[6] !== undefined) {
      segments.push({ kind: 'strong', text: (match[2] ?? match[6]) as string });
    } else if (match[4] !== undefined || match[8] !== undefined) {
      segments.push({ kind: 'em', text: (match[4] ?? match[8]) as string });
    } else if (match[10] !== undefined) {
      segments.push({ kind: 'code', text: match[10] });
    } else if (match[12] !== undefined) {
      segments.push({ kind: 'math', text: match[12] });
    } else if (match[14] !== undefined) {
      segments.push({ kind: 'text', text: match[14] ? `[imagem: ${match[14]}]` : '[imagem]' });
    } else if (match[17] !== undefined && match[18] !== undefined) {
      const href = safeHref(match[18]);
      segments.push(
        href ? { kind: 'link', text: match[17], href } : { kind: 'text', text: match[17] },
      );
    }
    lastIndex = index + match[0].length;
  }
  if (lastIndex < text.length) {
    segments.push({ kind: 'text', text: text.slice(lastIndex) });
  }
  return segments;
}

export function parseMarkdown(source: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  let paragraph: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      blocks.push({ kind: 'paragraph', segments: parseInline(paragraph.join(' ')) });
      paragraph = [];
    }
  };
  const flushList = () => {
    if (list) {
      blocks.push({
        kind: 'list',
        ordered: list.ordered,
        items: list.items.map((item) => parseInline(item)),
      });
      list = null;
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] as string;
    const fence = line.match(/^```(\S*)\s*$/);
    if (fence) {
      flushParagraph();
      flushList();
      const code: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i] as string)) {
        code.push(lines[i] as string);
        i++;
      }
      blocks.push({ kind: 'code', language: fence[1] || null, text: code.join('\n') });
      continue;
    }
    if (/^\$\$\s*$/.test(line) || /^\$\$.+\$\$$/.test(line.trim())) {
      flushParagraph();
      flushList();
      if (/^\$\$.+\$\$$/.test(line.trim())) {
        blocks.push({ kind: 'math', text: line.trim().slice(2, -2).trim() });
      } else {
        const math: string[] = [];
        i++;
        while (i < lines.length && !/^\$\$\s*$/.test(lines[i] as string)) {
          math.push(lines[i] as string);
          i++;
        }
        blocks.push({ kind: 'math', text: math.join('\n') });
      }
      continue;
    }
    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      flushList();
      const level = Math.min(4, Math.max(2, (heading[1] as string).length)) as 2 | 3 | 4;
      blocks.push({ kind: 'heading', level, segments: parseInline(heading[2] as string) });
      continue;
    }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) {
      flushParagraph();
      flushList();
      blocks.push({ kind: 'rule' });
      continue;
    }
    const quote = line.match(/^>\s?(.*)$/);
    if (quote) {
      flushParagraph();
      flushList();
      blocks.push({ kind: 'quote', segments: parseInline(quote[1] as string) });
      continue;
    }
    const unordered = line.match(/^\s*[-*+]\s+(.+)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);
    if (unordered || ordered) {
      flushParagraph();
      const isOrdered = ordered !== null;
      if (!list || list.ordered !== isOrdered) {
        flushList();
        list = { ordered: isOrdered, items: [] };
      }
      list.items.push(((unordered ?? ordered) as RegExpMatchArray)[1] as string);
      continue;
    }
    if (line.trim() === '') {
      flushParagraph();
      flushList();
      continue;
    }
    flushList();
    paragraph.push(line.trim());
  }
  flushParagraph();
  flushList();
  return blocks;
}
