import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { ColorValue, StyleProp, ViewStyle } from 'react-native';

type SymbolNames = Exclude<SymbolViewProps['name'], string>;

type IconProps = {
  /** SF Symbol name (iOS). */
  ios: NonNullable<SymbolNames['ios']>;
  /** Material Symbol name (Android and web). */
  android: NonNullable<SymbolNames['android']>;
  size?: number;
  color: ColorValue;
  style?: StyleProp<ViewStyle>;
};

/** Platform-native icon: SF Symbols on iOS, Material Symbols on Android. Decorative by default. */
export function Icon({ ios, android, size = 20, color, style }: IconProps) {
  return (
    <SymbolView
      name={{ ios, android, web: android }}
      size={size}
      tintColor={color}
      style={[{ width: size, height: size }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
