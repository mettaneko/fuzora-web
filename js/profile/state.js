import { el, sanitizeAssetPath } from '../sanitize.js';

export const COLOR_PRESETS = [
  { name: 'Ледяной', hex: '#e3e8fd' },
  { name: 'Мятный', hex: '#e8fde3' },
  { name: 'Розовый', hex: '#fde3e8' },
  { name: 'Аметист', hex: '#b277ff' },
  { name: 'Кобальт', hex: '#6a92ff' },
  { name: 'Изумруд', hex: '#27d374' },
  { name: 'Золото', hex: '#ffdf50' },
  { name: 'Неон', hex: '#ff40b0' },
  { name: 'Янтарь', hex: '#ffb554' },
  { name: 'Белый', hex: '#ffffff' }
];

export const IMAGE_BADGE_COLLECTIONS = new Set(['mettaneko', 'wypher']);

export function isImageBadge(badge) {
  if (!badge) return false;
  return IMAGE_BADGE_COLLECTIONS.has(badge.collection) || /\.png(\?|$)/i.test(String(badge.icon || ''));
}

export const BADGE_CATALOG = [
  { id: '', icon: '—', name: 'Без бейджа', desc: 'Чистый ник без значка', color: '#a3a3a3', collection: 'all' },
  { id: 'mtn_1', icon: 'assets/badges/mettaneko/1.png', name: 'Удивлённый Метта', desc: 'Коллекция mettaneko', color: '#e3e8fd', collection: 'mettaneko' },
  { id: 'mtn_2', icon: 'assets/badges/mettaneko/2.png', name: 'Душный Метта', desc: 'Коллекция mettaneko', color: '#e8fde3', collection: 'mettaneko' },
  { id: 'mtn_3', icon: 'assets/badges/mettaneko/3.png', name: 'Метта с Розочкой', desc: 'Коллекция mettaneko', color: '#fde3e8', collection: 'mettaneko' },
  { id: 'mtn_4', icon: 'assets/badges/mettaneko/4.png', name: 'ХлебоМетта', desc: 'Коллекция mettaneko', color: '#ffdf50', collection: 'mettaneko' },
  { id: 'wypher_1', icon: 'assets/badges/wypher/1.png', name: 'Смущённый Wypher', desc: 'Коллекция Wypher', color: '#b277ff', collection: 'wypher' },
  { id: 'wypher_2', icon: 'assets/badges/wypher/2.png', name: 'Чилловый Wypher', desc: 'Коллекция Wypher', color: '#8ab4ff', collection: 'wypher' },
  { id: 'wypher_3', icon: 'assets/badges/wypher/3.png', name: 'Сидячий Wypher', desc: 'Коллекция Wypher', color: '#7cf5d4', collection: 'wypher' },
  { id: 'wypher_4', icon: 'assets/badges/wypher/4.png', name: 'Лежачий Wypher', desc: 'Коллекция Wypher', color: '#ffd37c', collection: 'wypher' },
  { id: 'wypher_5', icon: 'assets/badges/wypher/5.png', name: 'ХлебоWypher', desc: 'Коллекция Wypher', color: '#ff8fb8', collection: 'wypher' },
  { id: 'wypher_6', icon: 'assets/badges/wypher/6.png', name: 'Счастливый Wypher', desc: 'Коллекция Wypher', color: '#c4b5fd', collection: 'wypher' },
  { id: 'pioneer', icon: '✦', name: 'Первопроходец', desc: 'Участник запуска Fuzora', color: '#e3e8fd', collection: 'standard' },
  { id: 'star', icon: '★', name: 'Звезда', desc: 'Сияет в табе и чате', color: '#fdf3e3', collection: 'standard' },
  { id: 'frost', icon: '❄', name: 'Снежинка', desc: 'Холодное спокойствие', color: '#9ec6ff', collection: 'standard' },
  { id: 'sun', icon: '☀', name: 'Солнце', desc: 'Тёплая атмосфера', color: '#ffb554', collection: 'standard' },
  { id: 'flower', icon: '✿', name: 'Цветок', desc: 'Модератор сервера', color: '#fde3e8', collection: 'standard' },
  { id: 'comet', icon: '☄', name: 'Комета', desc: 'Модератор сервера', color: '#b277ff', collection: 'standard' },
  { id: 'heart', icon: '❤', name: 'Сердце', desc: 'Саппорт проекта', color: '#ff5555', collection: 'standard' },
  { id: 'eclipse', icon: '◐', name: 'Затмение', desc: 'Секретный бейдж', color: '#b277ff', collection: 'standard' },
  { id: 'void', icon: '◈', name: 'Пустота', desc: 'Секретный бейдж', color: '#e3e8fd', collection: 'standard' }
];

