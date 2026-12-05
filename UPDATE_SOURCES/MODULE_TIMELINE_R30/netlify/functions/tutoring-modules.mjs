import { createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';

export const config = { path: ['/modules', '/modules/*', '/moduletimeline', '/moduletimeline/*'] };

const moduleRoot = '/modules';
const timelineRoot = '/moduletimeline';
const classCookie = 'seminar_modules_session';
const teacherCookie = 'seminar_modules_teacher_session';
const sessionDuration = 8 * 60 * 60;
const filePath = /^[A-Za-z0-9_][A-Za-z0-9_.-]*(?:\/[A-Za-z0-9_][A-Za-z0-9_.-]*)*$/;
const teacherGuidePath = /(?:^|\/)teacher\.(?:html|pdf)(?:\/|$)/;
const aliasName = /^[a-z][a-z0-9-]*\/[a-z0-9]+(?:-[a-z0-9]+)*$/;
const aliasTarget = /^(?:[1-9]\d*|projects\/[a-z0-9]+(?:-[a-z0-9]+)*)$/;
const aliasFiles = new Set(['lesson.pdf', 'worksheet.pdf', 'teacher.html', 'teacher.pdf']);
const headers = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
};
const contentTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json'],
  ['.txt', 'text/plain; charset=utf-8'],
  ['.png', 'image/png'],
  ['.svg', 'image/svg+xml'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.pdf', 'application/pdf'],
]);
let bundle;

function plain(request, status, message, extraHeaders) {
  return new Response(request.method === 'HEAD' ? null : message, {
    status,
    headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8', ...extraHeaders },
  });
}

function gate(request, teacherGuide, incorrect = false) {
  const title = teacherGuide ? 'Teacher guide' : 'Tutoring modules';
  const label = teacherGuide ? 'Teacher password' : 'Class password';
  const open = teacherGuide ? 'Open teacher guide' : 'Open modules';
  const alert = incorrect ? '<p role="alert">That password did not match. Try again.</p>' : '';
  const page = `<!doctype html>
<html lang="en">
<head>
  <script src="/js/theme-init.js?v=20260723-steady"></script>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} | Seminar Schools</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; background: #f7f7f3; color: #203b31; font: 1rem/1.5 system-ui, sans-serif; }
    main { width: min(100% - 2rem, 32rem); margin: clamp(3rem, 12vh, 8rem) auto 0; }
    h1 { margin: 0 0 1.5rem; font-size: clamp(1.65rem, 5vw, 2.4rem); }
    form { display: grid; gap: .65rem; }
    input, button { padding: .72rem .85rem; border: 1px solid; border-radius: .25rem; font: inherit; }
    button { justify-self: start; background: #203b31; color: #fff; border-color: #203b31; cursor: pointer; }
    [role="alert"] { margin: 0; color: #812f22; }
  </style>
  <link rel="stylesheet" href="/css/alive.css?v=sha256-89805d143332">
  <link rel="stylesheet" href="/css/site-wide-type-zoom.css?v=20260814-reader-word-integrity" data-site-wide-type-zoom="20260814-reader-word-integrity">
  <link rel="stylesheet" href="/css/calm-ux.css?v=20260723-steady">
</head>
<body data-route-type="service-form" data-geometry="indra-web" data-indra-intensity="0.070" data-indra-fade-source="page" data-geometry-role="relation return" data-geometry-key="/modules/access/" data-geometry-seed="a90331515756e3f6" data-geometry-register="standard" data-geometry-profile="dual-field" data-geometry-motion-preset="flow" data-front-facing="general-audience">
  <main>
    <h1>${title}</h1>
    <form method="post">
      <label for="password">${label}</label>
      <input id="password" name="password" type="password" autocomplete="current-password" required>
      ${alert}
      <button type="submit">${open}</button>
    </form>
    ${teacherGuide ? '<p><a href="/modules/">Back to modules</a></p>' : ''}
  </main>
  <script src="/js/mandala.js?v=sha256-89805d143332" defer></script>
  <script src="/js/indra.js?v=sha256-89805d143332" defer></script>
</body>
</html>`;

  return new Response(request.method === 'HEAD' ? null : page, {
    status: 401,
    headers: {
      ...headers,
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    },
  });
}

function signature(key, value) {
  return createHmac('sha256', key).update(value).digest();
}

function exactPasswordMatches(supplied, expected) {
  return timingSafeEqual(
    createHash('sha256').update(supplied).digest(),
    createHash('sha256').update(expected).digest(),
  );
}

function classPasswordMatches(password, prefix) {
  return exactPasswordMatches(password.slice(0, prefix.length), prefix) &&
    /^[0-9]+$/.test(password.slice(prefix.length));
}

