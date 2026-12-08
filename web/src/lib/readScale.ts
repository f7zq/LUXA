/* حجم خط القراءة: إعداد واحد بنطاقين كما في الوثيقة 11 (T7). المفتاح في قسم المظهر، والقيمة تصير
   متغيّرًا على الجذر، ونصّ القراءة وحده يقرأه — فمقاسات الواجهة لا تتحرّك ولا تُزاح شاشة. */
const KEY = 'luxa-appearance-ia';
const SCALE: Record<string, number> = { small: 0.9, normal: 1, large: 1.2 };
export const READ_SCALE_EVENT = 'luxa-read-scale';

export function readScale(): number {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}') as { size?: string };
    return SCALE[String(raw.size ?? 'normal')] ?? 1;
  } catch {
    return 1;
  }
}

export function applyReadScale() {
  const scale = readScale();
  document.documentElement.style.setProperty('--read-scale', String(scale));
  /* نطاق الواجهة: نفس القيمة، وكل مقاسات النص في الواجهة تُحسب منها. القيمة الافتراضية ١
     تعني أن الشكل الافتراضي مطابق بالحرف لما كان عليه. */
  document.documentElement.style.setProperty('--ui-scale', String(scale));
}
