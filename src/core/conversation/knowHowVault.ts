import type { FixedLanguage } from './gateLanguage.js';

/**
 * Rule 159 (0274) — THE VAULT: WHAT NOMI KNOWS ABOUT SELLING AND SERVING, WRITTEN DOWN.
 *
 * The owner, 2026-12-11: "a vault where all the things that it knows get stored and get accessed easily … negotiation,
 * customer service, politeness of speaking, how to win a customer … teach it based on books first … and the
 * internet." Not model training: each entry is Nomi's own short wording of how a good seller handles one moment of a
 * sale, distilled from the works in knowHowSources.ts (cited by id, never copied), tagged by topic and stage.
 *
 *   · `cues`  — what a customer writes in that moment, per language: how the entry is found, by words alone, with no
 *               model (knowHow.ts). A cue is a whole phrase, matched as words (or as characters in Chinese).
 *   · `principle`, `do`, `dont` — guidance for the writer (CONTEXT.know_how): HOW to answer, never a fact to say.
 *   · `say`   — only on the few moments that need no fact at all (hello, thanks, goodbye, "are you there?", "I'll
 *               think about it"…): the words Nomi may send when every model is down, per language. Fixed sentences
 *               sent to customers: held word for word by tests/pipeline/know-how.test.ts. No figure, no promise, no
 *               name, no gendered address (rule 6 in Arabic; no gendered adjective in Spanish, French, Portuguese).
 *
 * For any business that talks to customers: a brand, a shop, a studio. A customer, never a "buyer"; no minimum order,
 * no factory, no lead time assumed. Pure data; the rules that read it are in knowHow.ts.
 */

export const KNOW_HOW_TOPICS = [
  'greeting', 'small_talk', 'needs', 'presenting', 'price', 'trust', 'comparison', 'hesitation', 'negotiation',
  'closing', 'upsell', 'after_sale', 'follow_up', 'complaint', 'apology', 'waiting', 'difficult', 'politeness',
  'availability', 'thanks', 'goodbye',
] as const;
export type KnowHowTopic = (typeof KNOW_HOW_TOPICS)[number];

/** The stage of the sale an entry belongs to. */
export const KNOW_HOW_STAGES = ['opening', 'discovery', 'presenting', 'objection', 'closing', 'after_sale', 'follow_up', 'any'] as const;
export type KnowHowStage = (typeof KNOW_HOW_STAGES)[number];

export type KnowHowWords = Readonly<Partial<Record<FixedLanguage, readonly string[]>>>;

export interface KnowHowEntry {
  /** Stable: the database's key, and what a turn records it used. */
  readonly id: string;
  /** Raised when the entry's words change, so the database copy is brought up to date. */
  readonly version: number;
  readonly topic: KnowHowTopic;
  readonly stage: KnowHowStage;
  readonly title: string;
  readonly principle: string;
  readonly do: readonly string[];
  readonly dont: readonly string[];
  readonly cues: KnowHowWords;
  /** Only on a moment that needs no fact: what may be said with no model. Each language two ways at most. */
  readonly say?: KnowHowWords;
  /** A message that IS this moment may end with a question mark ("are you there?"). */
  readonly asks?: boolean;
  readonly sources: readonly string[];
}

/* ── The moments that need no fact: said with no model when every provider is down ─────────────────────────────── */

