/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        nexora: {
          navy: '#090D18',
          'navy-light': '#111827',
          'navy-dark': '#050811',
          electric: '#6D7CFF',
          'electric-hover': '#5B6CFA',
          'electric-light': '#EEF2FF',
          violet: '#A78BFA',
          cyan: '#38BDF8',
          ivory: '#EEF2F9',
          sidebar: '#F8FAFE',
          surface: '#FFFFFF',
          muted: '#64748B',
          teal: '#10B981',
          border: 'rgba(15, 23, 42, 0.09)',
          'border-dark': 'rgba(255, 255, 255, 0.11)',
          'dark-bg': '#070B14',
          'dark-sidebar': '#0D1323',
          'dark-surface': '#111827',
          'dark-card': '#161F33'
        }
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Plus Jakarta Sans', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        glass: '18px',
        'glass-lg': '22px',
      },
      boxShadow: {
        'nexora-xs': '0 1px 2px rgba(15, 23, 42, 0.05)',
        'nexora-sm': '0 4px 14px -2px rgba(15, 23, 42, 0.08)',
        'nexora-md': '0 12px 32px -6px rgba(15, 23, 42, 0.14)',
        'nexora-lg': '0 24px 56px -12px rgba(15, 23, 42, 0.25)',
        'glass-glow': '0 0 0 1px rgba(113, 133, 255, 0.28), 0 12px 32px -8px rgba(113, 133, 255, 0.35)'
      },
      transitionTimingFunction: {
        apple: 'cubic-bezier(0.22, 1, 0.36, 1)',
      }
    },
  },
  plugins: [],
}
