# LUXA — تقرير حالة النسخة المجمّعة

تاريخ الحزمة: 2026-12-05
الأساس: `luxa-full-2026-12-05.zip` مع تغييرات vNext وتحديث Free/Premium.

## ما تم الحفاظ عليه

- تصدير `content/` الأصلي دون تعديل المحتوى التعليمي.
- مجلد `media/` الأصلي وملفات الصوت.
- تطبيق React/TypeScript، دوال Cloudflare Pages، بوابة API، Worker البريد، سكربتات قاعدة البيانات والهجرات والاختبارات.
- ملف الروبوت الحقيقي `frontend/public/robot/luxa.glb` وملصق fallback وملفات Draco. فُحص GLB بنيويًا وتأكد وجود 20 حركة مسماة.

## التعديلات المدمجة في الحزمة

- إعادة تصميم vNext والهيكل الاجتماعي والصفحة العامة وملف العضو.
- الحفاظ على الفيد والتنقل الحاليين وتقييد ظهور الروبوت العائم بصفحات التعلم والألعاب.
- تعديل سحب الروبوت بحيث يختار جانب الشاشة حسب موضع المؤشر عند الإفلات، مع استمرار تحكم الارتفاع الرأسي.
- إضافة migration `152_premium_entitlements_capacity.sql`:
  - `api.my_entitlements()` مصدر خادمي لحالة الاشتراك وموعد انتهائه والحصص.
  - `api.admin_capacity_mode()` و`api.admin_capacity_set()` للمالك فقط مع AAL2.
  - المشترك النشط Premium يتجاوز حد المنشورات اليومي وحد الاقتراحات اليومي.
  - وضع `expanded` يرفع هذين الحدين التطبيقيين لكل الأعضاء بعد ترقية موارد المزود.
  - حدود المعدل ومكافحة السبام والإشراف والتحقق لا تزال فعالة.
- إضافة اختبار `t075_premium_entitlements.mjs`.

## محتوى البيانات

- `learn_content`: 3,098 سجلًا.
- `learn_path`: 3,098 سجلًا.
- `dictionary`: 2,977 سجلًا.
- `bus_words`: 272 سجلًا.
- `games`: 10 سجلات بعد تحديث كتالوج الألعاب.
- ملفات `media/`: 3,223 ملفًا.

## ما لم يكتمل — لا تعتبر الحزمة جاهزة للنشر الإنتاجي بعد

- لم يكتمل `npm ci` للواجهة؛ انتهى بمهلة زمنية في بيئة التنفيذ. لذلك لم يُنتج `dist/` جديد من كود vNext.
- لم أضمّن `frontend/dist/` لأنه كان بناءً قديمًا قبل vNext؛ سيُنشأ من المصدر بعد تثبيت الحزم ونجاح الفحوص.
- `backend` لا يحتوي `package-lock.json`؛ محاولة `npm install` لم تكتمل بسبب المهلة، لذلك لم تُشغّل اختبارات PGlite الـ81.
- لم يُنفّذ فحص TypeScript الكامل أو ESLint أو Vite production build في هذه الجلسة.
- رفع الصور والفيديو في منشورات الفيد ودورة رفع صورة/غلاف الحساب لم تُنفّذ بعد.
- لم تكتمل مصفوفة حصص Premium لكل الوظائف، خصوصًا استخدام مساعد الذكاء الاصطناعي وتخزين الملفات.
- وضع `expanded` يغيّر حصص التطبيق المحددة في الهجرة فقط؛ لا يرفع حدود Supabase أو Cloudflare أو التخزين الفعلية. يجب ترقية مزود الخدمة وضبط سياساته ومسارات الرفع قبل تشغيله.
- لم يتم تطبيق أي هجرة على مشروع Supabase حي أو رفع ملفات المحتوى إليه.

## أوامر التحقق المطلوبة قبل النشر

```sh
cd code/frontend
npm ci
npm run check

cd ../backend
npm install
npm test
```

بعد نجاحها فقط، ولّد `frontend/dist/` جديدًا، طبّق الهجرات 001–160 على بيئة staging بعد نجاح الاختبارات ومراجعة migrations الجديدة أولًا، نفّذ اختبارات الدخان، ثم راجع `code/DEPLOY-CHECKLIST.md` قبل الإنتاج.

## الحكم النهائي

