/* هل الزائر من مصر؟ القرار في المتصفح: المنطقة الزمنية أولًا (أدق إشارة متاحة بدون شبكة أو أذونات)،
   وبعدين لغة المتصفح لو كانت مسجّلة بـ EG. لو الاتنين مش معروفين، الزائر مش مصري وبيشوف الصفحة العادية. */
export function isEgyptVisitor(): boolean {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz === 'Africa/Cairo') return true;
  } catch {
    /* no timezone available */
  }
  try {
    const langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language];
    if (langs.some((l) => /[-_]EG$/i.test(l))) return true;
  } catch {
    /* no language available */
  }
  return false;
}
