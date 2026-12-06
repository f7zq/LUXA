# LUXA web — الواجهة الجديدة

مشروع واجهة مستقل مبني على صور التصميم المعتمدة في `docs/design/mockups`.
لا يتصل بأي خادم ولا يقرأ أي بيانات حقيقية: كل المحتوى الظاهر مكتوب في المكوّنات كما في الصور.

- Vite + React + TypeScript، Tailwind (التوكنز في `tailwind.config.ts`)، React Router، Framer Motion، Radix.
- RTL على مستوى الصفحة (`dir="rtl"`) والعربية الفصحى في كل النصوص (`src/content/strings.ts`).
- كل شاشة على مسارها، والقائمة الكاملة في `src/mockups.ts` (٨٦ شاشة).
- `scripts/shot.mjs` يأخذ لقطات للمقارنة مع الصور (يستخدم Chrome الموجود في البيئة).

## التشغيل

```
npm install
npm run dev      # http://127.0.0.1:5180
npm run build
node scripts/shot.mjs /tmp/shots 390 844 /login
node scripts/shot.mjs /tmp/shots 1440 900 /
```

## المنفّذ حتى الآن

- الهيكل: شريط علوي، شريط تبويبات للموبايل، عمود تنقّل وعمود جانبي للديسكتوب، رأس صفحة.
- 30/31 تسجيل الدخول: مكتملة ومتحققة على 390 و1440.
- 01/14 الرئيسية: مبنية بالشكل، تحتاج مراجعة بصرية أخيرة.
