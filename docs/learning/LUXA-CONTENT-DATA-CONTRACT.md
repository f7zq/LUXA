# LUXA — عقد بيانات المحتوى التعليمي

**الحالة:** مواصفة تكامل فقط؛ لا تغيّر الواجهة أو قاعدة البيانات.

## التقنية

بحسب معلومات صاحب المشروع: React 19.3، TypeScript 5.9، Vite 8.4، Tailwind CSS 3.4، React Router 7.18، Framer Motion 15، Radix UI.

**ملاحظة تدقيق:** ملف `code/frontend/package.json` في الفرع الحالي يعلن React `^19.3.1` وReact Router DOM `^7.18.7` وVite `^8.4.1`، لكنه يعلن TypeScript `^6.0.3`، ولا يسرد Tailwind أو Framer Motion أو Radix ضمن dependencies/devDependencies. لا تغيّر الحزم قبل تأكيد البيئة الفعلية ومراجعة lockfile. ملفات المحتوى مستقلة عن هذه الحزم.

## المبادئ

1. الإنجليزية هي المصدر الأصلي؛ الترجمة طبقة مستقلة حسب locale.
2. معرّفات المحتوى ثابتة ولا تُشتق من الكلمات أو الترجمة.
3. CEFR الأصلي منفصل عن Learning Band في LUXA.
4. المعاني المتعددة للكلمة الواحدة لا تُحذف باعتبارها تكرارًا.
5. كل أصل صوتي/مرئي له حالة واضحة؛ لا تظهر أزرار وهمية.
6. بيانات الاختبار النهائية وفتح اليوم واجتيازه تحت سلطة الخادم.
7. المحتوى الجديد يظل draft حتى المراجعة والتحقق.

## Types المقترحة

```ts
export type Level = "Foundation" | "A1" | "A2" | "B1" | "B2";
export type Skill =
  | "vocabulary" | "grammar" | "listening" | "reading"
  | "speaking" | "writing" | "pronunciation"
  | "interaction" | "creativity";

export interface AssessmentQuestion {
  id?: string;
  q: string;
  answer: string;
  options?: string[];
  accepted_answers?: string[];
  explanation?: string;
  skill?: Skill;
  type?: "recognition" | "recall" | "listening" | "reading" |
    "ordering" | "dictation" | "production" | "speaking";
  target_item_ids?: string[];
  audio_asset_id?: string;
  rubric_id?: string;
}

export interface VocabularyItem {
  item_id: string;
  ctype: "vocabulary";
  level: Level;
  ord: number;
  payload: {
    id: string; word: string; title: string; pos: string;
    ipa: string; def: string;
    cefr_oxford?: string; oxford_level?: string;
    learning_stage: "A1" | "A2" | "B1" | "B2";
    ar?: string; ar_expl?: string; ar_note?: string; ar_pron?: string;
    examples: Array<{ en: string; ar?: string }>;
    collocations?: string[]; word_forms?: Array<{form:string;label:string}>;
    audio_asset_ids?: string[]; image_asset_ids?: string[];
  };
}

export interface StoryItem {
  item_id: string; ctype: "stories"; level: Level; ord: number;
  payload: {
    id: string; title: string; title_ar?: string; description: string;
    sentences: Array<{en:string;ar?:string}>;
    questions: AssessmentQuestion[]; pass_score: number;
    glossary?: string[]; skill_tasks?: Record<string,string>;
    audio_asset_ids?: string[]; illustration_asset_ids?: string[];
  };
}

export interface DailyLearningPack {
  day: number; pack_id: string; phase: Level | "Final";
  type: "learning" | "integrated-performance" |
    "catch-up-review" | "final-performance-assessment";
  target_minutes: number; objectives: string[];
  foundation_item_ids: string[]; vocabulary_item_ids: string[];
  grammar_item_ids: string[]; story_item_ids: string[];
  social_practice: string;
}
```

الأنواع أعلاه عقد مستهدف للبيانات الجديدة، وليست وصفًا حرفيًا لكل سجل حالي. يجب إبقاء المستهلكين متوافقين مع بنية البيانات القديمة حتى تنتهي مراجعة الدمج.

## تعدد اللغات

افصل لغة الواجهة عن لغة الشرح والترجمة ولغة المحتوى المتعلَّم. مثال ترجمة مرتبط بمعرّف:

```json
{
  "content_id": "st-a1-08",
  "source_locale": "en-US",
  "translations": {
    "ar": { "title": "الحافلة الخطأ", "direction": "rtl" },
    "fr": { "title": "Le mauvais bus", "direction": "ltr" }
  }
}
```

لا تفترض أن كل اللغات مدعومة صوتيًا أو بجودة ترجمة متساوية. خزّن العبارات الكاملة عند اختلاف تركيب الجملة بين اللغات.

## حدود الحزم اليومية

`learning_90_day_packs.json` يجمع عدة معرفات داخل نشاط يومي مركّب. محرك 90 يوم الحالي يقبل حتى 20 نشاطًا يوميًا ولا يوسّع Composite Pack تلقائيًا. يلزم دعم الحزم في فتح النشاط والتقدم والأسئلة والمراجعة والاختبارات قبل استيرادها.

## ملفات المصدر

`learn_content.json`, `learn_path.json`, `lexicon_learning_stage_map.json`, `learning_90_day_packs.json`, `stories_additional_23.json`, `library_story_catalogue_45_draft.json`, `learning_review_policy.json`, `adaptive_mentor_rules.json`, `learning_assessment_blueprint.json`, `mouth_coach_phonemes.json`, `lesson_template_v1.json`.

## بوابة الدمج

- تأكيد إصدار TypeScript وحزم الواجهة من manifest/lockfile.
- مراجعة `learn/api.ts` و`library/api.ts` قبل اختيار مكان التحميل.
- إنشاء validators والتحقق من IDs والمراجع والمستويات والأسئلة.
- عدم استبدال سجلات أو تغيير معرفات قائمة.
- لا استيراد إلى Supabase أو تشغيل migrations أو نشر قبل الموافقة والاختبارات.
