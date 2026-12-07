import { useI18n } from '../i18n';

/* The admin panel's own words, in both languages, in one place. Screens hold no literals. */
const ar = {
  brand: 'لوحة التحكم',
  back: 'رجوع',
  mockNote: 'بيانات تجريبية من طبقة الخدمات. لا خادم بعد، ولا شيء هنا يُحفظ أو يُنفَّذ فعليًا.',
  nav: {
    home: 'الرئيسية',
    users: 'المستخدمون',
    content: 'المحتوى التعليمي',
    community: 'المجتمع والإشراف',
    billing: 'الاشتراكات والمدفوعات',
    reports: 'التقارير',
    messages: 'الرسائل والإشعارات',
    support: 'الدعم',
    settings: 'الإعدادات',
  },
  top: { search: 'ابحث عن مستخدم أو درس أو تذكرة', bell: 'التنبيهات', account: 'حساب المدير' },
  home: {
    title: 'الرئيسية',
    lead: 'ما يحدث في الموقع اليوم، وما يحتاج إجراءً منك.',
    range: { d7: '٧ أيام', d30: '٣٠ يومًا', d90: '٩٠ يومًا' },
    cards: { signups: 'تسجيلات اليوم', subs: 'مشتركون نشطون', revenue: 'إيراد الشهر', completion: 'إكمال الدروس' },
    chart: 'التسجيلات والإيراد',
    chartHint: 'التسجيلات بالخط، والإيراد بالأعمدة، خلال الفترة المختارة.',
    needs: 'يحتاج إجراءً',
    needsRows: { reports: 'بلاغات تنتظر المراجعة', tickets: 'تذاكر جديدة', payments: 'مدفوعات فاشلة' },
    activity: 'آخر النشاط',
    activityRows: { signup: 'تسجيل جديد', subscription: 'اشتراك جديد', post: 'منشور جديد', ticket: 'تذكرة دعم' },
    shortcuts: 'اختصارات',
    shortcutRows: { lesson: 'درس جديد', announce: 'إعلان جديد', user: 'مستخدمون جدد' },
    open: 'فتح',
    mock: 'أرقام هذه الشاشة من بيانات تجريبية في طبقة الخدمات، وليست من خادم.',
  },
  loading: 'جارٍ التحميل…',
};

const en: typeof ar = {
  brand: 'Admin',
  back: 'Back',
  mockNote: 'Sample data from the services layer. No server yet, and nothing here is saved or actually carried out.',
  nav: {
    home: 'Home',
    users: 'Users',
    content: 'Learning content',
    community: 'Community and moderation',
    billing: 'Subscriptions and payments',
    reports: 'Reports',
    messages: 'Messages and notifications',
    support: 'Support',
    settings: 'Settings',
  },
  top: { search: 'Search users, lessons or tickets', bell: 'Notifications', account: 'Admin account' },
  home: {
    title: 'Home',
    lead: 'What is happening on the site today, and what needs you.',
    range: { d7: '7 days', d30: '30 days', d90: '90 days' },
    cards: { signups: 'Sign-ups today', subs: 'Active subscribers', revenue: 'Revenue this month', completion: 'Lesson completion' },
    chart: 'Sign-ups and revenue',
    chartHint: 'Sign-ups as a line, revenue as bars, over the chosen range.',
    needs: 'Needs action',
    needsRows: { reports: 'Reports waiting for review', tickets: 'New tickets', payments: 'Failed payments' },
    activity: 'Latest activity',
    activityRows: { signup: 'New sign-up', subscription: 'New subscription', post: 'New post', ticket: 'Support ticket' },
    shortcuts: 'Shortcuts',
    shortcutRows: { lesson: 'New lesson', announce: 'New announcement', user: 'New users' },
    open: 'Open',
    mock: 'The numbers on this screen come from sample data in the services layer, not from a server.',
  },
  loading: 'Loading…',
};

export type AdminCopy = typeof ar;

export function useAdminCopy(): AdminCopy {
  const { lang } = useI18n();
  return lang === 'ar' ? ar : en;
}
