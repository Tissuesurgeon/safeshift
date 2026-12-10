/** Minimal Atlassian Document Format helpers. */
export interface AdfDoc {
  type: 'doc';
  version: 1;
  content: unknown[];
}

export function textToAdf(text: string): AdfDoc {
  const paras = text.split(/\n{2,}|\n/).filter((p) => p.trim().length > 0);
  return {
    type: 'doc',
    version: 1,
    content: (paras.length ? paras : ['']).map((p) => ({
      type: 'paragraph',
      content: p ? [{ type: 'text', text: p }] : [],
    })),
  };
}

/** Flattens ADF (or a plain string) back to text. */
export function adfToText(node: unknown): string {
  if (node == null) return '';
  if (typeof node === 'string') return node;
  const n = node as { type?: string; text?: string; content?: unknown[] };
  if (n.type === 'text') return n.text ?? '';
  const inner = (n.content ?? []).map(adfToText);
  if (n.type === 'doc') return inner.join('\n').trim();
  if (n.type === 'paragraph' || n.type === 'heading' || n.type === 'listItem') return inner.join('');
  return inner.join('\n');
}
