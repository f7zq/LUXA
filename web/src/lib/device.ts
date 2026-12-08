/* الجهاز اللي بيقرا الصفحة دلوقتي، من الـuser agent بتاعه. الاسم ده حقيقي، مش صف مخترع:
   الشاشة اللي بتعرض الأجهزة لازم تعرض جهاز واحد صحيح بدل قايمة أجهزة وأوقات مش موجودة. */

function osName(lang: string): string {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  if (/iPhone/.test(ua)) return lang === 'ar' ? 'آيفون' : 'iPhone';
  if (/iPad/.test(ua)) return lang === 'ar' ? 'آيباد' : 'iPad';
  if (/Android/.test(ua)) return lang === 'ar' ? 'أندرويد' : 'Android';
  if (/Windows/.test(ua)) return lang === 'ar' ? 'ويندوز' : 'Windows';
  if (/Mac OS X/.test(ua)) return lang === 'ar' ? 'ماك' : 'Mac';
  if (/Linux/.test(ua)) return lang === 'ar' ? 'لينكس' : 'Linux';
  return '';
}

function browserName(): string {
  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  if (/Edg\//.test(ua)) return 'Edge';
  if (/OPR\//.test(ua)) return 'Opera';
  if (/Firefox\//.test(ua)) return 'Firefox';
  if (/Chrome\//.test(ua)) return 'Chrome';
  if (/Safari\//.test(ua)) return 'Safari';
  return '';
}

export function deviceLabel(lang: string): string {
  const parts = [osName(lang), browserName()].filter(Boolean);
  return parts.length ? parts.join(' · ') : lang === 'ar' ? 'هذا الجهاز' : 'This device';
}

export function nowLabel(lang: string): string {
  const time = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { hour: 'numeric', minute: '2-digit' }).format(new Date());
  return lang === 'ar' ? `الآن ${time}` : `now ${time}`;
}
