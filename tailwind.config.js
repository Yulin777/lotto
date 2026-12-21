/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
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
        bg:              { DEFAULT: '#FAF9F7', dark: '#161618' },
        surface:         { DEFAULT: '#FFFFFF', dark: '#1E1E22' },
        surfaceElevated: { DEFAULT: '#F3F3F5', dark: '#25252A' },
        text:            { DEFAULT: '#111113', dark: '#E2E2E6' },
        textSecondary:   { DEFAULT: '#666670', dark: '#9898A2' },
        textMuted:       { DEFAULT: '#9898A2', dark: '#6E6E78' },
        border:          { DEFAULT: '#E6E6EA', dark: '#2C2C33' },
        primary:         { DEFAULT: '#111113', dark: '#D4D4DA', light: '#EFEFF2', 'light-dark': '#2A2A30' },
        accent:          { DEFAULT: '#4F46E5', dark: '#818CF8' },
        strong:          { DEFAULT: '#D97706', dark: '#E0A040' },
        success:         { DEFAULT: '#16A34A', dark: '#22C55E' },
        danger:          { DEFAULT: '#DC2626', dark: '#EF4444' },
        miss:            { DEFAULT: '#9898A2', dark: '#6E6E78' },
        pro:             { DEFAULT: '#4F46E5', dark: '#818CF8' },
        cell:            { DEFAULT: '#F3F3F5', dark: '#25252A' },
      },
      fontSize: {
        heading:     ['24px', { lineHeight: '32px', fontWeight: '600' }],
        subheading:  ['17px', { lineHeight: '24px', fontWeight: '600' }],
        body:        ['15px', { lineHeight: '22px', fontWeight: '400' }],
        bodySmall:   ['13px', { lineHeight: '19px', fontWeight: '400' }],
        caption:     ['12px', { lineHeight: '16px', fontWeight: '500' }],
        number:      ['18px', { lineHeight: '22px', fontWeight: '600' }],
        numberLarge: ['26px', { lineHeight: '32px', fontWeight: '600' }],
      },
      fontFamily: {
        mono: ['monospace'],
      },
      spacing: {
        touch:         '44px',
        cardPadding:   '16px',
        cardGap:       '12px',
        sectionGap:    '20px',
        screenPadding: '16px',
      },
      borderRadius: {
        sm:   '8px',
        md:   '12px',
        lg:   '16px',
        xl:   '24px',
        full: '9999px',
      },
    },
  },
  plugins: [],
};
