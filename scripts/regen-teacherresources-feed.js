#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE = 'https://seminarschools.com';
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'teacherresources', 'resources-data.json'), 'utf8'));

function xml(value) {
  return String(value || '').replace(/[<>&'"]/g, character => ({
    '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;'
  })[character]);
}

function slug(value) {
  const core = String(value || 'resource').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 76);
  return core || 'resource';
}

function route(group, category, entry) {
  if (!entry.route_key) throw new Error(`Missing route_key for ${entry.id || entry.title}`);
  return `/teacherresources/${slug(group.id)}/${slug(category.id)}/${slug(entry.route_title || entry.title)}-${entry.route_key}/`;
}

// No exact editorial update time is recorded for this catalogue.
// Omit optional lastBuildDate rather than inventing a time of day.

const records = [];
for (const group of data.groups || []) {
  for (const category of group.categories || []) {
    for (const entry of category.entries || []) records.push({ group, category, entry });
  }
}

const items = records.map(({ group, category, entry }) => {
  const localUrl = SITE + route(group, category, entry);
  const details = [
    category.title,
    entry.author,
    entry.grade && entry.grade !== 'all' ? `Grades ${entry.grade}` : 'Grade range not recorded',
    entry.host
  ].filter(Boolean).join(' · ');
  return `<item>
<title>${xml(entry.title)}</title>
<link>${xml(localUrl)}</link>
<guid isPermaLink="true">${xml(localUrl)}</guid>
<description>${xml(details)}</description>
<category>${xml(group.title)}</category>
</item>`;
}).join('\n');

const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>Seminar Schools Teacher Resources</title>
<link>${SITE}/teacherresources/</link>
<description>${records.length} catalogued classroom resources.</description>
<language>en-ca</language>
<atom:link href="${SITE}/teacherresources/feed.xml" rel="self" type="application/rss+xml"/>
${items}
</channel>
</rss>
`;

const output=path.join(ROOT,'teacherresources','feed.xml');
if(!fs.existsSync(output)||fs.readFileSync(output,'utf8')!==feed){
  const prior=fs.existsSync(output)?fs.statSync(output).mtimeMs:0;
  fs.writeFileSync(output,feed);
  if(prior>Date.now()+60000)fs.utimesSync(output,new Date(prior+2000),new Date(prior+2000));
}
console.log(`Teacher Resources feed regenerated: ${records.length} items.`);