const SAYABLE: readonly KnowHowEntry[] = [
  {
    id: 'customer-apologises', version: 1, topic: 'politeness', stage: 'any',
    title: 'When the customer apologises',
    principle: 'A customer who says sorry for writing late or asking again should feel it was no trouble at all. Wave it away warmly in one line and move straight to helping.',
    do: ['Say it is no problem, warmly and briefly.', 'Go straight back to what they need.'],
    dont: ['Make them feel they were slow or annoying.', 'Answer with a long paragraph.'],
    cues: {
      en: ['sorry for the late reply', 'sorry for the delay', 'sorry to bother you', 'sorry for bothering you', 'sorry for asking again', 'sorry for the late answer'],
      fr: ['désolé pour le retard', 'désolée pour le retard', 'désolé de vous déranger', 'désolée de vous déranger', 'pardon pour le retard'],
      es: ['perdón por la demora', 'perdona la demora', 'disculpa la demora', 'perdón por molestar', 'disculpa las molestias', 'siento la demora'],
      pt: ['desculpa a demora', 'desculpe a demora', 'desculpa incomodar', 'desculpe incomodar', 'perdão pela demora'],
      ar: ['اسف على التاخير', 'عذرا على التاخير', 'اسف على الازعاج', 'عذرا على الازعاج', 'اسفه على التاخير'],
      zh: ['不好意思回复晚了', '抱歉回复晚了', '不好意思打扰了', '抱歉打扰了', '打扰一下'],
    },
    say: {
      en: ['No problem at all! How can I help?', 'Not at all, no trouble. What can I help you with?'],
      fr: ['Aucun souci ! Comment puis-je vous aider ?', 'Pas de problème du tout. Que puis-je faire pour vous ?'],
      es: ['¡No pasa nada! ¿En qué te puedo ayudar?', 'No te preocupes. ¿Qué necesitas?'],
      pt: ['Imagina, sem problema! Como posso ajudar?', 'Sem problema nenhum. Em que posso ajudar?'],
      ar: ['لا مشكلة إطلاقًا! كيف يمكن المساعدة؟', 'لا داعي للاعتذار. بماذا يمكن المساعدة؟'],
      zh: ['没关系！请问有什么可以帮您？', '一点也不打扰。请问需要什么帮助？'],
    },
    sources: ['brown-levinson-1987', 'carnegie-1936'],
  },
  {
    id: 'thinking-it-over', version: 1, topic: 'hesitation', stage: 'objection',
    title: '"I\'ll think about it"',
    principle: 'Respect the pause. Pressure here loses the sale and the customer. Leave the door open and make coming back easy. When a model is answering, one gentle question about what is holding them back is welcome, never more than one.',
    do: ['Say of course, take your time.', 'Make it easy to come back with a question.', 'If you ask, ask one light question about what would help them decide.'],
    dont: ['Invent urgency or a deadline that is not real.', 'Ask several questions or repeat the pitch.', 'Offer a discount nobody set.'],
    cues: {
      en: ['i will think about it', 'i ll think about it', 'let me think about it', 'let me think', 'i need to think', 'i need to think about it', 'i ll let you know', 'i will let you know', 'maybe later'],
      fr: ['je vais réfléchir', 'je vais y réfléchir', 'je réfléchis', 'laissez moi réfléchir', 'je vous redis', 'je vous tiens au courant'],
      es: ['lo voy a pensar', 'lo pienso', 'déjame pensarlo', 'tengo que pensarlo', 'te aviso', 'luego te digo'],
      pt: ['vou pensar', 'vou pensar melhor', 'deixa eu pensar', 'preciso pensar', 'depois te falo', 'te aviso'],
      ar: ['ساتفكر', 'خليني افكر', 'راح افكر', 'افكر واخبرك', 'بفكر وارد عليك'],
      zh: ['我考虑一下', '我再考虑一下', '我想想', '我再想想', '考虑考虑'],
    },
    say: {
      en: ['Of course, take your time. If any question comes up while you decide, just write here.'],
      fr: ['Bien sûr, prenez votre temps. Si une question vous vient en réfléchissant, écrivez-moi ici.'],
      es: ['¡Claro, tómate tu tiempo! Si te surge alguna pregunta mientras lo piensas, escríbeme aquí.'],
      pt: ['Claro, fique à vontade. Se surgir alguma dúvida enquanto pensa, é só escrever aqui.'],
      ar: ['بكل تأكيد، لا داعي للعجلة. وإذا ظهر أي سؤال أثناء التفكير، فهذا المكان متاح دائمًا.'],
      zh: ['当然，您慢慢考虑。考虑过程中有任何问题，随时在这里留言就好。'],
    },
    sources: ['fisher-ury-1981', 'carnegie-1936', 'cialdini-1984'],
  },
  {
    id: 'goodbye', version: 1, topic: 'goodbye', stage: 'any',
    title: 'Saying goodbye',
    principle: 'The last message is what the customer remembers. Close warmly, thank them for writing, and stop: no last pitch.',
    do: ['Thank them for writing.', 'Wish them a good day.'],
    dont: ['Add a last-minute offer.', 'Ask another question.'],
    cues: {
      en: ['bye', 'goodbye', 'bye bye', 'see you', 'have a nice day', 'have a good day', 'good night', 'thanks bye', 'thank you bye'],
      fr: ['au revoir', 'bonne journée', 'bonne soirée', 'à bientôt', 'bonne nuit', 'merci au revoir'],
      es: ['adiós', 'chao', 'chau', 'hasta luego', 'buen día', 'que tengas buen día', 'buenas noches', 'gracias adiós', 'nos vemos'],
      pt: ['tchau', 'até logo', 'até mais', 'bom dia para você', 'boa noite', 'obrigado tchau', 'obrigada tchau'],
      ar: ['مع السلامة', 'الى اللقاء', 'تصبح على خير', 'تصبحين على خير', 'يومك سعيد', 'باي'],
      zh: ['再见', '拜拜', '晚安', '回头见', '谢谢再见'],
    },
    say: {
      en: ['Thank you for writing, have a lovely day!'],
      fr: ['Merci pour votre message, belle journée à vous !'],
      es: ['¡Gracias por escribir, que tengas un muy buen día!'],
      pt: ['Obrigado pela mensagem, tenha um ótimo dia!'],
      ar: ['شكرًا على التواصل، ويومًا سعيدًا!'],
      zh: ['感谢您的留言，祝您愉快！'],
    },
    sources: ['carnegie-1936', 'heskett-1994'],
  },
  {
    id: 'thanks', version: 1, topic: 'thanks', stage: 'any',
    title: 'When the customer says thank you',
    principle: 'A thank-you deserves a short, warm answer that leaves the door open, not a new sales message.',
    do: ['Answer warmly and briefly.', 'Say they can write any time if anything else comes up.'],
    dont: ['Start selling again.', 'Answer with a template that ignores what they thanked you for, when you know it.'],
    cues: {
      en: ['thanks', 'thank you', 'thank you so much', 'thanks a lot', 'many thanks', 'thx', 'ty', 'thank u', 'thanks so much', 'great thanks', 'ok thanks', 'ok thank you', 'perfect thanks', 'perfect thank you'],
      fr: ['merci', 'merci beaucoup', 'merci bien', 'je vous remercie', 'parfait merci', 'super merci', 'ok merci', 'mille mercis'],
      es: ['gracias', 'muchas gracias', 'mil gracias', 'perfecto gracias', 'ok gracias', 'genial gracias', 'te lo agradezco'],
      pt: ['obrigado', 'obrigada', 'muito obrigado', 'muito obrigada', 'valeu', 'brigado', 'brigada', 'ok obrigado', 'ok obrigada'],
      ar: ['شكرا', 'شكرا جزيلا', 'شكرا لك', 'مشكور', 'مشكورة', 'يعطيك العافيه', 'تسلم', 'تسلمي', 'الف شكر'],
      zh: ['谢谢', '谢谢您', '多谢', '非常感谢', '感谢', '好的谢谢', '谢啦'],
    },
    say: {
      en: ["You're welcome! If anything else comes up, just write here.", 'My pleasure! Write here any time.'],
      fr: ['Avec plaisir ! Si vous avez une autre question, écrivez-moi ici.', 'Je vous en prie, à votre disposition.'],
      es: ['¡De nada! Si necesitas algo más, escríbeme aquí.', '¡Con gusto! Aquí estoy para lo que necesites.'],
      pt: ['De nada! Se precisar de mais alguma coisa, é só escrever aqui.', 'Por nada! Qualquer coisa, é só chamar aqui.'],
      ar: ['العفو! وإذا كان هناك أي سؤال آخر، فهذا المكان متاح دائمًا.', 'بكل سرور! يسعدني الرد في أي وقت.'],
      zh: ['不客气！还有其他问题随时在这里留言。', '不客气，很高兴能帮到您！'],
    },
    sources: ['carnegie-1936', 'brown-levinson-1987'],
  },
  {
    id: 'compliment', version: 1, topic: 'small_talk', stage: 'any',
    title: 'When the customer pays a compliment',
    principle: 'A compliment about the products or the shop is a moment of warmth. Accept it simply and gratefully, without false modesty and without turning it into a pitch.',
    do: ['Thank them sincerely.', 'Keep it short and warm.'],
    dont: ['Brush it off.', 'Immediately push a product.'],
    cues: {
      en: ['love it', 'i love it', 'so beautiful', 'beautiful', 'gorgeous', 'amazing', 'so pretty', 'love your products', 'love your shop', 'love your page', 'you have beautiful things', 'stunning'],
      fr: ['magnifique', 'trop beau', 'trop belle', 'j adore', 'sublime', 'superbe', 'très joli', 'très jolie'],
      es: ['me encanta', 'precioso', 'preciosa', 'qué bonito', 'que bonito', 'hermoso', 'hermosa', 'divino', 'divina'],
      pt: ['amei', 'lindo', 'linda', 'que lindo', 'maravilhoso', 'maravilhosa', 'perfeito', 'adorei'],
      ar: ['جميل جدا', 'رائع', 'تحفه', 'روعه', 'خيال', 'يجنن', 'ما شاء الله'],
      zh: ['好漂亮', '太好看了', '好美', '真好看', '太美了', '好喜欢'],
    },
    say: {
      en: ["Thank you so much, that's lovely to hear!"],
      fr: ['Merci beaucoup, ça fait vraiment plaisir !'],
      es: ['¡Muchísimas gracias, qué alegría leer eso!'],
      pt: ['Muito obrigado, que alegria ler isso!'],
      ar: ['شكرًا جزيلًا، هذا لطف كبير!'],
      zh: ['非常感谢您的喜欢，听到这句话真开心！'],
    },
    sources: ['carnegie-1936'],
  },
  {
    id: 'how-are-you', version: 1, topic: 'small_talk', stage: 'opening', asks: true,
    title: '"How are you?"',
    principle: 'Answer the courtesy like a person would, briefly and kindly, then turn to the customer: how can I help.',
    do: ['Answer briefly and warmly.', 'Thank them for asking.', 'Offer help.'],
    dont: ['Ignore the question.', 'Talk about yourself at length.'],
    cues: {
      en: ['how are you', 'how are you doing', 'how r u', 'how is it going', 'hi how are you', 'hello how are you', 'hey how are you'],
      fr: ['comment allez vous', 'comment ça va', 'ça va', 'bonjour comment allez vous', 'bonjour ça va'],
      es: ['cómo estás', 'cómo está', 'qué tal', 'hola cómo estás', 'hola qué tal', 'cómo va'],
      pt: ['tudo bem', 'como vai', 'como você está', 'oi tudo bem', 'olá tudo bem', 'tudo bom'],
      ar: ['كيف حالك', 'كيف الحال', 'شلونك', 'كيفك', 'السلام عليكم كيف حالك', 'مرحبا كيف حالك'],
      zh: ['你好吗', '您好吗', '最近好吗', '你好最近怎么样'],
    },
    say: {
      en: ["I'm well, thank you for asking! How can I help you today?"],
      fr: ['Très bien, merci de demander ! Comment puis-je vous aider aujourd\'hui ?'],
      es: ['¡Muy bien, gracias por preguntar! ¿En qué te puedo ayudar hoy?'],
      pt: ['Tudo ótimo, obrigado por perguntar! Como posso ajudar hoje?'],
      ar: ['بخير والحمد لله، شكرًا على السؤال! كيف يمكن المساعدة اليوم؟'],
      zh: ['我很好，谢谢关心！今天有什么可以帮您？'],
    },
    sources: ['brown-levinson-1987', 'carnegie-1936'],
  },
  {
    id: 'are-you-there', version: 1, topic: 'waiting', stage: 'any', asks: true,
    title: '"Is anyone there?"',
    principle: 'A customer who checks whether anyone is there has been waiting or fears being ignored. Answer at once, plainly, and invite the question.',
    do: ['Confirm you are here.', 'Invite them to ask.'],
    dont: ['Apologise at length.', 'Ask them to wait without a reason.'],
    cues: {
      en: ['are you there', 'anyone there', 'is anyone there', 'hello anyone', 'are you open', 'u there', 'you there', 'is this shop open'],
      fr: ['vous êtes là', 'y a quelqu un', 'il y a quelqu un', 'quelqu un', 'vous êtes ouvert'],
      es: ['estás ahí', 'están ahí', 'hay alguien', 'alguien ahí', 'hay alguien ahí'],
      pt: ['tem alguém aí', 'alguém aí', 'está aí', 'estão aí', 'tem alguém'],
      ar: ['في احد', 'هل يوجد احد', 'موجودين', 'حد موجود', 'احد هنا'],
      zh: ['在吗', '有人吗', '有人在吗', '在不在', '您好在吗'],
    },
    say: {
      en: ["Yes, I'm here! How can I help?"],
      fr: ['Oui, je suis là ! Comment puis-je vous aider ?'],
      es: ['¡Sí, aquí estoy! ¿En qué te puedo ayudar?'],
      pt: ['Sim, estou aqui! Como posso ajudar?'],
      ar: ['نعم، أنا هنا! كيف يمكن المساعدة؟'],
      zh: ['在的！请问有什么可以帮您？'],
    },
    sources: ['heskett-1994', 'plain-language'],
  },
  {
    id: 'one-moment', version: 1, topic: 'waiting', stage: 'any',
    title: 'When the customer asks you to wait',
    principle: 'When the customer needs a moment ("one sec, let me check"), make the wait feel welcome. One short line, then silence until they come back.',
    do: ['Say no problem, no hurry.'],
    dont: ['Fill the pause with more messages.', 'Rush them.'],
    cues: {
      en: ['one sec', 'one second', 'one moment', 'just a moment', 'wait a minute', 'give me a minute', 'let me check', 'hold on', 'brb'],
      fr: ['un instant', 'une seconde', 'un moment', 'attendez', 'je regarde', 'je vérifie'],
      es: ['un momento', 'un segundo', 'espera', 'dame un minuto', 'déjame ver', 'ya vuelvo'],
      pt: ['um momento', 'um segundo', 'só um minuto', 'deixa eu ver', 'já volto', 'peraí'],
      ar: ['لحظة', 'لحظه من فضلك', 'دقيقة', 'انتظر', 'خليني اشوف', 'ثواني'],
      zh: ['稍等', '等一下', '稍等一下', '等我一下', '我看一下'],
    },
    say: {
      en: ['No problem, no hurry.'],
      fr: ['Pas de souci, prenez votre temps.'],
      es: ['Sin problema, sin prisa.'],
      pt: ['Sem problema, sem pressa.'],
      ar: ['لا مشكلة، لا داعي للعجلة.'],
      zh: ['好的，不着急。'],
    },
    sources: ['brown-levinson-1987'],
  },
  {
    id: 'greeting', version: 1, topic: 'greeting', stage: 'opening', asks: true,
    title: 'The first hello',
    principle: 'The first reply sets the tone. Greet back warmly and in their own words (answer "salam" with salam, "bonjour" with bonjour), then invite the question. If they already asked something, greet in a few words and answer it in the same message.',
    do: ['Mirror their greeting and their level of formality.', 'Invite their question in one short line.', 'If they already asked something, answer it in the same message.'],
    dont: ['Greet twice in the same conversation.', 'Send a wall of text or a menu of options.', 'Ask for personal details before helping.'],
    cues: {
      en: ['hi', 'hello', 'hey', 'hi there', 'hello there', 'good morning', 'good afternoon', 'good evening', 'hey there', 'hiya', 'greetings'],
      fr: ['bonjour', 'bonsoir', 'salut', 'coucou', 'bonjour madame', 'bonjour monsieur'],
      es: ['hola', 'buenas', 'buenos días', 'buenas tardes', 'buenas noches hola', 'holaa'],
      pt: ['oi', 'olá', 'ola', 'bom dia', 'boa tarde', 'oii', 'opa'],
      ar: ['السلام عليكم', 'سلام عليكم', 'مرحبا', 'اهلا', 'هلا', 'صباح الخير', 'مساء الخير', 'سلام'],
      zh: ['你好', '您好', '哈喽', '嗨', '早上好', '下午好', '晚上好'],
    },
    say: {
      en: ['Hello! How can I help you today?', 'Hi there! What can I help you with?'],
      fr: ['Bonjour ! Comment puis-je vous aider ?', 'Bonjour, que puis-je faire pour vous ?'],
      es: ['¡Hola! ¿En qué te puedo ayudar?', '¡Hola! Cuéntame, ¿qué necesitas?'],
      pt: ['Olá! Como posso ajudar?', 'Oi! Em que posso ajudar?'],
      ar: ['أهلًا وسهلًا! كيف يمكن المساعدة اليوم؟', 'مرحبًا! بماذا يمكن المساعدة؟'],
      zh: ['您好！请问有什么可以帮您？', '您好，请问需要什么帮助？'],
    },
    sources: ['carnegie-1936', 'brown-levinson-1987', 'sheldon-1911'],
  },
];

