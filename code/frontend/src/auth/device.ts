// One browser, one fingerprint: the parts of it a page cannot fake, hashed. The server uses it to see several
// accounts signing in from the same device, and nothing else. Lowercase hex, which is the shape it checks for.
export async function deviceHash(): Promise<string> {
  const parts = [navigator.userAgent, navigator.language, `${screen.width}x${screen.height}`, screen.colorDepth,
    Intl.DateTimeFormat().resolvedOptions().timeZone, navigator.hardwareConcurrency];
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(parts.join('|')));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
