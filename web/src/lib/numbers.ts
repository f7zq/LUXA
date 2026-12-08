/* أرقام الواجهة: الرقم يُعرض بالأرقام الهندية داخل العربية وباللاتينية في الإنجليزية.
   كل موضع يعرض رقمًا يمرّ من هنا، فالتحويل في مكان واحد ولا يختلف من شاشة لشاشة. */
const HINDI = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function num(value: number | string, lang: string): string {
  const text = String(value);
  if (lang !== 'ar') return text;
  /* The thousands separator belongs to the same numeral system as the digits: a Latin comma inside Arabic-Indic
     digits reads as a different number, so the Arabic separator U+066C replaces it. */
  return text.replace(/[0-9]/g, (d) => HINDI[Number(d)]).replace(/,/g, '\u066C');
}

/** عدّاد «٢ من ٣»: الشرطة المائلة تقلب الرقمين في العربي، فالعربي يقرأها بكلمة والإنجليزي يقرأها شرطة. */
export function ofCount(a: number | string, b: number | string, lang: string): string {
  return lang === 'ar' ? `${num(a, lang)} من ${num(b, lang)}` : `${num(a, lang)} / ${num(b, lang)}`;
}

/** رقم ومعدوده في صيغة واحدة: «٤ بطاقات»، «بطاقتان»، «١١ بطاقة»، «2 cards». الجمع يتبع الرقم لا يخالفه. */
export function count(n: number, lang: string, forms: Record<string, string>): string {
  const cat = new Intl.PluralRules(lang === 'ar' ? 'ar-EG' : 'en').select(n);
  const word = forms[cat] ?? forms.other ?? '';
  /* المثنى في العربي يغني عن الرقم: «بطاقتان» لا «٢ بطاقتان».
     وبعد فعل ينصب: «راجعت بطاقتين» لا «راجعت بطاقتان»، فالصيغة المنصوبة تُمرَّر باسم twoAcc. */
  if (lang === 'ar' && cat === 'two') return forms.twoAcc ?? word;
  return `${num(n, lang)} ${word}`.trim();
}

/** صف قيمته عدد وحده: كل صيغة جملة كاملة، والصفر يُنفى بكلمة («لا تذاكر مفتوحة»)، والواحد يُكتب بلا رقم.
   الرقم المفرد في هذا الخط يُقرأ كأنه فاصل، فالصف لا يعرض رقمًا بلا معدوده. */
export function countRow(n: number, lang: string, forms: Record<string, string>): string {
  const cat = new Intl.PluralRules(lang === 'ar' ? 'ar-EG' : 'en').select(n);
  const tpl = forms[cat] ?? forms.other ?? '';
  return tpl.replace('{n}', num(n, lang));
}

/** تاريخ ووقت معًا بالصيغة نفسها المستخدمة في الموقع: «٧ ديسمبر ٢٠٢٦، ٩:١٢ ص». */
export function dateTimeLabel(iso: string, lang: string): string {
  const d = new Date(String(iso).replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

/** نسبة مئوية: «٨٠٪» في العربي و«80%» في الإنجليزي، فالعلامة تتبع الرقم في لغته. */
export function pct(value: number | string, lang: string): string {
  return num(value, lang) + (lang === 'ar' ? '٪' : '%');
}

/** A date the reader can read at a glance: «٨ ديسمبر ٢٠٢٦» in Arabic, «8 December 2026» in English. The ISO form
    carries a direction problem inside Arabic text, and a bare 2026-12-08 says nothing to most readers. */
export function dateLabel(iso: string, lang: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
}
