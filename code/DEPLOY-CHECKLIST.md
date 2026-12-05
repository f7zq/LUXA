# قائمة النشر — LUXA vNext (قبل النشر)

الخطوات دي قائمة تحقق وليست إثباتًا أن النشر تم. مهم: `frontend/dist/` غير مرفق؛ يجب توليده من المصدر بعد تثبيت الحزم وتشغيل الفحوص قبل النشر.

## ١. اللي محتاجه

- Node.js 20 أو أحدث.
- مشروع Supabase جديد (Postgres + Auth + Storage).
- حساب Cloudflare Pages (للواجهة ودوال الـ API).
- اختياري: Worker للبريد (Brevo) وبوابة البوت، لو هتستخدم الإيميل وبوت الذكاء الاصطناعي.

## ٢. متغيرات البيئة المطلوبة (أسماء بس، القيم من عندك)

كل الأسماء موجودة في `env.example` كقائمة — من غير أي قيمة.

Cloudflare Pages — Functions:
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

سكربتات `backend/` (تطبيق الهجرات):
- `SUPABASE_REF` (أو `SUPABASE_URL` كامل)
- `SUPABASE_ACCESS_TOKEN`

Worker البريد (`mailer-worker/`) — بالـ `wrangler secret put`:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_KEY`
- `BREVO_KEY`
- `RUN_KEY`
- `SMTP_FROM` و`SMTP_NAME` (متغيرات عادية في wrangler.toml)

بوابة البوت (`proxy/`):
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SERVICE_KEY`
- `ALLOWED_ORIGIN`

مفيش أي قيمة من دول في الحزمة، ومفيش ملف `.env`.


## ٢-أ. إعدادات المالك التي تم تفريغها عمدًا في نسخة التصدير

تم حذف بيانات الاتصال والدفع الخاصة ببيئة Staging من ملفات التصدير. لذلك بعد إنشاء قاعدة البيانات وتطبيق الهجرات، افتح لوحة المالك وأدخل بنفسك:

- عنوان التواصل الرسمي.
- بريد الدعم الرسمي.
- رقم الهاتف الرسمي.
- رابط أو قناة الدعم (WhatsApp/Telegram) إذا كنت تريد إظهارها.
- رقم محفظة الدفع الصحيح إذا كنت ستستخدم الدفع اليدوي.

إعداد `pay_enabled` في التصدير يساوي `0`، وبالتالي الدفع متوقف عمدًا. لا تفعّله قبل إدخال رقم الوجهة والتحقق منه عمليًا. `preview_mode` و`preview_owner_no_mfa` متوقفان؛ لا تعِد تشغيل أي تجاوز MFA في الإنتاج. لا ترسل مفاتيح أو كلمات مرور في المحادثة، وضعها فقط في Secret Store لدى مزود الخدمة.

## ٣. قاعدة البيانات

1. اعمل قاعدة فاضية على Supabase.
2. طبّق الهجرات بالترتيب من `backend/migrations/001` لـ `160` (كل ملف SQL مرة واحدة، والترتيب مهم).
   - أو: `cd backend && SUPABASE_REF=... SUPABASE_ACCESS_TOKEN=... node apply-migrations.mjs <الملفات بالترتيب>`.
3. تأكد إن المخطط اتبني:
   - `select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='api';` — لازم يرجّع عدد الدوال المتوقع (مئات).
   - `select app.setting('chat_slow_secs',3);` — لازم يشتغل من غير خطأ.
4. لو هتستخدم البريد: شغّل الـ Worker وحدّد الـ cron كل ٥ دقايق.

**فجوة الترقيم عند 077:** لا يوجد ملف `077_*.sql` ضمن الهجرات. لا تنشئ هجرة 077 افتراضية؛ راجع سجل المشروع إن احتجت معرفة السبب. هذه فجوة تسمية، لكنها لا تعفي من تطبيق الملفات الموجودة بالترتيب وتشغيل الاختبارات الـ78 كاملة للتحقق من القاعدة.

## ٤. الواجهة

1. `cd frontend && npm ci`
2. `npm run check` — يشغّل فحوص البنية والترجمات ثم ESLint ثم TypeScript/Vite build ويولّد مجلد `dist/` جديدًا بهوية vNext.
3. انشر `dist/` على Cloudflare Pages، واضبط متغيرات البيئة فوق.
4. تأكد إن `dist/_headers` موجود (سياسة CSP والأمان).

## ٥. الاختبارات (مطلوبة قبل النشر)

```
cd backend
npm run check:security  # فحص ساكن لكل migrations ودوال SECURITY DEFINER
npm install
npm test    # يشغّل كل اختبارات t001–t082، كل اختبار في عملية مستقلة
```
كل اختبار بيبني قاعدة في الذاكرة من كل الهجرات، فلو أي هجرة ناقصة أو مكسورة الاختبار بيفشل. لم يتم تشغيل مجموعة الاختبارات في بيئة إعداد هذه الحزمة بسبب عدم اكتمال تثبيت `@electric-sql/pglite`؛ نجاح الاختبارات الـ78 شرط قبل النشر.

## فحوص إضافية للنسخة الاجتماعية

- جرّب ملف حساب عام وحسابك الشخصي، وتأكد أن تعديل الاسم والنبذة وإخفاء الموقع يعمل من الخادم.
- جرّب عرض المتابعين والمتابَعين والتنقل بين صفحات القائمة.
- تأكد أن المنشورات غير المعتمدة أو المجدولة أو المحذوفة لا تظهر في الملف العام.
- تأكد أن علامة PLUS لا تظهر إلا باشتراك بدأ بالفعل ولم ينتهِ.
- لا تعتبر رفع صور الحسابات أو الأغلفة جاهزًا؛ مسار الرفع وسياسات التخزين لم يكتملوا بعد.
- نفّذ `npm run check:architecture` و`npm run check:translations` من `frontend/`، ثم ESLint وبناء الإنتاج. ومن `backend/` شغّل `npm run check:security` قبل اختبارات PGlite.

## ٦. فحوص الدخان بعد النشر

- تسجيل حساب جديد → قبول القواعد → نشر منشور في الفيد.
- فتح الغرفة العامة وإرسال رسالة، والتأكد من الإشعارات.
- حساب مشرف: صفحة الإشراف بتفتح، وطابور «منشورات مستنية المراجعة» بيشتغل.
- تسجيل الدخول بخطوتين (AAL2) لأي إجراء للطاقم.

## ٧. ملاحظة أخيرة

الحزمة تتضمن الهجرات 001–160، بما فيها الهجرات الجديدة 157–160 التي لم تُشغّل في PGlite أو Staging، لكن لم يتم التحقق من حالة مشروع الإنتاج الحي أو تطبيق أي هجرة عليه في هذه الجلسة. لا تطبق الهجرات على الإنتاج قبل نسخة احتياطية ومراجعة الفروق وموافقة المالك.


**Update 2026-12-05:** migrations 157–161 and tests t079–t083 were added after the previous release review. They are authored but not executed here. Do not apply them to production until the full 83-test suite passes in a dependency-complete environment and staging verification is complete.


**Update — owner game access:** migration 160 adds owner/AAL2 controls for individual or bulk game availability (Free/Premium/Disabled). It is source-authored only; run the full 83-test suite and apply to staging before production.