هذه حزمة مصدر كاملة مبنية على التصدير الأصلي، مع تغييرات vNext ودفعة Free/Premium المحددة أعلاه. لكنها ليست إصدارًا إنتاجيًا مكتمل التحقق، ولا يصح وصفها بأنها موقع نهائي بلا نواقص حتى تُنفّذ الأعمال والاختبارات المذكورة أعلاه.

## مراجعة إضافية لمنع تكرار الصفحات — 2026-12-05

- تمت مراجعة نقطة الدخول `frontend/src/main.tsx`: يتم إنشاء React root مرة واحدة، ويُستدعى `App` مرة واحدة، وتُحمّل ملفات CSS العامة مرة واحدة من نقطة الدخول.
- تمت مراجعة `frontend/src/App.tsx`: يوجد Router مركزي واحد، وتم استخراج 71 قيمة `path` ولم يظهر أي مسار مكرر حرفيًا.
- تمت مراجعة `frontend/src/components/Layout.tsx`: هو الغلاف المشترك الذي يعرض الشريط العلوي والقوائم الجانبية ومحتوى `Outlet` والروبوت وشريط الهاتف. يجب عدم إعادة إنشاء هذه العناصر داخل الصفحات الفرعية.
- هذه مراجعة ساكنة للكود فقط؛ لا تثبت وحدها خلو كل الصفحات من التداخل المرئي. يلزم تشغيل الموقع وفحص كل صفحة على الهاتف والكمبيوتر وConsole قبل اعتماد النتيجة.
- أضيف إلى جذر الحزمة `MASTER-PROMPT-LUXA-IMPLEMENTATION.md`، وهو برومبت تنفيذي شامل يفرض تعديل الصفحة الأصلية، والبحث عن النسخ المكررة، وتنظيف الكود المتعارض، والاختبار قبل إعلان الاكتمال.


## إصلاحات إضافية في البنية — 2026-12-05

- تم توحيد لوحة الألوان ومتغيرات الثيم في `frontend/src/tokens.css` وإزالة تعريفات الثيم الموازية من `frontend/src/rebrand.css`. السبب: كان ملفا CSS يعرّفان نفس متغيرات الألوان، ما قد يجعل ترتيب التحميل يتغلب على إعدادات التباين العالي أو ألوان المستخدم. كما تم ترتيب قواعد التباين العالي بعد ألوان المستخدم حتى لا تتغلب لوحة accent على إعداد الوصول.
- تم توحيد متغيرات أبعاد الإطار العام (العرض الأقصى، ارتفاع الشريط العلوي والسفلي، وأنصاف الأقطار الأساسية) ضمن مصدر tokens بدل إعادة تعريفها في ملف إعادة التصميم.
- أضيف `frontend/scripts/check-architecture.mjs` وأمر `npm run check:architecture`، كما أصبح `frontend/check.sh` يشغّله قبل lint وbuild.
- نتيجة الفحص الفعلية: نجح. اكتشف نقطة React واحدة، وRouter واحدًا، وLayout واحدًا، وشجرة Routes واحدة، و71 مسارًا حرفيًا بلا تكرار، ومدخل CSS عامًا واحدًا، ومصدر ثيم واحدًا.
- تم تحليل ملفات CSS السبعة باستخدام محلل CSS: صفر أخطاء parsing في القواعد المتداخلة.
- `node --check` لملف فحص البنية و`sh -n frontend/check.sh` نجحا.
- نجح `node --check` لعدد 84 ملف JavaScript/MJS في Backend وShared وProxy وMailer Worker.
- نجح تحليل 4 ملفات JSON في مجلد code، وفحص 152 Migration للتأكد من توازن dollar-quote tags.
- ما زال البناء الكامل غير ممكن في بيئة التنفيذ الحالية: `npm ci` انتهى بمهلة زمنية، وTypeScript لم يجد تعريفات `node` و`vite/client` لأن الاعتماديات غير مثبتة. اختبارات Backend الـ82 لم تعمل لأن `@electric-sql/pglite` غير مثبت؛ النتيجة 0/83 تشغيلًا ناجحًا بسبب غياب الحزمة، وليس بسبب فشل assertions داخل الاختبارات.
- هذه التغييرات تقلل مصدرًا معروفًا لتعارض التصميم وتضيف حارسًا بنيويًا، لكنها لا تثبت وحدها عدم وجود تداخل مرئي في كل الصفحات؛ يلزم تشغيل المتصفح وفحص الشاشات بعد توفر الاعتماديات.


