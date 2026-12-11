import { describe, it, expect } from 'vitest';
import { KNOW_HOW_VAULT, KNOW_HOW_TOPICS, KNOW_HOW_STAGES } from '../../src/core/conversation/knowHowVault.js';
import { KNOW_HOW_SOURCES } from '../../src/core/conversation/knowHowSources.js';
import { fold, knowHowFor, knowHowSay, offlineLanguage } from '../../src/core/conversation/knowHow.js';
import { FIXED_LANGUAGES, wordsAloneLanguage } from '../../src/core/conversation/gateLanguage.js';
import { addressesInGender } from '../../src/core/safety/address.js';
import { promisesWhatNothingKeeps } from '../../src/core/safety/unkeptPromise.js';
import { namesAnAssistant, sayableToOthers } from '../../src/core/conversation/answerBank.js';
import { computeTurn, commitTurn, type TurnPorts } from '../../src/pipeline/turn.js';
import type { Analysis } from '../../src/core/conversation/decide.js';
import type { KnowHowRepo } from '../../src/db/ports.js';
import { emptyState, CONVERSATION } from '../parity/fixtures.js';
import { FakeAnalyzer, FakeReplyWriter, FakeRetriever, FakeTenant } from './fakes.js';

/**
 * Rule 159 (the owner, 2026-12-11: "a vault where all the things that it knows get stored and get accessed easily …
 * negotiation, customer service, politeness of speaking, how to win a customer") — the vault of selling know-how.
 *
 *   · every entry is complete, cites only works on the source list, and has a phrase in more than one language;
 *   · a message is matched to its moment by words alone, in six languages;
 *   · with every provider down, a message that is NOTHING BUT a moment needing no fact gets the vault's own words —
 *     and anything with a figure or a further question does not;
 *   · the words said with no model are held word for word, pass the guards the writer's words pass, and name no one;
 *   · the language of a short message is found with no model when the words leave no doubt.
 */

describe('rule 159 · the vault is well formed', () => {
  it('every entry is complete, unique, tagged, and cites only listed sources', () => {
    const ids = new Set<string>();
    const sources = new Set(KNOW_HOW_SOURCES.map((s) => s.id));
    for (const e of KNOW_HOW_VAULT) {
      expect(ids.has(e.id), e.id).toBe(false);
      ids.add(e.id);
      expect(e.id).toMatch(/^[a-z0-9-]{3,60}$/);
      expect(KNOW_HOW_TOPICS).toContain(e.topic);
      expect(KNOW_HOW_STAGES).toContain(e.stage);
      expect(e.title.length, e.id).toBeGreaterThan(5);
      expect(e.principle.length, e.id).toBeGreaterThan(60);
      expect(e.do.length, e.id).toBeGreaterThan(0);
      expect(e.dont.length, e.id).toBeGreaterThan(0);
      expect(e.sources.length, e.id).toBeGreaterThan(0);
      for (const s of e.sources) expect(sources.has(s), `${e.id} cites ${s}`).toBe(true);
    }
    expect(KNOW_HOW_VAULT.length).toBeGreaterThanOrEqual(40);
  });

  it('positioning: no entry speaks of buyers, factories, minimum orders or lead times', () => {
    for (const e of KNOW_HOW_VAULT) {
      const text = [e.title, e.principle, ...e.do, ...e.dont].join(' ').toLowerCase();
      expect(text, e.id).not.toMatch(/\bbuyers?\b|factory|factories|\bmoq\b|minimum order|lead time/);
    }
  });

  it('every moment said with no model is said in all six languages, or in those its phrases are in', () => {
    for (const e of KNOW_HOW_VAULT.filter((x) => x.say)) {
      for (const l of FIXED_LANGUAGES) {
        if (e.cues[l]?.length) expect(e.say![l]?.length ?? 0, `${e.id} ${l}`).toBeGreaterThan(0);
      }
    }
  });
});

