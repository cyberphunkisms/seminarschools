import { createHash } from 'node:crypto';
import catalog from '../../data/page-epigraphs.json' with { type: 'json' };
import geometry from '../../data/geometry-route-contracts.json' with { type: 'json' };

const registeredStars = new Set([...geometry.coverage.star_page_routes, ...catalog.extraStar]);
const stylesheet = '<link rel="stylesheet" href="/css/page-epigraph.css" data-page-epigraph-style>';
const start = '<!-- page-epigraph:start -->';
const end = '<!-- page-epigraph:end -->';

function escapeMarkup(value) {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

export function epigraphPageKind(page, html) {
  const body = html.match(/<body\b[^>]*>/i)?.[0] ?? '';
  if (registeredStars.has(page) || catalog.starSubtrees.some(prefix => page.startsWith(prefix)) ||
      /data-(?:star-file-page|shared-geometry-exempt)=["'](?:true|star-file)["']/i.test(body)) return 'star';
  if (page === geometry.coverage.non_page_exception) return 'verification';
  if (!body || !/<\/body\s*>/i.test(html)) return 'fragment';
  if (/data-route-type=["'][^"']*\b(?:redirect|alias)["']/i.test(body) ||
      /<meta\b[^>]*\bhttp-equiv\s*=\s*["']?refresh\b/i.test(html.slice(0, html.indexOf(body)))) return 'redirect';
  return 'page';
}

function familyFor(page, html) {
  const title = html.match(/<title\b[^>]*>([^<]*)<\/title>/i)?.[1] ?? '';
  const topic = (page + ' ' + title).toLowerCase().replace(/[-_/]/g, ' ');
  if (/^(?:polymythseminars|polymythcal)\//.test(page)) return 'calendar';
  if (/^(?:grammarlogic)\//.test(page)) return 'grammar';
  if (/\b(?:film|scene|cinema|kurosawa|mad men|rome|television|shot|directing|documentary)\b/.test(topic)) return 'film';
  if (/polymythpersonalitytest|self portrait|personality|identity/.test(topic)) return 'self';
  if (/\b(?:history|war|power|law|social studies|politics|revolution|colonial|rights|economic)\b/.test(topic)) return 'history';
  if (/\b(?:writing\w*|essay|sentence|rhetoric|poetry|revision|draft)\b/.test(topic)) return 'writing';
  if (/^(?:bb|bbinvite|bookwormcard|campaigns|games|dominusmundi|Archipelagos)\//.test(page)) return 'play';
  if (/^(?:leizu|teacherresources|modules)\//.test(page)) return 'teaching';
  if (/\b(?:seminar|philosophy|debate|argument|research|evidence|ethic\w*|critical)\b/.test(topic)) return 'inquiry';
  if (/^(?:polymythlib|florilegium|marginalia)\//.test(page)) return 'reading';
  if (/\b(?:archive|catalogue|catalog|index|library|collection|notes)\b/.test(topic)) return 'archive';
  return 'project';
}

export function selectPageEpigraph(page, html) {
  const selected = catalog.pages[page];
  const pool = catalog.families[familyFor(page, html)];
  const offset = createHash('sha256').update(page).digest().readUInt32BE(0) % pool.length;
  return selected ?? pool[offset];
}

export function withPageEpigraph(html, page) {
  if (epigraphPageKind(page, html) !== 'page') return html;
  const id = selectPageEpigraph(page, html);
  const quote = catalog.quotes[id];
  const encode = escapeMarkup;
  const markup = [
    start,
    '<figure class="page-epigraph" lang="en" data-page-epigraph="' + id + '">',
    '  <blockquote cite="' + encode(quote.url) + '">“' + encode(quote.text) + '”</blockquote>',
    '  <figcaption>' + encode(quote.author) + ' · <a href="' + encode(quote.url) + '"><cite>' +
      encode(quote.work) + '</cite>, ' + encode(quote.locator) + '</a></figcaption>',
    '</figure>',
    end,
  ].join('\n');
  const priorStart = html.indexOf(start);
  if (priorStart >= 0) {
    const priorEnd = html.indexOf(end, priorStart);
    if (priorEnd < 0 || html.indexOf(start, priorStart + start.length) >= 0) {
      throw new Error('Malformed page quotation in ' + page);
    }
    html = html.slice(0, priorStart) + html.slice(priorEnd + end.length).replace(/^\n/, '');
  }
  if (!html.includes(stylesheet)) {
    html = html.replace(/<\/head\s*>/i, match => stylesheet + '\n' + match);
  }
  // Viewport applications may place the quotation inside their reading panel.
  const slot = '<!-- page-epigraph-slot -->';
  const slotStart = html.indexOf(slot);
  if (slotStart >= 0) {
    if (html.indexOf(slot, slotStart + slot.length) >= 0) throw new Error('Multiple quotation slots in ' + page);
    const insert = slotStart + slot.length;
    return html.slice(0, insert) + '\n' + markup + html.slice(insert).replace(/^\n?/, '\n');
  }
  // Insert at the last closing body tag because scripts may contain HTML templates.
  const matches = Array.from(html.matchAll(/<\/body\s*>/ig));
  const close = matches.at(-1).index;
  return html.slice(0, close) + markup + '\n' + html.slice(close);
}
