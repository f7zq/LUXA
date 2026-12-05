// Pure robot logic for the Pages Function and its unit tests: no key, no fetch, no storage.
// The database decides whether a call is allowed and what the student sees; this file only shapes the model turn.

export type Provider = { name: string; base_url: string; model: string; key_env: string };

export type BotContext = { mode: string; title?: string; level?: string; unit?: string; words?: string[]; instruction?: string };

/** The fixed reply when every provider fails. It never pretends an answer was given. */
export const FALLBACK_AR = 'مش قادر أجاوب على السؤال ده دلوقتي. سؤالك اتحفظ للأونر، وجرّب تاني بعد شوية.';

/** The fixed reply while a test or a challenge is running: the robot does not help there at all (owner, 2026-12-04). */
export const BLOCKED_AR = 'أنا مش بساعد في الامتحانات ولا في تحدي شغال، عشان النتيجة تبقى نتيجتك انت. خلّصه، وأول ما تخلص أنا معاك.';

/** Fixed safe replies for topics the robot must not improvise on (health, law, self-harm). */
const SAFE: [RegExp, string][] = [
  [/(إيذاء النفس|أنتحر|انتحار|عايز أموت|عايز اموت|مش عايز أعيش|مش عايز اعيش|أنهي حياتي|اقتل نفسي|أقتل نفسي|suicide|kill myself|self[- ]?harm)/i,
    'لو في خطر على نفسك، كلم حد تثق فيه أو جهة طوارئ في بلدك حالًا. أنا مش بديل عن مساعدة حقيقية.'],
  [/(تشخيص|دوا|دواء|جرعة|diagnos|prescription|dosage|symptom)/i,
    'مش هديك تشخيص ولا دواء. الحاجة دي للدكتور. أقدر أساعدك في إنجليزي الصحة أو الكلمات.'],
  [/(محامي|قضية|محكمة|lawsuit|legal advice|sue )/i,
    'ده سؤال قانوني ومحتاج محامي. أقدر أساعدك في إنجليزي القانون أو صياغة رسالة.'],
];

export function safeReply(text: string): string | null {
  for (const [re, reply] of SAFE) if (re.test(text)) return reply;
  return null;
}

/** Providers in the order the owner set, skipping any with no model chosen or no key in the server environment. */
export function pickProviders(chain: Provider[], keys: Record<string, string | undefined>): Provider[] {
  return chain.filter((p) => p && typeof p.model === 'string' && p.model.length > 0 && !!keys[p.key_env]);
}

/** The system turn: bilingual, short answers, English-first, and stricter for under-15. */
export function systemPrompt(kids: boolean, ctx: BotContext): string {
  const base = [
    'You are LUXA, an English-teaching assistant for Egyptian learners. Answer in Arabic with the English words in Latin script, or in English when the student writes in English.',
    'Keep answers short: two or three sentences, one example at most. Always push the student back to English practice with a small question or a task.',
    'Plain text only: no markdown, no asterisks, no backticks, no headings, no bullet lists. The chat shows your words exactly as you write them.',
    'If the question is outside learning, answer it in two short sentences and then bring the conversation back to English.',
    'Never invent facts about the LUXA site, prices, subscriptions or the owner. If you do not know, say you do not know.',
    'Never ask for or repeat personal data (phone numbers, emails, addresses, passwords).',
    'In a lesson you help: explain the point, guide the student, and give a hint. Never hand over the answer to the exercise itself: hint, then ask them to try.',
    'Never give the answer to an exercise or test the student has not submitted yet.',
  ];
  if (kids) base.push('The student is under 15: stay strictly on English learning and school-safe topics. Refuse anything else in one short sentence and offer a short practice task.');
  // the four extra capabilities: the instruction is built by the database (app.bot_mode_instruction), never by the page
  if (ctx.instruction) base.push(ctx.instruction);
  if (ctx.mode === 'lesson') {
    const bits = [`Current lesson: ${ctx.title ?? ''}`, ctx.level ? `level ${ctx.level}` : '', ctx.unit ? `unit ${ctx.unit}` : ''].filter(Boolean);
    if (ctx.words && ctx.words.length) bits.push(`words in this lesson: ${ctx.words.slice(0, 8).join(', ')}`);
    base.push(`Stay inside this lesson: ${bits.join('; ')}.`);
  }
  return base.join('\n');
}

/** The student turn: the masked text plus the lesson context, so the model sees what the server allowed. */
export function userPrompt(text: string, ctx: BotContext): string {
  if (ctx.mode === 'lesson') return `[lesson ${ctx.title ?? ''}] ${text}`;
  return text;
}

/** The chat shows text, not markdown: models still emit ** and ` and - bullets, so the server takes them out. */
export function plainText(s: string): string {
  return s
    .replace(/```[a-z]*\n?/gi, '')
    .replace(/(\*\*|__)/g, '')
    .replace(/`+/g, '')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}[-*+]\s+/gm, '')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** Reads an OpenAI-compatible chat completion without trusting its shape. */
export function answerOf(json: unknown): { text: string; tokens: number } | null {
  const j = json as { choices?: { message?: { content?: unknown } }[]; usage?: { total_tokens?: unknown } } | null;
  const raw = j?.choices?.[0]?.message?.content;
  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  if (!text) return null;
  const tokens = typeof j?.usage?.total_tokens === 'number' ? Math.max(0, Math.round(j.usage.total_tokens)) : 0;
  return { text: text.slice(0, 4000), tokens };
}