describe('rule 159 · the words said with no model', () => {
  const said = KNOW_HOW_VAULT.flatMap((e) => Object.entries(e.say ?? {}).flatMap(([l, ws]) => ws.map((w) => ({ id: e.id, l, w }))));

  it('pass the guards the writer\'s words pass: no gendered address, no unkept promise, no name, nothing personal', () => {
    for (const s of said) {
      expect(addressesInGender(s.w), `${s.id} ${s.l}`).toBeNull();
      expect(promisesWhatNothingKeeps(s.w), `${s.id} ${s.l}: ${s.w}`).toBeNull();
      expect(namesAnAssistant(s.w, []), `${s.id} ${s.l}`).toBe(false);
      expect(sayableToOthers(s.w, null), `${s.id} ${s.l}`).toBe(true);
      expect(s.w).not.toMatch(/\p{N}/u);
    }
  });

  it('are held word for word (sentences sent to customers alone are a product decision)', () => {
    expect(said.map((s) => `${s.id} ${s.l}: ${s.w}`)).toEqual([
      "salam ar: وعليكم السلام ورحمة الله! كيف يمكن المساعدة؟",
      "salam en: Wa alaykum as-salam! How can I help you today?",
      "salam fr: Wa alaykoum as-salam ! Comment puis-je vous aider ?",
      "customer-apologises en: No problem at all! How can I help?",
      "customer-apologises en: Not at all, no trouble. What can I help you with?",
      "customer-apologises fr: Aucun souci ! Comment puis-je vous aider ?",
      "customer-apologises fr: Pas de problème du tout. Que puis-je faire pour vous ?",
      "customer-apologises es: ¡No pasa nada! ¿En qué te puedo ayudar?",
      "customer-apologises es: No te preocupes. ¿Qué necesitas?",
      "customer-apologises pt: Imagina, sem problema! Como posso ajudar?",
      "customer-apologises pt: Sem problema nenhum. Em que posso ajudar?",
      "customer-apologises ar: لا مشكلة إطلاقًا! كيف يمكن المساعدة؟",
      "customer-apologises ar: لا داعي للاعتذار. بماذا يمكن المساعدة؟",
      "customer-apologises zh: 没关系！请问有什么可以帮您？",
      "customer-apologises zh: 一点也不打扰。请问需要什么帮助？",
      "thinking-it-over en: Of course, take your time. If any question comes up while you decide, just write here.",
      "thinking-it-over fr: Bien sûr, prenez votre temps. Si une question vous vient en réfléchissant, écrivez-moi ici.",
      "thinking-it-over es: ¡Claro, tómate tu tiempo! Si te surge alguna pregunta mientras lo piensas, escríbeme aquí.",
      "thinking-it-over pt: Claro, fique à vontade. Se surgir alguma dúvida enquanto pensa, é só escrever aqui.",
      "thinking-it-over ar: بكل تأكيد، لا داعي للعجلة. وإذا ظهر أي سؤال أثناء التفكير، فهذا المكان متاح دائمًا.",
      "thinking-it-over zh: 当然，您慢慢考虑。考虑过程中有任何问题，随时在这里留言就好。",
      "goodbye en: Thank you for writing, have a lovely day!",
      "goodbye fr: Merci pour votre message, belle journée à vous !",
      "goodbye es: ¡Gracias por escribir, que tengas un muy buen día!",
      "goodbye pt: Obrigado pela mensagem, tenha um ótimo dia!",
      "goodbye ar: شكرًا على التواصل، ويومًا سعيدًا!",
      "goodbye zh: 感谢您的留言，祝您愉快！",
      "thanks en: You're welcome! If anything else comes up, just write here.",
      "thanks en: My pleasure! Write here any time.",
      "thanks fr: Avec plaisir ! Si vous avez une autre question, écrivez-moi ici.",
      "thanks fr: Je vous en prie, à votre disposition.",
      "thanks es: ¡De nada! Si necesitas algo más, escríbeme aquí.",
      "thanks es: ¡Con gusto! Aquí estoy para lo que necesites.",
      "thanks pt: De nada! Se precisar de mais alguma coisa, é só escrever aqui.",
      "thanks pt: Por nada! Qualquer coisa, é só chamar aqui.",
      "thanks ar: العفو! وإذا كان هناك أي سؤال آخر، فهذا المكان متاح دائمًا.",
      "thanks ar: بكل سرور! يسعدني الرد في أي وقت.",
      "thanks zh: 不客气！还有其他问题随时在这里留言。",
      "thanks zh: 不客气，很高兴能帮到您！",
      "compliment en: Thank you so much, that's lovely to hear!",
      "compliment fr: Merci beaucoup, ça fait vraiment plaisir !",
      "compliment es: ¡Muchísimas gracias, qué alegría leer eso!",
      "compliment pt: Muito obrigado, que alegria ler isso!",
      "compliment ar: شكرًا جزيلًا، هذا لطف كبير!",
      "compliment zh: 非常感谢您的喜欢，听到这句话真开心！",
      "how-are-you en: I'm well, thank you for asking! How can I help you today?",
      "how-are-you fr: Très bien, merci de demander ! Comment puis-je vous aider aujourd'hui ?",
      "how-are-you es: ¡Muy bien, gracias por preguntar! ¿En qué te puedo ayudar hoy?",
      "how-are-you pt: Tudo ótimo, obrigado por perguntar! Como posso ajudar hoje?",
      "how-are-you ar: بخير والحمد لله، شكرًا على السؤال! كيف يمكن المساعدة اليوم؟",
      "how-are-you zh: 我很好，谢谢关心！今天有什么可以帮您？",
      "are-you-there en: Yes, I'm here! How can I help?",
      "are-you-there fr: Oui, je suis là ! Comment puis-je vous aider ?",
      "are-you-there es: ¡Sí, aquí estoy! ¿En qué te puedo ayudar?",
      "are-you-there pt: Sim, estou aqui! Como posso ajudar?",
      "are-you-there ar: نعم، أنا هنا! كيف يمكن المساعدة؟",
      "are-you-there zh: 在的！请问有什么可以帮您？",
      "one-moment en: No problem, no hurry.",
      "one-moment fr: Pas de souci, prenez votre temps.",
      "one-moment es: Sin problema, sin prisa.",
      "one-moment pt: Sem problema, sem pressa.",
      "one-moment ar: لا مشكلة، لا داعي للعجلة.",
      "one-moment zh: 好的，不着急。",
      "greeting en: Hello! How can I help you today?",
      "greeting en: Hi there! What can I help you with?",
      "greeting fr: Bonjour ! Comment puis-je vous aider ?",
      "greeting fr: Bonjour, que puis-je faire pour vous ?",
      "greeting es: ¡Hola! ¿En qué te puedo ayudar?",
      "greeting es: ¡Hola! Cuéntame, ¿qué necesitas?",
      "greeting pt: Olá! Como posso ajudar?",
      "greeting pt: Oi! Em que posso ajudar?",
      "greeting ar: أهلًا وسهلًا! كيف يمكن المساعدة اليوم؟",
      "greeting ar: مرحبًا! بماذا يمكن المساعدة؟",
      "greeting zh: 您好！请问有什么可以帮您？",
      "greeting zh: 您好，请问需要什么帮助？",
    ]);
  });
});