export const DEFAULT_ACCENT_COLOR = '#e3e8fd';
export const OWN_ACCENT_STORAGE_KEY = 'fuzora_own_accent';

export function extractHeadFromSkinDataUrl(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onerror = () => reject(new Error('Повреждённый PNG файл'));
    img.onload = () => {
      if (img.width !== 64 || (img.height !== 64 && img.height !== 32)) {
        reject(new Error('Размер скина должен быть 64×64 или 64×32'));
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = 96;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 8, 8, 8, 8, 0, 0, 96, 96);
      ctx.drawImage(img, 40, 8, 8, 8, 0, 0, 96, 96);
      resolve({ skinDataUrl: dataUrl, headDataUrl: canvas.toDataURL('image/png') });
    };
    img.src = dataUrl;
  });
}

export function extractSkinHeadDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file || file.type !== 'image/png') {
      reject(new Error('Нужен файл формата PNG'));
      return;
    }
    if (file.size > 512 * 1024) {
      reject(new Error('Файл слишком большой (макс. 512 КБ)'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Не удалось прочитать файл'));
    reader.onload = () => {
      extractHeadFromSkinDataUrl(String(reader.result || '')).then(resolve, reject);
    };
    reader.readAsDataURL(file);
  });
}

export function createBadgeIcon(iconPath, rawColor = false) {
  if (iconPath && !String(iconPath).includes('/')) {
    const sym = el('span', 'badge-icon-sym', iconPath);
    sym.setAttribute('aria-hidden', 'true');
    sym.style.display = 'inline-flex';
    sym.style.alignItems = 'center';
    sym.style.justifyContent = 'center';
    sym.style.lineHeight = '1';
    return sym;
  }
  const safePath = sanitizeAssetPath(iconPath);
  if (rawColor && safePath) {
    const img = document.createElement('img');
    img.src = safePath;
    img.alt = '';
    img.width = 28;
    img.height = 28;
    img.style.imageRendering = 'auto';
    img.style.objectFit = 'contain';
    img.setAttribute('aria-hidden', 'true');
    return img;
  }
  const glyph = el('span', 'badge-icon-glyph');
  glyph.setAttribute('aria-hidden', 'true');
  if (safePath) {
    glyph.style.webkitMaskImage = `url("${safePath}")`;
    glyph.style.maskImage = `url("${safePath}")`;
  }
  return glyph;
}

export function clampAccentLightness(hex, minL = 60) {
  const r0 = parseInt(hex.slice(1, 3), 16) / 255;
  const g0 = parseInt(hex.slice(3, 5), 16) / 255;
  const b0 = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r0, g0, b0), min = Math.min(r0, g0, b0);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r0: h = (g0 - b0) / d + (g0 < b0 ? 6 : 0); break;
      case g0: h = (b0 - r0) / d + 2; break;
      case b0: h = (r0 - g0) / d + 4; break;
    }
    h /= 6;
  }
  const lPct = l * 100;
  if (lPct >= minL) return hex.toLowerCase();
  l = minL / 100;
  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  let r, g, b;
  if (s === 0) {
    r = g = b = l;
  } else {
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  const toHex = (x) => Math.round(x * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function createDefaultState() {
  return {
    nickname: 'Player',
    colorMode: 'solid',
    colorPrimary: '#e3e8fd',
    colorSecondary: '#b277ff',
    colorStops: ['#e3e8fd', '#b277ff'],
    activeBadge: 'pioneer',
    badgeColor: '#e3e8fd',
    unlockedBadges: ['pioneer', 'star', 'frost', 'sun', 'flower', 'comet', 'heart'],
    skinName: 'Steve',
    skinModel: 'classic',
    skinDataUrl: '',
    skinHeadUrl: '',
    twoFactorEnabled: true,
    preferred2fa: 'site',
    twoFactorChannels: ['site'],
    loginNotifications: true,
    loginNotifyChannels: ['site'],
    trustedIps: [],
    isPrivate: false,
    hideNickHistory: false,
    hideDiscord: false,
    hideTelegram: false,
    tgLinked: false,
    dcLinked: false,
    pendingLogin: null,
    demo: true
  };
}
