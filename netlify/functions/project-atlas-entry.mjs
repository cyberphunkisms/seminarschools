const headers = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow',
};

export const config = { path: ['/atlas', '/atlas/'] };

export default function redirectToAtlas(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } });
  }

  const configured = process.env.PROJECT_ATLAS_SIGN_IN_URL?.trim();
  const target = configured && URL.canParse(configured) ? new URL(configured) : null;
  if (!target || target.protocol !== 'https:' || !target.hostname.endsWith('.chatgpt.site') ||
      target.username || target.password || target.port || target.pathname !== '/' || target.search || target.hash) {
    return new Response(null, { status: 503, headers });
  }

  return new Response(null, { status: 302, headers: { ...headers, Location: target.href } });
}