describe('rule 159 · finding the moment by words alone', () => {
  it.each([
    ['Hi!', 'en', 'greeting'],
    ['thank you so much!!', 'en', 'thanks'],
    ['Merci beaucoup', 'fr', 'thanks'],
    ['muchas gracias', 'es', 'thanks'],
    ['obrigada', 'pt', 'thanks'],
    ['شكرا جزيلا', 'ar', 'thanks'],
    ['谢谢', 'zh', 'thanks'],
    ['are you there?', 'en', 'are-you-there'],
    ['在吗？', 'zh', 'are-you-there'],
    ['hay alguien?', 'es', 'are-you-there'],
    ["I'll think about it", 'en', 'thinking-it-over'],
    ['je vais réfléchir', 'fr', 'thinking-it-over'],
    ['السلام عليكم', 'ar', 'salam'],
    ['hi, how are you?', 'en', 'how-are-you'],
    ['ok thanks bye', 'en', 'goodbye'],
    ['sorry for the late reply', 'en', 'customer-apologises'],
    ['love it', 'en', 'compliment'],
    ['one sec', 'en', 'one-moment'],
    ['أهلاً', 'ar', 'greeting'],
  ])('%s (%s) is answered with no model as "%s"', (text, lang, id) => {
    expect(knowHowSay(text, lang)?.entry.id).toBe(id);
  });

  it.each([
    ['hi, how much is the red dress?', 'en'],
    ['thanks, do you ship to Spain?', 'en'],
    ['hi I want 2', 'en'],
    ['merci, et la taille 38 ?', 'fr'],
    ['谢谢，有红色的吗', 'zh'],
    ['شكرا، كم السعر؟', 'ar'],
    ['thanks?', 'en'],
    ['hola', 'und'],
    ['hola', 'de'],
    ['', 'en'],
  ])('%s (%s) needs facts or a language, and is not answered from the vault', (text, lang) => {
    expect(knowHowSay(text, lang)).toBeNull();
  });

  it('finds the guidance for a message that needs facts, longest phrase first', () => {
    expect(knowHowFor("it's too expensive, can you do a discount?", 'en').map((e) => e.id)).toEqual(['asks-for-discount', 'price-is-too-high']);
    expect(knowHowFor('太贵了', 'zh').map((e) => e.id)).toEqual(['price-is-too-high']);
    expect(knowHowFor('c\'est une arnaque ?', 'fr').map((e) => e.id)).toEqual(['is-it-legit']);
    expect(knowHowFor('where is my order', null).map((e) => e.id)).toEqual(['where-is-it-honest']);
    expect(knowHowFor('blue', 'en')).toEqual([]);
  });

  it('folds accents, Arabic letter forms and marks', () => {
    expect(fold('Ça VA ?')).toBe('ca va');
    expect(fold('أهلاً')).toBe('اهلا');
    expect(fold('مدرسة')).toBe('مدرسه');
  });
});

