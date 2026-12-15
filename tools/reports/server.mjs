import sharp from 'sharp';

export const MAX_BODY = 4_400_000;
const HOUR = 3600000;

async function cleanImage(file) {
  if (!(file instanceof File) || !['image/jpeg', 'image/png'].includes(file.type)) throw new Error('Invalid file');
  const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 40000000, failOn: 'error' });
  const meta = await image.metadata();
  if (!['jpeg', 'png'].includes(meta.format) || meta.pages > 1) throw new Error('Invalid image');
  return image.rotate().resize(2400, 2400, { fit: 'inside', withoutEnlargement: true }).jpeg().toBuffer();
}

async function parseReport(request) {
  const data = await request.formData();
  const place = data.get('place');
  const description = data.get('description');
  const credit = data.get('credit') ?? '';
  const screenshots = data.getAll('screenshot');
  const photos = data.getAll('photos');
  const count = Array.from(data.keys()).length;
  if (typeof place !== 'string' || !place.trim() || place.length > 100 ||
      typeof description !== 'string' || !description.trim() || description.length > 2000 ||
      typeof credit !== 'string' || credit.length > 60 || /[\r\n\x00-\x1f]/.test(credit) ||
      data.get('consent') !== 'true' || screenshots.length > 1 || photos.length > 3 ||
      count !== 3 + Number(data.has('credit')) + screenshots.length + photos.length) throw new Error('Invalid report');

  const screenshot = screenshots.length ? await cleanImage(screenshots[0]) : null;
  const images = [];
  for (const photo of photos) images.push(await cleanImage(photo));
  return { credit: credit.trim(), place: place.trim(), description: description.trim(), screenshot, photos: images };
}

function reply(status, data = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

export function createReports({ origin, publish }) {
  // A warm instance can throttle bursts. Distributed limits belong at the edge.
  let attempts = [];
  return async (request, client) => {
    if (request.method !== 'POST') return reply(405);
    if (!origin || !publish) return reply(503);
    if (request.headers.get('origin') !== origin || origin === 'null') return reply(403);
    if (!request.headers.get('content-type')?.startsWith('multipart/form-data;')) return reply(400);
    if (Number(request.headers.get('content-length')) > MAX_BODY) return reply(413);

    const now = Date.now();
    attempts = attempts.filter(entry => now - entry.time < HOUR);
    if (attempts.length >= 100 || attempts.filter(entry => entry.client === client).length >= 10) return reply(429);
    attempts.push({ client, time: now });

    let report;
    try {
      report = await parseReport(request);
    } catch {
      return reply(400);
    }
    try {
      return reply(200, { url: await publish(report) });
    } catch {
      return reply(502);
    }
  };
}
