# LUXA — ملاحظات ربط المحتوى بالواجهة

**الحالة:** جاهز للتسليم لمرحلة الربط بعد وصول ملفات الصفحات.

## التقنية التي ذكرها صاحب المشروع

React 19.3 · TypeScript 5.9 · Vite 8.4 · Tailwind CSS 3.4 · React Router 7.18 · Framer Motion 15 · Radix UI.

## ما يظهر في manifest الحالي

في `code/frontend/package.json`:
- React `^19.3.1`
- React DOM `^19.3.1`
- React Router DOM `^7.18.7`
- Vite `^8.4.1`
- TypeScript `^6.0.3`
- Tailwind وFramer Motion وحزم Radix لا تظهر في dependencies/devDependencies الحالية.

هذا اختلاف يحتاج تأكيدًا قبل تطوير الواجهة. لا نضيف أو نحدث حزمًا أثناء تجهيز المحتوى.

## طريقة الربط

- JSON للمحتوى والخرائط والحزم اليومية.
- Types وvalidators في TypeScript للتحقق من البيانات.
- فصل النص الإنجليزي عن الترجمة وstrings الواجهة.
- استخدام IDs ثابتة لربط الكلمة والقصة والتمرين والمراجعة.
- النتائج النهائية وفتح الأيام واجتياز الاختبارات تحت سلطة الخادم.
- إخفاء الصوت والصورة والفيديو حتى وجود أصول صالحة ومراجعة.
- لا نبني مكونات أو صفحات جديدة قبل وصول ملفات المستخدم والموكابس.

## صفحات التعلم الموجودة في المصدر

Roadmap، Unit، Lesson، Daily assessment، Placement، Level test، Review، Train/Drills، Flashcards، Speed، Questions، Mistakes، Dictionary، Library/Story item، Games/Arcade.

هذه قائمة جرد فقط وليست موافقة على استبدال أو إعادة تصميم الصفحات.

## ملفات المحتوى المقترحة

`learn_content.json`, `learn_path.json`, `lexicon_learning_stage_map.json`, `learning_90_day_packs.json`, `stories_additional_23.json`, `library_story_catalogue_45_draft.json`, `learning_review_policy.json`, `adaptive_mentor_rules.json`, `learning_assessment_blueprint.json`, `mouth_coach_phonemes.json`, `lesson_template_v1.json`.

وجود الملفات لا يعني استيرادها إلى Supabase أو تفعيل محرك 90 يوم.
