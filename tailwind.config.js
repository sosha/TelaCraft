/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx,html}",
  ],
  theme: {
    extend: {
      colors: {
        dark: {
          900: '#0b0e14',
          800: '#1e2227',
        },
        slate: {
          900: '#0f172a',
        },
        zinc: {
          950: '#09090b',
        }
      }
    },
  },
  plugins: [],
}
