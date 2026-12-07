/* A body of text with any link in it shown short and tappable instead of as a wall of characters, and wrapped so a
   run with no spaces can never push its box wider than the column it sits in. */
const URL_RE = /(https?:\/\/[^\s]+)/g;

function short(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, '');
    return host + '/…';
  } catch {
    return url.slice(0, 24) + '…';
  }
}

export function AutoText({ text }: { text: string }) {
  const parts = text.split(URL_RE);
  return (
    <span className="block [overflow-wrap:anywhere]">
      {parts.map((part, i) =>
        part.startsWith('http://') || part.startsWith('https://') ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noreferrer noopener"
            dir="ltr"
            className="break-all underline decoration-dotted underline-offset-2"
          >
            {short(part)}
          </a>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </span>
  );
}
