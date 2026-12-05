// A device row says what the session came from, in words a member can read: "آيفون · سفاري" or "كمبيوتر · لينكس · كروم".
// The server stores the raw user-agent; turning it into a name is presentation only, so it lives here and every
// label comes from the dictionary (no hard-coded Arabic or English in the code).
export type NameOf = (key: string) => string;

const has = (ua: string, re: RegExp) => re.test(ua);

export function deviceLabel(ua: string, t: NameOf): string {
  const s = ua || '';
  const system = has(s, /iPhone|iPod/)
    ? 'devIphone'
    : has(s, /iPad/)
      ? 'devIpad'
      : has(s, /Android/)
        ? 'devAndroid'
        : has(s, /Windows/)
          ? 'devWindows'
          : has(s, /Macintosh|Mac OS X/)
            ? 'devMac'
            : has(s, /CrOS/)
              ? 'devChromeOs'
              : has(s, /Linux|X11|Ubuntu|FreeBSD/)
                ? 'devLinux'
                : '';
  // A tablet is an iPad, or an Android that does not call itself mobile; a phone is the rest of the small screens.
  const kind = has(s, /iPad/) || (has(s, /Android/) && !has(s, /Mobile/))
    ? 'devTablet'
    : has(s, /iPhone|iPod|Android|Mobile|Windows Phone/)
      ? 'devPhone'
      : system
        ? 'devComputer'
        : '';
  const browser = has(s, /Edg\/|Edge\//)
    ? 'devEdge'
    : has(s, /OPR\/|Opera/)
      ? 'devOpera'
      : has(s, /Firefox\/|FxiOS/)
        ? 'devFirefox'
        : has(s, /Chrome\/|Chromium\/|CriOS/)
          ? 'devChrome'
          : has(s, /Safari\//)
            ? 'devSafari'
            : '';
  const parts = [kind, system, browser].filter(Boolean).map((k) => t(k));
  return parts.length > 0 ? parts.join(' · ') : t('devUnknown');
}
