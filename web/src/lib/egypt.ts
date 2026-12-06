/* البلد اللي الزائر بيشوف بيه صفحة الاشتراك: قيمة واحدة، ومن مكان واحد بس.
   لو الباك إند رجّع بلد الزائر، بتحطّها في window.__LUXA_COUNTRY__ (كود ISO من حرفين) قبل ما الصفحة تترسم،
   وساعتها هي اللي بتحكم ومفيش أي حاجة تانية بتتقرا. لغاية ما ده يحصل، القرار في المتصفح:
   المنطقة الزمنية الأول (أدق إشارة متاحة بدون شبكة ولا أذونات)، وبعدين منطقة لغة المتصفح.
   لو الاتنين مش معروفين بترجع XX، والزائر بيشوف الصفحة العادية. */

export const SERVER_COUNTRY_GLOBAL = '__LUXA_COUNTRY__';

export function serverCountry(): string | null {
  const host = globalThis as unknown as Record<string, unknown>;
  const value = host[SERVER_COUNTRY_GLOBAL];
  return typeof value === 'string' && /^[A-Za-z]{2}$/.test(value) ? value.toUpperCase() : null;
}

export function visitorCountry(): string {
  const fromServer = serverCountry();
  if (fromServer) return fromServer;

  try {
    if (Intl.DateTimeFormat().resolvedOptions().timeZone === 'Africa/Cairo') return 'EG';
  } catch {
    /* no timezone available */
  }

  try {
    const langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    for (const tag of langs) {
      const region = tag.split(/[-_]/)[1];
      if (region && /^[A-Za-z]{2}$/.test(region)) return region.toUpperCase();
    }
  } catch {
    /* no language available */
  }

  return 'XX';
}

export function isEgyptVisitor(): boolean {
  return visitorCountry() === 'EG';
}