function validSession(request, cookieName, signingKey, now) {
  const cookie = request.headers.get('Cookie')?.split(';')
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(`${cookieName}=`));
  const value = cookie?.slice(cookieName.length + 1) ?? '';
  const match = /^(\d{1,12})\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})$/.exec(value);
  if (!match) return false;
  const [, expires, nonce, signed] = match;
  if (Number(expires) <= now || Number(expires) > now + sessionDuration) return false;
  return timingSafeEqual(signature(signingKey, `${expires}.${nonce}`), Buffer.from(signed, 'base64url'));
}

function sessionCookies(cookieName, signingKey, now) {
  const value = `${now + sessionDuration}.${randomBytes(16).toString('base64url')}`;
  const signed = signature(signingKey, value).toString('base64url');
  return [moduleRoot, timelineRoot].map((path) =>
    `${cookieName}=${value}.${signed}; Max-Age=${sessionDuration}; Path=${path}; Secure; HttpOnly; SameSite=Lax`);
}

async function readBundle(key) {
  let encrypted;
  try {
    encrypted = await readFile(new URL('./tutoring-modules.enc', import.meta.url));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    // A bundled function can run from a generated entry point at the bundle root.
    encrypted = await readFile(resolve('netlify/functions/tutoring-modules.enc'));
  }
  if (encrypted.length <= 28) throw new Error('Incomplete tutoring modules bundle');
  const decipher = createDecipheriv('aes-256-gcm', key, encrypted.subarray(0, 12));
  decipher.setAuthTag(encrypted.subarray(12, 28));
  const contents = Buffer.concat([decipher.update(encrypted.subarray(28)), decipher.final()]);
  const { files } = JSON.parse(contents.toString('utf8'));
  const entries = new Map();
  for (const [path, data] of Object.entries(files)) {
    if (!filePath.test(path) || typeof data !== 'string') throw new Error('Invalid tutoring module file');
    entries.set(path, Buffer.from(data, 'base64'));
  }
  if (!entries.has('index.html')) throw new Error('Missing tutoring modules index');
  const aliases = new Map();
  const subjects = new Set();
  const routeDocument = entries.get('timeline/route-map.json');
  if (routeDocument) {
    const routes = JSON.parse(routeDocument.toString('utf8'));
    if (!routes || typeof routes !== 'object' || Array.isArray(routes)) {
      throw new Error('Invalid module route map');
    }
    for (const [name, target] of Object.entries(routes)) {
      if (!aliasName.test(name) || typeof target !== 'string' || !aliasTarget.test(target) ||
          !entries.has(`${target}/index.html`)) {
        throw new Error('Invalid module alias');
      }
      aliases.set(name, target);
      subjects.add(name.split('/')[0]);
    }
    const subjectDocument = entries.get('timeline/subjects.json');
    if (subjectDocument) {
      const values = JSON.parse(subjectDocument.toString('utf8'));
      if (!Array.isArray(values) || values.some((name) => typeof name !== 'string' || !/^[a-z][a-z0-9-]*$/.test(name))) {
        throw new Error('Invalid module subjects');
      }
      for (const name of values) subjects.add(name);
    }
  }
  return { entries, aliases, subjects };
}

function googleDocsSettings(url) {
  const clientId = process.env.MODULES_GOOGLE_DOCS_CLIENT_ID ?? '';
  const approvedOrigin = process.env.MODULES_GOOGLE_DOCS_ORIGIN ?? '';
  if (url.protocol !== 'https:' || url.origin !== approvedOrigin ||
      !/^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(clientId)) return null;
  return { clientId, origin: url.origin };
}

