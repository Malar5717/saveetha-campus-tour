const unavailable = 'Direct submission is unavailable here. Select My GitHub account to post it yourself.';
const uncertain = 'We could not confirm submission. Check the open issues before trying again.';

// Leave room for multipart headers and the description under Vercel's default limit.
const IMAGE_BUDGET = 4_000_000;

async function fitPhoto(file, budget) {
  if (file.size <= budget) return file;
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    let scale = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height));
    for (let pass = 0; pass < 5; pass++) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.fillStyle = 'white';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const image = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .85));
      if (image && image.size <= budget) return image;
      scale *= .7;
    }
    throw new Error('Image too large');
  } finally {
    bitmap.close();
  }
}

export async function submitReport({ place, description, consent, screenshot, photos, credit = '' }, request = fetch) {
  if (!consent || !place.trim() || !description.trim()) {
    throw new Error('Add the place, describe the difference and confirm public sharing.');
  }
  if (location.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(location.hostname)) {
    throw new Error(unavailable);
  }

  const data = new FormData();
  data.set('place', place.trim());
  data.set('description', description.trim());
  data.set('consent', 'true');
  if (credit.trim()) data.set('credit', credit.trim());
  const files = screenshot ? [screenshot, ...photos] : photos;
  const large = files.reduce((sum, file) => sum + file.size, 0) > IMAGE_BUDGET;
  try {
    for (const [index, file] of files.entries()) {
      const image = large ? await fitPhoto(file, IMAGE_BUDGET / files.length) : file;
      if (screenshot && index === 0) data.set('screenshot', image, 'tour');
      else data.append('photos', image, 'campus-' + (screenshot ? index : index + 1));
    }
  } catch {
    throw new Error('Could not resize an image. Try a smaller JPG or PNG.');
  }

  let response;
  try {
    response = await request('/api/reports', {
      method: 'POST',
      body: data,
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'origin',
      signal: AbortSignal.timeout(90000),
    });
  } catch {
    throw new Error(uncertain);
  }
  if ([403, 404, 405, 503].includes(response.status)) throw new Error(unavailable);
  if (response.status === 429) throw new Error('Too many reports. Please wait before trying again.');
  if (response.status === 413) throw new Error('The upload is too large. Try fewer or smaller photos.');
  if (response.status === 400) throw new Error('Check your report and use JPG or PNG images up to 10 MB each.');
  if (!response.ok) throw new Error(uncertain);

  const result = await response.json().catch(() => null);
  if (!/^https:\/\/github\.com\/Visalan-H\/saveetha-campus-tour\/issues\/[1-9]\d*$/.test(result?.url)) {
    throw new Error(uncertain);
  }
  return result.url;
}
