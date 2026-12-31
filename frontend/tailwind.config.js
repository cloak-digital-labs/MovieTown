/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#070708',
          900: '#0b0b0d',
          850: '#101013',
          800: '#16161a',
          750: '#1c1c22',
          700: '#25252c',
          600: '#34343d',
          500: '#4a4a55',
        },
        brand: {
          DEFAULT: '#e50914',
          400: '#ff3b45',
          500: '#e50914',
          600: '#c40812',
          700: '#9c0610',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        card: '0 18px 45px -22px rgba(0, 0, 0, 0.85)',
        glow: '0 0 0 1px rgba(229, 9, 20, 0.35), 0 18px 50px -20px rgba(229, 9, 20, 0.45)',
      },
      backgroundImage: {
        'hero-fade': 'linear-gradient(to top, #070708 2%, rgba(7,7,8,0.72) 38%, rgba(7,7,8,0.12) 78%)',
      },
    },
  },
  plugins: [],
};
