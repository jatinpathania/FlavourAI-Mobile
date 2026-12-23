import { Pressable, Text, TextInput, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { openGuestGate, useGuestQuota } from '@/lib/guest-quota';
import { useTheme } from '@/theme';

/** Server limit for one message (`/api/chat` answers 413 above it). */
const MAX_MESSAGE = 2000;

type ComposerProps = {
  value: string;
  onChange: (text: string) => void;
  onSend: () => void;
  busy: boolean;
};

/** Message box + send button, with the guest's free-prompt dots above it. */
export function Composer({ value, onChange, onSend, busy }: ComposerProps) {
  const { colors, radius, spacing, type } = useTheme();
  const canSend = !busy && value.trim().length > 0;

  return (
    <View style={{ gap: spacing.sm }}>
      <QuotaChip />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-end',
          gap: spacing.sm,
          paddingLeft: spacing.lg,
          paddingRight: 6,
          paddingVertical: 6,
          borderRadius: radius.xl,
          borderWidth: 1,
          borderColor: colors.borderLight,
          backgroundColor: colors.bgCard,
        }}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder="What’s in your fridge?"
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.brand}
          cursorColor={colors.brand}
          multiline
          maxLength={MAX_MESSAGE}
          accessibilityLabel="Ask the kitchen"
          style={[type.body, { flex: 1, color: colors.textMain, maxHeight: 132, paddingTop: 9, paddingBottom: 9 }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          accessibilityState={{ disabled: !canSend }}
          disabled={!canSend}
          onPress={onSend}
          style={({ pressed }) => ({
            width: 40,
            height: 40,
            borderRadius: radius.md,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: pressed ? colors.brandHover : colors.brand,
            opacity: canSend ? 1 : 0.3,
          })}>
          <Icon ios="arrow.up" android="arrow_upward" size={20} color={colors.onBrand} />
        </Pressable>
      </View>
      <Text style={{ fontFamily: type.caption.fontFamily, fontSize: 11, color: colors.textMuted, textAlign: 'center' }}>
        Double-check anything that matters for allergies or medical diets.
      </Text>
    </View>
  );
}

/** Guests: "● ● ○ 2 free prompts left", or a sign-in link once they're used up. */
function QuotaChip() {
  const { colors, spacing, type } = useTheme();
  const { limited, limit, remaining } = useGuestQuota();
  if (!limited) return null;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', gap: 4 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {Array.from({ length: limit }, (_, i) => (
          <View
            key={i}
            style={{ width: 16, height: 6, borderRadius: 3, backgroundColor: colors.brand, opacity: i < remaining ? 1 : 0.25 }}
          />
        ))}
      </View>
      {remaining > 0 ? (
        <Text style={[type.caption, { color: colors.textMuted }]}>
          {remaining} free prompt{remaining === 1 ? '' : 's'} left
        </Text>
      ) : (
        <Text
          accessibilityRole="button"
          onPress={openGuestGate}
          suppressHighlighting
          style={[type.caption, { color: colors.brandText, fontFamily: type.button.fontFamily }]}>
          Sign in for unlimited AI
        </Text>
      )}
    </View>
  );
}
