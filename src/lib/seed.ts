import { db } from '@/db';
import * as s from '@/db/schema';
import { eq, sql } from 'drizzle-orm';
import manarData from '../../scripts/manar-2026.json';

export function dateKey(date = new Date()) { 
  return new Date(date.getTime() + 3 * 3600000).toISOString().slice(0, 10); 
}
export function shiftDate(days: number) { 
  const d = new Date(); 
  d.setDate(d.getDate() + days); 
  return dateKey(d); 
}

// بعد التأكد من اكتمال الرفع وظهور البيانات، غيّرها إلى false لإيقاف المعالجة نهائياً
export function seedEnabled() { return false; }

// الفرق الـ 9 الرسمية لناحية المنار
const TEAMS_DEF = [
  { name: 'النسور', shortName: 'النسور', neighborhood: 'ناحية المنار', founded: 1981, stadium: 'ملعب المنار الشعبي', manager: 'علي حازم', color: '#10b981', awayColor: '#ffffff' },
  { name: 'الاتحاد', shortName: 'الاتحاد', neighborhood: 'ناحية المنار', founded: 1980, stadium: 'ملعب المنار', manager: 'إدارة الاتحاد', color: '#f59e0b', awayColor: '#ffffff' },
  { name: 'الحدود', shortName: 'الحدود', neighborhood: 'ناحية المنار', founded: 1998, stadium: 'ملعب المنار', manager: 'إدارة الحدود', color: '#3b82f6', awayColor: '#ffffff' },
  { name: 'الصقر', shortName: 'الصقر', neighborhood: 'ناحية المنار', founded: 1988, stadium: 'ملعب المنار', manager: 'إدارة الصقر', color: '#ef4444', awayColor: '#ffffff' },
  { name: 'النصر', shortName: 'النصر', neighborhood: 'ناحية المنار', founded: 2008, stadium: 'ملعب المنار', manager: 'إدارة النصر', color: '#8b5cf6', awayColor: '#ffffff' },
  { name: 'السلام', shortName: 'السلام', neighborhood: 'ناحية المنار', founded: 2005, stadium: 'ملعب المنار', manager: 'إدارة السلام', color: '#84cc16', awayColor: '#ffffff' },
  { name: 'الميلاد', shortName: 'الميلاد', neighborhood: 'ناحية المنار', founded: 2010, stadium: 'ملعب المنار', manager: 'إدارة الميلاد', color: '#06b6d4', awayColor: '#ffffff' },
  { name: 'الوحدة', shortName: 'الوحدة', neighborhood: 'ناحية المنار', founded: 2014, stadium: 'ملعب المنار', manager: 'إدارة الوحدة', color: '#ec4899', awayColor: '#ffffff' },
  { name: 'الخلود', shortName: 'الخلود', neighborhood: 'ناحية المنار', founded: 1970, stadium: 'ملعب المنار', manager: 'إدارة الخلود', color: '#64748b', awayColor: '#ffffff' },
];