## مراجعة اللغة والحسابات الاجتماعية والأمان — 2026-12-05

### إصلاحات منفذة في المصدر

- استكملت 75 ترجمة إنجليزية كانت ناقصة في لوحة الإدارة و3 ترجمات في صفحة الدفع.
- غيّرت `translate()` حتى لا يسقط المفتاح الإنجليزي الناقص إلى نص عربي في صمت؛ الآن يرجع المفتاح نفسه إلى أن يصلح القاموس.
- أضفت `frontend/scripts/check-translations.mjs` و`npm run check:translations`. فحص القواميس ومفاتيح `t('...')` الثابتة نجح في هذه الجلسة. الفحص لا يغني عن مراجعة النصوص المضمنة مباشرة أو المفاتيح الديناميكية واختبار كل صفحة بصريًا.
- أضفت سطح الملف الاجتماعي عبر migrations `153` و`155`: إحصائيات المنشورات/المتابعين/المتابَعين، المنشورات العامة المعتمدة فقط، تعديل الاسم والنبذة وإخفاء المكان، وقوائم المتابعين والمتابَعين بترقيم صفحات، مع تحقق من الحسابات المغلقة والمحظورة.
- migration `154` توحد `app.is_supporter()` مع `app.is_premium()` حتى لا تختلف العلامة/الستايل المدفوع عن حالة الاشتراك.
- migration `156` تمنع تفعيل Premium قبل `started_at` أو بعد `expires_at`.
- تمت إضافة اختبارات `t076`, `t077`, `t078` لهذه الوظائف؛ ملفات الاختبارات اجتازت `node --check` فقط ولم يتم تشغيل Assertions لغياب PGlite.
- صفحة الملف الشخصي أصبحت تعرض صورة الحساب الحالية/الرمز، Free أو LUXA PLUS من الخادم، المنشورات العامة، إحصائيات اجتماعية، قائمة متابعين ومتابَعين، النبذة، تاريخ الانضمام، تقدم التعلم، والشارات. صاحب الحساب يستطيع تعديل الاسم والنبذة وإخفاء الموقع، ويمكن بدء مسار طلب محادثة خاصة عبر زر الرسالة.
- عدّلت تحميل صفحة الملف الشخصي لتطلب أولًا `public_profile`، ولا تطلب الجوائز والنشاط والستايل وقوائم المنشورات إلا بعد ثبوت أن الحساب موجود ومتاح للعامة.
- وحّدت قيمة Data Saver التي يفحصها الروبوت مع القيمة التي يضبطها SettingsProvider إلى `saver`.
- أصلحت 3 مواضع كانت تعرض التاريخ دائمًا بتنسيق عربي حتى عند اختيار الإنجليزية: شريط أيام التعلم وأسئلة الطلاب ولوحة الإشراف. كما أضفت إلى مدقق اللغة منع إعادة هذه المشكلة في تنسيقات التاريخ.
- الروبوت GLB الحقيقي محفوظ ويظهر في سياقات التعلم والألعاب فقط؛ لم أحذفه أو أضعه عائمًا فوق كل الصفحات.

### نتائج التحقق التي تمت فعلًا

- فحص المعمارية: نجاح — React root واحد، Router واحد، Layout واحد، Routes tree واحدة، 71 مسارًا حرفيًا بلا تكرار، مدخل CSS عام واحد ومصدر ثيم واحد.
- فحص الترجمات: نجاح — كل القواميس المقترنة متطابقة والمفاتيح الثابتة لـ`t('key')` موجودة بالعربية والإنجليزية.
- TypeScript transpile syntax: 157 ملف TS/TSX، صفر أخطاء syntax. هذا **ليس** `tsc --noEmit` ولا فحص أنواع كامل.
- CSS parsing: 7 ملفات، صفر أخطاء parsing. هذا لا يثبت أن كل صفحة تبدو سليمة في المتصفح.
- `node --check` لملفات الاختبارات `t076` و`t077` و`t078` نجح.

### ما لم يكتمل بعد

