export function assertProductionBackendUrl(value, { command, mode } = {}) {
  if (command !== 'build' || mode !== 'production') return;
  let url;
  try { url = new URL(String(value || '')); } catch {
    throw new Error('Production build requires VITE_BACKEND_URL to point to the live HTTPS backend.');
  }
  if (url.protocol !== 'https:' || /^(localhost|127\..*|0\.0\.0\.0|\[::1\])$|\.(localhost|local)$/i.test(url.hostname)) {
    throw new Error('Production build cannot use a local or non-HTTPS VITE_BACKEND_URL.');
  }
}
