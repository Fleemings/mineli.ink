export function mediaImageUrl(image: string, apiUrl: string): string {
  const value = image.trim();
  let key: string;
  if (value.startsWith('/api/media/')) {
    key = value.slice('/api/media/'.length);
  } else if (/^[^/]+\/[^/].*$/.test(value)) {
    key = value;
  } else {
    throw new Error(`Invalid image key "${value}". Expected <category>/<filename>.`);
  }

  let baseUrl = '/api/media';
  try {
    baseUrl = `${new URL(apiUrl).origin}/api/media`;
  } catch {
    // Relative API URLs use the current origin.
  }
  return `${baseUrl}/${key
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')}`;
}