- `npm ci` لم يكتمل بسبب مهلة الشبكة؛ `npm run build` ما زال يتوقف بسبب غياب تعريفات `node` و`vite/client`. لم ينجح production build، و`dist/` القديم غير مرفق.
- `npm run lint` لم يعمل لأن `eslint` غير مثبت.
- Backend test suite `t001`–`t081` لم تعمل لأن `@electric-sql/pglite` غير مثبت. لا توجد نتيجة Assertions ناجحة أو فاشلة يمكن الإبلاغ عنها.
- لم يتم تنفيذ SQL داخل PostgreSQL/PGlite؛ الفحص الساكن لعلامات الاقتباس ليس إثباتًا لصحة كل Migration.
- لم يتم فتح الموقع في متصفح فعلي أو إكمال Visual Regression/E2E على Mobile/Desktop.
- الملف الاجتماعي لا يدعم بعد رفع Avatar/Cover كصور فعلية، ولا تفاعلًا كاملًا من داخل كل Post في الملف. الموجود حاليًا رموز Avatar وCover preset الحالية.
- رفع الصور والفيديو للمنشورات والرسائل، وسياسات Storage الحقيقية، وفحوص أنواع الملفات وإزالة EXIF والتنظيف، ما زالت تحتاج تنفيذًا وربطًا مع مزود التخزين.
- Premium لم يصبح مصفوفة استحقاقات كاملة؛ الموجود يتضمن حالة عضوية مرئية وامتيازات محددة للمنشورات/الاقتراحات وتخصيص الشكل. حصص التخزين وAI والوسائط وكل مزايا Premium تحتاج مصفوفة وخادمًا واختبارات.
- لم يتم تغيير تخزين Access/Refresh Tokens من localStorage إلى HttpOnly cookie؛ يلزم تصميم آمن عبر Proxy وCSRF واختبارات مصادقة قبل إجراء هذا التغيير.
- لم يتم تطبيق الهجرات على Supabase حي أو رفع المحتوى والوسائط إلى Storage أو نشر Cloudflare/الدومين أو ربط Google OAuth والبريد والدفع الحقيقي.

### القرار

هذه النسخة تحتوي على تحسينات فعلية للكود واللغة والملف الشخصي والحماية، لكنها **ليست إصدارًا إنتاجيًا جاهزًا للنشر المباشر بعد**. استخدم `LUXA-EXTERNAL-PRODUCTION-COMPLETION-PROMPT.md` لتنفيذ ما يحتاج إلى بيئة متصلة وحسابات مزود الخدمة، ثم لا تعتمد النشر إلا بعد نجاح كل البنود في `code/DEPLOY-CHECKLIST.md`.


## تدقيق أخير إضافي قبل تسليم الحزمة — 2026-12-05

- أُعيد تشغيل `npm run check:architecture`: نجح، مع نقطة React واحدة وRouter واحد وLayout واحد و71 مسارًا فريدًا ومدخل CSS واحد ومصدر tokens واحد.
- أُعيد تشغيل `npm run check:translations`: نجح، مع تغطية كل مفاتيح `t('key')` الثابتة والقواميس المقترنة.
- تمت إضافة `backend/scripts/check-sql-security.mjs` وأمر `npm run check:security`: نجح على 159 Migration، وفحص 635 دالة `SECURITY DEFINER` ووجد أن جميعها تضبط `search_path` صراحةً، كما تحقق من توازن علامات dollar-quote.
- `npm run build`: لم ينجح؛ TypeScript توقف لأن `@types/node` و`vite/client` غير متاحين في تثبيت الحزم الحالي.
- `npm run lint`: لم يبدأ؛ ESLint غير مثبت (`eslint: not found`).
- `npm test` في Backend: لم يبدأ الاختبارات فعليًا؛ `@electric-sql/pglite` غير مثبت، والنتيجة 0/78 ملفات اختبارات منفذة. هذا ليس فشل assertions داخل الاختبارات.
- لا يوجد حتى هذه اللحظة اختبار بصري للمتصفح أو E2E أو تطبيق SQL على Supabase Staging؛ لذلك لا يتغير الحكم: الحزمة مصدر مشروع محدّث وليست إصدارًا مصدّقًا للنشر المباشر.


## إصلاحات وفحوص نهائية إضافية — 2026-12-05

