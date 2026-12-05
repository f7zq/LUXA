# LUXA vNext — النسخة الكاملة مع إعادة تصميم الواجهة

الحزمة مبنية على التصدير الكامل للمشروع، وتشمل الكود والمحتوى التعليمي وملفات الصوت والهجرات والاختبارات والخدمات. تم تطبيق إعادة تصميم vNext على ملفات المصدر. مجلد `frontend/dist/` غير مرفق عمدًا لأنه كان يحتوي على بناء أقدم من vNext؛ يجب توليد بناء جديد من المصدر قبل النشر.

## اللي جوه

- `frontend/` — واجهة الموقع (React + Vite + TypeScript):
  - `src/` الكود المصدري كامل.
  - `dist/` غير مرفق لتجنب تسليم بناء قديم؛ يتم توليده من المصدر بأمر البناء.
  - `public/` الصور والأيقونات والخطوط والملفات الثابتة.
  - `functions/` دوال الـ API على Cloudflare Pages (البوابة اللي بتكلّم قاعدة البيانات).
  - `index.html` و`package.json` و`package-lock.json` و`vite.config.ts` و`tsconfig.json` وإعداد الـ lint.
- `backend/` — قاعدة البيانات:
  - `migrations/` كل الهجرات من 001 إلى 163 بالترتيب.
  - `tests/` اختبارات قاعدة البيانات (كل اختبار بيبني قاعدة كاملة من الهجرات ويشغّل الفحوص). يوجد 85 ملف اختبار فعليًا (t001 إلى t085)، بالإضافة إلى ملفات مساعدة وأدوات تشغيل.
  - `apply-migrations.mjs` سكربت تطبيق الهجرات.
  - `package.json` مكتبة الاختبار (PGlite) — `npm install` جوه `backend` قبل تشغيل الاختبارات.
- `mailer-worker/` — Worker بيصرف طابور الإيميل كل ٥ دقايق (مصدره و`wrangler.toml`).
- `proxy/` — بوابة البوت (الذكاء الاصطناعي) اللي بتتكلم مع قاعدة البيانات، ومعاها اختبارها في `proxy/test/`.
- `shared/` — ملفين مشتركين بيستخدموهم السكربتات والاختبارات:
  - `staging.mjs` بيقرأ بيانات المشروع من متغيرات البيئة (مفيش أي مفتاح أو توكن جواه).
  - `checker.mjs` أداة عدّ الفحوص في الاختبارات.
- `audit/` — ملف المراجعة وسجل الباسات:
  - `plan-audit-2026-12-04.md` مقارنة الخطة سطر بسطر مع اللي اتبنى فعلاً.
  - `plan-checklist.md` قائمة البنود.
  - `passes.log` سجل كل باس مراجعة (من PASS 1 لـ PASS 169).
- `env.example` — أسماء متغيرات البيئة المطلوبة (أسماء بس، من غير أي قيمة).
- `DEPLOY-CHECKLIST.md` — خطوات النشر وفحوص الدخان.

## إزاي تشغّله

الواجهة:
```
cd frontend
npm ci
npm run dev      # للتطوير
npm run build    # يبني dist من جديد
```

الاختبارات (مش محتاجة قاعدة بيانات خارجية — بتشتغل على قاعدة في الذاكرة):
```
cd backend
npm install
npm run check:security  # فحص ساكن لـ SECURITY DEFINER و search_path و SQL dollar-quotes
npm test   # يشغّل كل ملفات الاختبار t001 إلى t085 كلٌ في عملية مستقلة
```

الهجرات على مشروعك:
```
cd backend
SUPABASE_REF=xxxx SUPABASE_ACCESS_TOKEN=yyyy node apply-migrations.mjs 001_accounts.sql 002_security.sql ...
```
أو نفّذ ملفات `migrations/*.sql` بالترتيب على قاعدة فاضية.

## Free / Premium وسعة الموقع

- حالة Premium تُستمد من الاشتراك النشط في الخادم، وليست قيمة يرسلها المتصفح.
- أضيفت خدمة `api.my_entitlements()` لقراءة مستوى الحساب وموعد انتهاء الاشتراك وحد النشر المجاني.
- العضو صاحب الاشتراك النشط يتجاوز حصص عدد المنشورات اليومية والاقتراحات اليومية المجانية. كما يتجاوز جميع الأعضاء هاتين الحصتين عند تفعيل وضع سعة الموقع الموسّع. تظل حدود مكافحة الإساءة والسبام والتحقق والإشراف فعالة للجميع.
- أضيف في إعدادات الدفع مفتاح مالك الموقع لتبديل ملف سعة LUXA بين `free` و`expanded` بعد ترقية مزود الاستضافة/التخزين. التبديل محمي بدور المالك والتحقق بخطوتين.
- مفتاح `expanded` لا يرفع وحده حدود Supabase أو Cloudflare أو مزود التخزين؛ يجب ترقية موارد المزود أولًا، ثم ربط كل مسارات الرفع والحصص به. رفع الصور والفيديو للمنشورات ودورة صور الحسابات ما زالت غير منفذة، كما أن حصص الذكاء الاصطناعي وتخزين الملفات لم تُربط بعد بمصفوفة Premium كاملة.

## اللي متشالش من الملف (مقصود)

- مفاتيح Supabase (anon و service_role) والتوكنات وكلمات السر — مفيش أي واحدة منها مكتوبة في الكود؛ كلها بتتقرأ من متغيرات البيئة (`shared/staging.mjs`).
- ملفات `.env` (مفيش أي واحد في الحزمة؛ فيه `env.example` بالأسماء بس).
- `node_modules` (بتتسطب بـ `npm ci` أو `npm install`).

