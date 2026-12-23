import { Fragment, type ReactNode } from 'react';
import { Platform, Text, View, type TextStyle } from 'react-native';

import { INLINE, parseBlocks } from '@/lib/markdown';
import { useTheme } from '@/theme';

/**
 * The AI's light markdown as native text: **bold**, *italic*, `code`,
 * paragraphs, headings (as bold lines), bullet and numbered lists.
 * Port of the web's `lib/chat/format.jsx`. Nothing is ever rendered as HTML
 * or a web view, so a reply can't inject anything; unknown syntax stays plain text.
 */

type MarkdownProps = {
  text: string;
  /** Base text colour (defaults to the main text colour). */
  color?: string;
};

export function Markdown({ text, color }: MarkdownProps) {
  const { colors, fonts, spacing, type } = useTheme();
  const base: TextStyle = { ...type.body, color: color ?? colors.textMain };

  const inline = (value: string): ReactNode =>
    value
      .split(INLINE)
      .filter((part) => part !== '')
      .map((part, i) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <Text key={i} style={{ fontFamily: fonts.bold }}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
          return (
            <Text
              key={i}
              style={{
                fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
                fontSize: 13,
                color: colors.brandText,
                backgroundColor: colors.brandLight,
              }}>
              {part.slice(1, -1)}
            </Text>
          );
        }
        if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
          return (
            <Text key={i} style={{ fontFamily: fonts.italic }}>
              {part.slice(1, -1)}
            </Text>
          );
        }
        return <Fragment key={i}>{part}</Fragment>;
      });

  return (
    <View style={{ gap: spacing.sm }}>
      {parseBlocks(text).map((block, i) => {
        if ('items' in block) {
          return (
            <View key={i} style={{ gap: spacing.xs }}>
              {block.items.map((item, j) => (
                <View key={j} style={{ flexDirection: 'row', gap: spacing.sm }}>
                  <Text style={[base, { color: colors.brandText, fontFamily: fonts.bold, minWidth: block.type === 'ol' ? 18 : 10 }]}>
                    {block.type === 'ol' ? `${j + 1}.` : '•'}
                  </Text>
                  <Text style={[base, { flex: 1 }]}>{inline(item)}</Text>
                </View>
              ))}
            </View>
          );
        }
        return (
          <Text key={i} style={[base, block.type === 'h' && { fontFamily: fonts.bold }]} selectable>
            {inline(block.text)}
          </Text>
        );
      })}
    </View>
  );
}
