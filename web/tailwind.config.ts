import type { Config } from 'tailwindcss';

/* LUXA tokens. The mockup set (docs/design/mockups/README.md) fixes these values:
   background #0b0b0d, surface #17171b, gold #d8b15e, Noto Kufi Arabic for Arabic and Inter for Latin.
   Black and gold only; navy is kept for the admin option and appears nowhere else. */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        page: '#0c0c0d',
        bg: '#0b0b0d',
        surface: '#17171b',
        surface2: '#202025',
        surface3: '#131315',
        line: '#2a282d',
        lineWarm: '#39342c',
        ink: '#f5f2eb',
        ink2: '#c6c0b4',
        ink3: '#928b80',
        gold: '#d8b15e',
        goldBright: '#e9c879',
        goldInk: '#211706',
        ok: '#5fe0ad',
        danger: '#ff8d91',
        navy: '#5b8cff',
      },
      fontFamily: {
        ar: ['"LUXA Arabic"', '"Noto Kufi Arabic"', 'system-ui', 'sans-serif'],
        en: ['"LUXA Latin"', 'system-ui', 'sans-serif'],
      },
      spacing: {
        topbar: '62px',
        tabbar: '88px',
        nav: '252px',
        aux: '248px',
        feed: '620px',
        page: '16px',
      },
      borderRadius: { md: '14px', lg: '18px', xl: '22px' },
      fontSize: {
        eyebrow: ['10px', { letterSpacing: '0.16em', lineHeight: '1.2', fontWeight: '700' }],
        meta: ['12px', { lineHeight: '1.5' }],
        sm2: ['13px', { lineHeight: '1.6' }],
        base2: ['15px', { lineHeight: '1.7' }],
        body2: ['16px', { lineHeight: '1.95' }],
        title: ['26px', { lineHeight: '1.2', letterSpacing: '-0.01em' }],
        hero: ['34px', { lineHeight: '1.15' }],
      },
      backgroundImage: {
        goldgrad: 'linear-gradient(160deg,#e8c77c 0%,#d8b15e 46%,#b8913f 100%)',
        story: 'radial-gradient(120% 90% at 30% 15%, #6d5a35 0%, #3a3021 42%, #191712 100%)',
        wordart: 'radial-gradient(90% 120% at 18% 0%, #4a3c22 0%, #2a2318 38%, #16140f 100%)',
        media: 'radial-gradient(120% 130% at 20% 0%, #8a7440 0%, #5c4c2c 40%, #2b2519 100%)',
      },
      boxShadow: { gold: '0 6px 18px rgba(216,177,94,0.18)' },
      maxWidth: { shell: '1400px' },
    },
  },
  plugins: [],
} satisfies Config;