## ملاحظات مهمة
- سجل المراجعة الشاملة والاتفاقات والنواقص الحالية: `../LUXA-FINAL-ONE-PASS-REVIEW-2026-12-05.md`.

- تفاصيل التعديلات وحالة الفحص والميزات التي ما زالت تحتاج تنفيذًا موجودة في `../BUILD-STATUS.md` و`../BUILD-NOTES-VNEXT.md`.
- ملفات `content/` و`media/` هي تصدير محفوظ؛ لم يتم رفعها تلقائيًا إلى مشروع Supabase أو Storage.
- الحزمة تتضمن المصدر والهجرات حتى 163. لم يتم فحص قاعدة الإنتاج الحية أو تطبيق الهجرات عليها في هذه الجلسة؛ لا تنشر قبل مراجعة `DEPLOY-CHECKLIST.md` وأخذ نسخة احتياطية وموافقة المالك.


## مراجعة اللغة والملفات الشخصية — 2026-12-05

- تمت إضافة `npm run check:translations` لمراجعة تطابق قواميس العربية والإنجليزية واكتمال المفاتيح الثابتة المستخدمة عبر `t('key')`.
- لم يعد غياب مفتاح الترجمة يعرض نصًا عربيًا في الواجهة الإنجليزية؛ المفتاح الناقص يظهر بوضوح أثناء التطوير ويجب إصلاحه في القاموس.
- تمت إضافة ملفات الهجرات `153` إلى `160` واختبارات `t076` إلى `t082` لسطح الحساب الاجتماعي وتناسق استحقاق Premium ونافذة الاشتراك النشط.
- صفحة الملف الشخصي تعرض المنشورات العامة المعتمدة والإحصائيات والمتابعين والمتابَعين، وتسمح لصاحب الحساب بتعديل الاسم والنبذة وإخفاء الموقع. صور الحسابات والأغلفة المرفوعة غير مكتملة بعد.
- أوامر التحقق: `npm run check:architecture` و`npm run check:translations` قبل `npm run lint` و`npm run build`. وفي `backend/` شغّل `npm run check:security` قبل اختبارات قاعدة البيانات.


## فحوص الأمان الإضافية

- `cd backend && npm run check:security` يفحص علامات SQL dollar-quote وكل دوال `SECURITY DEFINER` بحثًا عن `SET search_path` صريح.
- مسارا رفع صور الشات وإيصالات الدفع يتحققان الآن من signature الفعلي للصورة ويقرآن المحتوى بحد حجم streaming؛ رفع صور الملف الشخصي والمنشورات لم يُنفّذ بعد، كما أن إعادة ترميز الصور وإزالة EXIF ما زالت مطلوبة.


## Owner-approved working update (2026-12-05)

Migrations 157–163 and tests t079–t085 cover the English game catalogue, Foundation expansion, storage quota controls, owner game access controls, the 90-day curriculum engine, multiplayer engine gating, and scheduled-post management. The full suite has not been executed in this environment. Do not apply these migrations to production until all 85 test files run successfully, the migration diff is reviewed, and a staging backup/restore drill passes.


- Migration 160 adds owner-only per-game and bulk Free/Premium/Disabled access controls. The controls are enforced by the database for solo scores and multiplayer room actions; all existing games remain Free by default. Test `t082_owner_game_access.mjs` is included but still requires execution in a dependency-complete test environment.

- Migration 160 and test t082 add owner/AAL2 game access management (per-game and bulk Free/Premium/Disabled), enforced server-side. Existing games stay Free by default; no paid services were activated.

Migration 161 adds the owner-curated 90-day learning engine and test t083. It remains unpublished until all 90 days have a reviewed content map and sufficient assessment material. It enforces server-side Cairo-midnight unlocks, an 80% daily pass threshold, late-completion hold, and previous-day review. Do not publish the plan or apply this migration to production until the full backend test suite and a staging migration/rollback run succeed.


## حالة المراجعة والإصلاح — 2026-12-05

- المصدر الحالي يحتوي 163 migration و85 ملف اختبار t001–t085 و75 مسارًا فريدًا. بيانات `learn_content` و`learn_path` الحالية تحتوي 3111 سجلًا لكل منهما.
- فحوص البنية والترجمات وعقود الواجهة وفحص SQL الأمني الساكن نجحت في آخر تشغيل. فحص SQL وجد 667 دالة `SECURITY DEFINER` مع `SET search_path=''`.
- تم تحويل 75 صفحة إلى تحميل كسول عند فتح المسار، مع شاشة تحميل معلنة لقارئات الشاشة. لم يتم قياس حجم الحزم أو زمن التحميل لأن اعتماديات الواجهة غير مثبتة.
- ما زال البناء والـlint واختبارات PGlite واختبارات المتصفح غير منفذة؛ الاتصال بمستودع npm لم يكن متاحًا في بيئة العمل.
- مصادقة المتصفح ما زالت تحتفظ برموز الجلسة في `localStorage`. لم يتم استبدالها جزئيًا حتى لا تتعطل جلسات كلمة المرور وGoogle وMFA؛ يلزم تنفيذ ترحيل متكامل إلى جلسة خادمية آمنة مع CSRF وتحديث كل مسارات API التي تعتمد على Bearer token.
- لا يوجد نشر أو تطبيق migrations على الإنتاج في هذا التحديث. لا تعتبر النسخة جاهزة للإنتاج.