- تمت إضافة فحص `backend/scripts/check-sql-security.mjs` إلى المشروع، ونجح: 159 Migration و635 دالة `SECURITY DEFINER`، ولا توجد دالة بلا `SET search_path` صريح، وعلامات dollar-quote متوازنة.
- تم تحصين مساري رفع صور الشات وإيصالات الدفع: قراءة streaming بحد فعلي للحجم، تحقق signature لصيغ JPEG/PNG/WebP بدل الثقة في `Content-Type` فقط، ومنع mismatch بين امتداد الإيصال ونوع الصورة. هذا لا يضيف رفع صور الحسابات أو منشورات المجتمع، ولا يقوم بعد بإعادة ترميز الصور/إزالة EXIF.
- تم تقييد تحميل المقارنة والتحديات في الملف الشخصي حتى يطابق اسم المستخدم المعروض الحساب العام الذي اجتاز فحص الظهور.
- أحدث نتائج الفحوص الساكنة: architecture ناجح، translations ناجح، TypeScript syntax transpile لـ162 ملفًا بلا أخطاء syntax، `node --check` لـ88 ملف JavaScript/MJS بلا أخطاء، parsing لـ6 ملفات CSS بلا أخطاء، و4 ملفات JSON سليمة.
- `npm run build` ما زال يفشل بسبب missing `@types/node` و`vite/client` في البيئة الحالية؛ `npm run lint` لا يعمل لعدم تثبيت ESLint؛ و`npm test` لم ينفّذ أيًا من الاختبارات الـ81 لأن `@electric-sql/pglite` غير مثبت.
- لم تُجرَ اختبارات متصفح E2E أو تطبيق migrations على Staging أو نشر حي. لا تصف هذه الحزمة بأنها جاهزة للنشر الإنتاجي قبل إكمالها.


## Production data hygiene and final package review — 2026-12-05

- Removed the staging contact address and phone from the audit log and replaced real-looking test fixtures in database tests with neutral synthetic values. The same private values no longer appear in `code/` or `content/`.
- Sanitized `content/settings_text.json` and the `app.settings_text` block in `content/restore.sql`: cleared contact fields and payment wallet; set `pay_enabled=0`, `preview_mode=0`, and `preview_owner_no_mfa=0`; nulled staging `updated_by` UUIDs. Production owner details must be entered from the owner panel. Payment remains disabled until the owner enters and validates a real production payment destination.
- Compared the `app.learn_content` JSON payload in `restore.sql` to the original export: all 3,098 rows are byte-for-byte unchanged. The export still contains 45 settings rows.
- Re-verified both media SHA256SUMS files; all listed media objects passed.
- Re-ran `check:architecture`, `check:translations`, and `backend check:security`: all passed. Security scan covers 161 migrations and 660 `SECURITY DEFINER` functions.
- Re-ran syntax-only checks: 162 TS/TSX files transpile with zero diagnostics; 88 JS/MJS files pass `node --check`. These checks are not a full TypeScript type-check or production build.
- `npm ci --offline` was attempted and stopped at the first uncached registry package (`zod-validation-error@4.0.2`); no dependencies were installed and no `node_modules` directory remains. A full `npm ci`, lint, production build, PGlite test run, visual browser test, Staging migration and live deployment remain unverified.
- No `node_modules`, `dist`, `.env`, or `.env.*` files are included in this package.

The cleaned source package is still **not approved as a direct production release**. Owner configuration and the tests listed in `code/DEPLOY-CHECKLIST.md` remain mandatory.


### Final repeatable static verification — 2026-12-05

- Architecture guard: PASS. Translation guard: PASS. Backend SQL security guard: PASS (161 migrations; 660 SECURITY DEFINER functions; all explicitly set `search_path=''`).
- TypeScript syntax transpile: 162 `.ts`/`.tsx` files, zero syntax diagnostics and zero transpiler crashes. This is syntax-only, not a complete type-check.
- Node syntax: 88 `.js`/`.mjs` files, zero failures. CSS parsing: 6 files under `frontend/src`, zero parse errors. JSON parsing: 20 files, zero errors.
- Both media SHA256SUMS inventories pass. The 3,098-row learning-content SQL payload matches the original export byte-for-byte. Sanitized setting values are consistent between `settings_text.json` and `restore.sql`.
- Package audit: 489 code files, 13 content files, 3,223 media files. No `node_modules`, `dist`, `.env`, or `.env.*` found. Known staging phone/address values no longer appear in source/content.
- Offline npm installation could not proceed because a required registry tarball was not cached. Consequently full type-check/build, ESLint, all 81 PGlite tests, live SQL/Staging, and browser E2E remain unverified.


