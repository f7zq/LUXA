/* الصفر العربي في الخط بيطلع نقطة، فمايتطبعش في الواجهة خالص: كل موضع له صياغة طبيعية مكانه. */
const T = {
  ar: {
    none: 'لا شيء بعد',
    notStarted: 'لم تبدأ',
    noSteps: 'ولا خطوة بعد',
    noLessons: 'ولا درس مكتمل بعد',
    noPoints: 'لا نقاط بعد',
    noMistake: 'لم تُخطئ فيها',
    dash: '—',
  },
  en: {
    none: 'Nothing yet',
    notStarted: 'Not started',
    noSteps: 'no steps yet',
    noLessons: 'no lessons completed yet',
    noPoints: 'No points yet',
    noMistake: 'no mistakes',
    dash: '—',
  },
};
export type ZeroText = typeof T.ar;
export const zero = (lang: string): ZeroText => (lang === 'ar' ? T.ar : T.en);
