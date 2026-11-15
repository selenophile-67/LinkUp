/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef4ff',
          100: '#dbe7ff',
          200: '#bed4ff',
          300: '#91b7ff',
          400: '#5d90ff',
          500: '#356dff',
          600: '#1a53f0',
          700: '#1642d4',
          800: '#1838ab',
          900: '#1a3586',
          950: '#142155',
        },
        ink: {
          50: '#f6f7f9',
          100: '#eceef2',
          200: '#d5dae3',
          300: '#b1bac9',
          400: '#8593a8',
          500: '#65758d',
          600: '#505e74',
          700: '#414d5f',
          800: '#384251',
          900: '#0f172a',
        },
        canvas: '#f4f6f9',
        line: '#e4e9f0',
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(15,23,42,0.04), 0 8px 24px -12px rgba(15,23,42,0.12)',
        lift: '0 20px 40px -24px rgba(15,23,42,0.28)',
        ring: '0 0 0 4px rgba(53,109,255,0.14)',
      },
      borderRadius: {
        card: '16px',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: 0, transform: 'translateY(8px)' },
          '100%': { opacity: 1, transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-400px 0' },
          '100%': { backgroundPosition: '400px 0' },
        },
      },
      animation: {
        'fade-up': 'fade-up .35s ease-out both',
        shimmer: 'shimmer 1.4s linear infinite',
      },
    },
  },
  plugins: [],
};
