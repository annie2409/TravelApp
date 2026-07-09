/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['var(--font-clash)', 'serif'],
        body: ['var(--font-satoshi)', 'sans-serif'],
        mono: ['var(--font-jetbrains)', 'monospace'],
      },
      colors: {
        sand: {
          50:  'var(--sand-50)',
          100: 'var(--sand-100)',
          200: 'var(--sand-200)',
          300: 'var(--sand-300)',
          400: 'var(--sand-400)',
          500: 'var(--sand-500)',
          600: 'var(--sand-600)',
          700: 'var(--sand-700)',
          800: 'var(--sand-800)',
          900: 'var(--sand-900)',
        },
        ocean: {
          400: 'var(--ocean)',
          500: 'var(--ocean)',
          600: 'var(--ocean)',
          700: 'var(--ocean)',
          800: 'var(--ocean)',
          900: 'var(--ocean)',
        },
        ink: {
          50:  'var(--ink-50)',
          100: 'var(--ink-100)',
          200: 'var(--ink-200)',
          300: 'var(--ink-300)',
          400: 'var(--ink-400)',
          500: 'var(--ink-500)',
          600: 'var(--ink-600)',
          700: 'var(--ink-700)',
          800: 'var(--ink-800)',
          850: 'var(--ink-850)',
          900: 'var(--ink-900)',
          950: 'var(--ink-950)',
        },
      },
      animation: {
        'fade-in': 'fadeIn 0.4s ease forwards',
        'slide-up': 'slideUp 0.3s ease forwards',
        'slide-right': 'slideRight 0.3s ease forwards',
        'ping-once': 'ping 0.6s ease-out 1',
      },
      keyframes: {
        fadeIn: { from: { opacity: 0 }, to: { opacity: 1 } },
        slideUp: { from: { opacity: 0, transform: 'translateY(12px)' }, to: { opacity: 1, transform: 'translateY(0)' } },
        slideRight: { from: { opacity: 0, transform: 'translateX(-12px)' }, to: { opacity: 1, transform: 'translateX(0)' } },
      },
    },
  },
  plugins: [],
};
