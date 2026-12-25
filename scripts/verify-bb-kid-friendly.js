#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const failures = [];
const must = (label, ok) => { if(!ok) failures.push(label); };

const bb = read('polymyth/bookwormburrows/index.html');
must('BB operation file has kid-friendly reader notice', bb.includes('Kid-friendly reader is on.'));
must('BB operation file renders student title function', bb.includes('function studentTitleFor(entry)'));
must('BB operation file keeps original notes inside details', bb.includes('full teacher / archive note kept'));
must('BB operation file uses fresh storage key so old localStorage does not hide new copy', bb.includes("bb:entries:kid-friendly-v1"));
const seedMatch = bb.match(/const SEED = \[([\s\S]*?)\];\n\nlet entries/);
let seedCount = 0;
if(seedMatch){
  const vm = require('vm');
  seedCount = vm.runInNewContext('const SEED = [' + seedMatch[1] + ']; SEED.length;', {});
}
must('BB operation file keeps all 272 seed entries', seedCount === 272);

const txt = read('polymyth/bookwormburrows.txt');
must('Plain text mirror includes student-friendly versions', txt.includes('STUDENT-FRIENDLY VERSION:'));
must('Plain text mirror keeps original teacher/archive versions', txt.includes('ORIGINAL TEACHER / ARCHIVE VERSION:'));
must('Plain text mirror still has 272 entries', /TOTAL ENTRIES:\s+272/.test(txt));

const bbIndex = read('bb/index.html');
must('BB landing says enter the burrow', bbIndex.includes('step into a story with your group') && bbIndex.includes('Create a character online'));
must('BB landing explains the Dimensional Master path', bbIndex.includes('Give the wormcards to the Dimensional Master'));
must('BB landing removes old smash wording', !bbIndex.includes('Smash the figures'));

const why = read('bb/why/index.html');
must('Why page has student version', why.includes('Player version</h2>'));
must('Why page keeps full research essay in details', why.includes('Full education research essay'));

const whyZh = read('bb/why/zh/index.html');
must('Chinese why page has student version', whyZh.includes('学生版</h2>'));
must('Chinese why page keeps full essay details', whyZh.includes('教师和成人完整论文'));

const about = read('bookwormcard/about/index.html');
must('Bookwormcard about uses text-world wording', about.includes('text-world'));
must('Bookwormcard about names Dimensional Master and teacher workflow', about.includes('Dimensional Master') && about.includes('teacher manual workflow'));
must('Bookwormcard about routes the AI-assisted workflow through BB manual', about.includes('AI-assisted BB is the priority workflow') && about.includes('/polymyth/bookwormburrows.txt') && !about.includes('copy bootstrap') && !about.includes('setupnpcs') && !about.includes('improvnpcs'));

const glossary = read('bookwormcard/glossary/index.html');
must('Glossary uses character engine wording', glossary.includes('character engine'));
must('Glossary uses simple symbol explanation', glossary.includes('A faint version means the trait is starting to appear.'));

const print = read('bookwormcard/print/index.html');
must('Print card offers a review and printable PDF', print.includes('Review your card') && print.includes('Download the fillable PDF'));
const creator = read('bookwormcard/creation-content.json');
must('Current card has plain questions and a traditional D&D route', creator.includes('Make a D&D character') && creator.includes('What can they do in a scene?'));
must('Current PDF is present', fs.readFileSync(path.join(ROOT,'bookwormcard/pdf/bookwormcard.pdf')).subarray(0,5).toString()==='%PDF-');

if(failures.length){
  console.error('BB kid-friendly verification failed:');
  for(const f of failures) console.error('- ' + f);
  process.exit(1);
}
console.log('BB kid-friendly verification passed: student-facing copy, preserved archive notes, plain-text mirror, landing page, why pages, about/glossary/print copy.');
