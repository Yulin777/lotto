/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './features/**/*.{js,jsx,ts,tsx}',
    './lib/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        bg:              { DEFAULT: '#F5F5F7', dark: '#0F0F14' },
        surface:         { DEFAULT: '#FFFFFF', dark: '#1C1C24' },
        surfaceElevated: { DEFAULT: '#FFFFFF', dark: '#262630' },
        text:            { DEFAULT: '#1A1A2E', dark: '#F0F0F5' },
        textSecondary:   { DEFAULT: '#6B7280', dark: '#9CA3AF' },
        textMuted:       { DEFAULT: '#9CA3AF', dark: '#6B7280' },
        border:          { DEFAULT: '#E5E7EB', dark: '#2D2D3A' },
        primary:         { DEFAULT: '#DC2626', dark: '#EF4444', light: '#FEE2E2', 'light-dark': '#3B1111' },
        strong:          { DEFAULT: '#F59E0B', dark: '#FBBF24' },
        success:         { DEFAULT: '#22C55E' },
        miss:            { DEFAULT: '#9CA3AF', dark: '#6B7280' },
        pro:             { DEFAULT: '#7C3AED' },
      },
      fontSize: {
        heading:     ['24px', { lineHeight: '32px', fontWeight: '700' }],
        subheading:  ['18px', { lineHeight: '24px', fontWeight: '600' }],
        body:        ['16px', { lineHeight: '24px', fontWeight: '400' }],
        bodySmall:   ['14px', { lineHeight: '20px', fontWeight: '400' }],
        caption:     ['12px', { lineHeight: '16px', fontWeight: '500' }],
        number:      ['20px', { lineHeight: '24px', fontWeight: '700' }],
        numberLarge: ['28px', { lineHeight: '32px', fontWeight: '700' }],
      },
      fontFamily: {
        mono: ['Courier'],
      },
      spacing: {
        touch:         '44px',
        cardPadding:   '16px',
        cardGap:       '12px',
        sectionGap:    '24px',
        screenPadding: '16px',
      },
      borderRadius: {
        sm:   '8px',
        md:   '12px',
        lg:   '16px',
        xl:   '24px',
        full: '9999px',
      },
      // Note: React Native shadows use native props (shadowColor, shadowOffset, etc.)
      // not CSS box-shadow strings. NativeWind's built-in shadow-sm/shadow-md/shadow-lg
      // utilities map to native shadow props. Custom boxShadow tokens are omitted
      // because they would be no-ops on device.
      // Dark mode elevation: use border-border dark:border-border-dark instead of shadows.
    },
  },
  plugins: [],
};
