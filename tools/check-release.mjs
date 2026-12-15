export function checkPaths(paths) {
  for (const path of paths) {
    if (/\.(jpg|jpeg|gif|png|webp|avif|heic|tiff?|bin|mov|mp4|zip)$/i.test(path) ||
        /^(local-references|research-input|tests\/out)\//i.test(path) ||
        /(^|\/)(\.env.*|credentials\.json|id_rsa.*|.*\.(pem|key|p12))$/i.test(path)) {
      throw new Error('Private or generated path in change: ' + path);
    }
  }
}

export function checkPage(html) {
  const embedded = /data:[^,;"'\s]+;base64,[a-zA-Z0-9+/=]+/i;
  if (embedded.test(html) || /local-references|\/9j\/[A-Za-z0-9+/]{512}/i.test(html)) {
    throw new Error('Possible private research data in the standalone page.');
  }
}
