import {
  AlignmentType,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  TextRun,
} from './vendor/docx-9.6.1.mjs';
import { loadSeminarQr, seminarSchoolsUrl } from '../assets/export-brand.js';

function answerParagraph(answer) {
  const lines = (answer ?? '').replace(/\r\n?/g, '\n').split('\n');
  return new Paragraph({
    children: lines.map((text, index) => new TextRun({ text, break: index ? 1 : 0 })),
    spacing: { after: 210 },
  });
}

async function loadStill(url) {
  try {
    const source = await fetch(url);
    if (!source.ok) return null;

    const data = new Uint8Array(await source.arrayBuffer());
    const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];
    return pngSignature.every((byte, index) => data[index] === byte) ? data : null;
  } catch {
    return null;
  }
}

async function stillParagraphs(image) {
  const data = await loadStill(image.src);
  const caption = image.caption && new Paragraph({
    alignment: AlignmentType.CENTER,
    keepNext: !data && Boolean(image.alt),
    spacing: { after: 210 },
    children: [new TextRun({ text: image.caption, size: 20, color: '3C3C3C' })],
  });
  if (!data) {
    return [caption, image.alt && answerParagraph(image.alt)].filter(Boolean);
  }

  const scale = Math.min(1, 480 / image.width, 280 / image.height);
  const picture = new Paragraph({
    alignment: AlignmentType.CENTER,
    keepNext: Boolean(image.caption),
    keepLines: true,
    children: [new ImageRun({
      type: 'png',
      data,
      transformation: {
        width: Math.round(image.width * scale),
        height: Math.round(image.height * scale),
      },
      altText: { name: 'Film still', description: image.alt },
    })],
  });

  return caption ? [picture, caption] : [picture];
}

function linkParagraph({ label, url }) {
  return new Paragraph({
    keepLines: true,
    children: [
      new TextRun({ text: label, size: 20 }),
      new ExternalHyperlink({
        link: url,
        children: [new TextRun({ text: url, break: 1, size: 20, style: 'Hyperlink' })],
      }),
    ],
  });
}

export async function createWord({ title, sections }) {
  const paragraphs = [new Paragraph({ text: title, heading: HeadingLevel.TITLE })];

  for (const section of sections) {
    if (section.title) {
      paragraphs.push(new Paragraph({ text: section.title, heading: HeadingLevel.HEADING_1 }));
    }
    if (section.image) paragraphs.push(...await stillParagraphs(section.image));
    for (const link of section.links ?? []) paragraphs.push(linkParagraph(link));
    for (const { prompt, answer } of section.items ?? []) {
      paragraphs.push(new Paragraph({
        children: [new TextRun({ text: prompt, bold: true })],
        keepNext: true,
        keepLines: true,
        spacing: { before: 90, after: 70 },
      }), answerParagraph(answer));
    }
  }

  const qr = new Uint8Array(await (await loadSeminarQr()).arrayBuffer());
  paragraphs.push(new Paragraph({
    keepNext: true,
    children: [new ImageRun({
      type: 'png',
      data: qr,
      transformation: { width: 192, height: 192 },
      altText: { name: 'Seminar Schools', description: `QR code for ${seminarSchoolsUrl}` },
    })],
  }), linkParagraph({ label: 'Seminar Schools', url: seminarSchoolsUrl }));

  const document = new Document({
    title,
    creator: '',
    styles: {
      default: {
        document: {
          run: { font: 'Calibri', size: 22, color: '000000' },
          paragraph: { widowControl: true, spacing: { line: 276, after: 100 } },
        },
        title: {
          run: { font: 'Calibri', size: 40, bold: true, color: '000000' },
          paragraph: { keepNext: true, spacing: { after: 240 } },
        },
        heading1: {
          run: { font: 'Calibri', size: 27, bold: true, color: '000000' },
          paragraph: { keepNext: true, spacing: { before: 240, after: 90 } },
        },
      },
    },
    sections: [{
      properties: { page: {
        size: { width: 12240, height: 15840 },
        margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 },
      } },
      children: paragraphs,
    }],
  });

  return Packer.toBlob(document);
}
