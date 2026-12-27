/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  // There is no dark theme. NativeWind crashes on `pnpm web` with the default, 'media'.
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#3B2340', soft: '#6A5570', faint: '#75637A' },
        cream: '#FFFAF3',
        line: { DEFAULT: '#EFE3DA', edge: '#E0D0C6' },
        sky: { DEFAULT: '#BFE6F7', deep: '#8CC9E6' },
        coral: { DEFAULT: '#D93D62', edge: '#A8284A', soft: '#FFE3E6' },
        ocean: { DEFAULT: '#1F7A9C', edge: '#155C77', soft: '#DDF2FB' },
        grape: { DEFAULT: '#7A63C9', edge: '#5B47A3', soft: '#EBE6FF' },
        mint: { DEFAULT: '#1F8059', edge: '#145F41', soft: '#D8F5E6' },
        butter: { DEFAULT: '#FFC94D', edge: '#DFA21F', soft: '#FFF0C9' },
      },
      fontFamily: {
        display: ['Fredoka_600SemiBold'],
        body: ['Nunito_600SemiBold'],
        strong: ['Nunito_800ExtraBold'],
      },
    },
  },
};
