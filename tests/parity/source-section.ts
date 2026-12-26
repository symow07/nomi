/** A missing boundary must fail the test instead of silently slicing at -1. */
export function sourceSection(source: string, start: string, end?: string): string {
  const first = source.indexOf(start);
  if (first < 0) throw new Error(`Missing start of section: ${start}`);
  const last = end === undefined ? source.length : source.indexOf(end, first + start.length);
  if (last < 0) throw new Error(`Missing end of section after ${start}: ${end}`);
  return source.slice(first, last);
}
