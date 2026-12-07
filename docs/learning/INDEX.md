# LUXA — فهرس حزمة المحتوى التعليمي

**الحالة العامة:** تجهيز المحتوى والخطط والبيانات المقترحة. غير مستورد إلى قاعدة البيانات وغير منشور للطلاب.  
**تاريخ التجهيز:** 6 ديسمبر 2026  
**الفرع:** `work/luxa-educational-engine-v08`

## 1. الخطة الأساسية

- [الخطة التعليمية الرئيسية 90 يومًا](LUXA-EDUCATION-MASTER-PLAN-90D.md)
- [الخريطة التفصيلية للأيام الـ90](LUXA-90-DAY-DAILY-MAP.md)
- [تقرير تدقيق المحتوى الحالي](../../content/learning_content_audit_2026-12-06.json)

## 2. البيانات التعليمية الجاهزة للمراجعة والربط

- [خريطة توزيع 3,000 معنى إلى 1,000 لكل A1/A2/B1](../../content/lexicon_learning_stage_map.json)
- [حزم التعلم اليومية للـ90 يومًا](../../content/learning_90_day_packs.json)
- [23 قصة جديدة كاملة — 184 جملة و92 سؤال فهم](../../content/stories_additional_23.json)
- [فهرس مكتبة موحد للقصص الـ45](../../content/library_story_catalogue_45_draft.json)
- [قالب درس قابل لإعادة الاستخدام](../../content/lesson_template_v1.json)
- [سياسة المراجعة المتباعدة](../../content/learning_review_policy.json)
- [قواعد المساعد التعليمي التكيفي](../../content/adaptive_mentor_rules.json)
- [خريطة الاختبارات والتقييم](../../content/learning_assessment_blueprint.json)
- [جرد أصول الصوت والصورة المطلوب إنتاجها](../../content/learning_asset_manifest.json)

## 3. النطق وMouth Coach

- [بيانات 24 صامتًا و17 حركة](../../content/mouth_coach_phonemes.json)
- [مواصفة Mouth Coach](LUXA-PRONUNCIATION-MOUTH-COACH-SPEC.md)

**تنبيه:** بيانات الأصوات أوصاف أولية. لا توجد تسجيلات أو رسوم تشريحية أو تحريكات فعلية مرفقة بعد. يجب مراجعة الأصول بواسطة مختص صوتيات/نطق قبل النشر.

## 4. التقييم وضمان الجودة

- [Rubrics تقييم المهارات من Foundation إلى B2](LUXA-CEFR-ASSESSMENT-RUBRICS.md)
- [قائمة مراجعة جودة المحتوى](LUXA-LEARNING-QA-CHECKLIST.md)
- [عقد البيانات وأنواع TypeScript](LUXA-CONTENT-DATA-CONTRACT.md)
- [ملاحظات ربط المحتوى بواجهة React](LUXA-FRONTEND-INTEGRATION-NOTES.md)

## 5. ما تم التحقق منه آليًا

- ملفات JSON الرئيسية المقروءة في فحص 6 ديسمبر صالحة نحويًا.
- 3,000 مدخل مفردات في خريطة Learning Band: 1,000 A1 + 1,000 A2 + 1,000 B1.
- جميع الـ3,000 معنى موزعة مرة واحدة في الحزم اليومية.
- 24 نشاط Foundation و65 نشاط قواعد و45 قصة موزعة دون تكرار في الحزم اليومية.
- القصص: 5 Foundation + 10 A1 + 10 A2 + 10 B1 + 10 B2.
- الجدول 90 يومًا، مع 12 يوم مراجعة/إنقاذ واليوم 90 اختبار ختامي.

التحقق البنيوي لا يعادل تدقيقًا لغويًا وتعليميًا بشريًا لكل سجل.

## 6. ما لم يكتمل بعد

1. المراجعة البشرية النهائية لكل كلمة ومثال وشرح وقاعدة وقصة.
2. إنتاج 3,000 ملف نطق للمفردات، و405 ملفات صوت للقصص (السرد الكامل والجمل)، وأصول الصور/الرسوم.
3. إنتاج 41 نموذج صوت و41 نموذج بطيء و41 رسمًا لحركة النطق في Mouth Coach.
4. تجربة عبء الكلمات اليومي مع متعلمين؛ التوزيع الحالي يعرض نحو 45–59 مدخلًا جديدًا في يوم التعلم.
5. دعم Composite Learning Packs في محرك اليوم؛ المحرك الحالي محدود بـ20 نشاطًا منفصلًا في اليوم.
6. ربط محتوى القصص الـ45 بسجل المكتبة الفعلي ومراجعة API المستهلكة له.
7. اعتماد الاختبارات الإنتاجية ومعايير B2 عبر معايرة ومراجعة بشرية.

## 7. حدود التنفيذ الحالية

- لا صفحات React أو CSS تم تعديلها.
- لا Migration أو RLS أو قاعدة بيانات تم تعديلها.
- لا بيانات تعلم أو تقدم مستخدمين تم استبدالها.
- لم يتم نشر المنهج أو تفعيل خطة الأيام الـ90.
- ملفات التوزيع والخرائط هي مقترحات منفصلة حتى اعتماد مسار الاستيراد.