export default async function tutoringModules(request) {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const isTimeline = pathname === timelineRoot || pathname.startsWith(`${timelineRoot}/`);
  const root = isTimeline ? timelineRoot : moduleRoot;
  if (pathname !== root && !pathname.startsWith(`${root}/`)) {
    return plain(request, 404, 'Page not found.');
  }
  if (!['GET', 'HEAD', 'POST'].includes(request.method)) {
    return plain(request, 405, 'Method not allowed.', { Allow: 'GET, HEAD, POST' });
  }
  const relativePath = pathname.slice(root.length + 1);
  const resource = relativePath.replace(/\/$/, '');
  if (relativePath && !filePath.test(resource)) return plain(request, 404, 'Page not found.');
  const teacherGuide = teacherGuidePath.test(resource);

  const encodedKey = process.env.MODULES_KEY ?? '';
  const prefix = process.env.MODULES_PASSWORD_PREFIX;
  if (!/^[A-Za-z0-9_-]{43}$/.test(encodedKey) || !prefix) {
    return plain(request, 503, 'Tutoring modules are currently unavailable.');
  }
  const key = Buffer.from(encodedKey, 'base64url');
  const classSigningKey = signature(key, `seminar-schools:modules:session\0${prefix}`);
  const teacherPassword = process.env.MODULES_TEACHER_PASSWORD ?? '';
  const teacherConfigured = teacherPassword.trim() && !classPasswordMatches(teacherPassword, prefix);
  const teacherSigningKey = teacherConfigured
    ? signature(key, `seminar-schools:modules:teacher-session\0${teacherPassword}`)
    : null;
  if (teacherGuide && !teacherSigningKey) {
    return plain(request, 503, 'The teacher guide is currently unavailable.');
  }
  const now = Math.floor(Date.now() / 1000);
  let newSession;

  if (request.method === 'POST') {
    const contentType = request.headers.get('Content-Type')?.split(';')[0];
    if (contentType !== 'application/x-www-form-urlencoded') return gate(request, teacherGuide, true);
    const body = await request.text();
    if (body.length > 2048) return gate(request, teacherGuide, true);
    const passwords = new URLSearchParams(body).getAll('password');
    if (passwords.length !== 1) return gate(request, teacherGuide, true);
    if (teacherGuide) {
      if (!exactPasswordMatches(passwords[0], teacherPassword)) return gate(request, true, true);
      newSession = sessionCookies(teacherCookie, teacherSigningKey, now);
    } else {
      if (!classPasswordMatches(passwords[0], prefix)) return gate(request, false, true);
      newSession = sessionCookies(classCookie, classSigningKey, now);
    }
  } else {
    const teacherSession = teacherSigningKey && validSession(request, teacherCookie, teacherSigningKey, now);
    if (!teacherSession && (teacherGuide || !validSession(request, classCookie, classSigningKey, now))) {
      return gate(request, teacherGuide);
    }
  }

  let files, aliases, subjects;
  try {
    if (bundle?.encodedKey !== encodedKey) bundle = { encodedKey, files: readBundle(key) };
    ({ entries: files, aliases, subjects } = await bundle.files);
  } catch {
    return plain(request, 503, 'Tutoring modules are currently unavailable.');
  }

  const [subject, slug, filename, ...nested] = resource.split('/');
  const alias = isTimeline ? null : aliases.get(`${subject}/${slug}`);
  const subjectIndex = !isTimeline && !slug && subjects.has(subject);
  if (alias && (nested.length || (filename && !aliasFiles.has(filename)))) {
    return plain(request, 404, 'Page not found.');
  }
  const actualResource = isTimeline ? `timeline${resource ? `/${resource}` : ''}` : resource;
  const actualPath = isTimeline ? `timeline/${relativePath}` : relativePath;
  const indexPath = actualResource ? `${actualResource}/index.html` : 'index.html';
  const isDirectory = !alias && files.has(indexPath);
  const addSlash = isDirectory && !pathname.endsWith('/');
  if (subjectIndex || newSession || addSlash) {
    const location = subjectIndex ? `${timelineRoot}/?view=links&subject=${subject}` :
      `${pathname}${addSlash ? '/' : ''}${url.search}`;
    const result = plain(request, 303, null, { Location: location });
    for (const cookie of newSession ?? []) result.headers.append('Set-Cookie', cookie);
    return result;
  }

  const docsSettings = googleDocsSettings(url);
  if (!isTimeline && resource === 'assets/google-docs-config.json') {
    return new Response(request.method === 'HEAD' ? null : JSON.stringify(docsSettings ?? {}), {
      headers: { ...headers, 'Content-Type': contentTypes.get('.json') },
    });
  }

  const path = alias ? `${alias}/${filename || 'index.html'}` : isDirectory ? indexPath : actualPath;
  let content = files.get(path);
  if (!content) return plain(request, 404, 'Page not found.');
  if (alias && extname(path) === '.html') {
    const scopedPage = pathname;
    content = content.toString('utf8')
      .replace(/<head(?:\s[^>]*)?>/i, (head) => `${head}<base href="${moduleRoot}/${alias}/">`)
      .replace(/\bhref=(['"])(#[^'"]*)\1/gi, (_, quote, fragment) => `href=${quote}${scopedPage}${fragment}${quote}`);
  }
  return new Response(request.method === 'HEAD' ? null : content, {
    headers: {
      ...headers,
      'Content-Type': contentTypes.get(extname(path)) ?? 'application/octet-stream',
      ...(docsSettings && /^[1-9]\d*\/index\.html$/.test(path) && {
        'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
      }),
    },
  });
}
