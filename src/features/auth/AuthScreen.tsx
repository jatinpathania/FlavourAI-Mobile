import { Image } from 'expo-image';
import { HeaderHeightContext } from 'expo-router/react-navigation';
import { use, type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/ui/Icon';
import { useTheme } from '@/theme';

type AuthScreenProps = {
  children: ReactNode;
  /** Pad for the status bar when the screen has no header. */
  safeTop?: boolean;
};

/** Scrollable, keyboard-aware page for the account screens. */
export function AuthScreen({ children, safeTop = false }: AuthScreenProps) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  // The screen starts below the native header, but the keyboard is measured from the top of the screen.
  const headerHeight = use(HeaderHeightContext) ?? 0;

  return (
    // For guests these screens open as an iOS page sheet, where KeyboardAvoidingView mis-measures;
    // on iOS the scroll view's own keyboard insets handle it. Android: padding (edge-to-edge doesn't resize).
    <KeyboardAvoidingView
      behavior={Platform.OS === 'android' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'android' ? headerHeight : 0}
      style={{ flex: 1, backgroundColor: colors.bgBase }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: spacing.xl,
          paddingTop: (safeTop ? insets.top : 0) + spacing.lg,
          paddingBottom: insets.bottom + spacing.xl,
          gap: spacing.lg,
        }}>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type AuthHeadingProps = {
  lead: string;
  /** Last word(s), in the brand colour — like the web's AuthHeading. */
  accent: string;
  subtitle?: ReactNode;
  /** A step icon instead of the mascot. */
  icon?: { ios: Parameters<typeof Icon>[0]['ios']; android: Parameters<typeof Icon>[0]['android'] };
};

export function AuthHeading({ lead, accent, subtitle, icon }: AuthHeadingProps) {
  const { colors, radius, spacing, type } = useTheme();

  return (
    <View style={{ gap: spacing.sm, marginBottom: spacing.sm }}>
      {icon ? (
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: radius.lg,
            backgroundColor: colors.brandLight,
            borderWidth: 1,
            borderColor: colors.brandGlow,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: spacing.sm,
          }}>
          <Icon ios={icon.ios} android={icon.android} size={26} color={colors.brandText} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md }}>
          <Image
            source={require('@/assets/images/mascot.png')}
            style={{ width: 44, height: 44 }}
            contentFit="contain"
            accessibilityIgnoresInvertColors
          />
          <Text style={[type.heading, { color: colors.textMain }]}>
            Flavour<Text style={{ color: colors.brandText }}>.AI</Text>
          </Text>
        </View>
      )}
      <Text accessibilityRole="header" style={[type.display, { color: colors.textMain }]}>
        {lead} <Text style={{ color: colors.brandText }}>{accent}</Text>
      </Text>
      {subtitle ? <Text style={[type.body, { color: colors.textMuted }]}>{subtitle}</Text> : null}
    </View>
  );
}

/** "Question? Action" line under a form. */
export function AuthFooter({ question, action, onPress }: { question: string; action: string; onPress: () => void }) {
  const { colors, type } = useTheme();
  return (
    <Text style={[type.body, { color: colors.textMuted, textAlign: 'center' }]}>
      {question}{' '}
      <Text accessibilityRole="link" onPress={onPress} suppressHighlighting style={{ color: colors.brandText, fontFamily: type.bodyStrong.fontFamily }}>
        {action}
      </Text>
    </Text>
  );
}