## 8. إضافات v0.8 — مهارات متكاملة وتجهيز المحتوى

- [بنك 25 نشاطًا تجريبيًا للمهارات الخمس عبر المراحل](../../content/skill_activity_bank_v0.8.json)
- [مواصفة منهج الاستماع والتحدث والقراءة والكتابة والنطق](LUXA-SKILLS-CURRICULUM-SPEC.md)
- [خط إنتاج المحتوى والمراجعة والأصول](LUXA-CONTENT-PRODUCTION-PIPELINE.md)
- [متطلبات الحزم التعليمية المركبة وحدّ 20 نشاطًا](LUXA-COMPOSITE-PACK-REQUIREMENTS.md)
- [سجل تغييرات v0.8](LUXA-EDUCATIONAL-ENGINE-V0.8-CHANGELOG.md)

**نتيجة التحقق البنيوي لـv0.8:** 25 نشاطًا، خمسة لكل مرحلة (Foundation/A1/A2/B1/B2)، وكل مرحلة تغطي listening وspeaking وreading وwriting وpronunciation مرة واحدة كمهارة أساسية. المعرّفات فريدة والحقول الأساسية موجودة. لا تزال جميع الأنشطة Draft وتحتاج مراجعة بشرية وأصولًا صوتية/مرئية قبل النشر.

- [تقرير التحقق البنيوي لـv0.8](LUXA-EDUCATIONAL-ENGINE-V0.8-VERIFICATION.md)

- [خريطة تغطية المهارات على مدار 90 يومًا](LUXA-SKILL-COVERAGE-90D.md)
- [بيانات توزيع المهارات اليومية (90 يومًا)](../../content/skill_coverage_90_day_v0.8.json)

- [تدقيق بنك القصص الـ45 وإصلاحات الأسئلة](LUXA-STORY-BANK-AUDIT-V0.8.1.md)
- [حزمة إصلاح الأسئلة الخمسة (لم تُدمج بعد)](../../content/story_question_repairs_v0.8.1.json)

- [تقرير دفعة إثراء المفردات الأولى (20 كلمة)](LUXA-VOCABULARY-ENRICHMENT-BATCH-01-REPORT.md)
- [بيانات إثراء المفردات — الدفعة الأولى](../../content/vocabulary_enrichment_batch_01_v0.8.1.json)

- [تقرير دفعة إثراء المفردات الثانية (20 كلمة)](LUXA-VOCABULARY-ENRICHMENT-BATCH-02-REPORT.md)
- [بيانات إثراء المفردات — الدفعة الثانية](../../content/vocabulary_enrichment_batch_02_v0.8.1.json)

- [تقرير دفعة إثراء المفردات الثالثة (20 كلمة)](LUXA-VOCABULARY-ENRICHMENT-BATCH-03-REPORT.md)
- [بيانات إثراء المفردات — الدفعة الثالثة](../../content/vocabulary_enrichment_batch_03_v0.8.1.json)

- [تقرير دفعة إثراء المفردات الرابعة (20 كلمة)](LUXA-VOCABULARY-ENRICHMENT-BATCH-04-REPORT.md)
- [بيانات إثراء المفردات — الدفعة الرابعة](../../content/vocabulary_enrichment_batch_04_v0.8.1.json)

- [تقرير دفعة إثراء المفردات الخامسة (20 كلمة)](LUXA-VOCABULARY-ENRICHMENT-BATCH-05-REPORT.md)
- [بيانات إثراء المفردات — الدفعة الخامسة](../../content/vocabulary_enrichment_batch_05_v0.8.1.json)

- [تقرير دفعة إثراء المفردات السادسة (20 كلمة)](LUXA-VOCABULARY-ENRICHMENT-BATCH-06-REPORT.md)
- [بيانات إثراء المفردات — الدفعة السادسة](../../content/vocabulary_enrichment_batch_06_v0.8.1.json)

- [تقرير دفعة إثراء المفردات السابعة (20 كلمة)](LUXA-VOCABULARY-ENRICHMENT-BATCH-07-REPORT.md)
- [بيانات إثراء المفردات — الدفعة السابعة](../../content/vocabulary_enrichment_batch_07_v0.8.1.json)

- [تقرير دفعة إثراء المفردات الثامنة (20 كلمة)](LUXA-VOCABULARY-ENRICHMENT-BATCH-08-REPORT.md)
- [بيانات إثراء المفردات — الدفعة الثامنة](../../content/vocabulary_enrichment_batch_08_v0.8.1.json)

- [تقرير دفعة إثراء المفردات التاسعة (20 كلمة)](LUXA-VOCABULARY-ENRICHMENT-BATCH-09-REPORT.md)
- [بيانات إثراء المفردات — الدفعة التاسعة](../../content/vocabulary_enrichment_batch_09_v0.8.1.json)

- [تقرير دفعة إثراء المفردات العاشرة (20 كلمة)](LUXA-VOCABULARY-ENRICHMENT-BATCH-10-REPORT.md)
- [بيانات إثراء المفردات — الدفعة العاشرة](../../content/vocabulary_enrichment_batch_10_v0.8.1.json)
