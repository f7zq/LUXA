/* One stroke icon set for the whole interface. Every icon is a 24×24 path drawn with currentColor. */
const P = {
  home: 'M3.5 11.2 12 4l8.5 7.2V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z',
  book: 'M12 7.1C10.4 5.8 8.4 5.1 6 5.1c-1 0-1.9.1-2.7.3v12.8c.8-.2 1.7-.3 2.7-.3 2.4 0 4.4.7 6 2 1.6-1.3 3.6-2 6-2 1 0 1.9.1 2.7.3V5.4c-.8-.2-1.7-.3-2.7-.3-2.4 0-4.4.7-6 2zM12 7.1v12.8',
  sparkle: 'M12 3v3.2M12 17.8V21M4.9 7.4l2.3 2.3M16.8 14.3l2.3 2.3M3 12h3.2M17.8 12H21M4.9 16.6l2.3-2.3M16.8 9.7l2.3-2.3',
  star: 'M12 3.4l2.7 5.6 6.1.8-4.5 4.2 1.2 6.1-5.5-3-5.5 3 1.2-6.1L3.2 9.8l6.1-.8z',
  users: 'M15.5 20v-1.7a3.8 3.8 0 0 0-3.8-3.8H6.8A3.8 3.8 0 0 0 3 18.3V20M9.2 11.2a3.6 3.6 0 1 0 0-7.2 3.6 3.6 0 0 0 0 7.2M21 20v-1.7a3.8 3.8 0 0 0-2.9-3.7M15.4 4.1a3.6 3.6 0 0 1 0 7',
  gamepad: 'M8.5 8.5h7A4.5 4.5 0 0 1 20 13v2.5a3.5 3.5 0 0 1-6.2 2.2l-.6-.7h-2.4l-.6.7A3.5 3.5 0 0 1 4 15.5V13a4.5 4.5 0 0 1 4.5-4.5zM7.6 12.4h1.8M8.5 11.5v1.8M15.6 12.6h.01M17.2 13.9h.01',
  message: 'M20.5 14.5a1.8 1.8 0 0 1-1.8 1.8H7.6L4 19.6V5.8A1.8 1.8 0 0 1 5.8 4h12.9a1.8 1.8 0 0 1 1.8 1.8z',
  bell: 'M18 8.6a6 6 0 1 0-12 0c0 6-2.4 6-2.4 7.6h16.8C20.4 14.6 18 14.6 18 8.6M10 19.4a2.2 2.2 0 0 0 4 0',
  search: 'M20.5 20.5l-4-4M18.2 11a7.2 7.2 0 1 1-14.4 0 7.2 7.2 0 0 1 14.4 0z',
  heart: 'M12 20s-7.5-4.4-7.5-9.4A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7.5 3c0 5-7.5 9.4-7.5 9.4z',
  comment: 'M20.5 12a8.5 8.5 0 0 1-12.3 7.6L3.5 20.5l1-4.4A8.5 8.5 0 1 1 20.5 12z',
  share: 'M4 12v7a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 19v-7M12 15V3.8M8.2 7.4 12 3.6l3.8 3.8',
  bookmark: 'M6.5 4.5h11a1 1 0 0 1 1 1v15l-6.5-4.4L5.5 20.5v-15a1 1 0 0 1 1-1z',
  image: 'M4.5 5.5h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM4 15l4.5-4.2 4 3.6 3-2.6 4.5 4M15.6 9.4h.01',
  video: 'M3.5 7.5a1.6 1.6 0 0 1 1.6-1.6h8.3a1.6 1.6 0 0 1 1.6 1.6v9a1.6 1.6 0 0 1-1.6 1.6H5.1a1.6 1.6 0 0 1-1.6-1.6zM15 10.6l5-2.6v8l-5-2.6',
  poll: 'M6 20V10M12 20V4M18 20v-6',
  plus: 'M12 5.5v13M5.5 12h13',
  play: 'M7 4.5l12 7.5-12 7.5z',
  pause: 'M9.5 5.5v13M14.5 5.5v13',
  stop: 'M8 8h8v8H8z',
  chevron: 'M9.5 5.5 16 12l-6.5 6.5',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.2 14H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 3.2V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 20.8 10H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.4 1z',
  user: 'M12 12.4a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0',
  check: 'M4.5 12.5l5 5 10-11',
  close: 'M6 6l12 12M18 6 6 18',
  dots: 'M6 12h.01M12 12h.01M18 12h.01',
  reply: 'M9 7 4 12l5 5M4 12h9a6 6 0 0 1 6 6v1',
  plane: 'M4 12 20.5 4l-8 16.5-2-6.5-6.5-2z',
  flag: 'M6 3.5v17M6 4.6h9.2l-1.3 3.3 1.3 3.3H6',
  eyeOff: 'M3 3.2 21 21M10.6 6.3A9.4 9.4 0 0 1 12 6.2c5 0 9 5.8 9 5.8a17 17 0 0 1-3.3 3.6M6.3 8.5A17 17 0 0 0 3 12s4 5.8 9 5.8a9.3 9.3 0 0 0 3.1-.5M9.9 10a3 3 0 0 0 4.2 4.2',
  eye: 'M2.9 12S6.9 6.2 12 6.2 21.1 12 21.1 12 17.1 17.8 12 17.8 2.9 12 2.9 12zM12 14.6a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2z',
  bellOff: 'M9.4 5.4A5 5 0 0 1 17 9c0 3.9 1.4 5.4 2 5.9M6 9a6 6 0 0 1 .7-2.8M4.9 15.4C5.5 14.6 6 13.5 6 9M4 20h16M10 20a2 2 0 0 0 4 0',
  link: 'M10.2 13.6a4 4 0 0 0 5.6 0l2.6-2.6a4 4 0 0 0-5.7-5.6l-1.1 1.1M13.8 10.4a4 4 0 0 0-5.6 0l-2.6 2.6a4 4 0 0 0 5.7 5.6l1.1-1.1',
  smile: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01',
  arrowUpRight: 'M7.5 16.5 16.5 7.5M9.5 7.5h7v7',
  mail: 'M3.5 6.5h17v11h-17zM3.5 7l8.5 6 8.5-6',
  key: 'M11.5 9.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M11.5 9.5H20M17 9.5v3.5M20 9.5v2.5',
  shield: 'M12 3.5 19 6v5.5c0 4.3-3 7.2-7 9-4-1.8-7-4.7-7-9V6z',
  device: 'M8.5 3.5h7a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 19V5a1.5 1.5 0 0 1 1.5-1.5zM10.8 17.4h2.4',
  download: 'M12 3.6v11.2M8.2 11.2 12 15l3.8-3.8M4.5 17.5v1.4a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-1.4',
  trash: 'M4.5 6.5h15M9.5 6.5V4.6a1.1 1.1 0 0 1 1.1-1.1h2.8a1.1 1.1 0 0 1 1.1 1.1v1.9M6.5 6.5l.8 12.4a1.6 1.6 0 0 0 1.6 1.5h6.2a1.6 1.6 0 0 0 1.6-1.5l.8-12.4M10.2 10.5v6M13.8 10.5v6',
  headphones: 'M4.5 14.6v-2.1a7.5 7.5 0 0 1 15 0v2.1M4.5 14.6a1.8 1.8 0 0 1 1.8-1.8h.9a1 1 0 0 1 1 1v3.4a1 1 0 0 1-1 1h-.9a1.8 1.8 0 0 1-1.8-1.8zM19.5 14.6a1.8 1.8 0 0 0-1.8-1.8h-.9a1 1 0 0 0-1 1v3.4a1 1 0 0 0 1 1h.9a1.8 1.8 0 0 0 1.8-1.8z',
  quote: 'M9.6 7.4H6.3A1.8 1.8 0 0 0 4.5 9.2v2.5a1.8 1.8 0 0 0 1.8 1.8h1.4c0 2.1-1 3.2-3 3.6M19.5 7.4h-3.3a1.8 1.8 0 0 0-1.8 1.8v2.5a1.8 1.8 0 0 0 1.8 1.8h1.4c0 2.1-1 3.2-3 3.6',
  trophy: 'M8 4.5h8v4.2a4 4 0 0 1-8 0zM8 5.6H5.4v1.6A3.1 3.1 0 0 0 8 10.3M16 5.6h2.6v1.6a3.1 3.1 0 0 1-2.6 3.1M12 12.7v3.2M9.2 19.5h5.6M10.4 15.9h3.2',
  flame: 'M12 20.5c3 0 5.2-2 5.2-5 0-3.6-3.2-4.9-3.2-8.5 0 0-2 1.2-2 3.6 0 1.4-1 2.2-1.8 1.4-.6-.6-.7-1.6-.7-1.6-1.2 1-2.7 2.8-2.7 5.1 0 3 2.2 5 5.2 5z',
  moon: 'M20 14.6A8.5 8.5 0 0 1 9.4 4 8.5 8.5 0 1 0 20 14.6z',
  layers: 'M12 3.6 21 8.1l-9 4.5L3 8.1zM3 12.4l9 4.5 9-4.5M3 16.4l9 4.5 9-4.5',
  grad: 'M2.6 8.5 12 4l9.4 4.5L12 13zM6.6 10.7V15c0 1.7 2.4 3 5.4 3s5.4-1.3 5.4-3v-4.3M21.4 8.5v5',
  grid: 'M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z',
  calendar: 'M4.5 6.5h15v14h-15zM4.5 10.5h15M8.5 4v4M15.5 4v4M9.6 14.6l1.9 1.9 3.4-3.4',
  pencil: 'M4.6 19.4h3.6L19 8.6a2.2 2.2 0 0 0-3.1-3.1L5.1 16.2zM14.6 6.9l2.5 2.5',
} as const;

export type IconName = keyof typeof P;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  /* The three dots are drawn as filled circles: as stroke segments they were a hairline at 15px and the button
     read as an empty square. */
  if (name === 'dots') {
    return (
      <svg viewBox='0 0 24 24' width={size} height={size} aria-hidden='true' fill='currentColor' stroke='none'>
        <circle cx='6' cy='12' r='1.9' />
        <circle cx='12' cy='12' r='1.9' />
        <circle cx='18' cy='12' r='1.9' />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d={P[name]} />
    </svg>
  );
}

/** The LUXA mark: the two-node monogram that sits in the gold tile in the top bar. */
/** The brand mark: the K of the icon tile, monochrome and tile-less so it sits beside the wordmark at the
    same weight it had before. Same 24-unit box and the same currentColor, so it inherits gold or ink wherever
    it renders. The glyph is the one in /icons/favicon-v2.svg, not a redrawn letter. */
export function LogoMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <text
        x="12"
        y="12"
        textAnchor="middle"
        dominantBaseline="central"
        fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
        fontWeight={700}
        fontSize={19}
        fill="currentColor"
        stroke="none"
      >
        K
      </text>
    </svg>
  );
}
