import { el, loadJsonArray, sanitizeHexColor, sanitizeAssetPath } from './sanitize.js';

let scrollSpyCleanup = null;

export function cleanupDocsScrollSpy() {
  if (scrollSpyCleanup) {
    scrollSpyCleanup();
    scrollSpyCleanup = null;
  }
}

function createChevronIcon() {
  const img = document.createElement('img');
  img.src = 'assets/icons/chevron.png';
  img.alt = '';
  img.className = 'accordion-chevron';
  img.width = 16;
  img.height = 16;
  return img;
}

function createLazyVideo(rawSrc) {
  const safeSrc = sanitizeAssetPath(rawSrc);
  if (!safeSrc) return null;

  const wrap = el('div', 'wiki-video-wrap');
  const video = document.createElement('video');
  video.className = 'lazy-video';
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  video.controls = true;
  video.preload = 'none';
  video.dataset.src = safeSrc;
  wrap.appendChild(video);
  return wrap;
}

function buildWikiCard(item) {
  const accentHex = sanitizeHexColor(item.color);
  const tagHex = sanitizeHexColor(item.tagColor);

  const card = el('div', 'wiki-card');
  card.setAttribute('data-wiki-item', '');
  if (accentHex) card.style.borderLeft = `3px solid ${accentHex}`;

  const trigger = el('button', 'wiki-card-trigger');
  trigger.type = 'button';
  trigger.setAttribute('aria-expanded', 'false');

  const head = el('div', 'wiki-card-head');
  const titleEl = el('span', 'wiki-card-title', item.title || '');
  if (accentHex) titleEl.style.color = accentHex;
  head.appendChild(titleEl);

  if (item.tag) {
    const tagEl = el('span', 'wiki-card-tag', item.tag);
    if (tagHex) tagEl.style.color = tagHex;
    head.appendChild(tagEl);
  }

  trigger.appendChild(head);
  trigger.appendChild(createChevronIcon());

  const panel = el('div', 'wiki-card-panel');
  const body = el('div', 'wiki-card-body');
  const content = el('div', 'wiki-card-content');

  if (item.description) {
    content.appendChild(el('p', 'wiki-meta-line', item.description));
  }

  if (item.station) {
    const line = el('p', 'wiki-meta-line');
    line.appendChild(document.createTextNode(`${item.stationPrefix || 'Крафт осуществляется через'} `));
    line.appendChild(el('span', 'minecraft c-milk', item.station));
    line.appendChild(document.createTextNode('.'));
    content.appendChild(line);
  }

  if (Array.isArray(item.steps) && item.steps.length) {
    const stepsWrap = el('div', 'wiki-recipe-steps');
    item.steps.forEach((step, idx) => {
      if (idx > 0) stepsWrap.appendChild(el('span', 'recipe-arrow', '→'));
      stepsWrap.appendChild(el('span', 'recipe-chip', step));
    });
    content.appendChild(stepsWrap);
  }

  if (item.video) {
    const videoBlock = createLazyVideo(item.video);
    if (videoBlock) content.appendChild(videoBlock);
  }

  if (Array.isArray(item.images) && item.images.length) {
    const validImages = item.images
      .map((imgItem) => ({
        src: sanitizeAssetPath(imgItem && imgItem.src),
        alt: imgItem && imgItem.alt ? String(imgItem.alt) : String(item.title || '')
      }))
      .filter((imgItem) => imgItem.src);

    if (validImages.length === 1) {
      const box = el('div', 'wiki-single-craft');
      const img = document.createElement('img');
      img.src = validImages[0].src;
      img.alt = validImages[0].alt;
      img.loading = 'lazy';
      img.decoding = 'async';
      box.appendChild(img);
      content.appendChild(box);
    } else if (validImages.length > 1) {
      const grid = el('div', 'wiki-craft-grid-2x2');
      validImages.forEach((imgData) => {
        const tile = el('div', 'wiki-craft-tile');
        const img = document.createElement('img');
        img.src = imgData.src;
        img.alt = imgData.alt;
        img.loading = 'lazy';
        img.decoding = 'async';
        tile.appendChild(img);
        grid.appendChild(tile);
      });
      content.appendChild(grid);
    }
  }

  body.appendChild(content);
  panel.appendChild(body);
  card.appendChild(trigger);
  card.appendChild(panel);

  trigger.addEventListener('click', () => {
    const open = !card.classList.contains('is-open');
    card.classList.toggle('is-open', open);
    trigger.setAttribute('aria-expanded', String(open));

    card.querySelectorAll('video.lazy-video').forEach((video) => {
      if (open) {
        if (!video.src && video.dataset.src) {
          video.src = video.dataset.src;
          video.load();
        }
        video.play().catch(() => {});
      } else {
        video.pause();
      }
    });
  });

  return card;
}

