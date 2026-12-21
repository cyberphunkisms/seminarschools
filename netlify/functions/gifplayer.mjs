// Public, read-only media frame. No account data, inputs, redirects or external scripts.
export const config = {path: "/gif/jimcathy/player"};
const html = "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>So you’re saying… | Silent parody</title><link rel=\"stylesheet\" href=\"/gif/player.css\"><link rel=\"stylesheet\" href=\"/gif/embed.css\"></head><body><div data-player data-gif=\"/gif/jimcathy.gif\">\n<video muted loop playsinline controls width=\"440\" height=\"358\" preload=\"metadata\" aria-label=\"Jim Carrey’s hopeful grin cuts to Cathy Newman looking increasingly sceptical. He starts laughing. She blinks.\" poster=\"/gif/jimcathy.jpg\" src=\"/gif/jimcathy.mp4\"><a href=\"/gif/jimcathy.gif\">Jim Carrey’s hopeful grin cuts to Cathy Newman looking increasingly sceptical. He starts laughing. She blinks.</a></video>\n<img data-still hidden width=\"440\" height=\"358\" alt=\"Jim Carrey’s hopeful grin cuts to Cathy Newman looking increasingly sceptical. He starts laughing. She blinks.\">\n<button type=\"button\" aria-label=\"Play animation\" hidden><span>Play</span></button><progress aria-hidden=\"true\" max=\"1\" value=\"0\"></progress></div><script defer src=\"/gif/player.js\"></script></body></html>";
export default async function player(request) {
  const headers = {
    "Content-Type": "text/html; charset=utf-8",
    "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; media-src 'self'; img-src 'self'; frame-ancestors 'self' https://x.com https://*.x.com https://twitter.com https://*.twitter.com https://*.twimg.com; form-action 'none'; base-uri 'none'",
    "Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex",
    "Cache-Control":"public, max-age=300, must-revalidate",
    "Permissions-Policy":"camera=(), microphone=(), geolocation=(), payment=()"
  };
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null,{status:405,headers:{...headers, Allow:'GET, HEAD'}});
  return new Response(request.method === 'GET' ? html : null, {headers});
}
