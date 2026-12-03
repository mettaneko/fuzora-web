const LEGACY_COLOR_HEX = {
  purple: '#b277ff',
  blue: '#6a92ff',
  green: '#27d374',
  milk: '#c47d3b',
  red: '#ff5555',
  lust: '#ff40b0',
  greed: '#ffdf50',
  envy: '#4fee72',
  gluttony: '#ffb554'
};

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const SAFE_ASSET_RE = /^assets\/[a-zA-Z0-9_./-]+\.(png|webp|jpg|jpeg|mp4|webm)$/i;
const jsonCache = new Map();

export function sanitizeHexColor(rawColor) {
  if (typeof rawColor !== 'string') return '';
  const trimmed = rawColor.trim();
  if (HEX_COLOR_RE.test(trimmed)) return trimmed.toLowerCase();
  return LEGACY_COLOR_HEX[trimmed] || '';
}

export function sanitizeAssetPath(rawPath) {
  if (typeof rawPath !== 'string') return '';
  const trimmed = rawPath.trim();
  if (!trimmed || trimmed.includes('..') || trimmed.includes('//') || trimmed.includes('\\')) {
    return '';
  }
  return SAFE_ASSET_RE.test(trimmed) ? trimmed : '';
}

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

export async function loadJsonArray(url) {
  if (jsonCache.has(url)) return jsonCache.get(url);

  const req = fetch(url, { headers: { Accept: 'application/json' } })
    .then((res) => (res.ok ? res.json() : []))
    .then((data) => (Array.isArray(data) ? data : []))
    .catch(() => []);

  jsonCache.set(url, req);
  return req;
}