describe('rule 159 · the language with no model', () => {
  it.each([
    ['hi', 'en'], ['bonjour', 'fr'], ['hola', 'es'], ['obrigado', 'pt'], ['merci beaucoup', 'fr'],
    ['do you have this in my size please', 'en'], ['quiero saber si tienen esta talla', 'es'],
  ])('%s is %s', (text, lang) => {
    expect(offlineLanguage(text)).toBe(lang);
  });

  it.each(['ok', 'wach kayn', '200', 'la', 'de la'])('%s says nothing sure', (text) => {
    expect(offlineLanguage(text)).toBeNull();
  });

  it('the small words decide only with a clear lead', () => {
    expect(wordsAloneLanguage('the price for this one please')).toBe('en');
    expect(wordsAloneLanguage('de la')).toBeNull();
  });
});

/* ── In the turn ───────────────────────────────────────────────────────────────────────────────────────────────── */

const NOW = new Date('2026-12-11T10:00:00Z');

function ports(language: string | null = null) {
  const tenant = new FakeTenant();
  const uses: { ids: readonly string[]; as: string }[] = [];
  const knowHow: KnowHowRepo = { async used(ids, as) { uses.push({ ids, as }); } };
  Object.assign(tenant, { knowHow });
  const p = { tenant, retriever: new FakeRetriever(), analyzer: new FakeAnalyzer(), replyWriter: new FakeReplyWriter(), now: () => NOW };
  tenant.grantRows = (['qualify', 'recommend', 'quote'] as const).map((capability) => ({ capability, mode: 'auto' as const, timeWindow: null }));
  tenant.speakerIs = { name: 'Nomi', role: 'sales', note: null, business: { name: 'Halden Studio', kind: null, country: null, description: null } };
  tenant.discloseFirst = false;
  tenant.seed(CONVERSATION, emptyState({ phase: 'clarification', preferredLanguage: language }));
  return { p: p as TurnPorts & typeof p, uses };
}
const down = new Error('provider unreachable');
const unplug = (p: ReturnType<typeof ports>['p']) => {
  p.analyzer.analyze = async () => { throw down; };
  p.replyWriter.write = async () => { throw down; };
};
let n = 0;
const req = (text: string) => ({ conversationId: CONVERSATION, messageId: `kh-${++n}`, text });
async function turn(p: TurnPorts, text: string) {
  const q = req(text);
  const r = await computeTurn(p, q);
  const fx = await commitTurn(p, q, r, Date.now());
  return { r, sent: fx.outbound?.reply ?? null };
}
const analysis: Analysis = {
  language: { detected: 'en', replyIn: 'en' },
  intent: { primary: 'inquiry', productCandidate: null, quantityMentioned: null, nextLogicalQuestion: null, missingFields: [] },
  recommendedPhase: 'clarification',
};

describe('rule 159 · the vault in the turn', () => {
  it('every provider down: "thank you!" from a customer never seen is answered from the vault, in English, and counted', async () => {
    const { p, uses } = ports();
    unplug(p);
    const { r, sent } = await turn(p, 'thank you so much!');
    expect(r.answerPath).toBe('know_how');
    expect(r.usage.llmCalls).toBe(0);
    expect(sent).toMatch(/^(You're welcome!|My pleasure!)/);
    expect(r.knowHow).toEqual({ guided: [], said: 'thanks' });
    expect(uses).toEqual([{ ids: ['thanks'], as: 'said' }]);
  });

  it('every provider down: a greeting in French is answered in French (the language from the words alone)', async () => {
    const { p } = ports();
    unplug(p);
    const { r } = await turn(p, 'Bonjour !');
    expect(r.answerPath).toBe('know_how');
    expect(r.reply).toMatch(/^Bonjour/);
  });

  it('every provider down: a message that needs facts still fails over as before', async () => {
    const { p } = ports();
    unplug(p);
    await expect(computeTurn(p, req('hi, how much is the linen dress?'))).rejects.toBe(down);
    await expect(computeTurn(p, req('thanks, do you ship to Spain?'))).rejects.toBe(down);
  });

  it('with a model, the vault guides the writer and is never said in its place', async () => {
    const { p, uses } = ports('en');
    p.analyzer.next = analysis;
    p.replyWriter.replies = ['I understand, it is an investment. What budget did you have in mind?'];
    const { r } = await turn(p, "that's too expensive");
    expect(r.answerPath).toBe('model');
    const given = p.replyWriter.inputs.at(-1)!.knowHow!;
    expect(given.map((k) => k.title)).toEqual(['"It\'s too expensive"']);
    expect(r.knowHow).toEqual({ guided: ['price-is-too-high'], said: null });
    expect(uses).toEqual([{ ids: ['price-is-too-high'], as: 'guided' }]);
  });

  it('with a model, a message the vault knows nothing of gives the writer no know-how (the prompt is unchanged)', async () => {
    const { p } = ports('en');
    p.analyzer.next = analysis;
    const { r } = await turn(p, 'blue');
    expect(p.replyWriter.inputs.at(-1)!.knowHow).toBeUndefined();
    expect(r.knowHow).toBeUndefined();
  });
});
