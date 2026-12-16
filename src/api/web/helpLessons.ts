import { createReadStream, readdirSync, statSync } from 'node:fs';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { t } from './say.js';
import { esc } from './layout.js';
import * as show from './values.js';
import type { Locale } from '../../core/owner/i18n/locale.js';
import type { MessageKey } from '../../core/owner/i18n/messages.js';

/**
 * Rule 81 (the owner, 2026-12-16: "Replace everything else with these 8") — GETTING STARTED WITH NOMI. Eight short
 * lessons recorded on the real pages of a demo shop (`tools/record-help.mjs`, `tools/help-lessons.mjs`), played on the
 * Help home and nowhere else. They are the only recordings: no page draws any other video. The lessons are spoken in
 * English for now; a page in another language says so beside each one, and the written guides stay under them.
 */
export const LESSON_IDS = ['welcome', 'profile', 'products', 'channels', 'first-reply', 'teach', 'books', 'team'] as const;
export type LessonId = typeof LESSON_IDS[number];
export const lessonTitle = (id: LessonId): MessageKey => `lesson.${id}`;

const DIR = new URL('../../../assets/help/lessons/', import.meta.url);
const NAME = /^(welcome|profile|products|channels|first-reply|teach|books|team)\.en\.(mp4|jpg)$/;
// Only names of the folder's one shape, with their sizes: read once, at the start.
const FILES: ReadonlyMap<string, number> = (() => {
  try { return new Map(readdirSync(DIR).filter((f) => NAME.test(f)).map((f) => [f, statSync(new URL(f, DIR)).size] as const)); }
  catch { return new Map(); }
})();

/** Is this lesson here, with its still? */
export const hasLesson = (id: LessonId): boolean => FILES.has(`${id}.en.mp4`) && FILES.has(`${id}.en.jpg`);

/** The part of a file a `Range` header asks for; null when it asks for none of it. */
export function rangeOf(header: string | undefined, size: number): { readonly start: number; readonly end: number } | null | 'whole' {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header ?? '').trim());
  if (!m || (m[1] === '' && m[2] === '')) return 'whole';
  const start = m[1] === '' ? Math.max(0, size - Number(m[2])) : Number(m[1]);
  const end = m[1] === '' || m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  return start > end || start >= size ? null : { start, end };
}

/** A lesson's file by its exact name, whole or the part asked for (a phone's player asks in parts). */
export function sendLessonFile(req: FastifyRequest, reply: FastifyReply): FastifyReply {
  const file = (req.params as { file: string }).file;
  const size = FILES.get(file);
  if (size === undefined) { reply.callNotFound(); return reply; }
  reply.header('cache-control', 'public, max-age=86400').header('x-content-type-options', 'nosniff').header('accept-ranges', 'bytes')
    .type(file.endsWith('.jpg') ? 'image/jpeg' : 'video/mp4');
  const part = rangeOf(req.headers.range, size);
  if (part === null) return reply.code(416).header('content-range', `bytes */${size}`).send();
  if (part === 'whole') return reply.header('content-length', size).send(createReadStream(new URL(file, DIR)));
  return reply.code(206).header('content-range', `bytes ${part.start}-${part.end}/${size}`).header('content-length', part.end - part.start + 1)
    .send(createReadStream(new URL(file, DIR), { start: part.start, end: part.end }));
}

/** The course on the Help home: each lesson a player with its number and name; nothing loads until one is played. */
export function lessonsHtml(locale: Locale): string {
  const here = LESSON_IDS.filter(hasLesson);
  if (!here.length) return '';
  const spoken = locale === 'en' ? '' : `<span class="lesson-lang">${esc(t(locale, 'helpHome.course.english'))}</span>`;
  return `<section class="help-course" aria-labelledby="hh-course"><h2 id="hh-course" dir="auto">${esc(t(locale, 'helpHome.course'))}</h2>
    <p class="muted" dir="auto">${esc(t(locale, 'helpHome.course.lede'))}</p>
    <ol class="lessons">${here.map((id) => {
      const title = `${show.count(locale, LESSON_IDS.indexOf(id) + 1)}. ${t(locale, lessonTitle(id))}`;
      return `<li class="lesson" id="lesson-${id}"><video controls preload="none" playsinline aria-label="${esc(title)}" poster="/assets/help/${id}.en.jpg" src="/assets/help/${id}.en.mp4"></video>
        <h3 dir="auto">${esc(title)}</h3>${spoken}</li>`;
    }).join('')}</ol></section>`;
}
