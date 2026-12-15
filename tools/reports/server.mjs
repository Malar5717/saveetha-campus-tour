import http from 'node:http';
import { pathToFileURL } from 'node:url';
import Busboy from 'busboy';
import sharp from 'sharp';

const MAX_FILE = 10 * 1024 * 1024;
const MAX_BODY = 4 * MAX_FILE + 64 * 1024;
const WINDOW = 60 * 60 * 1000;

function validOrigin(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && url.origin === value && !url.username && !url.password;
  } catch {
    return false;
  }
}

function parseReport(req) {
  return new Promise((resolve, reject) => {
    let parser;
    try {
      parser = Busboy({ headers: req.headers, limits: { files: 4, fileSize: MAX_FILE + 1, fields: 4, fieldSize: 8000, parts: 8 } });
    } catch {
      reject(new Error('Invalid multipart body'));
      return;
    }
    const fields = {};
    const files = [];
    let invalid = false;
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > MAX_BODY) {
        invalid = true;
        req.unpipe(parser);
        parser.destroy(new Error('Body too large'));
        req.resume();
      }
    });
    parser.on('field', (name, value, info) => {
      if (!['place', 'description', 'consent'].includes(name) || name in fields || info.valueTruncated) invalid = true;
      else fields[name] = value;
    });
    parser.on('file', (name, stream, info) => {
      const chunks = [];
      if (!['screenshot', 'photos'].includes(name) || !['image/jpeg', 'image/png'].includes(info.mimeType)) invalid = true;
      stream.on('limit', () => { invalid = true; });
      stream.on('data', chunk => chunks.push(chunk));
      stream.on('error', () => { invalid = true; });
      stream.on('end', () => {
        const bytes = Buffer.concat(chunks);
        if (bytes.length > MAX_FILE) invalid = true;
        files.push({ name, bytes });
      });
    });
    for (const event of ['filesLimit', 'fieldsLimit', 'partsLimit']) parser.on(event, () => { invalid = true; });
    parser.on('error', reject);
    req.on('aborted', () => reject(new Error('Request aborted')));
    parser.on('close', async () => {
      try {
        const screenshots = files.filter(file => file.name === 'screenshot');
        const photos = files.filter(file => file.name === 'photos');
        if (invalid || screenshots.length > 1 || photos.length > 3 || fields.consent !== 'true' ||
          typeof fields.place !== 'string' || !fields.place.trim() || fields.place.length > 100 ||
          typeof fields.description !== 'string' || !fields.description.trim() || fields.description.length > 2000) throw new Error('Invalid report');
        const clean = async file => {
          const image = sharp(file.bytes, { limitInputPixels: 40000000, failOn: 'error' });
          const metadata = await image.metadata();
          if (!['jpeg', 'png'].includes(metadata.format) || metadata.pages > 1) throw new Error('Invalid image');
          return image.rotate().jpeg().toBuffer();
        };
        resolve({ place: fields.place.trim(), description: fields.description.trim(), screenshot: screenshots.length ? await clean(screenshots[0]) : null, photos: await Promise.all(photos.map(clean)) });
      } catch (error) {
        reject(error);
      }
    });
    req.pipe(parser);
  });
}

export function createReportServer({ origin, postReport, now = Date.now }) {
  if (!validOrigin(origin) || typeof postReport !== 'function') throw new Error('A valid REPORTS_ORIGIN and report publisher are required');
  const clients = new Map();
  let global = [];
  return http.createServer(async (req, res) => {
    const reply = (status, message) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      res.end(JSON.stringify(message));
    };
    if (req.method !== 'POST' || req.url !== '/api/reports' || req.headers.origin !== origin || !req.headers['content-type']?.toLowerCase().startsWith('multipart/form-data;')) {
      req.resume();
      reply(400, { error: 'Invalid request' });
      return;
    }
    const time = now();
    global = global.filter(entry => time - entry < WINDOW);
    for (const [key, entries] of clients) {
      const active = entries.filter(entry => time - entry < WINDOW);
      if (active.length) clients.set(key, active); else clients.delete(key);
    }
    // Only the directly connected peer is trusted; proxy headers are intentionally ignored.
    const ip = req.socket.remoteAddress || 'unknown';
    const entries = clients.get(ip) || [];
    if (global.length >= 100 || entries.length >= 10) {
      req.resume();
      reply(429, { error: 'Too many requests' });
      return;
    }
    entries.push(time);
    clients.set(ip, entries);
    global.push(time);
    let report;
    try {
      report = await parseReport(req);
    } catch {
      if (!res.destroyed) reply(400, { error: 'Invalid report' });
      return;
    }
    try {
      const url = await postReport(report);
      reply(200, { url });
    } catch {
      reply(503, { error: 'Report service unavailable' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const origin = process.env.REPORTS_ORIGIN;
  if (!process.env.GH_TOKEN) throw new Error('Set GH_TOKEN for the report publisher');
  if (!validOrigin(origin)) throw new Error('Set REPORTS_ORIGIN to the exact public site origin');
  const port = Number(process.env.REPORTS_PORT || 8787);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid REPORTS_PORT');
  const { postReport } = await import('../post-report.mjs');
  createReportServer({ origin, postReport }).listen(port, '127.0.0.1', () => console.log(`Reports service listening on 127.0.0.1:${port}`));
}
