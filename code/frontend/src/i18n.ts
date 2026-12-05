export type Lang = 'ar' | 'en';
export type Dict = Record<string, string>;
import { arAuth, enAuth } from './auth/strings';
import { arLearn, enLearn } from './learn/strings';
import { arBot, enBot } from './bot/strings';
import { arAdmin, enAdmin } from './admin/strings';
import { arPay, enPay } from './pay/strings';
import { arCert, enCert } from './cert/strings';
import { arProfile, enProfile } from './profile/strings';
import { arFeed, enFeed } from './feed/strings';
import { arChat, enChat } from './chat/strings';
import { arGames, enGames } from './games/strings';
import { arPoints, enPoints } from './points/strings';
import { arSupport, enSupport } from './support/strings';
import { arTeams, enTeams } from './teams/strings';
import { arKids, enKids } from './kids/strings';
import { arPages, enPages } from './pages/strings';
import { arLib, enLib } from './library/strings';
import { arCommunity, enCommunity } from './community/strings';
import { arAds, enAds } from './ads/strings';

const ar: Dict = {
  ...arAds,
  ...arCommunity,
  ...arLib,
  ...arTeams,
  ...arKids,
  ...arPages,
  skip: 'روح للمحتوى', menu: 'القائمة', home: 'الرئيسية', account: 'الحساب', settings: 'الإعدادات', totop: 'ارجع لفوق',
  theme: 'المظهر', dark: 'داكن', light: 'فاتح', system: 'تلقائي',
  share: 'شارك', shareDone: 'المشاركة اتفتحت', shareCopied: 'الرابط اتنسخ', shareFail: 'المتصفح ده مش بيسمح بالمشاركة',
  dataSave: 'توفير البيانات', dataFull: 'عادي', dataSaver: 'توفير',
  a11y: 'الوصول', contrast: 'التباين', contrastNormal: 'عادي', contrastHigh: 'تباين عالي',
  dys: 'قراءة مريحة', dysOff: 'عادي', dysOn: 'مسافات أوسع', motion: 'الحركة', motionSystem: 'حسب النظام', motionReduce: 'قلل الحركة',
  fontsize: 'حجم الخط', small: 'صغير', medium: 'عادي', large: 'كبير', xlarge: 'كبير جدا',
  language: 'اللغة', close: 'قفل', version: 'رقم الإصدار',
  wordBlocked: 'الرسالة فيها كلمة غير مسموحة. عدّلها وجرّب تاني.',
  errGeneric: 'حصلت مشكلة. جرّب تاني بعد شوية.', errNetwork: 'مفيش اتصال بالإنترنت. اتأكد من النت وجرّب تاني.',
  retry: 'جرّب تاني', backHome: 'ارجع للرئيسية',
  offline: 'انقطع الاتصال بالإنترنت', online: 'رجع الاتصال',
  homeTitle: 'LUXA: تعلّم إنجليزي', homeH1: 'تعلّم إنجليزي، خطوة واضحة في كل مرة', homeBody: 'أكاديمية LUXA لتعلّم الإنجليزي للناطقين بالعربية.',
  sitemap: 'خريطة الموقع', privacy: 'الخصوصية', terms: 'الشروط',
  notFoundT: 'الصفحة مش موجودة', notFoundB: 'يمكن الرابط غلط أو الصفحة اتنقلت.',
  sitemapIntro: 'كل صفحات LUXA الجاهزة في مكان واحد.', groupMain: 'الأساسي', groupInfo: 'معلومات', groupPlay: 'الألعاب والتحديات', groupMine: 'الحساب والجوائز',
  privacyTitle: 'سياسة الخصوصية', termsTitle: 'شروط الاستخدام', bot: 'الروبوت',
  installTitle: 'ثبّت LUXA على جهازك', installBody: 'تفتح أسرع، وتشتغل من غير نت في الدروس اللي فتحتها.', installGo: 'ثبّت التطبيق', installLater: 'مش دلوقتي',
};

const en: Dict = {
  ...enAds,
  ...enCommunity,
  ...enLib,
  ...enTeams,
  ...enKids,
  ...enPages,
  skip: 'Skip to content', menu: 'Menu', home: 'Home', account: 'Account', settings: 'Settings', totop: 'Back to top',
  theme: 'Theme', dark: 'Dark', light: 'Light', system: 'Auto',
  share: 'Share', shareDone: 'The share sheet opened', shareCopied: 'The link was copied', shareFail: 'This browser will not share',
  dataSave: 'Data saving', dataFull: 'Off', dataSaver: 'On',
  a11y: 'Accessibility', contrast: 'Contrast', contrastNormal: 'Normal', contrastHigh: 'High contrast',
  dys: 'Comfortable reading', dysOff: 'Off', dysOn: 'Wider spacing', motion: 'Motion', motionSystem: 'Follow the system', motionReduce: 'Reduce motion',
  fontsize: 'Font size', small: 'Small', medium: 'Normal', large: 'Large', xlarge: 'Extra large',
  language: 'Language', close: 'Close', version: 'Version',
  wordBlocked: 'This text has a word that is not allowed. Edit it and try again.',
  errGeneric: 'Something went wrong. Please try again shortly.', errNetwork: 'No internet connection. Check your network and try again.',
  retry: 'Try again', backHome: 'Back to home',
  offline: 'Internet connection lost', online: 'Connection restored',
  homeTitle: 'LUXA: Learn English', homeH1: 'Learn English, one clear step at a time', homeBody: 'LUXA is an English academy for Arabic speakers.',
  sitemap: 'Site map', privacy: 'Privacy', terms: 'Terms',
  notFoundT: 'Page not found', notFoundB: 'The link may be wrong or the page moved.',
  sitemapIntro: 'Every ready LUXA page in one place.', groupMain: 'Main', groupInfo: 'Info', groupPlay: 'Games and challenges', groupMine: 'My account and rewards',
  privacyTitle: 'Privacy policy', termsTitle: 'Terms of use', bot: 'Robot',
  installTitle: 'Install LUXA on your device', installBody: 'Opens faster, and the lessons you opened keep working offline.', installGo: 'Install app', installLater: 'Not now',
};

export const dict: Record<Lang, Dict> = { ar: { ...ar, ...arAuth, ...arLearn, ...arBot, ...arAdmin, ...arPay, ...arCert, ...arProfile, ...arSupport, ...arFeed, ...arChat, ...arPoints, ...arGames }, en: { ...en, ...enAuth, ...enLearn, ...enBot, ...enAdmin, ...enPay, ...enCert, ...enProfile, ...enSupport, ...enFeed, ...enChat, ...enPoints, ...enGames } };
export type Key = string;
export function translate(lang: Lang, k: Key): string {
  // Never silently inject Arabic text into an English page. Missing keys stay visible as keys and are caught by the translation audit.
  return dict[lang][k] ?? k;
}