## Owner-approved implementation update — 2026-12-05

- The learner roadmap now uses the five server-defined levels (Foundation, A1, A2, B1, B2), including progress metadata; the former hard-coded A1–C1 display was incorrect and has been removed.
- Arabic learning UI strings were revised into Modern Standard Arabic. This is the first language pass only; other module dictionaries still need a full editorial review.
- The arcade catalogue now has 10 English-focused solo games. Two previously non-English games were repurposed without changing their IDs, preserving score history. Two new games use dictionary definitions and browser speech synthesis.
- Added SQL migration 157 and test t079 for the expanded 10-game catalogue. They were authored but not executed because PGlite dependencies could not be installed in this environment.
- The Foundation level initially contained 11 activities; migration 158 and the updated content export now add 13 lessons, bringing the working source to 24. No original Foundation activity was removed.
- Architecture, translation, and SQL security guards pass. TS/TSX syntax transpilation, JavaScript syntax, and JSON parsing pass. Full type-check, lint, production build, database test execution, and browser testing remain unverified.


## Foundation and robot implementation update — 2026-12-05

- Foundation expanded to 24 authored activities in the working export (11 original retained + 13 new). Six new small units extend the path through Unit 16.
- New authored questions include `q_ar`; the server question builder returns it and the lesson/test UI displays it for Arabic-language learners.
- Optional Foundation reference activities are excluded from required unit-test question pools.
- The robot is now a draggable floating chat panel and no longer navigates away from the current page. It is hidden on placement, level-test, and unit routes because unit routes also host assessments.
- Added migration 158 and test t080. Neither new database test nor migrations 157–158 have been executed in PGlite or staging in this environment.


## Storage quota controls update — 2026-12-05

- Added the owner-only Resource Control page and a 500 MiB default file-storage quota. Usage is read from Supabase Storage objects; unknown object sizes cause uploads to fail closed.
- Added independent chat-image and payment-receipt switches, per-file caps matching the existing buckets, and reservation rows to prevent concurrent uploads exceeding the quota.
- The Cloudflare upload routes call the reservation API before uploading and release the reservation after success or failure. Expired reservations are swept during the next reservation attempt.
- No automatic deletion of member content was added. Existing payment receipt retention remains separate. Post images, videos and profile media remain future work because their upload endpoints are not implemented.
- Added migration 159 and test t081; neither has been executed in PGlite or staging in this environment.

- Final test-run attempt after adding t081: `npm test` reported 0/83 test files executed because `@electric-sql/pglite` is missing. This is an environment/dependency blocker, not a reported assertion failure.


## Continued implementation — 2026-12-05

Migration 160 and test t082 add owner/AAL2 controls for per-game and bulk Free/Premium/Disabled availability. The new `/admin/games` page is linked from the owner panel. Game list, score submission, and multiplayer room create/join/start/score calls enforce the mode server-side. Existing games remain Free by default; no paid service is activated. Static architecture (73 routes), translation, changed-file TSX syntax, and SQL security checks pass. The new database test has not run because PGlite is unavailable. No staging or production migration/deployment has occurred. See `LUXA-CONTINUED-WORK-REPORT-2026-12-05.md` for the updated remaining-work list.


## Scheduled post management — 2026-12-05

- Migration 163 adds private listing of the current member's future scheduled posts and author-only cancellation before publication. Test t085 covers privacy, ownership and cancellation paths.
- Community feed now has a bilingual scheduled-post management panel with planned time, poll options, refresh and cancel actions. Composer validates the same 5-minute to 30-day scheduling window enforced by the database.
- Architecture, translation and SQL security guards pass: 75 routes, 163 migrations, 667 SECURITY DEFINER functions with explicit empty search_path. Changed feed TypeScript files pass syntax transpilation and t085 passes node syntax checking.
- Current backend test files: 88. PGlite remains unavailable, so database assertions have not been run. Full frontend build/typecheck/lint, browser QA, staging migration and deployment remain outstanding. See LUXA-SCHEDULED-POST-MANAGEMENT-UPDATE-2026-12-05.md.
