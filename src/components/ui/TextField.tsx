import { useState, type ReactNode, type Ref } from 'react';
import { Pressable, TextInput, View, type TextInputProps, type TextInputInstance } from 'react-native';

import { useTheme } from '@/theme';

import { Icon } from './Icon';

type TextFieldProps = Omit<TextInputProps, 'style' | 'placeholderTextColor'> & {
  ref?: Ref<TextInputInstance>;
  /** Leading icon, lit in the brand colour while focused. */
  icon?: (color: string) => ReactNode;
  /** Adds a show/hide toggle and hides the text until shown. */
  password?: boolean;
  invalid?: boolean;
};

export function TextField({ ref, icon, password = false, invalid = false, onFocus, onBlur, ...input }: TextFieldProps) {
  const { colors, radius, spacing, type } = useTheme();
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);

  const borderColor = invalid ? colors.danger : focused ? colors.brand : colors.border;
  const iconColor = focused ? colors.brandText : colors.textMuted;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 54,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor,
        backgroundColor: focused ? colors.bgHover : colors.bgCard,
        paddingLeft: spacing.lg,
        paddingRight: password ? spacing.xs : spacing.lg,
        gap: spacing.md,
      }}>
      {icon?.(iconColor)}
      <TextInput
        ref={ref}
        {...input}
        secureTextEntry={password && !shown}
        placeholderTextColor={colors.textMuted}
        selectionColor={colors.brand}
        cursorColor={colors.brand}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
        style={[type.body, { flex: 1, color: colors.textMain, paddingVertical: spacing.md }]}
      />
      {password && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={shown ? 'Hide password' : 'Show password'}
          onPress={() => setShown((s) => !s)}
          hitSlop={8}
          style={{ padding: spacing.md }}>
          <Icon
            ios={shown ? 'eye.slash' : 'eye'}
            android={shown ? 'visibility_off' : 'visibility'}
            color={colors.textMuted}
          />
        </Pressable>
      )}
    </View>
  );
}
