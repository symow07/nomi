#!/usr/bin/env node
/**
 * HELP'S VOICE: each lesson's spoken lines (tools/help-lessons.mjs), read aloud by OpenAI's speech model and saved
 * beside the videos, so tools/record-help.mjs can time each scene to its line.
 *
 * It sends only the lessons' own script text (no customer, no workspace data) and costs cents for the whole
 * course. The key is the one Nomi already uses for OpenAI, read from the environment, never from an argument:
 *
 *   railway run --service nomi -- node tools/help-voice.mjs                     # every lesson, every language
 *   railway run --service nomi -- node tools/help-voice.mjs --lessons welcome --locales en
 *
 * Output: `assets/help/voice/<lesson>.<locale>.<n>.mp3`, one per spoken line. A line whose file exists and whose
 * words and voice have not changed is not asked for again (`<lesson>.<locale>.json` keeps what each file was made
 * from).
 */
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { LESSONS, VOICE } from './help-lessons.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = (name) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
const OUT = path.resolve(opt('out') ?? path.join(ROOT, 'assets', 'help', 'voice'));
const wanted = (opt('lessons') ?? Object.keys(LESSONS).join(',')).split(',');
const locales = (opt('locales') ?? 'en').split(',');

const key = process.env.OPENAI_API_KEY ?? process.env.LLM_API_KEY;
const base = (process.env.LLM_BASE_URL ?? 'https://api.openai.com/v1').replace(/\/+$/, '');
if (!key) { console.error('✗ no OpenAI key in the environment (OPENAI_API_KEY or LLM_API_KEY). Nothing was asked.'); process.exit(2); }
if (new URL(base).hostname !== 'api.openai.com') { console.error(`✗ LLM_BASE_URL is not OpenAI (${new URL(base).hostname}). Nothing was asked.`); process.exit(2); }

await mkdir(OUT, { recursive: true });
let asked = 0;
for (const id of wanted) {
  const lesson = LESSONS[id];
  if (!lesson) { console.error(`✗ no lesson "${id}"`); process.exit(2); }
  for (const locale of locales) {
    const ledgerFile = path.join(OUT, `${id}.${locale}.json`);
    const ledger = JSON.parse(await readFile(ledgerFile, 'utf8').catch(() => '{}'));
    const lines = lesson.beats.map((b) => b.say?.[locale]).filter((s) => s !== undefined);
    if (lines.length !== lesson.beats.filter((b) => b.say).length) { console.error(`✗ ${id} has lines missing in ${locale}`); process.exit(2); }
    const how = `${VOICE.model} ${VOICE.voice}: ${VOICE.instructions[locale] ?? VOICE.instructions.en}`;
    const made = {};
    for (const [n, text] of lines.entries()) {
      const file = path.join(OUT, `${id}.${locale}.${n + 1}.mp3`);
      if (ledger.voice === how && ledger[n + 1] === text && (await readFile(file).then(() => true, () => false))) { made[n + 1] = text; continue; }
      const res = await fetch(`${base}/audio/speech`, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model: VOICE.model, voice: VOICE.voice, input: text, instructions: VOICE.instructions[locale] ?? VOICE.instructions.en, response_format: 'mp3' }),
      });
      if (!res.ok) { console.error(`✗ ${id}.${locale}.${n + 1}: OpenAI answered ${res.status} ${(await res.text()).slice(0, 200)}`); process.exit(1); }
      await writeFile(file, Buffer.from(await res.arrayBuffer()));
      made[n + 1] = text; asked++;
      console.log(`✓ ${path.relative(ROOT, file)}`);
    }
    await writeFile(ledgerFile, JSON.stringify({ voice: how, ...made }, null, 2) + '\n');
  }
}
console.log(`${asked} line(s) read aloud; the rest were already there.`);
