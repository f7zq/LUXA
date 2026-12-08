/* أرقام الواجهة: الرقم يُعرض بالأرقام الهندية داخل العربية وباللاتينية في الإنجليزية.
   كل موضع يعرض رقمًا يمرّ من هنا، فالتحويل في مكان واحد ولا يختلف من شاشة لشاشة. */
const HINDI = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function num(value: number | string, lang: string): string {
  const text = String(value);
  if (lang !== 'ar') return text;
  return text.replace(/[0-9]/g, (d) => HINDI[Number(d)]);
}
