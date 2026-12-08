import type { Config } from 'tailwindcss';

/* LUXA tokens. The mockup set (docs/design/mockups/README.md) fixes the palette: background #0b0b0d,
   surface #17171b, gold #d8b15e, Noto Kufi Arabic for Arabic and Inter for Latin.
   Every colour resolves to a CSS variable declared in src/styles/index.css, so the same class works in the
   dark and the light theme and no component carries a literal colour. Black and gold only; navy is kept for
   the admin option and appears nowhere else. */
const token = (name: string) => `rgb(var(--luxa-${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        page: token('page'),
        bg: token('bg'),
        surface: token('surface'),
        surface2: token('surface2'),
        surface3: token('surface3'),
        field: token('field'),
        tabbar: token('tabbar'),
        wordFoot: token('wordfoot'),
        segActive: token('segactive'),
        line: token('line'),
        lineWarm: token('line-warm'),
        ink: token('ink'),
        inkStrong: token('ink-strong'),
        ink2: token('ink2'),
        ink3: token('ink3'),
        gold: token('gold'),
        goldBright: token('gold-bright'),
        goldInk: token('gold-ink'),
        goldMarkInk: token('gold-mark-ink'),
        ok: token('ok'),
        danger: token('danger'),
        navy: token('navy'),
        photoInk: token('photo-ink'),
        scrim: token('scrim'),
      },
      fontFamily: {
        /* الأرقام الهندية من خط نسخي: الكوفي يرسم ١ شرطة مصمتة تشبه الفاصل. المدى في @font-face يحصر الخط في الأرقام. */
        ar: ['"LUXA Digits"', '"LUXA Arabic"', '"Noto Kufi Arabic"', 'system-ui', 'sans-serif'],
        /* الأرقام الهندية مش في Inter، فلازم الخط العربي يكون في السلسلة قبل system-ui وإلا الرقم بيطلع من خط تاني */
        en: ['"LUXA Latin"', '"LUXA Digits"', '"LUXA Arabic"', 'system-ui', 'sans-serif'],
      },
      spacing: {
        topbar: '56px',
        tabbar: '58px',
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
        goldgrad:
          'linear-gradient(160deg,rgb(var(--luxa-gold-fill-from)) 0%,rgb(var(--luxa-gold-fill-mid)) 46%,rgb(var(--luxa-gold-fill-to)) 100%)',
        avatarGold: 'linear-gradient(165deg,rgb(var(--luxa-avatar-from)) 0%,rgb(var(--luxa-avatar-to)) 100%)',
        story:
          'radial-gradient(120% 90% at 30% 15%, rgb(var(--luxa-story-0)) 0%, rgb(var(--luxa-story-1)) 42%, rgb(var(--luxa-story-2)) 100%)',
        wordart:
          'radial-gradient(90% 120% at 18% 0%, rgb(var(--luxa-wordart-0)) 0%, rgb(var(--luxa-wordart-1)) 38%, rgb(var(--luxa-wordart-2)) 100%)',
        media:
          'radial-gradient(120% 130% at 20% 0%, rgb(var(--luxa-media-0)) 0%, rgb(var(--luxa-media-1)) 40%, rgb(var(--luxa-media-2)) 100%)',
        storyFoot: 'linear-gradient(180deg, rgb(var(--luxa-scrim) / 0) 40%, rgb(var(--luxa-scrim) / 0.85) 100%)',
        storyTop: 'linear-gradient(180deg, rgb(var(--luxa-scrim) / 0.25) 0%, rgb(var(--luxa-scrim) / 0.55) 100%)',
        navActive: 'linear-gradient(90deg, rgb(var(--luxa-gold) / 0.12), rgb(var(--luxa-gold) / 0.03))',
      },
      boxShadow: {
        gold: 'var(--luxa-shadow-gold)',
        goldBtn: 'var(--luxa-shadow-gold-btn)',
        pop: 'var(--luxa-shadow-pop)',
      },
      maxWidth: { shell: '1400px' },
    },
  },
  plugins: [],
} satisfies Config;
