/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        dark: {
          950: '#000000',
          900: '#050507',
          800: '#0a0a0f',
          700: '#12121a',
          600: '#1c1c28',
          500: '#2a2a3c'
        },
        silver: {
          100: '#ffffff',
          200: '#f8fafc',
          300: '#e2e8f0',
          400: '#cbd5e1',
          500: '#94a3b8',
          600: '#64748b'
        }
      },
      backgroundImage: {
        'silver-gradient': 'linear-gradient(135deg, #ffffff 0%, #cbd5e1 50%, #94a3b8 100%)',
        'chrome-border': 'linear-gradient(135deg, rgba(255,255,255,0.3) 0%, rgba(255,255,255,0.05) 100%)'
      }
    },
  },
  plugins: [],
}
