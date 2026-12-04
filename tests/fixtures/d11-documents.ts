import { deflateRawSync } from 'node:zlib';

/** A zip of these entries, deflated (or stored), with its central directory: what Word and Excel write. */
export function zipOf(entries: Record<string, string>, store = false): Buffer {
  const locals: Buffer[] = []; const centrals: Buffer[] = []; let at = 0;
  for (const [name, text] of Object.entries(entries)) {
    const raw = Buffer.from(text, 'utf8'); const data = store ? raw : deflateRawSync(raw); const n = Buffer.from(name, 'utf8');
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(store ? 0 : 8, 8);
    local.writeUInt32LE(data.length, 18); local.writeUInt32LE(raw.length, 22); local.writeUInt16LE(n.length, 26);
    const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(store ? 0 : 8, 10);
    central.writeUInt32LE(data.length, 20); central.writeUInt32LE(raw.length, 24); central.writeUInt16LE(n.length, 28); central.writeUInt32LE(at, 42);
    locals.push(local, n, data); centrals.push(central, n); at += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(centrals); const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(entries).length, 8); end.writeUInt16LE(Object.keys(entries).length, 10);
  end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...locals, dir, end]);
}

export const DOCX = zipOf({
  '[Content_Types].xml': '<Types/>',
  'word/document.xml': '<w:document><w:body><w:p><w:r><w:t>Shipping &amp; returns</w:t></w:r></w:p>'
    + '<w:p><w:r><w:t>We ship within 2 business days.</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">Returns are free for 30 days.</w:t></w:r></w:p></w:body></w:document>',
});
export const XLSX = zipOf({
  'xl/sharedStrings.xml': '<sst><si><t>Product</t></si><si><t>Size</t></si><si><t>Glow serum</t></si><si><r><t>30 </t></r><r><t>ml</t></r></si></sst>',
  'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row>'
    + '<row r="2"><c r="A2" t="s"><v>2</v></c><c r="B2" t="s"><v>3</v></c><c r="C2"><v>24</v></c></row><row r="3"/></sheetData></worksheet>',
});
