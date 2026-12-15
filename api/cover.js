import { createHash } from 'node:crypto';

const asset = 'https://github.com/user-attachments/assets/bff65d46-45ba-4a10-8323-9bdd96109d1b';
const digest = '1be2aa1dbee6ac67fe79539dccccd83db8091d1357a7f16d0bdb24067f59b3a6';

// GitHub signs the README image URL temporarily. Cache the verified render instead.
async function loadCover() {
  const markdown = await fetch('https://api.github.com/markdown', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'Saveetha-Campus-Tour' },
    body: JSON.stringify({
      text: '![Engineering College](' + asset + ')',
      mode: 'gfm',
      context: 'Visalan-H/saveetha-campus-tour',
    }),
    signal: AbortSignal.timeout(5000),
  });
  if (!markdown.ok) throw new Error('GitHub image lookup failed');
  const url = (await markdown.text()).match(/<img [^>]*src="(https:\/\/private-user-images\.githubusercontent\.com\/[^"]+)"/)?.[1];
  if (!url) throw new Error('Missing cover URL');
  const image = await fetch(url, { signal: AbortSignal.timeout(5000) });
  const bytes = await image.arrayBuffer();
  if (!image.ok || createHash('sha256').update(new Uint8Array(bytes)).digest('hex') !== digest) {
    throw new Error('Unexpected cover image');
  }
  return bytes;
}

let cover;
export default {
  async fetch(request) {
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    try {
      cover ??= loadCover();
      const bytes = await cover;
      return new Response(request.method === 'HEAD' ? null : bytes, {
        headers: {
          'Content-Type': 'image/jpeg',
          'Content-Length': String(bytes.byteLength),
          'Cache-Control': 'public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400',
        },
      });
    } catch {
      cover = undefined;
      return new Response(null, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    }
  },
};
