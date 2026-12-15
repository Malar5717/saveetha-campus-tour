const unavailable = 'Direct submission is unavailable here. Use the GitHub form and attach your pictures there.';
const uncertain = 'We could not confirm submission. Check the open issues before trying again.';

export async function submitReport({ place, description, consent, screenshot, photos }, request = fetch) {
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
  if (screenshot) data.set('screenshot', screenshot, 'tour');
  photos.forEach((photo, i) => data.append('photos', photo, 'campus-' + (i + 1)));

  let response;
  try {
    response = await request('/api/reports', {
      method: 'POST',
      body: data,
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(90000),
    });
  } catch {
    throw new Error(uncertain);
  }
  if ([404, 405, 503].includes(response.status)) throw new Error(unavailable);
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
