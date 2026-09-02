/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#f5f6f8',
        surface: '#ffffff',
        ink: {
          DEFAULT: '#1a1d23',
          soft: '#5b6472',
          faint: '#9aa4b2',
        },
        brand: {
          50: '#eef7ff',
          100: '#d9edff',
          200: '#bce0ff',
          300: '#8ecdff',
          400: '#59b0ff',
          500: '#328ffb',
          600: '#1d70f1',
          700: '#1659dc',
          800: '#1849b2',
          900: '#19418c',
        },
        bmr: '#6366f1',
        burn: '#f97316',
        total: '#10b981',
        strength: '#8b5cf6',
      },
      borderRadius: {
        xl2: '1rem',
        xl3: '1.25rem',
      },
      boxShadow: {
        card: '0 1px 2px rgba(16,24,40,0.04), 0 4px 16px rgba(16,24,40,0.06)',
        pop: '0 8px 32px rgba(16,24,40,0.14)',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          '"PingFang SC"',
          '"Hiragino Sans GB"',
          '"Microsoft YaHei"',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
