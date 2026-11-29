// Automatic English → Arabic translation (SIMULATED).
// Production needs a machine-translation service behind the backend; this
// prototype translates known phrases exactly and everything else word by word
// from a sales/telecom glossary. Placeholders like {hours} and markdown are kept.
import type { LText } from './types';
import { seedState, newAnnouncement } from './seed';
import { TYPE_ORDER } from './catalog';

let phrases: Map<string, string> | null = null;
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

function collect(obj: unknown, out: Map<string, string>, depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 6) return;
  const o = obj as Record<string, unknown>;
  if (typeof o.en === 'string' && typeof o.ar === 'string' && o.en.trim() && o.ar.trim()) out.set(norm(o.en), o.ar);
  for (const v of Object.values(o)) if (v && typeof v === 'object') collect(v, out, depth + 1);
}
function known() {
  if (phrases) return phrases;
  phrases = new Map();
  try {
    collect(seedState(), phrases);
    TYPE_ORDER.forEach((t) => collect(newAnnouncement(t), phrases!));
  } catch { /* glossary still works */ }
  return phrases;
}

const WORDS: Record<string, string> = {
  the: '', a: '', an: '', of: '', to: 'إلى', from: 'من', in: 'في', on: 'على', at: 'عند', for: 'لـ', with: 'مع', by: 'بواسطة',
  and: 'و', or: 'أو', is: '', are: '', be: '', will: 'سوف', can: 'يمكن', now: 'الآن', today: 'اليوم', tomorrow: 'غدًا',
  your: '', you: 'أنت', our: '', we: 'نحن', all: 'جميع', every: 'كل', new: 'جديد', please: 'يرجى', before: 'قبل', after: 'بعد', until: 'حتى',
  app: 'التطبيق', application: 'التطبيق', maintenance: 'صيانة', planned: 'مجدولة', unavailable: 'غير متاح', available: 'متاح',
  hours: 'ساعات', hour: 'ساعة', days: 'أيام', day: 'يوم', minutes: 'دقائق', week: 'أسبوع', month: 'شهر',
  password: 'كلمة المرور', expires: 'تنتهي', expiring: 'تنتهي', expired: 'منتهية', change: 'غيّر', changed: 'تم التغيير', keep: 'حافظ على', access: 'الوصول', account: 'الحساب',
  policy: 'السياسة', update: 'تحديث', updated: 'محدّث', updates: 'تحديثات', acknowledge: 'أقر', confirm: 'أكّد', review: 'راجع', read: 'اقرأ', action: 'إجراء', needed: 'مطلوب', required: 'مطلوب',
  feature: 'ميزة', features: 'ميزات', try: 'جرّب', it: '', open: 'افتح', details: 'التفاصيل', learn: 'اعرف', more: 'المزيد', start: 'ابدأ', view: 'عرض',
  sales: 'المبيعات', sell: 'بِع', sold: 'بعت', earn: 'اربح', double: 'مضاعف', commission: 'العمولة', commissions: 'العمولات', bonus: 'حافز', target: 'هدف', targets: 'أهداف',
  voucher: 'قسيمة', vouchers: 'قسائم', reprint: 'إعادة طباعة', 're-print': 'إعادة طباعة', history: 'السجل', order: 'طلب', orders: 'الطلبات', pending: 'معلقة',
  line: 'خط', lines: 'الخطوط', activation: 'تفعيل', activations: 'التفعيلات', customer: 'العميل', customers: 'العملاء', store: 'المتجر', stores: 'المتاجر', visit: 'زيارة', visits: 'زيارات',
  router: 'راوتر', sim: 'شريحة', swap: 'استبدال', id: 'هوية', ids: 'هويات', kyc: 'اعرف عميلك', requirements: 'متطلبات', rules: 'قواعد', tiers: 'شرائح', live: 'متاحة',
  training: 'تدريب', notice: 'إشعار', important: 'مهم', critical: 'حرج', warning: 'تحذير', offer: 'عرض', promo: 'عرض', promotion: 'عرض ترويجي',
  wallet: 'المحفظة', balance: 'الرصيد', recharge: 'شحن', reload: 'شحن', 'e-reload': 'الشحن الإلكتروني', bill: 'فاتورة', payment: 'دفع', service: 'الخدمة', services: 'الخدمات', system: 'النظام',
  hello: 'مرحبًا', welcome: 'أهلًا', thanks: 'شكرًا', team: 'الفريق', region: 'المنطقة', branch: 'الفرع', support: 'الدعم', contact: 'تواصل', call: 'اتصل',
  end: 'نهاية', begin: 'بداية', this: 'هذا', that: 'ذلك', these: 'هذه', next: 'القادم', last: 'الأخير', soon: 'قريبًا', here: 'هنا', there: 'هناك',
  get: 'احصل على', use: 'استخدم', make: 'اجعل', see: 'شاهد', find: 'ابحث عن', send: 'أرسل', receive: 'استلم', pay: 'ادفع', join: 'انضم', win: 'اربح',
  monday: 'الاثنين', tuesday: 'الثلاثاء', wednesday: 'الأربعاء', thursday: 'الخميس', friday: 'الجمعة', saturday: 'السبت', sunday: 'الأحد',
  morning: 'صباحًا', evening: 'مساءً', night: 'ليلًا', hours_: 'ساعات', open_: 'مفتوح', closed: 'مغلق', price: 'السعر', prices: 'الأسعار', free: 'مجاني', discount: 'خصم',
  package: 'باقة', packages: 'باقات', bundle: 'باقة', bundles: 'باقات', data: 'بيانات', internet: 'إنترنت', postpaid: 'آجل', prepaid: 'مسبق الدفع', '5g': '5G',
  complete: 'أكمل', submit: 'أرسل', check: 'تحقّق', scan: 'امسح', both: 'كلا', two: 'اثنين', faster: 'أسرع', offline: 'دون اتصال', release: 'إصدار', notes: 'ملاحظات', what: 'ما', whats: 'ما', "what's": 'الجديد في',
};

function translateWords(text: string) {
  // Split while keeping placeholders, markdown markers, numbers and punctuation.
  return text.replace(/\{[a-z_]+\}|[A-Za-z][A-Za-z'’-]*/g, (tok) => {
    if (tok.startsWith('{')) return tok;
    const key = tok.toLowerCase().replace(/’/g, "'");
    if (key in WORDS) return WORDS[key];
    return tok; // unknown words stay in English
  }).replace(/[ \t]{2,}/g, ' ').replace(/ +([.,!?:;])/g, '$1').replace(/,/g, '،').replace(/\?/g, '؟').trim();
}

/** Translate one English text to Arabic (simulated). */
export function toArabic(en: string): string {
  if (!en.trim()) return '';
  const hit = known().get(norm(en));
  if (hit) return hit;
  // Translate line by line so bullets and blank lines survive.
  return en.split('\n').map((line) => {
    const exact = known().get(norm(line));
    if (exact) return exact;
    const m = /^(\s*(?:-\s+|\*\*)?)(.*?)(\*\*)?$/.exec(line);
    if (!m) return translateWords(line);
    return `${m[1]}${translateWords(m[2])}${m[3] ?? ''}`;
  }).join('\n');
}

/** Build a bilingual value from English, with Arabic generated automatically. */
export const autoLt = (en: string): LText => ({ en, ar: toArabic(en) });
