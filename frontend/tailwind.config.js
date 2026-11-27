/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        volt: {
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706',
        },
        vedanta: {
          navy: '#003366',
          blue: '#025091',
          teal: '#0a6c9e',
          green: '#78be20',
          darkgreen: '#5c9616',
          lightgreen: '#a6db4d',
          accent: '#84cc16'
        }
      }
    },
  },
  plugins: [],
}
