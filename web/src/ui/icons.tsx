/* One stroke icon set for the whole interface. Every icon is a 24×24 path drawn with currentColor. */
const P = {
  home: 'M3.5 11.2 12 4l8.5 7.2V20a1 1 0 0 1-1 1h-5v-6h-5v6h-5a1 1 0 0 1-1-1z',
  book: 'M5 19.5V5.2A1.7 1.7 0 0 1 6.7 3.5H19v15.3H6.7A1.7 1.7 0 0 0 5 20.5',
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
  chevron: 'M9.5 5.5 16 12l-6.5 6.5',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3.2 14H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 3.2V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 20.8 10H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.4 1z',
  user: 'M12 12.4a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5a7.5 7.5 0 0 1 15 0',
  check: 'M4.5 12.5l5 5 10-11',
  close: 'M6 6l12 12M18 6 6 18',
  dots: 'M6 12h.01M12 12h.01M18 12h.01',
} as const;

export type IconName = keyof typeof P;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
      <path d={P[name]} />
    </svg>
  );
}

/** The LUXA mark: the two-node monogram that sits in the gold tile in the top bar. */
export function LogoMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 5v11.5A2.5 2.5 0 0 0 9.5 19H17" />
      <path d="M7 5l8 2" />
      <circle cx="7" cy="5" r="2" />
      <circle cx="15" cy="7" r="2.4" />
      <circle cx="17.5" cy="19" r="2" />
    </svg>
  );
}
