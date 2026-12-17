// Student notebook. Only the authenticated owner can open or update it.
import { createHash, randomUUID } from 'node:crypto'
import { getUser } from '@netlify/identity'
import { getStore } from '@netlify/blobs'

export const config = { path: '/api/bb-account' }

function reply(status, data) {
  return Response.json(data, { status, headers: {
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer'
  } })
}
const conflict = () => reply(409, { error: 'Your notebook changed. Keep a copy of your work and reopen your notebook.' })
const isRecord = x => !!x && typeof x === 'object' && !Array.isArray(x)
class InputError extends Error {}
function plain(value, limit, required = false) {
  if (value == null && !required) return ''
  if (typeof value !== 'string' || value.length > limit || /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/u.test(value)) {
    throw new InputError('Check that each field contains text within its length limit.')
  }
  if (required && !/\P{White_Space}/u.test(value.replace(/[\p{Cf}\p{Cc}]/gu, ''))) {
    throw new InputError('Fill in the required fields before saving.')
  }
  return value.trim()
}

// Only assignment IDs in the public learning collection can be saved.
const taskIDs = new Set()
function addSeries(prefix, width, count, suffix = '', skips = []) {
  for (let i = 1; i <= count; i++) {
    if (!skips.includes(i)) taskIDs.add(prefix + String(i).padStart(width, '0') + suffix)
  }
}
addSeries('ss-lab-cl-', 3, 450)
addSeries('art-', 4, 1050)
addSeries('bb-scene-', 2, 28)
addSeries('bb-read-a', 2, 23)
for (const kind of ['-practice', '-adventure']) {
  addSeries('ss-', 3, 292, kind, [16, 23, 87, 159])
  addSeries('ss-cgc1w-', 3, 78, kind)
}
for (const id of ['002','213','225','292','cgc1w-063','cgc1w-077']) taskIDs.add('ss-' + id + '-inquiry')
for (const subject of 'ma en es ge sc hi ms ph la so ec ci ar co mu de'.split(' ')) addSeries('bb-study-' + subject + '-', 2, 12)
for (const code of 'harlem writing portfolio resource grammar return novel studio narrator crossing claim pairs maps orders debrief spoken'.split(' ')) taskIDs.add('bb-study-' + code)
for (const id of 'shop copy faith creation shelley'.split(' ')) taskIDs.add('novel-' + id)
taskIDs.add('bb-reflection-30')

function saveCharacter(book, input) {
  const h = input.hero
  if (!isRecord(h) || !['studio','kids','teen'].includes(h.edition)) throw new InputError('Choose a character edition.')
  const index = book.heroes.findIndex(item => item.id === input.id)
  if (input.id != null && input.id !== '' && index < 0) throw new InputError('Choose a character from your own notebook.')
  const items = h.items ?? []
  if (!Array.isArray(items) || items.length > 6) throw new InputError('Choose up to six items.')
  const hero = {
    id: index < 0 ? randomUUID() : book.heroes[index].id,
    edition: h.edition, name: plain(h.name, 80, true),
    role: plain(h.role, 160), purpose: plain(h.purpose, 512),
    moves: plain(h.moves, 1024), limits: plain(h.limits, 512),
    signature: plain(h.signature, 350), portrait: '',
    items: items.map(x => plain(x, 100)).filter(Boolean)
  }
  if (index < 0) book.heroes.push(hero)
  else book.heroes[index] = hero
}
function savePage(book, input, canOpenStrong) {
  const hero = book.heroes.find(h => h.id === input.hero)
  if (!hero) throw new InputError('Select one of your characters.')
  const task = input.task
  if (!taskIDs.has(task)) throw new InputError('Choose an activity from the collection.')
  if (/^ss-(239|261|262|269|270|271|272|273)-/.test(task) &&
      !(canOpenStrong && hero.edition === 'teen')) {
    throw new InputError('Use the everyday language activity for this edition.')
  }
  const response = plain(input.response, 12064, true)
  const body = response.replace(/^\[Grade (?:[1-9]|1[0-2])(?: \| [^\[\]@\p{Cc}\p{Cf}]{1,48})?\]\s*/u, '')
  plain(body, 12000, true)
  const row = { id: task, task, hero: hero.id, at: new Date().toISOString(),
    response, campaign: plain(input.campaign, 160) }
  if (task === 'bb-study-resource') {
    row.sourceId = plain(input.sourceId, 64)
    row.sourceStep = plain(input.sourceStep, 4000)
  }
  const index = book.entries.findIndex(e => e.task === task)
  if (index < 0) book.entries.push(row)
  else book.entries[index] = row
}

export default async function notebook(request, context) {
  if (request.method !== 'POST') return reply(405, { error: 'Use POST.' })
  const headers = request.headers
  if (headers.get('origin') !== new URL(request.url).origin ||
      headers.get('x-bb-client') !== 'account-v1' ||
      headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return reply(403, { error: 'Open your notebook from the account page.' })
  }
  try {
    const user = await getUser()
    if (!user?.id) return reply(401, { error: 'Sign in to open your notebook.' })
    const roles = new Set(user.roles || [])
    const adult = roles.has('bb-adult') || roles.has('bb-guide')
    const student = roles.has('bb-guardian-approved')
    if (adult === student) return reply(403, { code: 'unapproved', error: 'This account needs school approval. You can still work as a guest.' })
    if (Number(headers.get('content-length')) > 130000) return reply(413, { error: 'Shorten this entry.' })
    const raw = await request.text()
    if (Buffer.byteLength(raw) > 130000) return reply(413, { error: 'Shorten this entry.' })
    let input
    try { input = JSON.parse(raw) } catch { throw new InputError('Check the notebook entry.') }
    if (!isRecord(input) || !['load','hero','submit'].includes(input.action)) throw new InputError('Unknown notebook action.')
    const who = createHash('sha256').update('ss-student-notebook-v1\0' + user.id).digest('hex')
    if (input.action !== 'load' && input.actor !== who) return conflict()
    const live = (context?.deploy?.context || process.env.CONTEXT) === 'production'
    const name = live ? 'student-notebook-v1' : 'notebook-test-' + String(context?.deploy?.id || 'local').replace(/[^A-Za-z0-9-]/g,'').slice(0,48)
    const store = getStore({ name, consistency: 'strong' })
    const saved = await store.getWithMetadata(who, { type: 'json' })
    if (saved && (!saved.etag || !Number.isSafeInteger(saved.data?.version) ||
        !Array.isArray(saved.data?.heroes) || !Array.isArray(saved.data?.entries))) throw new Error('Unavailable notebook')
    const book = saved?.data ?? { version: 0, heroes: [], entries: [] }
    if (input.action !== 'load') {
      if (input.version !== book.version) return conflict()
      if (input.action === 'hero') saveCharacter(book, input)
      else savePage(book, input, adult)
      book.version++
      const json = JSON.stringify(book)
      // Stay inside the single-response limit. Never truncate the notebook.
      if (Buffer.byteLength(json) > 4 * 1024 * 1024) return reply(413, { error: 'This notebook is full. Keep the new work on your device.' })
      const receipt = await store.set(who, json, saved ? { onlyIfMatch: saved.etag } : { onlyIfNew: true })
      if (!receipt.modified) return conflict()
      if (!receipt.etag) throw new Error('Missing save receipt')
    }
    return reply(200, { who, canOpenStrong: adult, version: book.version, heroes: book.heroes, entries: book.entries })
  } catch (error) {
    if (error instanceof InputError) return reply(400, { error: error.message })
    return reply(503, { error: 'Could not verify the notebook. Keep your work and refresh before retrying.' })
  }
}
