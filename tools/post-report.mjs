const REPO = 'Visalan-H/saveetha-campus-tour';
const REPO_ID = '1497193412';

function escapeText(value) {
  return value.replace(/[&<>@\\`*_{}\[\]()#+.!|~-]/g, char => `&#${char.codePointAt(0)};`);
}

export async function postReport({ place, description, screenshot, photos, credit }, token, request = fetch) {
  if (!token) throw new Error('Missing report credential');
  const signal = AbortSignal.timeout(45000);
  async function post(url, type, body) {
    const response = await request(url, {
      method: 'POST', signal, redirect: 'error', body,
      headers: {
        Authorization: 'Bearer ' + token,
        Accept: 'application/vnd.github+json',
        'Content-Type': type,
        'User-Agent': 'saveetha-campus-tour',
      },
    });
    if (!response.ok) throw new Error('GitHub request failed');
    return response.json();
  }

  // Same asset endpoint as gh issue create --attach. Only some credentials can upload.
  async function attach(image, name, label) {
    const endpoint = new URL('https://uploads.github.com/user-attachments/assets');
    endpoint.search = new URLSearchParams({ name, content_type: 'image/jpeg', repository_id: REPO_ID });
    const { url } = await post(endpoint.href, 'application/octet-stream', image);
    if (!/^https:\/\/github\.com\/user-attachments\/assets\/[a-f0-9-]+$/i.test(url)) throw new Error('Invalid asset URL');
    return '![' + label + '](' + url + ')';
  }

  const parts = ['## Place', escapeText(place), '## Description', escapeText(description)];
  if (screenshot) parts.push('## Tour view', await attach(screenshot, 'tour.jpg', 'Tour view'));
  if (photos.length) parts.push('## Campus photos');
  for (const [i, image] of photos.entries()) {
    parts.push(await attach(image, 'campus-' + (i + 1) + '.jpg', 'Campus photo ' + (i + 1)));
  }
  if (credit) parts.push('**Community credit** ' + escapeText(credit));
  const title = 'Tour report: ' + place.replace(/[@#\r\n]/g, ' ');
  const issue = await post('https://api.github.com/repos/' + REPO + '/issues', 'application/json',
    JSON.stringify({ title, body: parts.join('\n\n') }));
  if (!Number.isSafeInteger(issue.number) || issue.number < 1) throw new Error('Invalid issue number');
  return 'https://github.com/' + REPO + '/issues/' + issue.number;
}
