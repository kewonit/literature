import assert from 'node:assert/strict';
import test from 'node:test';
import { crc32, inflateRawSync } from 'node:zlib';

import { bookDocx, fileName } from './docx';

// Reads the archive back through its central directory, checking each entry's CRC.
function unzip(file: Buffer) {
  const end = file.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = file.readUInt16LE(end + 10);
  let at = file.readUInt32LE(end + 16);
  const entries = new Map<string, string>();
  for (let i = 0; i < count; i++) {
    assert.equal(file.readUInt32LE(at), 0x02014b50);
    const size = file.readUInt32LE(at + 20);
    const nameLength = file.readUInt16LE(at + 28);
    const offset = file.readUInt32LE(at + 42);
    const name = file.toString('utf8', at + 46, at + 46 + nameLength);
    const start = offset + 30 + file.readUInt16LE(offset + 26) + file.readUInt16LE(offset + 28);
    const raw = inflateRawSync(file.subarray(start, start + size));
    assert.equal(crc32(raw), file.readUInt32LE(at + 16), name);
    entries.set(name, raw.toString('utf8'));
    at += 46 + nameLength;
  }
  return entries;
}

const book = {
  title: 'Salt & Ledger',
  logline: 'A keeper finds <letters>.',
  chapters: [
    { index: 1, title: 'Low Water', text: 'One *two* three.\n\nTo the keeper,\nSalt House\u0007' },
    { index: 2, title: 'High Water', text: 'Four.' },
  ],
};

test('the Word file is a valid package with the parts Word needs', () => {
  const entries = unzip(bookDocx(book));
  assert.equal([...entries.keys()][0], '[Content_Types].xml');
  for (const part of ['_rels/.rels', 'word/document.xml', 'word/styles.xml', 'word/footer1.xml', 'word/_rels/document.xml.rels', 'docProps/core.xml']) assert.ok(entries.has(part), part);
  assert.match(entries.get('docProps/core.xml')!, /<dc:title>Salt &amp; Ledger<\/dc:title>/);
});

test('the document keeps the reader\'s text rules: paragraphs, line breaks, italics, escaping', () => {
  const xml = unzip(bookDocx(book)).get('word/document.xml')!;
  assert.match(xml, /<w:pStyle w:val="Title"\/><\/w:pPr><w:r><w:t xml:space="preserve">Salt &amp; Ledger</);
  assert.match(xml, /A keeper finds &lt;letters&gt;\./);
  assert.match(xml, /Chapter 1<.*Low Water<.*Chapter 2<.*High Water</);
  assert.match(xml, /<w:r><w:rPr><w:i\/><\/w:rPr><w:t xml:space="preserve">two<\/w:t><\/w:r>/);
  assert.match(xml, /To the keeper,<\/w:t><\/w:r><w:r><w:br\/><\/w:r><w:r><w:t xml:space="preserve">Salt House<\/w:t>/);
  assert.equal(xml.match(/<w:pStyle w:val="Normal"\/>/g)?.length, 3);
  assert.doesNotMatch(xml, /\u0007/);
});

test('equal books give equal files, and names fall back to the id', () => {
  assert.deepEqual(bookDocx(book), bookDocx(book));
  assert.equal(fileName('Salt & Ledger', 'x1'), 'salt-ledger');
  assert.equal(fileName('दिल्ली', 'x1'), 'x1');
});
