import { positionSlider, ensureGlideHoverSlider } from './sliders.js';
import { el, loadJsonArray, sanitizeHexColor, sanitizeAssetPath } from './sanitize.js';
import { getToken } from './profile/api.js';

function createCraftBoxesRow(items) {
  const row = el('div', 'showcase-crafts-row');
  items.forEach((item) => {
    const safeSrc = sanitizeAssetPath(item.src);
    if (!safeSrc) return;
    const box = el('div', 'showcase-craft-box');
    const img = document.createElement('img');
    img.src = safeSrc;
    img.alt = item.alt || item.label || '';
    img.loading = 'lazy';
    img.decoding = 'async';
    box.appendChild(img);

    const labelEl = el('span', '', item.label || '');
    const hex = sanitizeHexColor(item.color);
    if (hex) labelEl.style.color = hex;
    box.appendChild(labelEl);
    row.appendChild(box);
  });
  return row;
}

function createMiniTile(val, lbl, extraClass = '') {
  const tile = el('div', extraClass ? `showcase-mini-tile ${extraClass}` : 'showcase-mini-tile');
  if (val) tile.appendChild(el('div', 'showcase-mini-val', val));
  if (lbl) tile.appendChild(el('div', 'showcase-mini-lbl', lbl));
  return tile;
}