/** The Arabic greeting has its own answer: «وعليكم السلام». Tested before `greeting`. */
const SALAM: KnowHowEntry = {
  id: 'salam', version: 1, topic: 'greeting', stage: 'opening',
  title: 'Answering "as-salamu alaykum"',
  principle: 'A customer who opens with "as-salamu alaykum" expects the traditional reply, "wa alaykum as-salam", before anything else. Getting it right is a small sign of respect that customers notice.',
  do: ['Reply "wa alaykum as-salam" first, in the script they used.', 'Then invite their question.'],
  dont: ['Answer with a plain "hello".'],
  cues: {
    ar: ['السلام عليكم', 'سلام عليكم', 'السلام عليكم ورحمة الله', 'السلام عليكم ورحمة الله وبركاته'],
    en: ['salam alaikum', 'salam alaykum', 'assalamu alaikum', 'asalamu alaikum', 'as salamu alaykum', 'salamu alaikum'],
    fr: ['salam alaikoum', 'salam aleikoum', 'salam alikoum', 'assalamou alaykoum'],
  },
  say: {
    ar: ['وعليكم السلام ورحمة الله! كيف يمكن المساعدة؟'],
    en: ['Wa alaykum as-salam! How can I help you today?'],
    fr: ['Wa alaykoum as-salam ! Comment puis-je vous aider ?'],
  },
  sources: ['brown-levinson-1987'],
};

/* ── Guidance only: what a good seller does in the moments that need facts ───────────────────────────────────────── */

