import type { Lang } from '../i18n';
export type Section = { h: string; p?: string; ul?: string[] };

export const privacy: Record<Lang, Section[]> = {
  ar: [
    { h: 'البيانات اللي بنجمعها', ul: ['بيانات الحساب: الاسم واسم المستخدم والبريد الإلكتروني.', 'تقدمك في الدروس والاختبارات والنقط.', 'اللي بتكتبه في المنشورات والدردشة.'] },
    { h: 'مدة الاحتفاظ', ul: ['الدردشة العامة بتحتفظ بآخر ٥٠٠ رسالة بس.', 'المحتوى المُبلغ عنه بيتحفظ ٣٠ يوم للمراجعة وبعدها بيتمسح.', 'الدردشة الخاصة بتتمسح بعد ٢٤ ساعة، أو بعد ٧ أيام لو الرسالة لسه ما اتشافتش.', 'لما منشور يتمسح، تعليقاته وردوده وتفاعلاته بتتمسح معاه.', 'لما تقفل حسابك، بياناتك بتفضل محفوظة ٣٠ يوم وبعدها بتتمسح نهائي. لو رجعت في المدة دي، الحساب بيرجع زي ما كان.'] },
    { h: 'حقوقك', p: 'تقدر تطلب حذف حسابك وبياناتك أو نسخة منها في أي وقت عن طريق الإيميل اللي تحت.' },
    { h: 'الأطفال', p: 'التسجيل مفتوح لأي سن. تحت ١٣ سنة بيدخل وضع الأطفال تلقائي: الدردشة والنشر العام مقفولين.' },
    { h: 'الكوكيز والإعلانات المخصصة', ul: ['بنستخدم تخزين صغير على جهازك للحاجات الأساسية: جلسة الدخول، المظهر، اللغة، وإعدادات القراءة.', 'لما الإعلانات تكون شغالة، جوجل AdSense ممكن تحط كوكيز بتاعتها تعرض بيها إعلانات مناسبة ليك.', 'أول مرة، بنسألك: موافق على الإعلانات المخصصة ولا إعلانات عامة بس. الاختيار بيتحفظ على جهازك، ولو مش موافق بنعرض إعلانات غير مخصصة.', 'تقدر تغيّر اختيارك في أي وقت من الزرار تحت.'] },
    { h: 'الإعلانات', p: 'الإعلانات بتظهر لكل المستخدمين في أماكن محددة، بما فيهم وضع الأطفال. لمستخدمي تحت ١٣ سنة بنعرض إعلانات غير مخصصة بس. صفحات الدروس والاختبارات من غير إعلانات.' },
    { h: 'بصمة الجهاز', p: 'بنحسب بصمة تقنية من إعدادات متصفحك عشان نكتشف الحسابات المكررة والاستخدام المسيء وبنحمي بيها الحساب. بتتخزن كقيمة مشفرة مش بيانات خام، ومش بنستخدمها في الإعلانات.' },
    { h: 'الذكاء الاصطناعي', p: 'لما تكلم الروبوت، نص رسالتك بيتبعت لمزود خدمة ذكاء اصطناعي خارجي عشان يرد عليك. ما تكتبش بيانات شخصية حساسة في الرسائل.' },
    { h: 'الصوت والنطق', p: 'الاستماع والتعرف على الصوت بيشتغلوا من خلال المتصفح نفسه، وبعض المتصفحات بتبعت الصوت لخدمة التعرف على الكلام بتاعتها. ما بنحفظش تسجيلاتك على سيرفراتنا. الميكروفون مش بيشتغل غير لما تضغط وتسمح.' },
    { h: 'التواصل', p: 'لأي سؤال عن بياناتك:' },
  ],
  en: [
    { h: 'Data we collect', ul: ['Account data: name, username and email.', 'Your progress in lessons, tests and points.', 'What you write in posts and chat.'] },
    { h: 'Retention', ul: ['Public chat keeps only the last 500 messages.', 'Reported content is kept 30 days for review, then deleted.', 'Private chat is deleted after 24 hours, or after 7 days if the message was never seen.', 'When a post is deleted, its comments, replies and reactions are deleted with it.', 'When you close your account, your data is kept 30 days and then erased. If you come back within that window, the account is restored as it was.'] },
    { h: 'Your rights', p: 'You can ask us at any time to delete your account and data, or to send you a copy, by emailing the address below.' },
    { h: 'Children', p: 'Registration is open at any age. Under 13 enters kids mode automatically: chat and public posting are locked.' },
    { h: 'Cookies and personalized ads', ul: ['We keep a little storage on your device for the essentials: your sign-in session, theme, language and reading settings.', 'When ads are on, Google AdSense may set its own cookies to pick ads for you.', 'The first time, we ask: personalized ads, or general ads only. The answer is saved on your device, and general ads show if you have not agreed.', 'You can change your answer at any time with the button below.'] },
    { h: 'Ads', p: 'Ads show for all users in set places, including kids mode. Users under 13 only see non-personalized ads. Lesson and test pages have no ads.' },
    { h: 'Device fingerprint', p: 'We compute a technical fingerprint from your browser settings to spot duplicate accounts and abuse, and to protect your account. It is stored as a hashed value, not raw data, and is not used for ads.' },
    { h: 'AI providers', p: 'When you talk to the robot, the text of your message is sent to an outside AI provider so it can reply. Do not put sensitive personal details in messages.' },
    { h: 'Voice and speech', p: 'Listening and speech recognition run through your browser, and some browsers send the audio to their own speech service. We do not keep your recordings on our servers. The microphone only works when you press and allow it.' },
    { h: 'Contact', p: 'Questions about your data:' },
  ],
};

export const terms: Record<Lang, Section[]> = {
  ar: [
    { h: 'الاستخدام', ul: ['التسجيل مفتوح لأي سن. تحت ١٣ سنة بيدخل وضع الأطفال تلقائي.', 'ممنوع الإساءة والسبام وانتحال الشخصيات.', 'الإدارة ممكن توقف أي حساب بيخالف القواعد.'] },
    { h: 'المحتوى', p: 'اللي بتنشره مسؤوليتك. الإدارة ممكن تحذف أي محتوى مخالف.' },
    { h: 'الدعم', p: 'دعم المنصة اختياري وما بيدّيش مزايا إضافية في الدروس.' },
    { h: 'التواصل', p: '' },
  ],
  en: [
    { h: 'Use', ul: ['Registration is open at any age. Under 13 enters kids mode automatically.', 'No abuse, spam or impersonation.', 'Staff may suspend any account that breaks the rules.'] },
    { h: 'Content', p: 'You are responsible for what you post. Staff may remove content that breaks the rules.' },
    { h: 'Support', p: 'Supporting the platform is optional and gives no extra lesson access.' },
    { h: 'Contact', p: '' },
  ],
};