export function initFeatureTabs() {
  const container = document.getElementById('featureTabs');
  const slider = document.getElementById('featureSlider');
  const tabs = document.querySelectorAll('[data-feature-tab]');
  if (!container || !tabs.length) return;

  const showcaseCard = document.getElementById('showcaseCard');
  const badgeEl = document.getElementById('showcaseBadge');
  const titleEl = document.getElementById('showcaseTitle');
  const descEl = document.getElementById('showcaseDesc');
  const linkEl = document.getElementById('showcaseLink');
  const mediaEl = document.getElementById('showcaseMedia');

  let craftsCount = 14;
  let mobsCount = 16;

  Promise.all([loadJsonArray('data/crafts.json'), loadJsonArray('data/mobs.json')]).then(([crafts, mobs]) => {
    if (crafts.length) craftsCount = crafts.length;
    if (mobs.length) mobsCount = mobs.length;
  });

  const features = {
    gameplay: {
      badge: 'Чистота геймплея',
      title: 'Свободное выживание без приватов',
      desc: 'На сервере нет приватов и лишних плагинов. Мир полностью открыт для выживания и построек, а новые предметы и мобы дополняют ванильную игру.',
      linkText: 'Подробнее о Правилах',
      linkHref: '/rules',
      linkRoute: '/rules',
      renderDom: () => {
        const video = document.createElement('video');
        video.className = 'showcase-promo-video';
        video.src = sanitizeAssetPath('assets/amethyst_promo.mp4');
        video.autoplay = true;
        video.loop = true;
        video.muted = true;
        video.playsInline = true;
        video.preload = 'metadata';
        video.setAttribute('aria-label', 'Промо аметистовой брони Fuzora');
        return video;
      }
    },
    rules: {
      badge: 'Правила',
      title: 'Нет читам и эксплойтам',
      desc: 'На сервере запрещены читы, макросы и эксплойты, дающие преимущество. Так игра остаётся честной для всех.',
      linkText: 'Подробнее о Правилах',
      linkHref: '/rules#upper',
      linkRoute: '/rules',
      renderDom: () => {
        const panel = el('div', 'showcase-rich-panel');
        const grid = el('div', 'showcase-mini-grid showcase-mini-grid--3');
        grid.appendChild(createMiniTile('1.1 - 1.4', 'Запрет читов, продажи за реал и доксинга'));
        grid.appendChild(createMiniTile('2.1 - 2.3', 'Уважительное общение и текстовая модерация'));
        grid.appendChild(createMiniTile('3.1 - 3.5', 'Защита построек от гриферов и дюпа'));
        panel.appendChild(grid);
        panel.appendChild(createMiniTile('', 'Разрешены оптимизирующие и косметические моды без преимущества в игре', 'showcase-mini-tile--mint'));
        return panel;
      }
    },
    vanilla: {
      badge: 'Эксклюзивность',
      title: 'Vanilla++ без обязательных модов',
      desc: 'Устанавливать моды на клиент не нужно: авторские крафты, предметы и усиленные мобы работают прямо с чистой версии 26.3.',
      linkText: 'Что такое Vanilla++?',
      linkHref: '/wiki#vanilla',
      linkRoute: '/wiki',
      renderDom: () => {
        const panel = el('div', 'showcase-rich-panel');
        panel.appendChild(createCraftBoxesRow([
          { src: 'assets/amethyst_helmet.png', label: 'Аметистовая броня', color: '#b277ff' },
          { src: 'assets/core.png', label: 'Заготовка Творца', color: '#6a92ff' },
          { src: 'assets/amulet_traders.png', label: 'Амулет Торговца', color: '#27d374' }
        ]));
        const grid = el('div', 'showcase-mini-grid');
        grid.appendChild(createMiniTile('7 грехов', 'Авторский шоколад с разными эффектами'));
        grid.appendChild(createMiniTile('Без модов', 'Заход с чистого клиента Minecraft 26.3'));
        panel.appendChild(grid);
        return panel;
      }
    },
    wiki: {
      badge: 'Википедия',
      title: 'Не знаете, что добавлено?',
      desc: 'Собрали на вики все нововведения, схемы крафтов и список усиленных мобов, чтобы проще было разобраться в игре.',
      linkText: 'Открыть Википедию',
      linkHref: '/wiki',
      linkRoute: '/wiki',
      renderDom: () => {
        const panel = el('div', 'showcase-rich-panel');
        panel.appendChild(createCraftBoxesRow([
          { src: 'assets/diamond_wool.png', label: 'Клубочек', color: '#6a92ff' },
          { src: 'assets/cocoa.png', label: 'Какао-порошок', color: '#c47d3b' },
          { src: 'assets/sweety_coal.png', label: 'Сладкое рагу', color: '#ff40b0', alt: 'Рагу' }
        ]));
        const grid = el('div', 'showcase-mini-grid');
        grid.appendChild(createMiniTile(`${craftsCount} крафтов`, 'Рецепты верстака и видео-демо'));
        grid.appendChild(createMiniTile(`${mobsCount} мобов`, 'Новое HP и быстрый поиск по вики'));
        panel.appendChild(grid);
        return panel;
      }
    },
    profiles: {
      badge: 'Кастомизация и профили',
      title: 'Уникальный стиль и защита',
      desc: 'Привяжите Discord, настройте цвет или градиент ника, выберите бейджики из коллекций, загрузите скин и включите 2FA для защиты аккаунта.',
      linkText: 'Открыть профиль',
      linkHref: () => (getToken() ? '/profile' : '/auth'),
      linkRoute: '/profile',
      renderDom: () => {
        const img = document.createElement('img');
        img.className = 'showcase-promo-video';
        img.src = sanitizeAssetPath('assets/profiles_preview.jpg');
        img.alt = 'Пример чата с бейджиком и цветом ника на Fuzora';
        img.loading = 'lazy';
        img.style.objectFit = 'cover';
        return img;
      }
    }
  };

  const initialPromo = mediaEl ? mediaEl.querySelector('video') : null;
  if (initialPromo) {
    initialPromo.muted = true;
    initialPromo.loop = true;
    initialPromo.play().catch(() => {});
  }

  ensureGlideHoverSlider(container, '.pill-tab', true);
  positionSlider(container, slider, '.pill-tab.is-active', false);

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const key = tab.getAttribute('data-feature-tab');
      const data = features[key];
      if (!data) return;

      tabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      positionSlider(container, slider, '.pill-tab.is-active', true);

      if (showcaseCard) showcaseCard.classList.toggle('showcase-card--compact', key === 'gameplay');
      if (mediaEl) mediaEl.style.opacity = '0.35';

      setTimeout(() => {
        if (badgeEl) badgeEl.textContent = data.badge;
        if (titleEl) titleEl.textContent = data.title;
        if (descEl) descEl.textContent = data.desc;
        if (linkEl) {
          linkEl.textContent = data.linkText;
          const href = typeof data.linkHref === 'function' ? data.linkHref() : data.linkHref;
          linkEl.setAttribute('href', href);
          linkEl.setAttribute('data-route', data.linkRoute);
        }
        if (mediaEl) {
          const node = data.renderDom();
          mediaEl.replaceChildren(node);
          if (node instanceof HTMLVideoElement) {
            node.play().catch(() => {});
          }
          mediaEl.style.opacity = '1';
        }
      }, 110);
    });
  });
}
