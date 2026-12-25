/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#070706',
        surface: '#0C0C0B',
        graphite: '#11110F',
        'graphite-soft': '#1B1C1E',
        paper: '#F3EEE5',
        muted: '#C9BDAA',
        brass: '#C5A46D',
        'brass-bright': '#DFC28F',
        walnut: '#8A6242',
        alert: '#F09A7A',
      },
      fontFamily: {
        sans: ['"Lay Grotesk"', '"Manrope"', 'system-ui', 'sans-serif'],
        editorial: ['"PP Editorial Old"', 'Georgia', 'serif'],
      },
    },
  },
  plugins: [],
};
