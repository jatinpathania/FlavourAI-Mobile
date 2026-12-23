/**
 * Block and inline structure of the AI's light markdown (port of the web's
 * `lib/chat/format.jsx`). Rendering is in `components/Markdown.tsx`.
 */

/** **bold**, `code` and *italic* spans. */
export const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g;

export type Block =
  | { type: 'p' | 'h'; text: string }
  | { type: 'ul' | 'ol'; items: string[] };

/** Paragraphs, headings and lists — consecutive list lines are grouped. */
export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let list: { type: 'ul' | 'ol'; items: string[] } | null = null;
  const flush = () => {
    if (list) blocks.push(list);
    list = null;
  };

  for (const raw of String(text).split('\n')) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const bullet = line.match(/^[-•*]\s+(.*)$/);
    const numbered = line.match(/^\d+[.)]\s+(.*)$/);
    const heading = line.match(/^#{1,6}\s+(.*)$/);

    if (bullet || numbered) {
      const type = bullet ? 'ul' : 'ol';
      if (!list || list.type !== type) {
        flush();
        list = { type, items: [] };
      }
      list.items.push((bullet ?? numbered)![1]);
      continue;
    }
    flush();
    blocks.push(heading ? { type: 'h', text: heading[1] } : { type: 'p', text: line });
  }
  flush();
  return blocks;
}
