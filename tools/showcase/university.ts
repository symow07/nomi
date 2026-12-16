/**
 * Rule 204 — THE UNIVERSITY SHOWCASE: Zhejiang University of Science and Technology's international students office
 * answering applicants and students by e-mail, WhatsApp, Instagram, Messenger, Telegram and the website chat, with
 * its staff working beside Nomi (the owner, 2026-12-16: "as if our university can actually use Nomi for their
 * communication… That's something that I want to approach them with").
 *
 * A demonstration for a proposal: the workspace's name says so. Every applicant, student and member of staff is
 * invented; addresses sit on reserved `.example` names and numbers in fiction ranges. The fees, deadlines and
 * documents follow the university's 2026 admissions guide as published by a third party (China Admissions,
 * 2026-03-01) and are SAMPLE figures to check with the office before any real use.
 */
import { facesSql } from './halden-catalogue.js';

const NS = '2e5a0000';
const id = (kind: string, n: number): string => `${NS}-0000-4000-8000-${kind}${String(n).padStart(12 - kind.length, '0')}`;
const B = id('b', 1);
const ASSISTANT = id('a', 1);
export const UNI_OWNER = id('f', 1);
const P = (n: number): string => id('f', n);
const esc = (s: string): string => s.replace(/'/g, "''");
const ago = (min: number): string => `now() - interval '${min} minutes'`;
const days = (d: number): string => `now() - interval '${d} days'`;

export const STAFF = [
  { n: 1, name: 'Chen Jing', title: 'Director, International Office', kind: 'team', languages: 'Chinese, English' },
  { n: 2, name: 'Zhang Hui', title: 'Admissions officer', kind: 'lead', languages: 'Chinese, English, Russian' },
  { n: 3, name: 'Amina Diallo', title: 'Student services', kind: 'team', languages: 'French, English, Wolof' },
  { n: 4, name: 'Li Na', title: 'Accommodation and campus life', kind: 'team', languages: 'Chinese, English' },
  { n: 5, name: 'Wang Lei', title: 'Finance office', kind: 'accountant', languages: 'Chinese, English' },
] as const;

/** What the office offers: each fee as it is quoted (sample figures, see the header). */
const ITEMS: { n: number; sku: string; name: string; price: number; unit: string; aliases: [string, string][] }[] = [
  { n: 1, sku: 'ZU-BA-TUIT', name: "Bachelor's tuition (per year)", price: 18000, unit: 'year', aliases: [['bachelor tuition', 'en'], ['undergraduate fee', 'en'], ['本科学费', 'zh'], ['frais de licence', 'fr'], ['رسوم البكالوريوس', 'ar'], ['обучение в бакалавриате', 'ru']] },
  { n: 2, sku: 'ZU-MA-TUIT', name: "Master's tuition (per year)", price: 25000, unit: 'year', aliases: [['master tuition', 'en'], ['postgraduate fee', 'en'], ['硕士学费', 'zh'], ['frais de master', 'fr'], ['رسوم الماجستير', 'ar'], ['обучение в магистратуре', 'ru']] },
  { n: 3, sku: 'ZU-CN-LANG', name: 'Chinese language programme (per semester)', price: 6500, unit: 'semester', aliases: [['chinese language course', 'en'], ['language program', 'en'], ['汉语进修', 'zh'], ['курсы китайского', 'ru'], ['برنامج اللغة الصينية', 'ar'], ['курс китайского языка', 'ru']] },
  { n: 4, sku: 'ZU-APP-FEE', name: 'Application fee', price: 460, unit: 'item', aliases: [['application fee', 'en'], ['报名费', 'zh'], ['frais de dossier', 'fr'], ['رسوم التقديم', 'ar'], ['регистрационный взнос', 'ru']] },
  { n: 5, sku: 'ZU-DORM-S', name: 'Single room (per month)', price: 800, unit: 'month', aliases: [['single room', 'en'], ['dorm single', 'en'], ['单人间', 'zh'], ['غرفة فردية', 'ar'], ['одноместная комната', 'ru']] },
  { n: 6, sku: 'ZU-DORM-D', name: 'Double room, per person (per month)', price: 400, unit: 'month', aliases: [['double room', 'en'], ['shared room', 'en'], ['双人间', 'zh'], ['غرفة مزدوجة', 'ar'], ['двухместная комната', 'ru']] },
  { n: 7, sku: 'ZU-INS', name: 'Medical insurance (per year)', price: 800, unit: 'year', aliases: [['insurance', 'en'], ['保险', 'zh'], ['assurance', 'fr'], ['التأمين الصحي', 'ar'], ['медицинская страховка', 'ru']] },
  { n: 8, sku: 'ZU-PICKUP', name: 'Airport pick-up (Hangzhou Xiaoshan)', price: 200, unit: 'item', aliases: [['airport pickup', 'en'], ['接机', 'zh'], ['الاستقبال من المطار', 'ar'], ['встреча в аэропорту', 'ru']] },
];
const pid = (n: number): string => id('d', n);

type Ch = 'email' | 'whatsapp' | 'instagram' | 'messenger' | 'web_chat' | 'telegram';
type L = ['in' | 'out' | 'staff', string];
interface Talk { name: string; country: string; ch: Ch; lang: string; item: number; phase: string; lines: L[]; draft?: string; quote?: number; staff?: number; age: number }

/** Applicants and students writing in, newest first (age: minutes since their last message). */
const TALKS: Talk[] = [
  { name: 'Aigerim Nurlanovna', country: 'KZ', ch: 'email', lang: 'en', item: 1, phase: 'qualification', age: 12, lines: [
    ['in', 'Dear admissions office, I would like to apply for the English-taught bachelor in Computer Science for September 2027. Which documents do I need and is IELTS required?']],
    draft: 'Dear Aigerim, thank you for your interest in ZUST. For the English-taught bachelor you need: your passport, your high school certificate and transcripts (notarised copies are fine), a no criminal record certificate, a financial support statement, the foreigner physical examination form and proof of English: IELTS, TOEFL or an equivalent, or ZUST’s own English test. Tuition is 18,000 RMB a year. Would you like the link to the online application?', quote: 1 },
  { name: 'Mamadou Sow', country: 'SN', ch: 'whatsapp', lang: 'fr', item: 3, phase: 'qualification', age: 25, lines: [
    ['in', 'Bonjour, je veux apprendre le chinois. Combien coûte le programme de langue et quand commence le prochain semestre ?'],
    ['out', 'Bonjour Mamadou ! Le programme de chinois coûte 6 500 RMB par semestre. Le prochain semestre commence en mars 2027 et les candidatures sont ouvertes jusqu’au 14 juillet pour la rentrée de septembre. Aucun niveau de chinois n’est demandé.'],
    ['in', 'Et le logement, c’est combien ?']],
    draft: 'Une chambre double coûte 400 RMB par mois et par personne, l’eau et Internet compris. Voulez-vous que je vous envoie le formulaire de réservation ?', quote: 6 },
  { name: 'Dmitri Volkov', country: 'RU', ch: 'telegram', lang: 'ru', item: 2, phase: 'commercial_discussion', age: 40, lines: [
    ['in', 'Здравствуйте! Есть ли стипендии для магистратуры на английском языке?'],
    ['out', 'Здравствуйте, Дмитрий! Да: стипендия правительства Китая (подача до марта 2026 года), стипендия провинции Чжэцзян (до июня) и стипендия ZUST для лучших новых студентов (до 30 мая). Обучение в магистратуре стоит 25 000 юаней в год.'],
    ['in', 'Покрывает ли стипендия общежитие?']],
    draft: 'Полная стипендия правительства Китая покрывает обучение, общежитие и страховку и даёт ежемесячное пособие. Стипендия ZUST покрывает часть оплаты за обучение. Хотите, я отправлю список документов для подачи?' },
  { name: 'Fatima Al-Sayed', country: 'EG', ch: 'instagram', lang: 'ar', item: 1, phase: 'warm_intake', age: 55, lines: [
    ['in', 'مرحبا، هل يمكنني الدراسة باللغة الإنجليزية في جامعتكم؟'],
    ['out', 'مرحبا فاطمة! نعم، لدينا برامج بكالوريوس وماجستير تُدرّس باللغة الإنجليزية. الرسوم الدراسية للبكالوريوس 18,000 يوان سنويًا. هل تريدين معرفة التخصصات المتاحة؟']] },
  { name: 'Lucas Pereira', country: 'BR', ch: 'web_chat', lang: 'en', item: 8, phase: 'confirmation', age: 70, lines: [
    ['in', 'Hi, I arrive at Hangzhou Xiaoshan airport on 26 February at 14:30. Can someone pick me up?'],
    ['out', 'Welcome, Lucas! Yes, the airport pick-up is 200 RMB and a student volunteer will meet you at Arrivals with a ZUST sign. I have booked it for 26 February, 14:30. Please send your flight number.'],
    ['in', 'Flight CA1702. Thank you!'],
    ['out', 'Got it: CA1702 on 26 February. You will receive the volunteer’s WeChat ID a week before.']] },
  { name: 'Priya Raman', country: 'IN', ch: 'email', lang: 'en', item: 2, phase: 'escalated', age: 95, staff: 2, lines: [
    ['in', 'Hello, I was admitted to the MSc programme but I have not received my JW202 form and admission letter yet. My visa appointment is on 8 January. Please help.'],
    ['out', 'Dear Priya, congratulations on your admission. I have passed your message to our admissions officer, who will check where your documents are today.'],
    ['staff', 'Dear Priya, I am Zhang Hui from admissions. Your JW202 and admission letter were sent by EMS on 10 December; tracking number EE 0000 1234 5CN. They should reach you before your appointment. I will check again on Friday.'],
    ['in', 'Thank you so much, that is a relief.']] },
  { name: 'Kwame Mensah', country: 'GH', ch: 'whatsapp', lang: 'en', item: 7, phase: 'qualification', age: 130, lines: [
    ['in', 'Is medical insurance compulsory? I already have insurance from home.'],
    ['out', 'Hi Kwame, yes: every international student must have the insurance arranged through the university, 800 RMB a year. Insurance from home cannot replace it, because the residence permit requires it.']] },
  { name: 'Sophie Laurent', country: 'FR', ch: 'messenger', lang: 'fr', item: 3, phase: 'closed', age: 160, lines: [
    ['in', 'Est-ce que je peux suivre un seul semestre de chinois ?'],
    ['out', 'Oui Sophie, vous pouvez vous inscrire pour un seul semestre (6 500 RMB). Il faut un visa X2 pour un séjour de moins de six mois.'],
    ['in', 'Parfait, merci beaucoup !'],
    ['out', 'Avec plaisir ! N’hésitez pas si vous avez d’autres questions.']] },
  { name: 'Nguyen Thi Mai', country: 'VN', ch: 'instagram', lang: 'en', item: 6, phase: 'confirmation', age: 210, lines: [
    ['in', 'Hello! Can I choose my roommate for the double room?'],
    ['out', 'Hi Mai! Yes, tell us your roommate’s name and student number and we will put you together if you both choose a double room (400 RMB a month each).'],
    ['in', 'Great, my friend is Tran Bao Anh, student number 2027-INT-0412.'],
    ['out', 'Thank you! I have noted it: you and Tran Bao Anh in one double room from March.']] },
  { name: 'Ahmed Benali', country: 'MA', ch: 'whatsapp', lang: 'ar', item: 4, phase: 'confirmation', age: 260, lines: [
    ['in', 'السلام عليكم، دفعت رسوم التسجيل. كيف أعرف أن الدفع وصل؟'],
    ['out', 'وعليكم السلام أحمد! وصل دفع رسوم التسجيل (460 يوان)، وطلبك الآن قيد المراجعة. ستصلك رسالة خلال أسبوعين.']] },
  { name: 'Elena Popescu', country: 'RO', ch: 'email', lang: 'en', item: 2, phase: 'commercial_discussion', age: 330, lines: [
    ['in', 'Good afternoon. Is it possible to pay the master’s tuition in two instalments?'],
    ['out', 'Dear Elena, tuition is paid per year (25,000 RMB) at registration. Requests to pay in two instalments are decided by the finance office; I have passed yours to them and they will reply within two working days.']], staff: 5 },
  { name: 'Hiroshi Tanaka', country: 'JP', ch: 'web_chat', lang: 'en', item: 3, phase: 'qualification', age: 400, lines: [
    ['in', 'How many hours of Chinese class per week in the language programme?'],
    ['out', 'Around 20 hours a week: comprehensive Chinese, listening, speaking, reading and writing, plus optional calligraphy and tai chi.']] },
  { name: 'Grace Ochieng', country: 'KE', ch: 'whatsapp', lang: 'en', item: 1, phase: 'escalated', age: 520, staff: 3, lines: [
    ['in', 'My residence permit expires on 3 January. What do I need to renew it?'],
    ['out', 'Hi Grace, I have passed this to student services, who handle residence permits. They will reply today.'],
    ['staff', 'Hi Grace, Amina here. Bring your passport, two photos, the study certificate from our office and your health check to room 105, International Office, any weekday 9:00 to 16:00. We will book the police appointment for you.']] },
  { name: 'Carlos Méndez', country: 'MX', ch: 'messenger', lang: 'es', item: 1, phase: 'warm_intake', age: 700, lines: [
    ['in', 'Hola, ¿hay programas de licenciatura en inglés? ¿Cuándo es la fecha límite?'],
    ['out', '¡Hola Carlos! Sí, hay licenciaturas en inglés. La fecha límite para septiembre de 2027 es el 30 de julio. La matrícula cuesta 18.000 RMB al año.']] },
  { name: 'Olumide Adeyemi', country: 'NG', ch: 'email', lang: 'en', item: 1, phase: 'qualification', age: 1500, lines: [
    ['in', 'I scored 6.0 in IELTS. Is that enough for the English-taught bachelor?'],
    ['out', 'Dear Olumide, the programme asks for proof of English such as IELTS or TOEFL; the department reviews each score with your whole application. 6.0 is commonly accepted for our English-taught bachelor’s, and you can also take ZUST’s own English test.']] },
  { name: 'Anna Kowalska', country: 'PL', ch: 'telegram', lang: 'en', item: 5, phase: 'closed', age: 1700, lines: [
    ['in', 'Are single rooms available from March?'],
    ['out', 'Yes, single rooms (800 RMB a month, water and internet included) are available from March. Shall I reserve one?'],
    ['in', 'Yes please.'],
    ['out', 'Reserved: a single room from 1 March 2027. You will pay the first month at check-in.']] },
  { name: 'Yusuf Karimov', country: 'UZ', ch: 'whatsapp', lang: 'ru', item: 3, phase: 'qualification', age: 2100, lines: [
    ['in', 'Сколько лет должно быть для языковой программы?'],
    ['out', 'Для языковой программы возраст от 18 до 45 лет, нужен аттестат о среднем образовании. Знание китайского не требуется.']] },
  { name: 'Isabella Rossi', country: 'IT', ch: 'instagram', lang: 'en', item: 2, phase: 'commercial_discussion', age: 2600, lines: [
    ['in', 'Do you have a master’s in mechanical engineering taught in English?'],
    ['out', 'Hi Isabella! Yes, mechanical engineering is among our English-taught master’s programmes. Tuition is 25,000 RMB a year; the deadline is 30 July.']] },
  { name: 'Samuel Bekele', country: 'ET', ch: 'email', lang: 'en', item: 1, phase: 'closed', age: 3400, lines: [
    ['in', 'Where should I send the original documents?'],
    ['out', 'Dear Samuel, no originals are needed to apply: notarised scans uploaded with your application are enough. You will show the originals at registration.'],
    ['in', 'Thank you.'],
    ['out', 'You are welcome. Good luck with your application!']] },
  { name: 'Lina Haddad', country: 'JO', ch: 'web_chat', lang: 'ar', item: 7, phase: 'qualification', age: 4300, lines: [
    ['in', 'هل يوجد مسجد أو طعام حلال قرب الحرم الجامعي؟'],
    ['out', 'نعم، توجد مطاعم حلال في المقصف وبالقرب من الحرم الجامعي، ومسجد هانغتشو على بعد حوالي 30 دقيقة بالمترو.']] },
  { name: 'Tomás Silva', country: 'PT', ch: 'whatsapp', lang: 'en', item: 8, phase: 'closed', age: 5600, lines: [
    ['in', 'Can I arrive one week before registration?'],
    ['out', 'Yes, the dormitory opens one week before registration. Let us know your date and we will prepare your room.'],
    ['in', 'Perfect, I will arrive on 20 February.'],
    ['out', 'Noted: check-in on 20 February. See you soon!']] },
  { name: 'Mei Ling Tan', country: 'MY', ch: 'instagram', lang: 'zh', item: 3, phase: 'qualification', age: 7000, lines: [
    ['in', '你好，汉语进修班有中级班吗？'],
    ['out', '你好！有的。开学时会有分班考试，根据你的水平分到初级、中级或高级班。']] },
  { name: 'Rahul Verma', country: 'IN', ch: 'email', lang: 'en', item: 5, phase: 'closed', age: 9000, staff: 4, lines: [
    ['in', 'Can I keep a bicycle in the dormitory building?'],
    ['staff', 'Hi Rahul, Li Na here. Bicycles go in the covered bike park next to building 7; they are not allowed inside the building. Register yours at the dormitory desk to get a free parking tag.']] },
  { name: 'Zainab Yusuf', country: 'NG', ch: 'whatsapp', lang: 'en', item: 1, phase: 'closed', age: 12000, staff: 3, lines: [
    ['in', 'Is there free Chinese tutoring for degree students?'],
    ['staff', 'Hi Zainab, Amina here. Yes: the International Students’ Union runs free Chinese tutoring every Tuesday and Thursday at 18:30 in the library, room 302. Just come along.']] },
  { name: 'Pierre Dubois', country: 'BE', ch: 'messenger', lang: 'en', item: 1, phase: 'closed', age: 15000, staff: 2, lines: [
    ['in', 'Can I bring my bicycle into the dormitory building?'],
    ['staff', 'Hello Pierre, bicycles stay in the covered bike park beside building 7, not inside the dormitory. Register it at the desk for a free parking tag.']] },
  { name: 'Aylin Demir', country: 'TR', ch: 'instagram', lang: 'en', item: 1, phase: 'closed', age: 17000, staff: 4, lines: [
    ['in', 'Where can I print documents on campus?'],
    ['staff', 'Hi Aylin! The print shop is on the ground floor of the library, open 8:00 to 21:00; it takes WeChat Pay and Alipay.']] },
];

/** The busy office: more students over the last three weeks, a question each, answered. */
const MORE: [string, string, Ch, string][] = [
  ['Ali Rahimi', 'AF', 'email', 'When will the 2027 application portal open?'], ['Sarah Johnson', 'US', 'web_chat', 'Can I visit the campus before applying?'],
  ['Juan Torres', 'CO', 'messenger', 'Is there a deadline for the Zhejiang Provincial Government Scholarship?'], ['Aisha Kamara', 'SL', 'whatsapp', 'Do I need a physical exam before I arrive?'],
  ['Ivan Petrov', 'BY', 'telegram', 'Can I transfer from another Chinese university?'], ['Nadia Hussain', 'PK', 'email', 'What is the financial support statement exactly?'],
  ['Thabo Nkosi', 'ZA', 'whatsapp', 'Is there a gym on campus?'], ['Leila Moradi', 'IR', 'instagram', 'Is HSK needed for English-taught programmes?'],
  ['Kofi Boateng', 'GH', 'email', 'How long does it take to get the admission letter?'], ['Marta Nowak', 'PL', 'web_chat', 'Can I work part-time as a student?'],
  ['Arjun Mehta', 'IN', 'whatsapp', 'Which bank should I open an account with in Hangzhou?'], ['Bui Minh', 'VN', 'messenger', 'Is there Wi-Fi in the dormitory?'],
  ['Hassan Ali', 'SO', 'email', 'Can my family visit me on campus?'], ['Emily Clarke', 'GB', 'instagram', 'Do you have a summer school?'],
  ['Rustam Aliyev', 'AZ', 'telegram', 'How do I pay the tuition from abroad?'], ['Chiara Bianchi', 'IT', 'email', 'Are the master’s classes in the evening?'],
  ['Moussa Traoré', 'ML', 'whatsapp', 'Comment obtenir le visa X1 ?'], ['Sun Li', 'SG', 'web_chat', '宿舍有厨房吗？'],
  ['Omar Farouk', 'SD', 'whatsapp', 'هل يمكنني التقديم بدون شهادة لغة؟'], ['Daniela Ruiz', 'PE', 'messenger', '¿Hay becas para estudiantes latinoamericanos?'],
  ['Jakub Novak', 'CZ', 'email', 'Do credits transfer to European universities?'], ['Amara Okafor', 'NG', 'instagram', 'What is the weather like in Hangzhou in winter?'],
  ['Farhan Islam', 'BD', 'whatsapp', 'Is airport pick-up available at night?'], ['Elif Yılmaz', 'TR', 'email', 'Can I bring my laptop charger, is it 220V?'],
];
const ANSWERS: Record<string, string> = {
  'When will the 2027 application portal open?': 'The portal for September 2027 opens in January 2027; we will announce it on our website and Instagram.',
  'Can I visit the campus before applying?': 'Of course! Book a visit by e-mail and a student ambassador will show you around the Xiaoheshan campus.',
  'Is there a deadline for the Zhejiang Provincial Government Scholarship?': 'Yes: applications for the Zhejiang Provincial Government Scholarship close in June.',
  'Do I need a physical exam before I arrive?': 'Yes, the foreigner physical examination form is part of the application; you will also have a health check in Hangzhou after arrival.',
  'Can I transfer from another Chinese university?': 'Yes. Send a transfer letter or study certificate from your current university with your application.',
  'What is the financial support statement exactly?': 'A bank statement or a sponsor’s letter showing you can cover tuition and living costs for your first year.',
  'Is there a gym on campus?': 'Yes: a gym, a swimming pool, football and basketball courts, all free for students.',
  'Is HSK needed for English-taught programmes?': 'No. HSK 5 (180 or more) is needed only for Chinese-taught programmes.',
  'How long does it take to get the admission letter?': 'Usually four to six weeks after your complete application; the letter and JW202 are sent by EMS.',
  'Can I work part-time as a student?': 'Part-time work needs the university’s approval and a note on your residence permit. Student services can explain the steps.',
  'Which bank should I open an account with in Hangzhou?': 'Most students use Bank of China; a branch is near the campus and staff help new students in September and March.',
  'Is there Wi-Fi in the dormitory?': 'Yes, internet and water are included in the room price.',
  'Can my family visit me on campus?': 'Yes, visitors are welcome during the day; overnight guests are not allowed in the dormitory.',
  'Do you have a summer school?': 'Yes, a four-week Chinese language and culture summer school in July. Applications open in March.',
  'How do I pay the tuition from abroad?': 'By international bank transfer to the university account in the admission package, or by card at registration.',
  'Are the master’s classes in the evening?': 'Most master’s classes are on weekdays during the day; some electives are in the evening.',
  'Comment obtenir le visa X1 ?': 'Avec la lettre d’admission et le formulaire JW202 que nous vous envoyons, demandez le visa X1 à l’ambassade de Chine de votre pays.',
  '宿舍有厨房吗？': '每层楼都有公共厨房，可以自己做饭。',
  'هل يمكنني التقديم بدون شهادة لغة؟': 'يمكنك اجتياز اختبار اللغة الإنجليزية الخاص بجامعة ZUST بدلاً من IELTS أو TOEFL.',
  '¿Hay becas para estudiantes latinoamericanos?': 'Sí: la beca del Gobierno chino y las becas de ZUST están abiertas a todos los países.',
  'Do credits transfer to European universities?': 'Many partner universities recognise our credits; check with your home university, and we can send course descriptions.',
  'What is the weather like in Hangzhou in winter?': 'Cool and damp: 2 to 10 °C from December to February. Bring a warm coat!',
  'Is airport pick-up available at night?': 'Pick-up runs from 8:00 to 22:00. For later flights we can book a hotel near the airport.',
  'Can I bring my laptop charger, is it 220V?': 'China uses 220V; most laptop chargers work fine. You may need a plug adapter (types A and I).',
};
const LANG_OF = (q: string): string => (/[؀-ۿ]/.test(q) ? 'ar' : /[一-鿿]/.test(q) ? 'zh' : /¿/.test(q) ? 'es' : /Comment/.test(q) ? 'fr' : 'en');
const handle = (ch: Ch, n: number, name: string): string =>
  ch === 'whatsapp' ? `8613${String(800000000 + n)}` : ch === 'email' ? `${name.toLowerCase().normalize('NFD').replace(/[^a-z]+/g, '.')}@mail.example`
  : ch === 'instagram' ? `17841400200${String(n).padStart(6, '0')}` : ch === 'messenger' ? `73000200${String(n).padStart(8, '0')}`
  : ch === 'telegram' ? `5220${String(n).padStart(8, '0')}` : `uni-web-${String(n).padStart(9, '0')}`;

function talksSql(): string {
  const out: string[] = [];
  const all: Talk[] = [...TALKS, ...MORE.map(([name, country, ch, q], i) => ({
    name, country, ch, lang: LANG_OF(q), item: 1 + (i % 8), phase: i % 3 === 0 ? 'closed' : 'qualification', age: 8000 + i * 1300,
    lines: [['in', q], ['out', ANSWERS[q]!]] as L[],
  }))];
  all.forEach((t, k) => {
    const n = k + 1, cid = id('c', n), vid = id('e', n), h = handle(t.ch, n, t.name);
    const msgs = t.lines.map(([d, text], i) => ({ d, text, at: t.age + (t.lines.length - 1 - i) * 9 }));
    const first = msgs[0]!.at, last = msgs.at(-1)!.at;
    const lastIn = [...msgs].reverse().find((m) => m.d === 'in')!.at;
    out.push(
      `insert into clients (id, business_id, display_name, email, phone, country, preferred_language, created_at, last_seen_at) values ('${cid}', '${B}', '${esc(t.name)}', ${t.ch === 'email' ? `'${h}'` : 'null'}, ${t.ch === 'whatsapp' ? `'+${h}'` : 'null'}, '${t.country}', '${t.lang}', ${ago(first + 20000)}, ${ago(lastIn)});`,
      `insert into client_channels (client_id, business_id, channel, channel_user_id, last_inbound_at) values ('${cid}', '${B}', '${t.ch}', '${h}', ${ago(lastIn)});`,
      `insert into conversations (id, business_id, client_id, channel, phase, is_active, assistant_id, ai_disclosed_at, ai_disclosure_delivered_at, created_at, updated_at, assigned_to, assigned_at) values ('${vid}', '${B}', '${cid}', '${t.ch}', '${t.phase}', ${t.phase !== 'closed'}, '${ASSISTANT}', ${ago(first)}, ${ago(first)}, ${ago(first)}, ${ago(last)}, ${t.staff ? `'${P(t.staff)}'` : 'null'}, ${t.staff ? ago(last + 5) : 'null'});`,
      `insert into conversation_state (conversation_id, phase, identified_product_id, product_confidence, turn_count, last_message_at) values ('${vid}', '${t.phase}', '${pid(t.item)}', 0.9, ${msgs.length}, ${ago(last)});`,
    );
    msgs.forEach((m, i) => {
      if (m.d === 'in') {
        out.push(`insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at) values ('${vid}', 'uni-${n}-${i}', 'inbound', 'text', '${esc(m.text)}', ${ago(m.at)});`);
        return;
      }
      const oid = id('9', n * 10 + i);
      const typed = m.d === 'staff';
      out.push(
        `insert into outbound_messages (id, business_id, conversation_id, seq, body, status, origin, channel, created_at, sent_at${t.ch === 'email' ? ', subject' : ''}) values ('${oid}', '${B}', '${vid}', ${i}, '${esc(m.text)}', 'sent', '${typed ? 'owner' : 'employee'}', '${t.ch}', ${ago(m.at)}, ${ago(m.at)}${t.ch === 'email' ? `, 'Re: your question to ZUST'` : ''});`,
        `insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at) values ('${vid}', 'out:${oid}', 'outbound', 'text', '${esc(m.text)}', ${ago(m.at)});`,
        typed
          ? `insert into conversation_events (business_id, conversation_id, type, payload, created_at) values ('${B}', '${vid}', 'owner_reply', '${JSON.stringify({ actor: P(t.staff!) })}'::jsonb, ${ago(m.at)});`
          : `insert into conversation_events (business_id, conversation_id, type, payload, created_at) values ('${B}', '${vid}', 'auto_sent', '${esc(JSON.stringify({ capability: 'answer', messageId: `uni-${n}`, body: m.text }))}'::jsonb, ${ago(m.at)});`,
      );
    });
    if (t.draft && t.quote) {
      const price = ITEMS.find((x) => x.n === t.quote)!.price;
      out.push(`insert into quotes (id, business_id, conversation_id, product_id, quantity, inputs, unit_price_usd, total_usd, engine_version, created_at, currency) values ('${id('7', n)}', '${B}', '${vid}', '${pid(t.quote)}', 1, '{"showcase": "university"}'::jsonb, ${price}, ${price}, 'showcase', ${ago(t.age - 1)}, 'CNY');`);
    }
    if (t.draft) out.push(`insert into drafts (id, business_id, conversation_id, capability, draft_text, status, created_at, quote_id) values ('${id('8', n)}', '${B}', '${vid}', 'recommend', '${esc(t.draft)}', 'pending', ${ago(t.age - 1)}, ${t.quote ? `'${id('7', n)}'` : 'null'});`);
    if (t.staff && t.phase === 'escalated') out.push(
      `insert into conversation_events (business_id, conversation_id, type, payload, created_at) values ('${B}', '${vid}', 'handed_to', '${JSON.stringify({ actor: P(1), to: P(t.staff) })}'::jsonb, ${ago(t.age + 10)});`);
    if (t.phase === 'closed') out.push(
      `update conversations set done_at = updated_at + interval '30 minutes', closed_at = updated_at + interval '30 minutes' where id = '${vid}';`,
      `insert into conversation_events (business_id, conversation_id, type, payload, created_at) values ('${B}', '${vid}', 'marked_done', '${JSON.stringify({ actor: P(1 + (n % 4)) })}'::jsonb, ${ago(t.age - 30)});`);
  });
  // Payments the office takes: application fees, rooms and pick-ups, as orders in the conversations they were agreed in.
  const paid: [number, number, number][] = [[10, 4, 1], [5, 8, 1], [9, 6, 6], [16, 5, 6], [21, 8, 1], [3, 2, 1], [2, 3, 1]];
  paid.forEach(([n, item, qty], i) => {
    const it = ITEMS.find((x) => x.n === item)!;
    out.push(`insert into orders (id, order_reference, business_id, client_id, conversation_id, product_id, quantity, unit, agreed_unit_price_usd, total_value_usd, currency, status, payment_status, payment_status_at, created_at, confirmed_at)
      select '${id('6', n)}', 'ZU-${2027000 + i + 1}', '${B}', '${id('c', n)}', '${id('e', n)}', '${pid(item)}', ${qty}, 'item', ${it.price}, ${it.price * qty}, 'CNY', 'confirmed', '${i < 5 ? 'paid' : 'unpaid'}', c.updated_at, c.updated_at, c.updated_at from conversations c where c.id = '${id('e', n)}';`);
  });
  for (let k = 0; k < 30; k++) {
    const n = 200 + k, c = 1 + ((k * 7) % all.length), it = ITEMS[[3, 3, 4, 5, 6, 7, 3][k % 7]!]!;
    out.push(
      `insert into conversations (id, business_id, client_id, channel, phase, is_active, assistant_id, created_at, updated_at, done_at, closed_at) select '${id('e', n)}', '${B}', '${id('c', c)}', channel, 'closed', false, '${ASSISTANT}', ${days(70 - k * 2)}, ${days(70 - k * 2)}, ${days(70 - k * 2)}, ${days(70 - k * 2)} from client_channels where client_id = '${id('c', c)}' limit 1;`,
      `insert into messages (conversation_id, external_id, direction, input_type, text_content, sent_at) values ('${id('e', n)}', 'uni-past-${k}', 'inbound', 'text', '${esc(`I would like to pay the ${it.name.toLowerCase().replace(/ \(.*\)/, '')}.`)}', ${days(70 - k * 2)});`,
      `insert into orders (id, order_reference, business_id, client_id, conversation_id, product_id, quantity, unit, agreed_unit_price_usd, total_value_usd, currency, status, payment_status, payment_status_at, created_at, confirmed_at) values ('${id('6', n)}', 'ZU-${2026500 + k}', '${B}', '${id('c', c)}', '${id('e', n)}', '${pid(it.n)}', 1, 'item', ${it.price}, ${it.price}, 'CNY', 'confirmed', 'paid', ${days(70 - k * 2)}, ${days(70 - k * 2)}, ${days(70 - k * 2)});`,
    );
  }
  return out.join('\n');
}

function officeSql(): string {
  const PAGE = '104400000200321', IG = '17841400000200321', WABA = '110200000200321', PNID = '1099000000200321';
  const FAKE = (w: string): string => `v1.showcase.${w}.not-a-credential`;
  const out: string[] = [
    `insert into businesses (id, name, timezone, default_language, engine, kind, product_category, currency, languages_served, languages_held, owner_locale, channels_used, country, description, location, postal_address, contact_email, contact_phone, website, working_hours, team_size, created_at, signed_up_at, talks_earned_at, sells_earned_at, autonomy_level_chosen, autonomy_level_chosen_at, books_area, surveys_on, surveys_after_close, rotation_on, team_sees, languages_chosen_at, advisor_history_at, advisor_history_by) values
      ('${B}', 'ZUST International Students Office (demo)', 'Asia/Shanghai', 'en', 'service', 'services', 'other', 'CNY', '{en,zh,ar,fr,es,ru,pt}', '{en,zh,ar,fr,es,ru,pt}', 'en', '{email,whatsapp,instagram,messenger,web_chat,telegram}', 'CN',
       'A demonstration of how the international students office of Zhejiang University of Science and Technology (ZUST) could answer applicants and students in their own language, day and night, with its staff beside it. Applicants, students and staff here are invented; fees and dates are sample figures.',
       'Hangzhou, Zhejiang, China', 'International Office, Xiaoheshan Campus, Hangzhou, Zhejiang', 'admissions@zust-demo.example', '+86 571 0000 0000', 'https://zust-demo.example',
       'Monday to Friday 8:30 to 17:00 (China time); Nomi answers at any hour', '6-20', ${days(240)}, ${days(240)}, ${days(225)}, null, 'talks', ${days(220)}, false, true, true, true, 'everyone', ${days(240)}, ${days(200)}, 'Chen Jing');`,
    `insert into assistants (id, business_id, name, role, is_default, tone, length, emoji) values ('${ASSISTANT}', '${B}', 'Nomi', 'sales', true, 'warm', 'short', 'never');`,
    `insert into onboarding_state (business_id, employee_name, assistant_named_at, products_imported, whatsapp_connected) values ('${B}', 'Nomi', ${days(238)}, ${ITEMS.length}, true);`,
    ...STAFF.map((p) => `insert into people (id, business_id, name, is_owner, kind, title, languages, created_at, last_seen_at, in_rotation, morning_summary, alert_channel) values ('${P(p.n)}', '${B}', '${p.name}', ${p.n === 1}, '${p.kind}', '${esc(p.title)}', '${p.languages}', ${days(240 - p.n * 10)}, ${ago(4 + p.n * 23)}, ${p.kind !== 'accountant'}, false, null);`),
  ];
  for (const it of ITEMS) {
    out.push(
      `insert into products (id, business_id, sku, name, category, unit, moq, price_usd_per_unit, currency) values ('${pid(it.n)}', '${B}', '${it.sku}', '${esc(it.name)}', 'other', 'item', null, ${it.price}, 'CNY');`,
      `insert into pricing_policy (business_id, product_id, floor_price_usd, currency, max_discount_pct, human_required_above_pct) values ('${B}', '${pid(it.n)}', ${it.price}, 'CNY', 0, 0);`,
      `insert into price_tiers (product_id, min_qty, unit_price_usd, currency) values ('${pid(it.n)}', 1, ${it.price}, 'CNY');`,
      ...it.aliases.map(([a, l]) => `insert into product_aliases (product_id, alias, language, alias_type) values ('${pid(it.n)}', '${esc(a)}', '${l}', '${l === 'en' ? 'common' : l}') on conflict do nothing;`),
    );
  }
  out.push(
    `insert into autonomy_policy (business_id, capability) select '${B}', c from (values ('greet'),('qualify'),('recommend'),('quote'),('follow_up')) v(c) on conflict do nothing;`,
    `insert into channel_credentials (business_id, channel, external_ref, secret_ref, engine) values
      ('${B}', 'whatsapp', '${PNID}', 'whatsapp_accounts:${id('5f', 1)}', 'service'), ('${B}', 'messenger', '${PAGE}', 'meta_accounts:${id('5f', 2)}', 'service'),
      ('${B}', 'instagram', '${IG}', 'meta_accounts:${id('5f', 2)}', 'service'), ('${B}', 'web_chat', 'zU5t8DmQe3RkW7nY2pLx4B', 'none', 'service'),
      ('${B}', 'telegram', 'zuT4m8KpQ1vXc9Rw', 'installation', 'service');`,
    `insert into channels (business_id, kind, status, display_phone, connected_at, last_inbound_at, last_delivered_at, activated_at, activated_by, pilot_mode) select '${B}', k, 'connected', case when k = 'whatsapp' then '+86 138 0000 0321' end, ${days(235)}, ${ago(12)}, ${ago(10)}, ${days(225)}, 'Chen Jing', false from unnest(array['whatsapp','instagram','messenger','email','web_chat','telegram']) k;`,
    `update channels c set credential_id = cc.id from channel_credentials cc where c.business_id = '${B}' and cc.business_id = c.business_id and cc.channel = c.kind;`,
    `insert into whatsapp_accounts (id, business_id, waba_id, phone_number_id, display_phone, verified_name, name_status, token_ciphertext, fingerprint, connected_by, connected_at) values ('${id('5f', 1)}', '${B}', '${WABA}', '${PNID}', '+86 138 0000 0321', 'ZUST International Office', 'APPROVED', '${FAKE('whatsapp')}', '2e5a5f000001', 'Chen Jing', ${days(235)});`,
    `insert into meta_accounts (id, business_id, page_id, page_name, ig_account_id, ig_username, token_ciphertext, fingerprint, scopes, connected_by, connected_at) values ('${id('5f', 2)}', '${B}', '${PAGE}', 'ZUST International (demo)', '${IG}', 'zust_international_demo', '${FAKE('meta')}', '2e5a5f000002', 'pages_messaging,instagram_basic,instagram_manage_messages,instagram_manage_comments,pages_show_list', 'Chen Jing', ${days(234)});`,
    `insert into mail_accounts (id, business_id, provider, address, refresh_token_ciphertext, fingerprint, scopes, connected_by, connected_at, reads_inbox, inbox_read_at) values ('${id('5f', 3)}', '${B}', 'microsoft', 'admissions@zust-demo.example', '${FAKE('mail')}', '2e5a5f000003', 'Mail.Send Mail.Read offline_access', 'Chen Jing', ${days(233)}, true, ${ago(3)});`,
    `insert into ig_comment_settings (business_id, meta_account_id, account_id, enabled, changed_at, changed_by) values ('${B}', '${id('5f', 2)}', '${IG}', true, ${days(150)}, 'Chen Jing');`,
    `insert into web_chat_look (business_id, tone, greeting, questions, corner, hello_after, site_url, site_hosts, platform, checked_at, check_found, updated_at, site_looked_at) values ('${B}', '#1f4e8c', 'Hi! Ask me about admissions, fees, scholarships, visas or life on campus, in your language.', '{"How do I apply?","What are the fees?","Which scholarships can I get?"}', 'right', 15, 'https://zust-demo.example', '{zust-demo.example}', 'other', ${days(40)}, true, ${days(40)}, ${days(5)});`,
    `insert into practice_checks (business_id, item, seen_at) select '${B}', i, ${days(228)} from unnest(array['retail_price','discount_held','bot_answered','person_handoff','handed_over']) i;`,
    `insert into pilot_allowlist (business_id, phone, label, added_by, added_at) values ('${B}', '8613800000321', 'Office phone', 'Chen Jing', ${days(230)});`,
  );
  for (let i = 0; i < 12; i++) {
    const page = ['/admissions/bachelor', '/admissions/master', '/fees', '/scholarships', '/campus-life', '/language-programme', '/how-to-apply'][i % 7];
    out.push(`insert into web_chat_visits (business_id, channel, identity, page_path, page_at, seen_at) values ('${B}', 'web_chat', '${`zu${String(i).padStart(2, '0')}visit${'y'.repeat(24)}`.slice(0, 32)}', '${page}', ${ago(3 + i * 41)}, ${ago(2 + i * 41)});`);
  }
  return out.join('\n');
}

function knowledgeSql(): string {
  const facts: [number | null, string, string, string][] = [
    [1, 'specification', 'Who can apply', 'Age 18 to 35, high school completed, fluent English. Open to all nationalities.'],
    [1, 'specification', 'Documents', 'Passport, high school certificate and transcripts (notarised scans), no criminal record certificate, financial support statement, foreigner physical examination form, proof of English (IELTS, TOEFL or equivalent, or ZUST’s English test).'],
    [1, 'specification', 'Deadline', 'Applications for the September intake close on 30 July (sample date).'],
    [2, 'specification', 'Who can apply', 'Age 18 to 45 with a bachelor’s degree; fluent English for English-taught programmes, HSK 5 (180 or more) for Chinese-taught ones.'],
    [2, 'specification', 'Transfers', 'Students already in China add a transfer letter or study certificate from their current school.'],
    [3, 'specification', 'Language programme', 'No Chinese needed to start; age 18 to 45; about 20 hours of classes a week; placement test on arrival. Deadline 14 July for September.'],
    [5, 'specification', 'Rooms', 'Single room 800 RMB a month, double 400 RMB a month per person; water and internet included; shared kitchen on every floor.'],
    [7, 'restriction', 'Insurance is compulsory', 'Every international student takes the university’s insurance (800 RMB a year); insurance from home does not replace it.'],
    [null, 'faq', 'Scholarships', 'Chinese Government Scholarship (March), Zhejiang Provincial Government Scholarship (June), ZUST Outstanding New Students (30 May), Outstanding Chinese Language Students (30 June), Outstanding Undergraduate/Postgraduate (10 July), Specialised Scholarships (30 June).'],
    [null, 'faq', 'Visa', 'Students staying more than six months get an X1 visa with the admission letter and JW202 form, then a residence permit within 30 days of arrival. Under six months: X2 visa.'],
    [null, 'faq', 'Location', 'Hangzhou, Zhejiang province: about 40 minutes from Shanghai by high-speed train.'],
    [null, 'faq', 'Student life', 'International Culture Communication Association, International Students’ Union, sports facilities free for students.'],
    [null, 'restriction', 'Admission decisions', 'Nomi never promises admission or a scholarship: only the admissions committee decides.'],
  ];
  const out: string[] = facts.map(([p, kind, label, content], i) =>
    `insert into product_knowledge (id, business_id, product_id, kind, label, content, source_language, source, status, created_at, updated_at) values ('${id('60', i + 1)}', '${B}', ${p ? `'${pid(p)}'` : 'null'}, '${kind}', '${esc(label)}', '${esc(content)}', 'en', 'owner_confirmed', 'active', ${days(200 - i * 5)}, ${days(30 - i)});`);
  const procs: [string, [string, string][]][] = [
    ['An admitted student has not received the JW202 or admission letter', [['Ask for the full name and passport number used to apply.', 'do'], ['Hand to Zhang Hui in admissions to check the EMS tracking.', 'handoff']]],
    ['A residence permit is about to expire', [['Tell the student which documents to bring: passport, two photos, study certificate, health check.', 'do'], ['Hand to Amina Diallo in student services to book the police appointment.', 'handoff']]],
    ['Someone asks to pay in instalments or for a refund', [['Say the finance office decides and will reply within two working days.', 'do'], ['Hand to Wang Lei in the finance office.', 'handoff']]],
    ['A student reports a problem in the dormitory', [['Ask for the building, room number and what is wrong.', 'do'], ['Hand to Li Na; urgent repairs are passed on the same day.', 'handoff']]],
    ['Someone is in distress or in danger', [['Give the 24-hour campus security number and stay kind and calm.', 'do'], ['Hand to Chen Jing at once.', 'handoff']]],
  ];
  procs.forEach(([title, steps], i) => out.push(`insert into procedures (id, business_id, title, steps, created_by, created_at) values ('${id('61', i + 1)}', '${B}', '${esc(title)}', '${esc(JSON.stringify(steps.map(([text, kind]) => ({ text, kind }))))}'::jsonb, 'Chen Jing', ${days(200 - i * 10)});`));
  const replies: [string, Record<string, string>][] = [
    ['Application documents', { en: 'To apply you need: passport, diploma and transcripts (notarised scans), no criminal record certificate, financial support statement, physical examination form and proof of English.', zh: '申请材料：护照、毕业证书和成绩单（公证件扫描）、无犯罪记录证明、经济担保证明、外国人体格检查表和英语能力证明。', fr: 'Pour postuler : passeport, diplôme et relevés de notes (copies certifiées), casier judiciaire, justificatif de ressources, certificat médical et preuve d’anglais.' }],
    ['Fees at a glance', { en: 'Bachelor’s 18,000 RMB a year, master’s 25,000 RMB a year, Chinese language 6,500 RMB a semester, insurance 800 RMB a year, rooms from 400 RMB a month.' }],
    ['Arrival checklist', { en: 'Before you fly: X1 visa, admission letter, JW202, passport photos, health records. On arrival: register at the International Office (room 105), health check, residence permit within 30 days.' }],
    ['Scholarship deadlines', { en: 'Chinese Government Scholarship: March. Zhejiang Provincial: June. ZUST Outstanding New Students: 30 May.' }],
    ['Office hours', { en: 'The International Office is open Monday to Friday, 8:30 to 17:00 China time, room 105. Nomi answers here at any hour.', ar: 'مكتب الطلاب الدوليين مفتوح من الاثنين إلى الجمعة من 8:30 إلى 17:00 بتوقيت الصين.' }],
  ];
  replies.forEach(([title, texts], i) => out.push(`insert into saved_replies (id, business_id, title, texts, created_by, created_at) values ('${id('5d', i + 1)}', '${B}', '${esc(title)}', '${esc(JSON.stringify(texts))}'::jsonb, '${P(1 + (i % 3))}', ${days(180 - i * 12)});`));
  ['Bachelor applicant', 'Master applicant', 'Language programme', 'Scholarship', 'Visa', 'Current student', 'Admitted'].forEach((l, i) =>
    out.push(`insert into labels (id, business_id, name, created_by, created_at) values ('${id('5c', i + 1)}', '${B}', '${l}', '${P(1)}', ${days(200 - i)});`));
  ([[1, 1], [2, 3], [3, 2], [3, 4], [4, 1], [5, 6], [6, 2], [6, 7], [6, 5], [7, 6], [9, 6], [10, 1], [11, 2], [13, 6], [13, 5], [14, 1], [17, 3], [18, 2]] as const).forEach(([c, l]) =>
    out.push(`insert into buyer_labels (business_id, client_id, label_id, added_by, added_at) values ('${B}', '${id('c', c)}', '${id('5c', l)}', '${P(1 + (c % 4))}', ${days(3 + c)});`));
  ['A complaint about a teacher or a grade', 'A student’s health or well-being', 'Journalists and press requests'].forEach((title, i) =>
    out.push(`insert into procedures (id, business_id, title, steps, created_by, created_at) values ('${id('61', 20 + i)}', '${B}', '${esc(title)}', '[{"text":"Hand it to me","kind":"handoff"}]'::jsonb, 'Chen Jing', ${days(120 - i * 7)});`));
  out.push(`insert into customer_fields (id, business_id, name, position, created_by, created_at) values ('${id('5e', 1)}', '${B}', 'Programme', 0, '${P(1)}', ${days(220)}), ('${id('5e', 2)}', '${B}', 'Intake', 1, '${P(2)}', ${days(220)}), ('${id('5e', 3)}', '${B}', 'Student number', 2, '${P(3)}', ${days(200)});`);
  const prog = ['Computer Science (BSc, English)', 'Chinese language', 'MSc Mechanical Engineering', 'International Economics and Trade', 'Chinese language', 'MSc Data Science', 'BEng Civil Engineering'];
  for (let c = 1; c <= 22; c++) {
    const intake = c % 3 === 0 ? 'March 2027' : 'September 2027';
    out.push(`insert into customer_field_values (business_id, client_id, field_id, value, updated_at) values ('${B}', '${id('c', c)}', '${id('5e', 1)}', '${esc(prog[c % prog.length]!)}', ${days(10)}), ('${B}', '${id('c', c)}', '${id('5e', 2)}', '${intake}', ${days(10)})${c % 4 === 1 ? `, ('${B}', '${id('c', c)}', '${id('5e', 3)}', '2026-INT-0${300 + c}', ${days(10)})` : ''};`);
  }
  ([[2, 3, 2, 13000], [5, 8, 1, 200], [3, 2, 1, 25000], [11, 2, 2, 50000], [7, 7, 1, 800]] as const).forEach(([c, item, qty, total], i) =>
    out.push(`insert into quotes (business_id, conversation_id, product_id, quantity, inputs, unit_price_usd, total_usd, engine_version, created_at, currency) select '${B}', '${id('e', c)}', '${pid(item)}', ${qty}, '{"showcase": "university"}'::jsonb, ${total / qty}, ${total}, 'showcase', updated_at - interval '${i + 1} hours', 'CNY' from conversations where id = '${id('e', c)}';`));
  out.push(`insert into follow_up_rules (business_id, enabled, delay_days, wording, enabled_at, updated_at) values ('${B}', true, 3, 'Hello {name}, do you have any other questions about studying at ZUST? We are happy to help with your application.', ${days(150)}, ${days(150)});`);
  return out.join('\n');
}

function teamSql(): string {
  const out: string[] = [];
  const notes: [number, number, string, number][] = [
    [6, 2, 'EMS tracking checked: the letter is in Mumbai customs. Will call Priya on Friday if it has not arrived.', 80],
    [11, 5, 'Instalments approved for Elena: 12,500 RMB at registration, the rest by 1 April.', 300],
    [13, 3, 'Police appointment booked for Grace: 22 December, 10:00. She has all documents.', 500],
    [1, 2, '@Amina could you send Aigerim the CS programme brochure in Russian too? She asked in her first e-mail.', 10],
  ];
  notes.forEach(([c, who, text, a], i) => {
    const nid = id('5a', i + 1);
    out.push(`insert into conversation_notes (id, business_id, conversation_id, note, created_at, written_by, written_name) values ('${nid}', '${B}', '${id('e', c)}', '${esc(text)}', ${ago(a)}, '${P(who)}', '${STAFF[who - 1]!.name}');`);
    if (text.startsWith('@Amina')) out.push(`insert into team_mentions (business_id, person_id, by_person, by_name, conversation_id, note_id, excerpt, created_at) values ('${B}', '${P(3)}', '${P(who)}', '${STAFF[who - 1]!.name}', '${id('e', c)}', '${nid}', '${esc(text)}', ${ago(a)});`);
  });
  const chat: [number, string, number][] = [
    [1, 'Good morning everyone. The 2027 brochure is final; Nomi has the new fees and deadlines from today.', 1400],
    [2, 'Applications this week: 64, of which 41 complete. Nomi answered 212 questions on its own, mostly documents and fees.', 900],
    [4, 'Dormitory check-in for the spring semester opens 20 February. Rooms are being cleaned in building 7.', 700],
    [3, 'Three residence permits expire in January; I have written to each student.', 380],
    [5, 'Finance: 28 application fees received this month. Two refund requests passed to me today.', 200],
    [1, 'Thank you all. Remember the open day on Saturday: Zhang Hui and Amina at the welcome desk.', 60],
  ];
  chat.forEach(([who, text, a], i) => out.push(`insert into team_messages (id, business_id, room, author_id, body, created_at) values ('${id('5b', i + 1)}', '${B}', 'everyone', '${P(who)}', '${esc(text)}', ${ago(a)});`));
  const cal: [string, number, number, boolean][] = [
    ['Open day for applicants', 3, 9, false], ['Winter break: office closed', 35, 0, true], ['Spring dormitory check-in opens', 66, 0, true],
    ['Spring semester registration', 72, 9, false], ['Chinese Government Scholarship deadline', 90, 0, true], ['Online info session: master’s programmes', 8, 15, false],
  ];
  cal.forEach(([title, d, h, allDay], i) => out.push(`insert into calendar_entries (business_id, title, starts_at, ends_at, all_day, created_by, created_at) values ('${B}', '${esc(title)}', date_trunc('day', now()) + interval '${d} days ${h} hours', ${allDay ? 'null' : `date_trunc('day', now()) + interval '${d} days ${h + 2} hours'`}, ${allDay}, '${P(1 + (i % 4))}', ${days(9)});`));
  const comments: [string, string, number, boolean][] = [
    ['amir.studies', 'What are the requirements for the master’s?', 2, true], ['lea_in_china', 'Is there a scholarship for French students?', 1, true],
    ['kenji.t', 'How much is the dormitory?', 5, true], ['studyabroad.ng', 'Beautiful campus 😍', 1, false], ['marco.eng', 'Deadline for September 2027?', 1, true],
  ];
  comments.forEach(([user, words, item, asking], i) => out.push(`insert into ig_comments (business_id, meta_account_id, account_id, comment_id, channel, identity, username, words, media_id, received_at, notified_at, created_at, asking, match_state, product_id, post_url, enriched_at) values ('${B}', '${id('5f', 2)}', '17841400000200321', '1790000002000${String(i).padStart(4, '0')}', 'instagram', '17841400002${String(100000 + i)}', '${user}', '${esc(words)}', '178900000200${item}', ${ago(40 + i * 220)}, ${ago(39 + i * 220)}, ${ago(40 + i * 220)}, ${asking}, 'matched', '${pid(item)}', 'https://www.instagram.com/p/ZustShowcase${item}/', ${ago(39 + i * 220)});`));
  ([[5, 'Fast answer at midnight, thank you!'], [4, null], [5, 'Very clear about the documents.'], [3, 'I had to wait for the finance office.'], [5, null], [5, 'Answered in French, perfect.'], [4, null], [5, 'The pick-up was easy to book.']] as const).forEach(([score, text], i) => {
    const c = 2 + i * 3;
    out.push(`insert into survey_asks (business_id, client_id, conversation_id, due_at, state, language, outbound_id, asked_at, score, answer_text, answered_at, created_at, trigger)
      select '${B}', '${id('c', c)}', cv.id, cv.updated_at + interval '1 day', 'answered', 'en', o.id, cv.updated_at + interval '1 day', ${score}, ${text ? `'${esc(text)}'` : 'null'}, cv.updated_at + interval '1 day 3 hours', cv.updated_at, 'closed'
        from conversations cv join lateral (select id from outbound_messages where conversation_id = cv.id order by seq desc limit 1) o on true where cv.client_id = '${id('c', c)}' order by cv.created_at limit 1;`);
  });
  return out.join('\n');
}

export function showcaseSql(photos: ReadonlyMap<string, Uint8Array> = new Map()): string {
  return [officeSql(), talksSql(), knowledgeSql(), teamSql(), facesSql('university', NS, photos)].join('\n');
}
