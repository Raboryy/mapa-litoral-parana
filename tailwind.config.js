/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/js/**/*.js', './scripts/build.mjs'],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#113524',
          dark: '#0B2217',
          card: '#194832',
          map: '#1B5E3A'
        },
        cream: {
          DEFAULT: '#F7F2E7',
          dark: '#EAE1CE',
          item: '#EFE8D8'
        },
        ink: '#11241B',
        terracotta: '#F25C05',
        ochre: '#F7C318',
        lime: '#B8D935',
        cobalt: '#1D3494',
        coral: {
          DEFAULT: '#E62E2D',
          ui: '#C81E1D'
        },
        wine: '#59162B'
      },
      fontFamily: {
        editorial: ['"Fraunces"', 'Georgia', 'serif'],
        display: ['"Syne"', 'system-ui', 'sans-serif'],
        sans: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        nav: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif']
      },
      boxShadow: {
        gravura: '4px 4px 0px #0B2217',
        'gravura-ink': '4px 4px 0px #11241B',
        'gravura-terracotta': '3px 3px 0px #F25C05'
      }
    }
  },
  plugins: []
};