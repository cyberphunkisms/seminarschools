import {
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFOperator,
  PDFString,
  StandardFonts,
  rgb,
} from './vendor/pdf-lib.esm.min.js';
import { loadSeminarQr, seminarSchoolsUrl } from '../assets/export-brand.js';

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 48;
const TEXT_WIDTH = PAGE_WIDTH - 2 * MARGIN;
const CONTENT_HEIGHT = PAGE_HEIGHT - 2 * MARGIN;
const QR_SIZE = 54;
const BODY_SIZE = 11;
const WRITING_LINE_HEIGHT = 21;
const INK = rgb(0.1, 0.14, 0.15);
const MUTED = rgb(0.31, 0.35, 0.35);
const RULE = rgb(0.87, 0.89, 0.88);
const WRITING_RULE = rgb(0.67, 0.67, 0.67);
const LINK = rgb(0.08, 0.29, 0.38);

function textFrom(value) {
  return String(value ?? '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ');
}

function wrapText(value, width, measure) {
  const lines = [];
  for (const paragraph of textFrom(value).split('\n')) {
    let line = '';
    for (const part of paragraph.match(/\S+|[^\S\n]+/gu) ?? [paragraph]) {
      if (measure(line + part) <= width) {
        line += part;
        continue;
      }
      if (line.trim()) lines.push(line.trimEnd());
      line = '';
      if (!part.trim()) continue;
      if (measure(part) <= width) {
        line = part;
        continue;
      }
      const graphemes = typeof Intl.Segmenter === 'function'
        ? [...new Intl.Segmenter().segment(part)].map(({ segment }) => segment)
        : Array.from(part);
      for (const character of graphemes) {
        if (line && measure(line + character) > width) {
          lines.push(line);
          line = '';
        }
        line += character;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

function linkDestination(value) {
  try {
    const url = new URL(value, typeof document === 'undefined' ? undefined : document.baseURI);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function addLink(doc, page, url, x, bottom, width, height) {
  const annotation = doc.context.obj({
    Type: 'Annot',
    Subtype: 'Link',
    Rect: [x, bottom, x + width, bottom + height],
    Border: [0, 0, 0],
    A: { S: 'URI', URI: PDFString.of(url) },
  });
  page.node.addAnnot(doc.context.register(annotation));
}

async function loadStill(doc, figure) {
  try {
    const response = await fetch(figure.src);
    if (!response.ok) return null;
    const bytes = new Uint8Array(await response.arrayBuffer());
    return bytes[0] === 0xff ? await doc.embedJpg(bytes) : await doc.embedPng(bytes);
  } catch {
    return null;
  }
}

export async function createPdf({ title, subject = 'ENG4U lesson notes', sections }) {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setSubject(subject);
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const characterSets = new Map([
    [regular, new Set(regular.getCharacterSet())],
    [bold, new Set(bold.getCharacterSet())],
  ]);
  let canvas;
  let page;
  let cursor;

  function canvasContext(font, size) {
    canvas ??= document.createElement('canvas');
    const context = canvas.getContext('2d');
    context.font = `${font === bold ? 'bold' : 'normal'} ${size}px Arial, sans-serif`;
    context.textAlign = 'left';
    context.textBaseline = 'alphabetic';
    return context;
  }

  function hasFontGlyphs(text, font) {
    const points = characterSets.get(font);
    return Array.from(text).every((character) => points.has(character.codePointAt(0)));
  }

  function measure(text, font, size) {
    return hasFontGlyphs(text, font)
      ? font.widthOfTextAtSize(text, size)
      : canvasContext(font, size).measureText(text).width;
  }

  function newPage() {
    page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    cursor = PAGE_HEIGHT - MARGIN;
  }

  function roomFor(height) {
    if (height <= CONTENT_HEIGHT && cursor - height < MARGIN) newPage();
  }

  function makeLines(value, options = {}) {
    const { size = BODY_SIZE, font = regular, color = INK, url } = options;
    const widthOf = (text) => measure(text, font, size);
    return wrapText(value, TEXT_WIDTH, widthOf).map((text) => ({
      text, size, font, color, url, width: widthOf(text), height: size * 1.52,
    }));
  }

  async function paintUnicode(line, base) {
    const { text, font, size, color, width } = line;
    const bounds = canvasContext(font, size).measureText(text);
    const ascent = Math.max(bounds.actualBoundingBoxAscent, size);
    const descent = Math.max(bounds.actualBoundingBoxDescent, 2);
    const scale = 3;
    canvas.width = Math.ceil((width + 4) * scale);
    canvas.height = Math.ceil((ascent + descent + 2) * scale);
    const context = canvasContext(font, size);
    context.scale(scale, scale);
    context.fillStyle = `rgb(${Math.round(color.red * 255)}, ${Math.round(color.green * 255)}, ${Math.round(color.blue * 255)})`;
    context.fillText(text, 2, ascent + 1);
    const image = await doc.embedPng(canvas.toDataURL('image/png'));
    const actual = doc.context.obj({ ActualText: PDFHexString.fromText(text) });
    page.pushOperators(PDFOperator.of('BDC', [PDFName.of('Span'), actual]));
    page.drawImage(image, {
      x: MARGIN - 2,
      y: base - descent - 1,
      width: canvas.width / scale,
      height: canvas.height / scale,
    });
    page.drawText('.', { x: MARGIN, y: base, size, font, opacity: 0 });
    page.pushOperators(PDFOperator.of('EMC'));
  }

  async function writeLines(lines) {
    for (const line of lines) {
      roomFor(line.height);
      if (line.writingRule) {
        const y = cursor - line.height + 2;
        page.drawLine({
          start: { x: MARGIN, y },
          end: { x: PAGE_WIDTH - MARGIN, y },
          thickness: 0.5,
          color: WRITING_RULE,
        });
      } else if (line.text) {
        const y = cursor - line.size;
        if (hasFontGlyphs(line.text, line.font)) {
          page.drawText(line.text, { x: MARGIN, y, size: line.size, font: line.font, color: line.color });
        } else {
          await paintUnicode(line, y);
        }
        if (line.url) addLink(doc, page, line.url, MARGIN, y - 2, line.width, line.size + 3);
      }
      cursor -= line.height;
    }
  }

  function heightOf(lines) {
    return lines.reduce((total, line) => total + line.height, 0);
  }

  function itemLines({ prompt, answer, answerLines }) {
    const promptLines = makeLines(prompt, { font: bold });
    if (Number.isInteger(answerLines) && answerLines >= 0) {
      return {
        prompt: promptLines,
        answer: Array.from({ length: answerLines }, () => ({ writingRule: true, height: WRITING_LINE_HEIGHT })),
      };
    }
    const written = textFrom(answer).trim();
    return {
      prompt: promptLines,
      answer: makeLines(written ? answer : 'No response yet.', { color: written ? INK : MUTED }),
    };
  }

  function openingOf(item) {
    return heightOf(item.prompt) + heightOf(item.answer.slice(0, 2));
  }

  function fittingHeight(all, start) {
    return all <= CONTENT_HEIGHT ? all : Math.min(start, CONTENT_HEIGHT);
  }

  const qrBytes = await (await loadSeminarQr()).arrayBuffer();
  const qr = await doc.embedPng(qrBytes);
  newPage();
  const qrLeft = PAGE_WIDTH - MARGIN - QR_SIZE + 1;
  const qrBottom = cursor - QR_SIZE - 1;
  page.drawImage(qr, { x: qrLeft, y: qrBottom, width: QR_SIZE, height: QR_SIZE });
  addLink(doc, page, seminarSchoolsUrl, qrLeft, qrBottom, QR_SIZE, QR_SIZE);
  const titleFont = 26;
  const titleWidth = qrLeft - MARGIN - 16;
  const titleLines = wrapText(title, titleWidth, (value) => measure(value, bold, titleFont));
  await writeLines(titleLines.flatMap((line) => makeLines(line, { font: bold, size: titleFont })));
  cursor -= 4;
  await writeLines(makeLines(seminarSchoolsUrl, { size: 10, color: LINK, url: seminarSchoolsUrl }));
  cursor = Math.min(cursor - 8, qrBottom - 8);
  page.drawLine({ start: { x: MARGIN, y: cursor }, end: { x: PAGE_WIDTH - MARGIN, y: cursor }, thickness: 0.8, color: RULE });
  cursor -= 16;

  for (const section of sections) {
    const heading = section.title ? makeLines(section.title, { font: bold, size: 13 }) : [];
    const items = (section.items ?? []).map(itemLines);
    const still = section.image ? await loadStill(doc, section.image) : null;
    const imageScale = still ? Math.min(TEXT_WIDTH / still.width, 210 / still.height) : 0;
    const imageHeight = still ? still.height * imageScale : 0;
    const captionText = still ? section.image.caption || section.image.alt : section.image?.alt;
    const caption = captionText
      ? makeLines(captionText, { size: 9.5, color: MUTED })
      : [];
    const headerHeight = heightOf(heading) + (heading.length ? 6 : 0)
      + imageHeight + (still ? 5 : 0) + heightOf(caption) + (caption.length ? 8 : 0);
    if (items.length) {
      const first = items[0];
      roomFor(fittingHeight(headerHeight + heightOf(first.prompt) + heightOf(first.answer), headerHeight + openingOf(first)));
    } else {
      roomFor(headerHeight);
    }
    await writeLines(heading);
    if (heading.length) cursor -= 6;
    if (still) {
      page.drawImage(still, {
        x: MARGIN,
        y: cursor - imageHeight,
        width: still.width * imageScale,
        height: imageHeight,
      });
      cursor -= imageHeight + 5;
    }
    await writeLines(caption);
    if (caption.length) cursor -= 8;

    for (const item of items) {
      const total = heightOf(item.prompt) + heightOf(item.answer);
      roomFor(fittingHeight(total, openingOf(item)));
      await writeLines(item.prompt);
      await writeLines(item.answer);
      cursor -= 10;
    }

    for (const link of section.links ?? []) {
      const url = linkDestination(link.url);
      if (!url) continue;
      const lines = makeLines(`${link.label}\n${url}`, { size: 9.5, color: LINK, url });
      roomFor(heightOf(lines));
      await writeLines(lines);
      cursor -= 6;
    }
    cursor -= 8;
  }

  const pages = doc.getPages();
  pages.forEach((sheet, index) => {
    const number = `${index + 1} / ${pages.length}`;
    sheet.drawText(number, {
      x: PAGE_WIDTH - MARGIN - regular.widthOfTextAtSize(number, 9),
      y: 26,
      size: 9,
      font: regular,
      color: MUTED,
    });
  });

  return new Blob([await doc.save()], { type: 'application/pdf' });
}
