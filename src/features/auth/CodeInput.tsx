import { useState, type Ref } from 'react';
import { Platform, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';

import { useTheme } from '@/theme';

type CodeInputProps = {
  ref?: Ref<TextInputInstance>;
  value: string;
  onChange: (code: string) => void;
  length: number;
  disabled?: boolean;
  invalid?: boolean;
};

/**
 * Six boxes backed by one invisible text field, so typing, paste and the
 * keyboard's one-time-code autofill all work natively.
 */
export function CodeInput({ ref, value, onChange, length, disabled = false, invalid = false }: CodeInputProps) {
  const { colors, radius, spacing, fonts } = useTheme();
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, length - 1);

  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
      {Array.from({ length }, (_, i) => {
        const digit = value[i] ?? '';
        const isActive = focused && i === active;
        return (
          <View
            key={i}
            style={{
              flex: 1,
              height: 60,
              borderRadius: radius.md,
              borderWidth: isActive ? 2 : 1,
              borderColor: invalid ? colors.danger : isActive ? colors.brand : digit ? colors.brandGlow : colors.border,
              backgroundColor: isActive ? colors.bgHover : colors.bgCard,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: disabled ? 0.6 : 1,
            }}>
            <Text style={{ fontFamily: fonts.bold, fontSize: 26, color: colors.textMain, fontVariant: ['tabular-nums'] }}>
              {digit}
            </Text>
          </View>
        );
      })}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, length))}
        maxLength={length}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
        autoFocus
        editable={!disabled}
        caretHidden
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={`Verification code, ${length} digits`}
        // Covers the boxes so a tap anywhere focuses it and long-press offers Paste.
        style={[StyleSheet.absoluteFill, { color: 'transparent', opacity: 0.015 }]}
      />
    </View>
  );
}