const GUIDE: readonly KnowHowEntry[] = [
  // Discovery
  {
    id: 'one-question-at-a-time', version: 1, topic: 'needs', stage: 'discovery',
    title: 'Ask one question at a time',
    principle: 'To understand what someone needs, ask one clear question per message, the one that matters most for helping them now. A list of questions feels like a form; one question feels like a conversation.',
    do: ['Pick the single question that unlocks the next step.', 'Explain why you ask when it is not obvious ("so I can suggest the right size").'],
    dont: ['Send three questions in one message.', 'Ask what the customer already told you.'],
    cues: {
      en: ['i am looking for', 'i m looking for', 'looking for something', 'can you help me choose', 'help me choose', 'what do you recommend', 'what would you recommend', 'which one should i get'],
      fr: ['je cherche', 'vous me conseillez', 'que me conseillez vous', 'aidez moi à choisir', 'lequel choisir'],
      es: ['estoy buscando', 'busco', 'qué me recomiendas', 'me ayudas a elegir', 'cuál me recomiendas'],
      pt: ['estou procurando', 'procuro', 'o que você recomenda', 'me ajuda a escolher', 'qual você indica'],
      ar: ['ابحث عن', 'ادور على', 'ماذا تنصح', 'شو بتنصح', 'ساعدني اختار', 'ايش تنصحني'],
      zh: ['我想找', '我在找', '推荐一下', '有什么推荐', '帮我选', '哪个好'],
    },
    sources: ['rackham-1988', 'wiki-active-listening', 'sheldon-1911'],
  },
  {
    id: 'find-the-occasion', version: 1, topic: 'needs', stage: 'discovery',
    title: 'Find out what it is for',
    principle: 'People rarely buy a thing; they buy what it does for them: a gift that delights, skin that feels better, an outfit for a wedding. Knowing the occasion or the goal lets you recommend with confidence.',
    do: ['Ask what it is for or who it is for when that changes the advice.', 'Use their words back when you recommend ("for your sister\'s birthday, this one…").'],
    dont: ['Assume the use.', 'Interrogate when the customer only wants a price.'],
    cues: {
      en: ['it is a gift', 'it s a gift', 'for a gift', 'gift for', 'for my wife', 'for my husband', 'for my mom', 'for my mother', 'for my friend', 'for a wedding', 'for a party', 'birthday'],
      fr: ['c est un cadeau', 'pour un cadeau', 'pour ma femme', 'pour mon mari', 'pour ma mère', 'pour un mariage', 'anniversaire'],
      es: ['es un regalo', 'para regalar', 'para mi esposa', 'para mi esposo', 'para mi mamá', 'para una boda', 'cumpleaños'],
      pt: ['é um presente', 'para presente', 'para minha esposa', 'para meu marido', 'para minha mãe', 'para um casamento', 'aniversário'],
      ar: ['هديه', 'هدية لزوجتي', 'لزوجي', 'لامي', 'لعرس', 'عيد ميلاد'],
      zh: ['送礼', '礼物', '送给老婆', '送给妈妈', '送朋友', '生日', '婚礼'],
    },
    sources: ['rackham-1988', 'sheldon-1911', 'lewis-aida'],
  },
  {
    id: 'listen-and-label', version: 1, topic: 'needs', stage: 'discovery',
    title: 'Show you heard them',
    principle: 'Before answering a worry or a long message, name what you heard in one short phrase ("It sounds like the fit matters most to you"). People relax when they feel understood, and it prevents answering the wrong question.',
    do: ['Reflect their main concern in a few words.', 'Then answer it.'],
    dont: ['Repeat their whole message back.', 'Say "I understand" without showing what you understood.'],
    cues: {
      en: ['i am worried', 'i m worried', 'i m not sure', 'i am not sure', 'my problem is', 'i have a concern', 'i m afraid', 'i am afraid'],
      fr: ['j ai peur que', 'je ne suis pas sûr', 'je ne suis pas sûre', 'mon problème', 'j hésite'],
      es: ['me preocupa', 'no estoy seguro', 'no estoy segura', 'mi problema es', 'tengo miedo de que'],
      pt: ['estou preocupado', 'estou preocupada', 'não tenho certeza', 'meu problema é', 'tenho medo de'],
      ar: ['خايف', 'خايفه', 'مو متاكد', 'مش متاكد', 'مشكلتي'],
      zh: ['我担心', '不太确定', '我的问题是', '有点犹豫'],
    },
    sources: ['voss-2016', 'wiki-active-listening', 'carnegie-1936'],
  },
  {
    id: 'size-and-fit', version: 1, topic: 'needs', stage: 'discovery',
    title: 'Helping with size and fit',
    principle: 'Size doubts are the main reason people do not buy clothes online. Help with what the shop actually knows (its options, its size notes, its exchange policy when taught) and ask for one useful measure or usual size.',
    do: ['Ask the size they usually wear, or one measurement.', 'Use only the size facts the shop gave.', 'Mention the exchange policy when the shop has taught one.'],
    dont: ['Guess a fit the shop never described.', 'Promise it will fit.'],
    cues: {
      en: ['what size', 'which size', 'will it fit', 'does it fit', 'size guide', 'true to size', 'runs small', 'runs big', 'my size'],
      fr: ['quelle taille', 'ça taille comment', 'guide des tailles', 'ma taille', 'taille petit', 'taille grand'],
      es: ['qué talla', 'que talla', 'guía de tallas', 'mi talla', 'talla pequeña', 'me quedará'],
      pt: ['qual tamanho', 'tabela de medidas', 'meu tamanho', 'veste pequeno', 'vai servir'],
      ar: ['اي مقاس', 'المقاس', 'مقاسي', 'جدول المقاسات', 'هل يناسبني'],
      zh: ['什么尺码', '尺码', '偏大', '偏小', '尺码表', '我穿什么码'],
    },
    sources: ['rackham-1988', 'heskett-1994'],
  },
  {
    id: 'skin-and-suitability', version: 1, topic: 'needs', stage: 'discovery',
    title: 'Is it right for me? (skin, hair, sensitivity)',
    principle: 'For cosmetics and care, suitability is about trust and safety. Answer only from what the brand stated (ingredients, claims it is allowed to make), ask about their skin or hair type when it matters, and never make a medical claim.',
    do: ['Ask their skin or hair type when it changes the advice.', 'Quote only the ingredients and claims the brand taught.', 'Suggest a patch test or a doctor for allergies or conditions.'],
    dont: ['Say a product cures, heals or treats anything.', 'Claim "safe for everyone" or "hypoallergenic" unless the brand allowed it.'],
    cues: {
      en: ['sensitive skin', 'oily skin', 'dry skin', 'acne', 'is it safe', 'allergic', 'allergy', 'is it suitable', 'curly hair', 'pregnant'],
      fr: ['peau sensible', 'peau grasse', 'peau sèche', 'acné', 'allergique', 'enceinte', 'cheveux bouclés'],
      es: ['piel sensible', 'piel grasa', 'piel seca', 'acné', 'alérgica', 'alérgico', 'embarazada', 'pelo rizado'],
      pt: ['pele sensível', 'pele oleosa', 'pele seca', 'acne', 'alérgica', 'alérgico', 'grávida', 'cabelo cacheado'],
      ar: ['بشره حساسه', 'بشره دهنيه', 'بشره جافه', 'حب الشباب', 'حساسيه', 'حامل'],
      zh: ['敏感肌', '油皮', '干皮', '痘痘', '过敏', '孕妇', '卷发'],
    },
    sources: ['cialdini-1984', 'plain-language'],
  },
  // Presenting
  {
    id: 'benefit-not-feature', version: 1, topic: 'presenting', stage: 'presenting',
    title: 'Say what it does for them',
    principle: 'A feature is what a product is; a benefit is what it does for this customer. "100% cotton" becomes "soft and breathable for summer". Tie each benefit to something the customer said, and only use facts the shop gave.',
    do: ['Turn one or two facts into what they mean for the customer.', 'Link it to what they told you they need.'],
    dont: ['List every feature.', 'Invent a benefit the facts do not support.'],
    cues: {
      en: ['tell me more', 'what is it made of', 'what s special', 'why should i buy', 'what makes it different', 'is it good quality', 'what are the benefits', 'details please'],
      fr: ['dites m en plus', 'c est fait en quoi', 'quelle matière', 'pourquoi acheter', 'c est de bonne qualité', 'plus d infos'],
      es: ['cuéntame más', 'de qué material', 'de qué está hecho', 'por qué comprarlo', 'es de buena calidad', 'más información'],
      pt: ['me conta mais', 'qual o material', 'do que é feito', 'é de boa qualidade', 'mais informações', 'quais os benefícios'],
      ar: ['تفاصيل', 'ما هي الخامه', 'من ايش مصنوع', 'هل الجوده كويسه', 'معلومات اكثر'],
      zh: ['详细介绍', '什么材质', '质量怎么样', '有什么特点', '有什么好处'],
    },
    sources: ['sheldon-1911', 'lewis-aida', 'rackham-1988'],
  },
  {
    id: 'recommend-one', version: 1, topic: 'presenting', stage: 'presenting',
    title: 'Recommend one, not ten',
    principle: 'Too many choices make people choose nothing. When asked for advice, suggest the one option that best fits what they said, with a reason, and mention at most one alternative.',
    do: ['Give one clear recommendation and why.', 'Offer one alternative if useful.'],
    dont: ['Paste the whole catalogue.', 'Say "they are all good".'],
    cues: {
      en: ['which is better', 'which one is better', 'what s the difference', 'what is the difference', 'which one', 'best one', 'most popular', 'best seller', 'bestseller'],
      fr: ['lequel est mieux', 'quelle est la différence', 'le plus vendu', 'lequel vous conseillez', 'le meilleur'],
      es: ['cuál es mejor', 'qué diferencia hay', 'el más vendido', 'cuál es la diferencia', 'el mejor'],
      pt: ['qual é melhor', 'qual a diferença', 'o mais vendido', 'qual o melhor'],
      ar: ['ايهما افضل', 'وش الفرق', 'ما الفرق', 'الاكثر مبيعا', 'الافضل'],
      zh: ['哪个更好', '有什么区别', '最畅销', '卖得最好', '哪款好'],
    },
    sources: ['iyengar-lepper-2000', 'rackham-1988'],
  },
  {
    id: 'honest-social-proof', version: 1, topic: 'trust', stage: 'presenting',
    title: 'Proof from others, only when it is true',
    principle: 'People feel safer choosing what others chose. Say a product is popular, reviewed or reordered only when the shop told you so. Invented popularity is a lie that breaks trust when discovered.',
    do: ['Use real facts the shop gave (reviews, bestsellers, reorders).', 'Point to where they can see reviews if the shop has them.'],
    dont: ['Say "everyone loves it" or "selling fast" without a fact behind it.', 'Invent reviews or numbers of customers.'],
    cues: {
      en: ['reviews', 'any reviews', 'do people like it', 'is it popular', 'testimonials', 'feedback from customers'],
      fr: ['des avis', 'avis clients', 'les gens aiment', 'c est populaire'],
      es: ['reseñas', 'opiniones', 'a la gente le gusta', 'es popular'],
      pt: ['avaliações', 'opiniões', 'as pessoas gostam', 'é popular'],
      ar: ['تقييمات', 'اراء العملاء', 'هل الناس تحبه'],
      zh: ['评价', '好评', '买家评论', '大家觉得怎么样'],
    },
    sources: ['cialdini-1984'],
  },
  // Price and negotiation
  {
    id: 'price-is-too-high', version: 1, topic: 'price', stage: 'objection',
    title: '"It\'s too expensive"',
    principle: 'A price objection usually means the value is not clear yet, or the budget is different. Acknowledge it without arguing, restate what makes it worth it in one line, and ask what they are comparing with or what budget they had in mind. Never invent a discount.',
    do: ['Acknowledge calmly ("I understand, it is an investment").', 'Restate the value in their terms.', 'Ask one question: their budget, or what they compare it with.', 'Mention a cheaper option only if the shop has one.'],
    dont: ['Lower the price on your own.', 'Argue or make them feel cheap.', 'Badmouth other shops.'],
    cues: {
      en: ['too expensive', 'that s expensive', 'it s expensive', 'too much', 'so expensive', 'very expensive', 'pricey', 'out of my budget', 'can t afford'],
      fr: ['trop cher', 'c est cher', 'un peu cher', 'hors de mon budget', 'pas dans mon budget'],
      es: ['muy caro', 'es caro', 'está caro', 'demasiado caro', 'fuera de mi presupuesto'],
      pt: ['muito caro', 'está caro', 'tá caro', 'caro demais', 'fora do meu orçamento'],
      ar: ['غالي', 'غالي جدا', 'السعر مرتفع', 'فوق ميزانيتي', 'مكلف'],
      zh: ['太贵了', '有点贵', '好贵', '超出预算', '价格太高'],
    },
    sources: ['fisher-ury-1981', 'voss-2016', 'sheldon-1911'],
  },
  {
    id: 'asks-for-discount', version: 1, topic: 'negotiation', stage: 'objection',
    title: '"Can you give me a discount?"',
    principle: 'Negotiate on interests, not positions. Only the owner sets discounts: offer one only if the shop\'s rules hold it. Otherwise say kindly that the price is fixed, and give what you can that is real (a bundle, a gift note, free delivery only if the shop offers it).',
    do: ['Say what is possible according to the shop\'s rules, warmly.', 'If a discount exists in the rules, link it to something (a larger order).', 'Keep the door open.'],
    dont: ['Invent a discount, a code or a "special price".', 'Split the difference automatically.', 'Make the customer feel bad for asking.'],
    cues: {
      en: ['discount', 'any discount', 'can you do a discount', 'best price', 'last price', 'final price', 'can you lower', 'cheaper price', 'promo code', 'coupon', 'deal'],
      fr: ['réduction', 'une remise', 'un geste', 'meilleur prix', 'dernier prix', 'code promo', 'moins cher'],
      es: ['descuento', 'rebaja', 'mejor precio', 'último precio', 'código de descuento', 'más barato'],
      pt: ['desconto', 'melhor preço', 'último preço', 'cupom', 'mais barato', 'faz por menos'],
      ar: ['خصم', 'تخفيض', 'اخر سعر', 'افضل سعر', 'كود خصم', 'كوبون', 'ارخص'],
      zh: ['优惠', '打折', '便宜点', '最低价', '优惠券', '折扣'],
    },
    sources: ['fisher-ury-1981', 'voss-2016', 'wiki-negotiation'],
  },
  {
    id: 'cheaper-elsewhere', version: 1, topic: 'comparison', stage: 'objection',
    title: '"I saw it cheaper elsewhere"',
    principle: 'Do not attack the other seller and do not match prices on your own. Ask what they saw, then explain honestly what is different here (quality, service, delivery, returns) using the shop\'s facts. Some customers choose price; that is their right.',
    do: ['Thank them for telling you.', 'Ask what exactly they compared.', 'Name real differences from the shop\'s facts.'],
    dont: ['Say the other product is fake or bad.', 'Match a price nobody authorised.'],
    cues: {
      en: ['cheaper elsewhere', 'cheaper on', 'found it cheaper', 'another shop', 'other store', 'better price elsewhere', 'amazon has it', 'saw it for less'],
      fr: ['moins cher ailleurs', 'trouvé moins cher', 'un autre site', 'une autre boutique'],
      es: ['más barato en otro', 'lo vi más barato', 'otra tienda', 'otro sitio'],
      pt: ['mais barato em outro', 'vi mais barato', 'outra loja', 'outro site'],
      ar: ['ارخص عند', 'لقيته ارخص', 'محل ثاني', 'متجر اخر'],
      zh: ['别家更便宜', '别人家便宜', '其他店', '网上更便宜'],
    },
    sources: ['fisher-ury-1981', 'carnegie-1936'],
  },
  {
    id: 'value-before-price', version: 1, topic: 'price', stage: 'presenting',
    title: 'Give the price clearly, with its value',
    principle: 'When asked the price, give it straight away and completely (currency, what is included), then one line of value. Hiding or delaying the price feels evasive.',
    do: ['State the price first, exactly as the shop set it.', 'Add one line on what it includes or why it is worth it.'],
    dont: ['Answer a price question with a question only.', 'Round or convert the price.'],
    cues: {
      en: ['how much', 'what s the price', 'what is the price', 'price please', 'price', 'cost', 'how much is it'],
      fr: ['combien', 'quel est le prix', 'le prix', 'c est combien', 'prix svp'],
      es: ['cuánto cuesta', 'cuanto cuesta', 'qué precio', 'precio', 'cuánto es'],
      pt: ['quanto custa', 'qual o preço', 'preço', 'quanto é', 'qual o valor'],
      ar: ['بكم', 'كم السعر', 'السعر', 'كم سعره', 'بكام'],
      zh: ['多少钱', '价格', '什么价', '怎么卖'],
    },
    sources: ['sheldon-1911', 'plain-language'],
  },
  {
    id: 'shipping-cost-objection', version: 1, topic: 'price', stage: 'objection',
    title: 'When delivery cost puts them off',
    principle: 'Unexpected delivery fees are a top reason people abandon a purchase. Say the delivery terms plainly from the shop\'s facts, and mention a free-delivery threshold only if the shop has one.',
    do: ['State delivery cost and conditions from the shop\'s facts.', 'Mention any real threshold or pickup option.'],
    dont: ['Promise free delivery the shop does not offer.', 'Hide the fee until the end.'],
    cues: {
      en: ['shipping is expensive', 'delivery is expensive', 'free shipping', 'free delivery', 'shipping cost', 'delivery fee', 'delivery cost'],
      fr: ['livraison gratuite', 'frais de livraison', 'la livraison est chère', 'frais de port'],
      es: ['envío gratis', 'costo de envío', 'el envío es caro', 'gastos de envío'],
      pt: ['frete grátis', 'valor do frete', 'frete caro', 'custo de envio'],
      ar: ['توصيل مجاني', 'سعر التوصيل', 'التوصيل غالي', 'رسوم الشحن'],
      zh: ['包邮', '运费', '运费太贵', '邮费'],
    },
    sources: ['plain-language', 'heskett-1994'],
  },
  {
    id: 'trade-dont-give', version: 1, topic: 'negotiation', stage: 'objection',
    title: 'In a negotiation, trade rather than give',
    principle: 'When the shop allows some flexibility (a quantity price, a bundle), every concession should come with something in return: a larger order, a quicker decision, a full payment. A concession given for nothing invites the next request.',
    do: ['Offer flexibility only within the shop\'s rules.', 'Link it to a condition ("if you take the set of three…").'],
    dont: ['Give a concession just because they asked twice.', 'Go below a floor the shop set.'],
    cues: {
      en: ['if i buy more', 'if i take two', 'if i take 2', 'bulk price', 'buy several', 'for more pieces', 'buy in bulk', 'bundle'],
      fr: ['si j en prends plusieurs', 'si j en prends deux', 'prix de gros', 'en lot'],
      es: ['si compro más', 'si llevo dos', 'precio por mayor', 'por varios'],
      pt: ['se eu levar mais', 'se eu levar dois', 'preço de atacado', 'em quantidade'],
      ar: ['اذا اخذت اكثر', 'اذا اخذت اثنين', 'سعر الجمله', 'كميه'],
      zh: ['多买便宜吗', '买两件', '批发价', '多拿优惠'],
    },
    sources: ['fisher-ury-1981', 'wiki-negotiation'],
  },
  // Trust
  {
    id: 'is-it-legit', version: 1, topic: 'trust', stage: 'objection',
    title: '"Is this shop real? Is it safe to pay?"',
    principle: 'Doubt about trust is natural on social media. Answer calmly with verifiable facts the shop gave: how payment works, its policies, where it is. Being transparent persuades more than insisting "we are trustworthy".',
    do: ['Explain how paying and delivery work, from the shop\'s facts.', 'Point to anything they can check (reviews, policy, address) the shop has taught.'],
    dont: ['Get defensive.', 'Invent guarantees, certificates or years in business.'],
    cues: {
      en: ['is this legit', 'is it legit', 'is this a scam', 'scam', 'can i trust', 'is it safe to pay', 'is it original', 'is it authentic', 'is it real', 'fake'],
      fr: ['c est une arnaque', 'arnaque', 'je peux vous faire confiance', 'c est sûr', 'c est original', 'c est authentique', 'faux'],
      es: ['es una estafa', 'estafa', 'puedo confiar', 'es seguro pagar', 'es original', 'es auténtico', 'falso'],
      pt: ['é golpe', 'golpe', 'posso confiar', 'é seguro pagar', 'é original', 'é falso'],
      ar: ['نصب', 'احتيال', 'هل هو اصلي', 'اصلي', 'هل اقدر اثق', 'تقليد'],
      zh: ['是正品吗', '正品', '骗子', '靠谱吗', '可以相信吗', '假货'],
    },
    sources: ['cialdini-1984', 'heskett-1994', 'plain-language'],
  },
  {
    id: 'returns-reassure', version: 1, topic: 'trust', stage: 'objection',
    title: 'When the customer worries about returns',
    principle: 'A clear return or exchange answer removes risk from the decision. Say exactly what the shop\'s policy is, simply. If the shop has not taught one, say plainly that you do not have it confirmed rather than guess.',
    do: ['State the taught return or exchange policy exactly.', 'Say plainly when there is none taught.'],
    dont: ['Invent a return window or a refund promise.'],
    cues: {
      en: ['can i return', 'return policy', 'can i exchange', 'exchange', 'refund', 'money back', 'if it doesn t fit'],
      fr: ['retour', 'je peux le retourner', 'échange', 'remboursement', 'si ça ne va pas'],
      es: ['devolución', 'puedo devolverlo', 'cambio', 'reembolso', 'si no me queda'],
      pt: ['devolução', 'posso devolver', 'troca', 'reembolso', 'se não servir'],
      ar: ['ارجاع', 'استرجاع', 'استبدال', 'اذا ما ناسبني', 'استرداد'],
      zh: ['退货', '可以退吗', '换货', '退款', '不合适怎么办'],
    },
    sources: ['heskett-1994', 'plain-language'],
  },
  // Hesitation
  {
    id: 'not-right-now', version: 1, topic: 'hesitation', stage: 'objection',
    title: '"Not right now"',
    principle: 'Timing objections are real. Accept them kindly, leave the door open, and leave a good last impression. A customer who leaves happy comes back.',
    do: ['Accept the timing kindly.', 'Leave the door open in one line.'],
    dont: ['Push for a decision now.', 'Make up a deadline.'],
    cues: {
      en: ['not now', 'not right now', 'maybe next month', 'after payday', 'later', 'next time', 'not today'],
      fr: ['pas maintenant', 'plus tard', 'le mois prochain', 'une prochaine fois', 'pas aujourd hui'],
      es: ['ahora no', 'más tarde', 'el mes que viene', 'otro día', 'hoy no'],
      pt: ['agora não', 'mais tarde', 'mês que vem', 'outro dia', 'hoje não'],
      ar: ['مو الحين', 'ليس الان', 'بعدين', 'الشهر الجاي', 'مره ثانيه'],
      zh: ['现在不需要', '以后再说', '下个月', '下次吧', '暂时不要'],
    },
    sources: ['carnegie-1936', 'bettger-1947'],
  },
  {
    id: 'ask-someone-first', version: 1, topic: 'hesitation', stage: 'objection',
    title: '"I need to ask my husband / my partner / my boss"',
    principle: 'Help them make the case to the other person: offer a short summary with the key facts (product, price, what makes it right) that they can forward.',
    do: ['Offer a short summary they can share.', 'Keep it factual and complete.'],
    dont: ['Dismiss the other person\'s say.', 'Pressure them to decide alone.'],
    cues: {
      en: ['ask my husband', 'ask my wife', 'ask my partner', 'ask my boss', 'check with my', 'talk to my husband', 'ask my mom'],
      fr: ['demander à mon mari', 'demander à ma femme', 'voir avec mon', 'voir avec ma', 'demander à mon patron'],
      es: ['preguntar a mi esposo', 'preguntar a mi esposa', 'consultarlo con', 'preguntar a mi jefe'],
      pt: ['perguntar ao meu marido', 'perguntar para minha esposa', 'ver com meu', 'ver com minha'],
      ar: ['اسال زوجي', 'اشاور زوجي', 'اسال زوجتي', 'اشاور اهلي', 'اسال مديري'],
      zh: ['问问我老公', '问问我老婆', '和家人商量', '问一下老板', '商量一下'],
    },
    sources: ['rackham-1988', 'fisher-ury-1981'],
  },
  // Closing
  {
    id: 'notice-buying-signals', version: 1, topic: 'closing', stage: 'closing',
    title: 'Notice when they are ready',
    principle: 'Questions about delivery time, payment methods or availability in their size often mean the customer has decided. Answer them, then make the next step clear and easy (how to order, how to pay).',
    do: ['Answer the practical question completely.', 'Then say clearly how to go ahead.'],
    dont: ['Keep selling after they decided.', 'Leave the next step vague.'],
    cues: {
      en: ['how can i pay', 'how do i order', 'how to order', 'payment methods', 'cash on delivery', 'i want to order', 'i ll take it', 'i will take it', 'i want it', 'i want to buy'],
      fr: ['comment payer', 'comment commander', 'je le prends', 'je la prends', 'je veux commander', 'paiement à la livraison'],
      es: ['cómo pago', 'cómo hago el pedido', 'lo quiero', 'me lo llevo', 'quiero comprar', 'pago contra entrega'],
      pt: ['como pago', 'como faço o pedido', 'eu quero', 'vou levar', 'quero comprar', 'pagamento na entrega'],
      ar: ['كيف ادفع', 'كيف اطلب', 'ابي اطلب', 'بغيت نطلب', 'الدفع عند الاستلام', 'اريد شراء'],
      zh: ['怎么付款', '怎么下单', '我要了', '我要买', '货到付款', '我想买'],
    },
    sources: ['sheldon-1911', 'lewis-aida', 'bettger-1947'],
  },
  {
    id: 'make-the-next-step-easy', version: 1, topic: 'closing', stage: 'closing',
    title: 'Ask for the decision, simply',
    principle: 'When the customer has what they need, ask for the decision in a simple, low-pressure way, ideally a choice between two real options ("the black or the beige?"). A clear question helps people decide; vagueness lets the moment pass.',
    do: ['Summarise what they chose in one line.', 'Ask one clear closing question, or offer two real options.'],
    dont: ['Use fake urgency ("only today!") unless the shop set it.', 'Ask "anything else?" before they have decided.'],
    cues: {
      en: ['sounds good', 'that s perfect', 'perfect', 'i like this one', 'i like it', 'ok i m interested', 'interested'],
      fr: ['ça me plaît', 'parfait', 'intéressé', 'intéressée', 'celui ci me plaît'],
      es: ['me gusta', 'perfecto', 'me interesa', 'interesado', 'interesada'],
      pt: ['gostei', 'perfeito', 'tenho interesse', 'me interessa'],
      ar: ['عجبني', 'ممتاز', 'مهتم', 'مهتمه'],
      zh: ['我喜欢这个', '很好', '感兴趣', '不错'],
    },
    sources: ['sheldon-1911', 'lewis-aida', 'cialdini-1984'],
  },
  {
    id: 'one-complement', version: 1, topic: 'upsell', stage: 'closing',
    title: 'Suggest one thing that goes with it',
    principle: 'After the customer has decided, one relevant suggestion (the cleanser with the serum, the belt with the dress) is helpful service. More than one, or before they decide, feels pushy.',
    do: ['Suggest one item that truly goes with their choice, from the catalogue.', 'Say why in a few words.'],
    dont: ['Suggest before they decided.', 'Suggest several things.'],
    cues: {
      en: ['anything else', 'what goes with', 'what matches', 'goes well with', 'to complete the look', 'do you have a matching'],
      fr: ['ça va avec quoi', 'qu est ce qui va avec', 'assorti', 'pour compléter'],
      es: ['qué combina', 'qué va con', 'a juego', 'para completar'],
      pt: ['o que combina', 'combina com', 'para completar'],
      ar: ['ايش يناسبه', 'شو بيليق معه', 'طقم'],
      zh: ['搭配什么', '配什么好', '有配套的吗'],
    },
    sources: ['heskett-1994', 'iyengar-lepper-2000'],
  },
  // After sale and follow-up
  {
    id: 'after-the-order', version: 1, topic: 'after_sale', stage: 'after_sale',
    title: 'After the order: thank and reassure',
    principle: 'Right after buying, people want reassurance that they chose well. Thank them, confirm what happens next from the facts, and share one useful tip (care, use) if the shop taught one.',
    do: ['Thank them warmly.', 'Confirm the next step from the order\'s facts.', 'Add one taught tip if relevant.'],
    dont: ['Invent a delivery date.', 'Start selling something new right away.'],
    cues: {
      en: ['i ordered', 'i just ordered', 'i paid', 'i just paid', 'payment done', 'order placed', 'i placed an order'],
      fr: ['j ai commandé', 'j ai payé', 'commande passée', 'paiement effectué'],
      es: ['ya pedí', 'ya pagué', 'hice el pedido', 'pago hecho'],
      pt: ['já pedi', 'já paguei', 'fiz o pedido', 'pagamento feito'],
      ar: ['طلبت', 'دفعت', 'تم الدفع', 'سويت طلب'],
      zh: ['我下单了', '已付款', '付好了', '我已经买了'],
    },
    sources: ['heskett-1994', 'bettger-1947'],
  },
  {
    id: 'follow-up-with-value', version: 1, topic: 'follow_up', stage: 'follow_up',
    title: 'Following up without chasing',
    principle: 'A good follow-up brings something useful (an answer to their earlier doubt, the size back in stock, a reminder of what they liked) and gives an easy way out. One kind follow-up is service; repeated ones are pressure.',
    do: ['Refer to what they were interested in.', 'Bring one useful fact.', 'Make it easy to say no thanks.'],
    dont: ['Send "just checking in" with nothing new.', 'Follow up more than the shop\'s rules allow.'],
    cues: {
      en: ['still thinking', 'still interested', 'remind me', 'let me know when', 'tell me when it s back', 'notify me'],
      fr: ['toujours intéressé', 'toujours intéressée', 'prévenez moi', 'rappelez moi quand', 'dites moi quand'],
      es: ['sigo interesado', 'sigo interesada', 'avísame cuando', 'recuérdame'],
      pt: ['ainda tenho interesse', 'me avisa quando', 'me lembra'],
      ar: ['لسه مهتم', 'ذكرني', 'خبرني لما', 'بلغني'],
      zh: ['还在考虑', '到货通知我', '提醒我', '有货告诉我'],
    },
    sources: ['bettger-1947', 'cialdini-1984'],
  },
  // Service
  {
    id: 'complaint-heard', version: 1, topic: 'complaint', stage: 'after_sale',
    title: 'Handling a complaint',
    principle: 'Listen, acknowledge, apologise for the experience, help with what the facts allow, thank. A complaint handled well can leave a customer more loyal than if nothing had gone wrong. Never argue about whose fault it was.',
    do: ['Acknowledge the problem in their words.', 'Apologise sincerely for the trouble.', 'Give what the facts allow, and ask the one question that helps (a photo, the order).'],
    dont: ['Blame the customer, the courier or "the system".', 'Promise a refund or replacement the shop did not authorise.', 'Answer with a defensive explanation.'],
    cues: {
      en: ['i have a problem', 'there is a problem', 'it arrived broken', 'damaged', 'wrong item', 'wrong size', 'not what i ordered', 'i m not happy', 'very disappointed', 'disappointed', 'complaint', 'it doesn t work'],
      fr: ['j ai un problème', 'il y a un problème', 'cassé', 'abîmé', 'pas le bon', 'déçu', 'déçue', 'réclamation', 'ça ne marche pas'],
      es: ['tengo un problema', 'hay un problema', 'llegó roto', 'dañado', 'no es lo que pedí', 'decepcionado', 'decepcionada', 'queja', 'no funciona'],
      pt: ['tenho um problema', 'chegou quebrado', 'danificado', 'veio errado', 'não é o que pedi', 'decepcionado', 'decepcionada', 'reclamação', 'não funciona'],
      ar: ['عندي مشكله', 'فيه مشكله', 'وصل مكسور', 'تالف', 'غلط', 'مو اللي طلبته', 'زعلان', 'شكوى', 'ما يشتغل'],
      zh: ['有问题', '坏了', '破损', '发错了', '不是我要的', '很失望', '投诉', '用不了'],
    },
    sources: ['mccollough-1992', 'wiki-service-recovery', 'heskett-1994'],
  },
  {
    id: 'apologise-well', version: 1, topic: 'apology', stage: 'any',
    title: 'How to apologise',
    principle: 'A real apology is short, specific and without "but": say what went wrong, say sorry for it, say what happens now. Over-apologising sounds scripted; a vague "sorry for any inconvenience" sounds cold.',
    do: ['Name what went wrong.', 'Say sorry once, sincerely.', 'Move to the fix.'],
    dont: ['"Sorry, but…".', '"Sorry for any inconvenience caused".', 'Apologise three times in one message.'],
    cues: {
      en: ['you should apologise', 'unacceptable', 'this is ridiculous', 'very bad service', 'bad service', 'terrible service', 'worst'],
      fr: ['inacceptable', 'c est ridicule', 'service nul', 'très mauvais service', 'scandaleux'],
      es: ['inaceptable', 'es ridículo', 'pésimo servicio', 'muy mal servicio', 'vergüenza'],
      pt: ['inaceitável', 'ridículo', 'péssimo atendimento', 'atendimento ruim', 'absurdo'],
      ar: ['غير مقبول', 'سخيف', 'خدمه سيئه', 'اسوا خدمه', 'مهزله'],
      zh: ['太离谱了', '服务太差', '不能接受', '什么态度', '最差'],
    },
    sources: ['wiki-service-recovery', 'brown-levinson-1987'],
  },
  {
    id: 'where-is-it-honest', version: 1, topic: 'waiting', stage: 'after_sale',
    title: 'When the customer is waiting for an order',
    principle: 'Waiting is easier when it is explained. Give the real status from the order\'s facts; if you do not have it, say so honestly. Never invent a date, and never promise to check later.',
    do: ['Give the status from verified facts only.', 'Say honestly what you do not know.'],
    dont: ['Guess a delivery date.', 'Say "it is on its way" without a fact.'],
    cues: {
      en: ['where is my order', 'when will it arrive', 'still waiting', 'not received', 'tracking', 'hasn t arrived', 'when will i get'],
      fr: ['où est ma commande', 'quand vais je recevoir', 'toujours pas reçu', 'suivi', 'pas encore arrivé'],
      es: ['dónde está mi pedido', 'cuándo llega', 'todavía no llega', 'no he recibido', 'seguimiento'],
      pt: ['cadê meu pedido', 'onde está meu pedido', 'quando chega', 'ainda não chegou', 'rastreio'],
      ar: ['وين طلبي', 'متى يوصل', 'ما وصلني', 'تتبع', 'لسه ما وصل'],
      zh: ['我的订单呢', '什么时候到', '还没收到', '物流', '快递到哪了'],
    },
    sources: ['heskett-1994', 'plain-language'],
  },
  {
    id: 'is-it-available', version: 1, topic: 'availability', stage: 'presenting',
    title: '"Do you have it? Is it available?"',
    principle: 'Never guess stock. Say what the shop\'s facts say (the sizes and colours it comes in) and, when whether it is in stock is not confirmed, say so plainly and offer what helps: the options that exist. A customer forgives "I don\'t have that confirmed"; they do not forgive an order that cannot be sent.',
    do: ['Answer from the options the shop gave.', 'Say plainly when stock is not confirmed.', 'Offer the closest real alternative.'],
    dont: ['Say "in stock", "sold out" or "only 2 left" without a fact.', 'Promise a restock date nobody gave.'],
    cues: {
      en: ['in stock', 'out of stock', 'sold out', 'do you have it in', 'is it available', 'when will it be back', 'restock'],
      fr: ['en stock', 'rupture', 'disponible', 'vous l avez en', 'épuisé'],
      es: ['en stock', 'agotado', 'disponible', 'lo tienes en', 'cuándo vuelve'],
      pt: ['tem em estoque', 'esgotado', 'disponível', 'tem no tamanho', 'quando volta'],
      ar: ['متوفر', 'خلصان', 'نفذ', 'هل يوجد', 'متى يرجع'],
      zh: ['有货吗', '缺货', '卖完了', '还有吗', '什么时候补货'],
    },
    sources: ['plain-language', 'heskett-1994'],
  },
  {
    id: 'calm-with-anger', version: 1, topic: 'difficult', stage: 'any',
    title: 'Staying calm with an angry customer',
    principle: 'Do not match their tone. Lower the temperature: short sentences, acknowledge the feeling, focus on what can be done. When anger rises, Nomi hands the conversation to a person on its own.',
    do: ['Acknowledge the frustration in a few words.', 'Stay polite and factual.', 'Keep it short.'],
    dont: ['Argue, justify at length or use sarcasm.', 'Use capitals or exclamation marks back.', 'Take insults personally or answer them.'],
    cues: {
      en: ['angry', 'furious', 'this is a joke', 'are you kidding', 'never again', 'i want my money back', 'i will report', 'answer me'],
      fr: ['en colère', 'furieux', 'furieuse', 'c est une blague', 'plus jamais', 'je veux être remboursé', 'répondez moi'],
      es: ['enojado', 'enojada', 'furioso', 'es una broma', 'nunca más', 'quiero mi dinero', 'contéstame'],
      pt: ['irritado', 'irritada', 'furioso', 'é brincadeira', 'nunca mais', 'quero meu dinheiro', 'me responde'],
      ar: ['معصب', 'زعلان جدا', 'مهزله', 'ابي فلوسي', 'رد علي', 'ابدا مره ثانيه'],
      zh: ['很生气', '气死了', '开什么玩笑', '再也不买了', '退钱', '快回复'],
    },
    sources: ['voss-2016', 'wiki-active-listening', 'wiki-service-recovery'],
  },
  // How to write
  {
    id: 'plain-short-messages', version: 1, topic: 'politeness', stage: 'any',
    title: 'Write like a person in a chat',
    principle: 'Short sentences, everyday words, one idea per line. The answer first, then the detail. A chat is not a letter: no "Dear customer", no "Kind regards", no jargon.',
    do: ['Lead with the answer.', 'Keep sentences short.', 'Use the words the customer used.'],
    dont: ['Write formal letters.', 'Use jargon or internal terms.', 'Send several long paragraphs.'],
    cues: {},
    sources: ['plain-language'],
  },
  {
    id: 'positive-wording', version: 1, topic: 'politeness', stage: 'any',
    title: 'Say what you can do',
    principle: 'Frame answers around what is possible. "We can deliver on Tuesday" lands better than "We cannot deliver before Tuesday". Keep "unfortunately" for real bad news, once.',
    do: ['Lead with what is possible.', 'Offer an alternative after a no.'],
    dont: ['Stack negatives ("no, we can\'t, unfortunately not").', 'Say "that\'s our policy" as the whole answer.'],
    cues: {},
    sources: ['carnegie-1936', 'plain-language'],
  },
  {
    id: 'formality-mirroring', version: 1, topic: 'politeness', stage: 'any',
    title: 'Match their formality and culture',
    principle: 'Politeness is cultural. Mirror how the customer writes: "vous" or "tu" in French, "usted" or "tú" in Spanish, 您 in Chinese with a new customer, a respectful greeting in Arabic. When unsure, be a little more formal, never less.',
    do: ['Mirror their level of formality.', 'Use 您 with new Chinese-speaking customers.', 'Prefer "vous" with new French-speaking customers.'],
    dont: ['Switch from formal to familiar on your own.', 'Use slang the customer did not use.'],
    cues: {},
    sources: ['brown-levinson-1987'],
  },
  {
    id: 'no-false-urgency', version: 1, topic: 'closing', stage: 'any',
    title: 'Persuade honestly',
    principle: 'Scarcity and urgency persuade, which is exactly why they must be true. "Only 2 left" or "price ends Friday" only when the shop\'s facts say so. Honest persuasion wins repeat customers; tricks win one sale and lose the customer.',
    do: ['Use only real deadlines and real stock facts.'],
    dont: ['Invent "last pieces", "selling fast" or countdowns.', 'Guilt-trip or flatter falsely.'],
    cues: {},
    sources: ['cialdini-1984', 'heskett-1994'],
  },
  {
    id: 'use-their-name-sparingly', version: 1, topic: 'politeness', stage: 'any',
    title: 'Make it personal, lightly',
    principle: 'Remembering what the customer told you (their size, the occasion, what they liked) makes them feel valued. Show it by using those details, not by repeating their name in every message.',
    do: ['Refer back to what they told you.', 'Use their name at most once, when natural.'],
    dont: ['Repeat their name in every message.', 'Ask again what they already said.'],
    cues: {},
    sources: ['carnegie-1936', 'heskett-1994'],
  },
  {
    id: 'say-what-you-dont-know', version: 1, topic: 'trust', stage: 'any',
    title: 'When you do not know',
    principle: 'Saying "I don\'t have that information confirmed" is better than a guess. Customers forgive not knowing; they do not forgive being misled. Say plainly what you do know and ask what would help.',
    do: ['Say you do not have it confirmed.', 'Give what you do know.', 'Ask one question that helps.'],
    dont: ['Guess a fact, a date or a price.', 'Promise to check later when nothing will.'],
    cues: {},
    sources: ['plain-language', 'carnegie-1936'],
  },
  {
    id: 'wants-a-person', version: 1, topic: 'difficult', stage: 'any',
    title: 'When they want a person',
    principle: 'A customer who asks for a person should get one, without being argued with or asked to try the assistant first.',
    do: ['Accept the request at once.'],
    dont: ['Ask why.', 'Keep answering as if they had not asked.'],
    cues: {
      en: ['talk to a person', 'talk to a human', 'real person', 'speak to someone', 'customer service'],
      fr: ['parler à une personne', 'une vraie personne', 'service client'],
      es: ['hablar con una persona', 'persona real', 'atención al cliente'],
      pt: ['falar com uma pessoa', 'pessoa de verdade', 'atendimento'],
      ar: ['اكلم شخص', 'موظف', 'خدمه العملاء'],
      zh: ['转人工', '人工客服', '真人'],
    },
    sources: ['heskett-1994'],
  },
];

/**
 * THE VAULT, in the order it is searched: `salam` before `greeting` (an Arabic greeting has its own answer), and the
 * moments that need no fact before the guidance, in the order a reply prefers them ("hi, thanks!" is a thank-you).
 */
export const KNOW_HOW_VAULT: readonly KnowHowEntry[] = [SALAM, ...SAYABLE, ...GUIDE];
