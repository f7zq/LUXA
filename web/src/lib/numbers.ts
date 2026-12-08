/* أرقام الواجهة: الرقم يُعرض بالأرقام الهندية داخل العربية وباللاتينية في الإنجليزية.
   كل موضع يعرض رقمًا يمرّ من هنا، فالتحويل في مكان واحد ولا يختلف من شاشة لشاشة. */
const HINDI = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function num(value: number | string, lang: string): string {
  const text = String(value);
  if (lang !== 'ar') return text;
  return text.replace(/[0-9]/g, (d) => HINDI[Number(d)]);
}

/** A date the reader can read at a glance: «٨ ديسمبر ٢٠٢٦» in Arabic, «8 December 2026» in English. The ISO form
    carries a direction problem inside Arabic text, and a bare 2026-12-08 says nothing to most readers. */
export function dateLabel(iso: string, lang: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
}
