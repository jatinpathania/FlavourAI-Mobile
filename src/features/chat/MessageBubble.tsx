import { memo } from 'react';
import { Text, View } from 'react-native';

import { Markdown } from '@/components/Markdown';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { openGuestGate } from '@/lib/guest-quota';
import { parseRecipeText } from '@/lib/recipes';
import { useSession } from '@/lib/session';
import { useTheme } from '@/theme';

import { retryChat, type ChatMessage } from './chat-store';
import { ChatRecipeCard } from './ChatRecipeCard';

/** The AI's round avatar (web: AIAvatar). */
export function AIAvatar({ size = 32 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.brand,
        backgroundImage: `linear-gradient(135deg, ${colors.brandHover}, ${colors.brand})`,
      }}>
      <Icon ios="sparkles" android="auto_awesome" size={size / 2} color={colors.onBrand} />
    </View>
  );
}

type MessageBubbleProps = { message: ChatMessage; userInitial: string };

function MessageBubbleView({ message, userInitial }: MessageBubbleProps) {
  const { colors, radius, spacing, type, shadows } = useTheme();
  const { status } = useSession();

  if (message.role === 'user') {
    return (
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }}>
        <View
          style={{
            maxWidth: '82%',
            paddingHorizontal: spacing.lg,
            paddingVertical: spacing.md,
            borderRadius: radius.xl,
            borderTopRightRadius: 4,
            backgroundColor: colors.brand,
          }}>
          <Text style={[type.body, { color: colors.onBrand, fontFamily: type.bodyStrong.fontFamily }]} selectable>
            {message.content}
          </Text>
        </View>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: 32,
            height: 32,
            borderRadius: 16,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.bgHover,
          }}>
          <Text style={[type.button, { color: colors.brandText }]}>{userInitial}</Text>
        </View>
      </View>
    );
  }

  // Recipe replies become a card; anything else is prose.
  const recipe = message.error || message.local ? null : parseRecipeText(message.content);
  const tone = message.error ? 'error' : message.offTopic ? 'offTopic' : 'normal';

  return (
    // The avatar sits above the reply, not beside it, so recipe cards and long answers get the full width of the screen.
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <AIAvatar size={24} />
        <Text style={[type.label, { color: colors.textMuted }]}>Kitchen AI</Text>
      </View>
      <View>
        {recipe ? (
          <ChatRecipeCard recipe={recipe} />
        ) : (
          <View
            style={{
              alignSelf: 'flex-start',
              // Short answers ("Yes.") still get a proper bubble instead of a tiny pill.
              minWidth: '50%',
              maxWidth: '100%',
              gap: spacing.md,
              paddingHorizontal: spacing.lg,
              paddingVertical: spacing.md,
              borderRadius: radius.xl,
              borderTopLeftRadius: 4,
              borderWidth: 1,
              borderColor: tone === 'error' ? `${colors.danger}55` : tone === 'offTopic' ? colors.brandGlow : colors.border,
              backgroundColor: tone === 'error' ? `${colors.danger}12` : tone === 'offTopic' ? colors.brandLight : colors.bgCard,
              boxShadow: shadows.card,
            }}>
            <Markdown text={message.content} />
            {message.retry ? (
              <Button
                variant="secondary"
                onPress={() => retryChat(message.id)}
                icon={<Icon ios="arrow.clockwise" android="refresh" size={16} color={colors.textMain} />}
                style={{ minHeight: 40, alignSelf: 'flex-start' }}>
                Try again
              </Button>
            ) : null}
            {message.local && status === 'guest' ? (
              <Button onPress={openGuestGate} style={{ minHeight: 40, alignSelf: 'flex-start' }}>
                Sign in or create account
              </Button>
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
}

export const MessageBubble = memo(MessageBubbleView);
