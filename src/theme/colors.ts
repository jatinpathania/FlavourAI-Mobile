// Colour tokens, copied from the web kitchen (`app/kitchen/kitchen.css`).
// Screens read these through `useTheme()`; never hardcode colours elsewhere.

export type ColorScheme = 'dark' | 'light';

export type Palette = {
  /** Screen background. */
  bgBase: string;
  /** Panels, tab bar, headers. */
  bgPanel: string;
  /** Cards and list rows. */
  bgCard: string;
  /** Pressed / hovered surfaces. */
  bgHover: string;
  textMain: string;
  textMuted: string;
  brand: string;
  /** Brand-coloured text and icons. Darker than `brand` in light mode, where the emerald is too pale to read on white. */
  brandText: string;
  /** Pressed state of brand-coloured controls. */
  brandHover: string;
  /** Brand tint for chips, selected rows, badges. */
  brandLight: string;
  /** Soft brand glow behind focused / highlighted elements. */
  brandGlow: string;
  /** Text and icons drawn on a brand background (primary buttons use black text, as on the web). */
  onBrand: string;
  border: string;
  borderLight: string;
  /** Sparing highlights only. */
  accent: string;
  /** Errors and destructive actions. */
  danger: string;
  /** Cooking time chips (web: orange-400). */
  orange: string;
  /** Calorie chips and favourites (web: rose-400/500). */
  rose: string;
  /** Translucent backdrop behind sheets and dialogs. */
  overlay: string;
};

export const palettes: Record<ColorScheme, Palette> = {
  dark: {
    bgBase: '#070b09',
    bgPanel: '#0b120e',
    bgCard: '#111a14',
    bgHover: '#1a271e',
    textMain: '#f3f4f6',
    textMuted: '#829a8b',
    brand: '#10b981',
    brandText: '#10b981',
    brandHover: '#34d399',
    brandLight: 'rgba(16, 185, 129, 0.10)',
    brandGlow: 'rgba(16, 185, 129, 0.22)',
    onBrand: '#000000',
    border: '#1a271e',
    borderLight: '#24362a',
    accent: '#a3e635',
    danger: '#f87171',
    orange: '#fb923c',
    rose: '#fb7185',
    overlay: 'rgba(0, 0, 0, 0.6)',
  },
  light: {
    bgBase: '#f7faf8',
    bgPanel: '#ffffff',
    bgCard: '#ffffff',
    bgHover: '#ecf7f1',
    textMain: '#0f1f17',
    textMuted: '#5f7769',
    brand: '#10b981',
    brandText: '#047857',
    brandHover: '#059669',
    brandLight: 'rgba(16, 185, 129, 0.10)',
    brandGlow: 'rgba(16, 185, 129, 0.28)',
    onBrand: '#000000',
    border: '#e2ebe5',
    borderLight: '#cfdcd4',
    accent: '#b5f542',
    danger: '#dc2626',
    orange: '#c2410c',
    rose: '#be123c',
    overlay: 'rgba(15, 31, 23, 0.4)',
  },
};
