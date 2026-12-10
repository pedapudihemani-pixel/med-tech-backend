/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Manrope', 'system-ui', 'sans-serif'],
      },
      colors: {
        brand: {
          navy: '#102746',
          navyDark: '#0A1C33',
          navyLight: '#1B3D6B',
          teal: '#078F91',
          tealDark: '#056C6E',
          tealBright: '#0CA4A6',
          tealLight: '#E6F6F6',
          gold: '#E99A27',
          goldDark: '#C77E15',
          goldLight: '#FDF5E9',
          cyan: '#0CA4A6',
          orange: '#E99A27',
        },
      },
      borderRadius: {
        DEFAULT: '6px',
        sm: '4px',
        md: '6px',
        lg: '6px',
        xl: '6px',
        '2xl': '6px',
        '3xl': '6px',
      },
    },
  },
  plugins: [],
};