function buildMobCard(mob) {
  const hex = sanitizeHexColor(mob.color) || '#b277ff';
  const card = el('div', 'mob-card');
  card.setAttribute('data-wiki-item', '');

  const nameEl = el('span', 'mob-name', mob.name || '');
  nameEl.style.color = hex;
  card.appendChild(nameEl);

  const hp = el('span', 'mob-hp');
  hp.appendChild(el('span', 'mob-hp-old', mob.oldHp ?? ''));
  hp.appendChild(document.createTextNode(' → '));
  hp.appendChild(el('span', 'mob-hp-new', mob.newHp ?? ''));

  card.appendChild(hp);
  return card;
}

function bindWikiSearch() {
  const searchInput = document.getElementById('wikiSearch');
  if (!searchInput) return;

  const filterItems = () => {
    const q = searchInput.value.trim().toLowerCase();
    document.querySelectorAll('[data-wiki-item]').forEach((node) => {
      const text = node.textContent.toLowerCase();
      node.style.display = !q || text.includes(q) ? '' : 'none';
    });
  };

  searchInput.addEventListener('input', filterItems);
}

export async function initWikiCardsAndSearch() {
  const vanillaHost = document.getElementById('vanillaList');
  const craftsHost = document.getElementById('craftsList');
  const mobsHost = document.getElementById('mobsList');

  if (!vanillaHost && !craftsHost && !mobsHost) return;

  bindWikiSearch();

  const [vanillaItems, craftItems, mobItems] = await Promise.all([
    vanillaHost ? loadJsonArray('data/vanilla.json') : Promise.resolve([]),
    craftsHost ? loadJsonArray('data/crafts.json') : Promise.resolve([]),
    mobsHost ? loadJsonArray('data/mobs.json') : Promise.resolve([])
  ]);

  if (vanillaHost && vanillaHost.isConnected) {
    const frag = document.createDocumentFragment();
    vanillaItems.forEach((item) => frag.appendChild(buildWikiCard(item)));
    vanillaHost.replaceChildren(frag);
  }

  if (craftsHost && craftsHost.isConnected) {
    const frag = document.createDocumentFragment();
    craftItems.forEach((item) => frag.appendChild(buildWikiCard(item)));
    craftsHost.replaceChildren(frag);
  }

  if (mobsHost && mobsHost.isConnected) {
    const frag = document.createDocumentFragment();
    mobItems.forEach((mob) => frag.appendChild(buildMobCard(mob)));
    mobsHost.replaceChildren(frag);
  }
}

export function initDocsScrollSpy() {
  const links = Array.from(document.querySelectorAll('.docs-sidebar a[href^="#"]'));
  if (!links.length) return;

  const pairs = links
    .map((link) => {
      const id = (link.getAttribute('href') || '').slice(1);
      const target = id ? document.getElementById(id) : null;
      return target ? { link, target } : null;
    })
    .filter(Boolean);

  if (!pairs.length) return;

  cleanupDocsScrollSpy();

  let rafPending = false;
  const updateActiveLink = () => {
    rafPending = false;
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 16;
    let activePair = pairs[0];

    if (atBottom) {
      activePair = pairs[pairs.length - 1];
    } else {
      for (const pair of pairs) {
        if (pair.target.getBoundingClientRect().top <= 132) {
          activePair = pair;
        }
      }
    }

    pairs.forEach(({ link }) => {
      link.classList.toggle('is-active', link === activePair.link);
    });
  };

  const onScroll = () => {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(updateActiveLink);
  };

  pairs.forEach(({ link }) => {
    link.addEventListener('click', () => {
      pairs.forEach(({ link: l }) => l.classList.toggle('is-active', l === link));
    });
  });

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  updateActiveLink();

  scrollSpyCleanup = () => {
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onScroll);
  };
}