// قوائم اللاعبين الـ 226 المعتمدين من الدليل الرسمي
const OFFICIAL_ROSTERS: Record<string, { name: string; number: number; position: string }[]> = {
  'النسور': [
    { name: 'مصطفى حسين العويس', number: 1, position: 'GK' },
    { name: 'عيسى', number: 4, position: 'DEF' },
    { name: 'محمد محسن', number: 6, position: 'DEF' },
    { name: 'عباس عبد علي محمد', number: 22, position: 'MID' },
    { name: 'علي ايدام طماخ', number: 5, position: 'DEF' },
    { name: 'محمد محسن حسين', number: 7, position: 'MID' },
    { name: 'أحمد طارق عبد عون', number: 8, position: 'MID' },
    { name: 'محمد صالح جامع', number: 9, position: 'FW' },
    { name: 'سجاد محسن صابر', number: 10, position: 'FW' },
    { name: 'شعلان زهر هزير', number: 11, position: 'MID' },
    { name: 'كاظم غالي ساجت', number: 12, position: 'MID' },
    { name: 'عيسى ظاهر موحان', number: 13, position: 'DEF' },
    { name: 'محمود كمال صلبوخ', number: 14, position: 'FW' },
    { name: 'منتظر', number: 15, position: 'MID' },
    { name: 'محمود ريوح حسن', number: 16, position: 'DEF' },
    { name: 'أحمد ناجي', number: 17, position: 'MID' },
    { name: 'محمد حمد', number: 18, position: 'FW' },
    { name: 'مرتضى عبد الكاظم', number: 19, position: 'MID' },
    { name: 'علي عبد الحسين جوار', number: 20, position: 'DEF' },
    { name: 'علي أحمد صالح', number: 21, position: 'FW' },
    { name: 'حسن ناصر عطية', number: 23, position: 'DEF' },
    { name: 'حسين رعد', number: 24, position: 'MID' },
    { name: 'سعد نزال', number: 25, position: 'MID' },
    { name: 'مصطفى رحيم', number: 26, position: 'FW' },
    { name: 'لطيف حميد', number: 27, position: 'DEF' },
    { name: 'عباس حاكم', number: 28, position: 'FW' },
    { name: 'جعفر أحمد', number: 29, position: 'MID' },
    { name: 'علي جيدان (إداري)', number: 30, position: 'STAFF' },
    { name: 'مهدي حسن شنين', number: 31, position: 'DEF' },
    { name: 'مجتبى نعيم كريم', number: 32, position: 'MID' },
    { name: 'شاكر ناصر عطية', number: 33, position: 'FW' },
  ],
  'الاتحاد': [
    { name: 'مروان محسن صابر', number: 1, position: 'FW' },
    { name: 'باقر صديق', number: 2, position: 'DEF' },
    { name: 'مهدي حسن فاضله', number: 3, position: 'DEF' },
    { name: 'حسن فالح جاسم', number: 4, position: 'MID' },
    { name: 'ضياء كاظم جابر', number: 5, position: 'MID' },
    { name: 'كرار شاكر', number: 6, position: 'DEF' },
    { name: 'عباس قاسم', number: 7, position: 'FW' },
    { name: 'حسين علي عذبا', number: 8, position: 'MID' },
    { name: 'حسين يحيى', number: 9, position: 'FW' },
    { name: 'عباس نعيم عبد الراضي', number: 10, position: 'MID' },
    { name: 'حسين كاظم جابر', number: 11, position: 'FW' },
    { name: 'أمجد كمال صلبوخ', number: 12, position: 'GK' },
    { name: 'جعفر عبد الراضي فوزان', number: 13, position: 'DEF' },
    { name: 'حسن كاظم محمد', number: 14, position: 'MID' },
    { name: 'مصطفى جابر حبوب', number: 15, position: 'FW' },
    { name: 'منتظر مهدي عوده', number: 16, position: 'MID' },
    { name: 'بهاء كاظم جابر', number: 17, position: 'DEF' },
    { name: 'أحمد يوسف عزيزي', number: 18, position: 'MID' },
    { name: 'مهدي سمير', number: 19, position: 'DEF' },
    { name: 'علاء كاظم', number: 20, position: 'FW' },
    { name: 'جعفر حميد', number: 21, position: 'MID' },
    { name: 'علي عقيل', number: 22, position: 'DEF' },
  ],
  'الحدود': [
    { name: 'حسين محمد', number: 16, position: 'FW' },
    { name: 'عباس', number: 16, position: 'MID' },
    { name: 'موسى تعبان نمسي', number: 3, position: 'DEF' },
    { name: 'حسين تعبان نمسي', number: 4, position: 'DEF' },
    { name: 'راضي أحمد صالح', number: 5, position: 'MID' },
    { name: 'رعد سمير حسين', number: 6, position: 'DEF' },
    { name: 'حسن هيول عيومش', number: 7, position: 'MID' },
    { name: 'مهدي رياض كاظم', number: 8, position: 'FW' },
    { name: 'باقر داخل جبار', number: 9, position: 'FW' },
    { name: 'علي عبد الحسين طوفان', number: 10, position: 'MID' },
    { name: 'أحمد جواد كاظم', number: 11, position: 'FW' },
    { name: 'كرار حسين عبد هبيش', number: 12, position: 'DEF' },
    { name: 'كرار أحمد عدي', number: 13, position: 'MID' },
    { name: 'يونس مالك حامض', number: 14, position: 'FW' },
    { name: 'مهدي حسين العويس', number: 15, position: 'GK' },
    { name: 'حسن زغير ساجت', number: 17, position: 'DEF' },
    { name: 'حسين داخل صابر', number: 18, position: 'MID' },
    { name: 'سجاد حسين عبد هبيش', number: 19, position: 'FW' },
    { name: 'حسن علي حسب', number: 20, position: 'DEF' },
    { name: 'علي جواد كاظم', number: 21, position: 'MID' },
    { name: 'حسن جابر حميد', number: 22, position: 'DEF' },
    { name: 'ذو الفقار علي عبيد', number: 23, position: 'FW' },
    { name: 'صالح شهاب أحمد', number: 24, position: 'MID' },
    { name: 'منتظر عدنان', number: 25, position: 'DEF' },
    { name: 'حسن (محترف)', number: 26, position: 'FW' },
    { name: 'موسى (محترف)', number: 27, position: 'MID' },
    { name: 'حسن شاكر', number: 28, position: 'DEF' },
    { name: 'حسن مرتضى قاسم', number: 29, position: 'MID' },
    { name: 'علي كاظم صابر', number: 30, position: 'FW' },
  ],
  'الصقر': [
    { name: 'حسن سدار', number: 1, position: 'GK' },
    { name: 'أحمد حميد شناوه', number: 2, position: 'DEF' },
    { name: 'علي دربار عبد الواحد', number: 3, position: 'DEF' },
    { name: 'عباس ناجي محمد', number: 4, position: 'MID' },
    { name: 'حكمت كريم عساف', number: 5, position: 'MID' },
    { name: 'عباس حيدر حسين', number: 6, position: 'FW' },
    { name: 'محمد داخل صبار', number: 7, position: 'FW' },
    { name: 'علي يونس سالم', number: 8, position: 'MID' },
    { name: 'شعلان كاظم جابر', number: 9, position: 'DEF' },
    { name: 'مرتضى حسون صابر', number: 10, position: 'FW' },
    { name: 'رافد حميد شناوه', number: 11, position: 'MID' },
    { name: 'حسين علي حسين', number: 12, position: 'DEF' },
    { name: 'مصطفى رائد حميد', number: 13, position: 'GK' },
    { name: 'أحمد ناجي محمد', number: 14, position: 'MID' },
    { name: 'أحمد حسين علي', number: 15, position: 'DEF' },
    { name: 'وليد خالد موحان', number: 16, position: 'FW' },
    { name: 'حمزة داخل صبار', number: 17, position: 'MID' },
    { name: 'محمد نور سالم', number: 18, position: 'DEF' },
    { name: 'أمير يحيى ضيدان', number: 19, position: 'MID' },
    { name: 'ذو الفقار ناصر داخل', number: 20, position: 'FW' },
    { name: 'عباس حيدر عبد الحسين', number: 21, position: 'DEF' },
    { name: 'مجتبى عبد الله خوين', number: 22, position: 'MID' },
    { name: 'حسين خالد صياح', number: 23, position: 'FW' },
    { name: 'عباس عدنان ضيدان', number: 24, position: 'DEF' },
    { name: 'أحمد يونس', number: 25, position: 'MID' },
    { name: 'حسين أحمد', number: 26, position: 'FW' },
    { name: 'علي ماجد', number: 27, position: 'DEF' },
    { name: 'مؤمل ناظم', number: 28, position: 'MID' },
    { name: 'علي طالب', number: 29, position: 'DEF' },
    { name: 'مؤمل حميد', number: 30, position: 'FW' },
  ],
  'النصر': [
    { name: 'عباس حكيم', number: 1, position: 'FW' },
    { name: 'حيدر عوده حميد', number: 2, position: 'DEF' },
    { name: 'مجتبى بلخ نعيم', number: 3, position: 'MID' },
    { name: 'صادق عبد الجبار', number: 4, position: 'DEF' },
    { name: 'محمد زايد غالي', number: 5, position: 'MID' },
    { name: 'أحمد كمر جابر', number: 6, position: 'FW' },
    { name: 'عباس رمضان', number: 7, position: 'MID' },
    { name: 'علي حسين حامض', number: 8, position: 'DEF' },
    { name: 'علي طاهر سوداي', number: 9, position: 'FW' },
    { name: 'إحسان عطية كاظم', number: 10, position: 'MID' },
    { name: 'حسين طاهر سوداي', number: 11, position: 'DEF' },
    { name: 'مهدي صالح', number: 12, position: 'GK' },
    { name: 'سعد عبد الله', number: 13, position: 'DEF' },
    { name: 'كرار حسين حامض', number: 14, position: 'MID' },
    { name: 'عبد الحسين قاسم ضجر', number: 15, position: 'FW' },
    { name: 'عباس فاضل مهدي', number: 16, position: 'MID' },
    { name: 'طالب كاظم', number: 17, position: 'DEF' },
    { name: 'سلمان عبد', number: 18, position: 'FW' },
    { name: 'أحمد جابر', number: 19, position: 'MID' },
    { name: 'علي داخل', number: 20, position: 'DEF' },
    { name: 'حيدر ثامر', number: 21, position: 'FW' },
  ],
  'السلام': [
    { name: 'أبو الحسن', number: 1, position: 'GK' },
    { name: 'صادق وليد', number: 2, position: 'DEF' },
    { name: 'أبو الحسن فلاح', number: 3, position: 'DEF' },
    { name: 'صادق قيس', number: 4, position: 'MID' },
    { name: 'أحمد زكي شنين', number: 5, position: 'FW' },
    { name: 'فتحي عدنان', number: 6, position: 'MID' },
    { name: 'حسين نافع كاظم', number: 7, position: 'FW' },
    { name: 'محسن جابر رحيم', number: 8, position: 'DEF' },
    { name: 'خالد داود منشد', number: 9, position: 'MID' },
    { name: 'أيمن علي صباح', number: 10, position: 'FW' },
    { name: 'أركان خماط منشد', number: 11, position: 'DEF' },
    { name: 'عبد الرحمن ناجي', number: 12, position: 'MID' },
    { name: 'إحسان عذبا', number: 13, position: 'FW' },
    { name: 'ضياء داود منشد', number: 14, position: 'DEF' },
    { name: 'صادق قيس عدنان', number: 15, position: 'MID' },
    { name: 'صادق وليد عبد', number: 16, position: 'FW' },
    { name: 'حسين لطيف', number: 17, position: 'DEF' },
    { name: 'حسن محمد منشد', number: 18, position: 'MID' },
    { name: 'وليد خالد داود', number: 19, position: 'FW' },
    { name: 'حسين أسعد هيور', number: 20, position: 'DEF' },
    { name: 'علي طالب', number: 21, position: 'MID' },
    { name: 'حسن سعيد ياسين', number: 22, position: 'FW' },
    { name: 'عباس يحيى', number: 23, position: 'DEF' },
    { name: 'حسين علي داود', number: 24, position: 'MID' },
    { name: 'رياض خماط منشد', number: 25, position: 'FW' },
    { name: 'حسين حيدر علي', number: 26, position: 'DEF' },
    { name: 'مرتضى عزيز', number: 27, position: 'MID' },
  ],
  'الميلاد': [
    { name: 'بهاء كاظم', number: 1, position: 'GK' },
    { name: 'سالم عبد الحسين', number: 5, position: 'DEF' },
    { name: 'مرتضى حسون', number: 13, position: 'MID' },
    { name: 'مصطفى محمد', number: 14, position: 'FW' },
    { name: 'مصطفى حسين', number: 15, position: 'FW' },
    { name: 'حسن سعد', number: 18, position: 'DEF' },
    { name: 'طوالح زيولح', number: 25, position: 'MID' },
    { name: 'عباس جابر', number: 30, position: 'MID' },
    { name: 'علاء عودة', number: 44, position: 'DEF' },
    { name: 'محمد مردا', number: 70, position: 'FW' },
    { name: 'سجاد الخيل', number: 90, position: 'FW' },
    { name: 'تحسين علي', number: 11, position: 'DEF' },
    { name: 'سجاد الخيلاني', number: 12, position: 'MID' },
    { name: 'صلاح دريهم', number: 16, position: 'DEF' },
    { name: 'سجاد دريهم', number: 17, position: 'FW' },
    { name: 'مسلم حياوي', number: 19, position: 'MID' },
    { name: 'عباس جاسم', number: 20, position: 'DEF' },
    { name: 'علي نعيم', number: 21, position: 'MID' },
    { name: 'مؤمل عبد السادة', number: 22, position: 'FW' },
  ],
  'الوحدة': [
    { name: 'باقر عبيد كاظم', number: 1, position: 'GK' },
    { name: 'حسام حنون شيال', number: 2, position: 'DEF' },
    { name: 'مقتدى كريم غالب', number: 3, position: 'DEF' },
    { name: 'باسم زغير ساجت', number: 4, position: 'MID' },
    { name: 'حسين رعد عارم', number: 5, position: 'DEF' },
    { name: 'عباس خير الله عيسى', number: 6, position: 'MID' },
    { name: 'محمد جابر حميد', number: 7, position: 'FW' },
    { name: 'حسن سالم', number: 8, position: 'MID' },
    { name: 'علي محسن عبد', number: 9, position: 'FW' },
    { name: 'حسن عبيد جبار', number: 10, position: 'MID' },
    { name: 'مقتدى محمد ضيدان', number: 11, position: 'FW' },
    { name: 'كرار طالب سعدون', number: 12, position: 'DEF' },
    { name: 'عيسى رحيم محمد', number: 13, position: 'MID' },
    { name: 'حسين مطر كاظم', number: 14, position: 'DEF' },
    { name: 'محمد علي شيال', number: 15, position: 'FW' },
    { name: 'محمد رضا شيال', number: 16, position: 'MID' },
    { name: 'باسم محسن عبد المحسن', number: 17, position: 'DEF' },
    { name: 'حيدر عبد الجبار', number: 18, position: 'MID' },
    { name: 'كرار مهدي عبد الحسن', number: 19, position: 'FW' },
    { name: 'علي محمد', number: 20, position: 'DEF' },
    { name: 'كاظم جواد', number: 21, position: 'MID' },
    { name: 'مرتضى عدنان', number: 22, position: 'DEF' },
    { name: 'حسين وحيد جازع', number: 23, position: 'FW' },
    { name: 'حسين صابر', number: 24, position: 'MID' },
    { name: 'مهدي صالح شيال', number: 25, position: 'DEF' },
    { name: 'أحمد رضا شيال', number: 26, position: 'FW' },
    { name: 'سجاد أحمد ثامر', number: 27, position: 'MID' },
    { name: 'سجاد عباد', number: 28, position: 'DEF' },
    { name: 'مرتضى عقيل شبوط', number: 29, position: 'FW' },
    { name: 'كرار سعد', number: 30, position: 'MID' },
    { name: 'حيدر مالك', number: 31, position: 'DEF' },
  ],
  'الخلود': [
    { name: 'محمد جودا', number: 89, position: 'FW' },
    { name: 'محمد عليوي', number: 17, position: 'MID' },
    { name: 'حسين كريم', number: 23, position: 'DEF' },
    { name: 'أحمد محمد', number: 70, position: 'FW' },
    { name: 'سجاد عداي', number: 80, position: 'MID' },
    { name: 'عدنان ثامر', number: 89, position: 'DEF' },
    { name: 'محمد لفتة', number: 96, position: 'FW' },
    { name: 'حميد سعد', number: 8, position: 'DEF' },
    { name: 'مؤمل حسين', number: 9, position: 'MID' },
    { name: 'مقتدى دديدا', number: 10, position: 'FW' },
    { name: 'مقتدى دديدا (2)', number: 11, position: 'MID' },
    { name: 'محمد علي فاضل', number: 12, position: 'DEF' },
    { name: 'محمد بوب', number: 13, position: 'FW' },
    { name: 'عباس سالم', number: 14, position: 'MID' },
    { name: 'عباس عطية', number: 15, position: 'DEF' },
    { name: 'حسن محمد', number: 16, position: 'GK' },
  ],
};
export async function ensureSeeded() {
  // إيقاف التجهيز فوراً لأن البيانات مدخلة ومكتملة بالفعل
  if (!seedEnabled()) return;
  
  if (executed) return;
  executed = true;
  // باقي الكود كما هو...
let executed = false;

export async function ensureSeeded() {
  if (executed) return;
  executed = true;

  try {
    // 1. فحص هل تم التجهيز مسبقاً بنجاح (إذا وجدت مباريات نظيفة لا تعيد العمل)
    const [existingMatch] = await db
      .select({ count: sql<number>`count(*)` })
      .from(s.matches);

    if (Number(existingMatch?.count || 0) === 21) {
      return; // البيانات موجودة ونظيفة بالكامل!
    }

    // 2. تنظيف التكرارات القديمة والجداول المكررة دفعة واحدة
    await db.execute(sql`DELETE FROM match_events;`);
    await db.execute(sql`DELETE FROM matches;`);
    await db.execute(sql`DELETE FROM players;`);
    await db.execute(sql`DELETE FROM tournaments WHERE name = 'دوري المنار للمحترفين 2026';`);

    // 3. مطابقة الفرق الـ 9 الرسمية أو إنشاؤها
    const teamMap = new Map<string, number>();
    for (const t of TEAMS_DEF) {
      const [existing] = await db
        .select({ id: s.teams.id })
        .from(s.teams)
        .where(eq(s.teams.name, t.name))
        .limit(1);

      if (existing) {
        teamMap.set(t.name, existing.id);
      } else {
        const [inserted] = await db
          .insert(s.teams)
          .values({
            name: t.name,
            shortName: t.shortName,
            neighborhood: t.neighborhood,
            founded: t.founded,
            stadium: t.stadium,
            manager: t.manager,
            color: t.color,
            awayColor: t.awayColor,
            approved: true,
            emblem: 'shield',
            bio: '',
            achievements: [],
            logo: '',
          })
          .returning({ id: s.teams.id });
        if (inserted) teamMap.set(t.name, inserted.id);
      }
    }

    const allTeamIds = Array.from(teamMap.values());

    // 4. إنشاء البطولة الرسمية الفردية
    const [tour] = await db
      .insert(s.tournaments)
      .values({
        name: 'دوري المنار للمحترفين 2026',
        format: 'league',
        season: '2026',
        status: 'active',
        startDate: '2026-10-30',
        description: 'دوري رابطة المنار للمحترفين 2026 بمشاركة 9 فرق شعبية',
        teamIds: allTeamIds,
      })
      .returning({ id: s.tournaments.id });

    const tourId = tour?.id || 1;

    // 5. إدراج قوائم اللاعبين الـ 226 المعتمدين رسمياً
    const playerNameToId = new Map<string, number>();

    for (const [teamName, roster] of Object.entries(OFFICIAL_ROSTERS)) {
      const tId = teamMap.get(teamName);
      if (!tId) continue;

      for (const p of roster) {
        const [insertedPlayer] = await db
          .insert(s.players)
          .values({
            name: p.name,
            teamId: tId,
            age: 24,
            position: p.position,
            number: p.number,
            photo: '',
            bio: '',
          })
          .returning({ id: s.players.id });

        if (insertedPlayer) {
          playerNameToId.set(`${p.name}_${tId}`, insertedPlayer.id);
          // تسجيل الاسم الأول/الأخير للمطابقة المرنة
          playerNameToId.set(`${p.name.trim()}`, insertedPlayer.id);
        }
      }
    }

    // 6. إدراج حكام المنار الـ 43
    const [hasRef] = await db.select({ id: s.referees.id }).from(s.referees).limit(1);
    if (!hasRef) {
      for (const r of manarData.referees) {
        await db.insert(s.referees).values({
          name: r.name,
          age: r.age,
          phone: '',
          leagueName: 'رابطة المنار الرياضية',
          officialStatus: 'official',
          photo: '',
          badgeNumber: '',
        });
      }
    }

    // 7. إدراج المباريات الـ 21 وأحداثها وربطها باللاعبين
    for (const m of manarData.matches) {
      const homeId = teamMap.get(m.home);
      const awayId = teamMap.get(m.away);
      if (!homeId || !awayId) continue;

      // تحديد نجم المباراة
      let motmId: number | null = null;
      if (m.motm && m.motm !== '—') {
        const cleaned = m.motm.replace(/\s*\(.*?\)/, '').trim();
        const candTeamId = m.motm.includes(m.home) ? homeId : awayId;
        motmId = playerNameToId.get(`${cleaned}_${candTeamId}`) || playerNameToId.get(cleaned) || null;
      }

      const [createdMatch] = await db.insert(s.matches).values({
        homeId,
        awayId,
        tournamentId: tourId,
        date: m.date,
        time: m.time || '15:00',
        stadium: 'ملعب المنار',
        status: 'finished',
        homeScore: m.hs,
        awayScore: m.aws,
        minute: 90,
        round: `الجولة ${Math.ceil(m.sheet / 4)}`,
        stage: 'league',
        sheetNumber: m.sheet,
        supervisor: m.supervisor || '',
        refereeNames: m.referees || [],
        motmPlayerId: motmId,
        report: m.sourceReport || '',
      }).returning({ id: s.matches.id });

      if (!createdMatch) continue;
      const matchId = createdMatch.id;

      // أهداف المباراة
      for (const [tName, goals] of Object.entries(m.goals || {})) {
        const tId = teamMap.get(tName);
        if (!tId) continue;
        for (const g of (goals as string[])) {
          const isOwn = g === 'هدف عكسي';
          const pId = isOwn ? null : (playerNameToId.get(`${g}_${tId}`) || playerNameToId.get(g) || null);
          await db.insert(s.matchEvents).values({
            matchId,
            teamId: tId,
            playerId: pId,
            recordedName: g,
            type: isOwn ? 'own-goal' : 'goal',
            minute: 0,
          });
        }
      }

      // بطاقات المباراة
      for (const [tName, cards] of Object.entries(m.cards || {})) {
        const tId = teamMap.get(tName);
        if (!tId) continue;
        for (const [cName, cType] of (cards as [string, string][])) {
          const pId = playerNameToId.get(`${cName}_${tId}`) || playerNameToId.get(cName) || null;
          await db.insert(s.matchEvents).values({
            matchId,
            teamId: tId,
            playerId: pId,
            recordedName: cName,
            type: cType === 'red' ? 'red' : 'yellow',
            minute: 0,
          });
        }
      }
    }
  } catch (err) {
    console.error('[Seed Error]', err);
  }
}
