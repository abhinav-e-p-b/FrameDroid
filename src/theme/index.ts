// FrameDroid Design System — dark-first, Material Design 3 inspired
export const Colors = {
  // Core backgrounds
  background: '#0B0F14',
  surface: '#161B22',
  surfaceElevated: '#1F2630',
  surfaceBorder: '#2A3440',

  // Brand
  primary: '#00E676',
  primaryDark: '#00C853',
  primaryLight: '#69F0AE',
  accent: '#64FFDA',
  accentDark: '#00BFA5',

  // Text
  text: '#FFFFFF',
  textSecondary: '#9AA4B2',
  textTertiary: '#5A6577',
  textDisabled: '#3A4455',

  // State
  error: '#FF5252',
  errorSurface: '#2D1419',
  warning: '#FFB300',
  warningSurface: '#2D2410',
  success: '#00E676',
  successSurface: '#0D2D1C',
  info: '#40C4FF',

  // Overlays
  overlay20: 'rgba(0,0,0,0.20)',
  overlay40: 'rgba(0,0,0,0.40)',
  overlay60: 'rgba(0,0,0,0.60)',
  overlay80: 'rgba(0,0,0,0.80)',

  // Special
  transparent: 'transparent',
  white: '#FFFFFF',
  black: '#000000',

  // Media type indicators
  videoColor: '#00E676',
  audioColor: '#64FFDA',
  imageColor: '#7C4DFF',
};

export const Typography = {
  fontFamily: {
    regular: 'Inter-Regular',
    medium: 'Inter-Medium',
    semiBold: 'Inter-SemiBold',
    bold: 'Inter-Bold',
  },
  fontSize: {
    xs: 10,
    sm: 12,
    base: 14,
    md: 16,
    lg: 18,
    xl: 20,
    '2xl': 24,
    '3xl': 28,
    '4xl': 32,
    '5xl': 40,
  },
  lineHeight: {
    tight: 1.2,
    normal: 1.5,
    relaxed: 1.75,
  },
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
  '5xl': 64,
};

export const BorderRadius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  full: 9999,
};

export const Shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 1},
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 4},
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 6,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 12,
  },
  glow: {
    shadowColor: '#00E676',
    shadowOffset: {width: 0, height: 0},
    shadowOpacity: 0.6,
    shadowRadius: 16,
    elevation: 8,
  },
};

export const Animation = {
  fast: 150,
  normal: 250,
  slow: 400,
  spring: {
    damping: 15,
    stiffness: 120,
    mass: 1,
  },
};

export const TouchTargets = {
  minSize: 44, // WCAG minimum
  iconButton: 48,
  listItem: 56,
};
