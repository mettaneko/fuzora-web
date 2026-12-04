import { el, loadJsonArray, sanitizeHexColor } from './sanitize.js';
import { API_BASE, BADGE_CATALOG, applyNickStyle, createBadgeIcon } from './profile.js';
import { navigateToUrl } from './router.js';
import { closeMobileDrawer } from './navigation.js';

const STATIC_SECTIONS = [
  { title: 'Главная страница', sub: 'Основная информация и статус Fuzora', tag: 'Страница', url: '/', icon: 'assets/icons/globe.png' },
  { title: 'Общие правила (1.1 - 1.4)', sub: 'Моды, никнеймы, запрет продажи и доксинга', tag: 'Правила', url: '/rules#section-general', icon: 'assets/icons/shield.png' },
  { title: 'Правила общения (2.1 - 2.3)', sub: 'Чат, спам, флуд и общение с модерацией', tag: 'Правила', url: '/rules#section-chat', icon: 'assets/icons/shield.png' },
  { title: 'Правила игры (3.1 - 3.5)', sub: 'Читы, грифинг, постройки и дюп', tag: 'Правила', url: '/rules#section-respect', icon: 'assets/icons/shield.png' },
  { title: 'Ванильные изменения', sub: 'Кольчуга и кузнечные шаблоны на вики', tag: 'Вики', url: '/wiki#vanilla-changes', icon: 'assets/icons/library.png' },
  { title: 'Новые крафты', sub: 'Броня, предметы и 7 видов шоколада', tag: 'Вики', url: '/wiki#new-crafts', icon: 'assets/icons/library.png' },
  { title: 'Усиленные мобы', sub: 'Обновлённое здоровье мобов на сервере', tag: 'Вики', url: '/wiki#rebalanced-mobs', icon: 'assets/icons/library.png' },
  { title: 'Модерация', sub: 'Связь с администрацией проекта', tag: 'Вики', url: '/wiki#moderator-contact', icon: 'assets/icons/library.png' },
  { title: 'Авторизация', sub: 'Вход через Discord или бота', tag: 'Аккаунт', url: '/auth', icon: 'assets/icons/login.png' },
  { title: 'Мой профиль', sub: 'Цвет ника, бейджики, скин и 2FA', tag: 'Аккаунт', url: '/profile', icon: 'assets/icons/login.png' }
];

let wikiSearchItemsCache = null;

async function getWikiItems() {
  if (wikiSearchItemsCache) return wikiSearchItemsCache;
  const [vanilla, crafts, mobs] = await Promise.all([
    loadJsonArray('data/vanilla.json'),
    loadJsonArray('data/crafts.json'),
    loadJsonArray('data/mobs.json')
  ]);

  const mapped = [
    ...vanilla.map((v) => ({
      title: v.title || '',
      sub: v.description || 'Ванильное изменение',
      tag: 'Ванила',
      color: v.color,
      url: '/wiki#vanilla-changes',
      icon: 'assets/icons/puzzle.png'
    })),
    ...crafts.map((c) => ({
      title: c.title || '',
      sub: Array.isArray(c.steps) ? c.steps.join(' → ') : (c.tag || 'Крафт'),
      tag: 'Крафт',
      color: c.color,
      url: '/wiki#new-crafts',
      icon: 'assets/icons/puzzle.png'
    })),
    ...mobs.map((m) => ({
      title: m.name || '',
      sub: `${m.oldHp} → ${m.newHp}`,
      tag: 'Моб',
      color: m.color,
      url: '/wiki#rebalanced-mobs',
      icon: 'assets/icons/library.png'
    }))
  ];
  wikiSearchItemsCache = mapped;
  return mapped;
}

export function initGlobalSearch() {
  if (document.getElementById('globalSearchModal')) return;

  const backdrop = el('div', 'search-modal-backdrop');
  backdrop.id = 'globalSearchModal';
  backdrop.setAttribute('aria-hidden', 'true');

  const modal = el('div', 'search-modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Поиск по сайту');

  const inputRow = el('div', 'search-modal-input-row');
  const iconImg = document.createElement('img');
  iconImg.src = 'assets/icons/search.png';
  iconImg.alt = '';
  iconImg.className = 'i8';
  iconImg.width = 18;
  iconImg.height = 18;

  const input = el('input', 'search-modal-input');
  input.type = 'search';
  input.placeholder = 'Ник игрока, крафт, моб или раздел...';
  input.setAttribute('autocomplete', 'off');

  const escBtn = el('button', 'search-modal-esc', 'ESC');
  escBtn.type = 'button';

  inputRow.append(iconImg, input, escBtn);

  const resultsEl = el('div', 'search-modal-results');
  modal.append(inputRow, resultsEl);
  backdrop.appendChild(modal);
  document.body.appendChild(backdrop);

  let focusedIdx = -1;
  let playerAbort = null;
  let playerTimer = null;

  function closeSearch() {
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = document.getElementById('mobileDrawer')?.classList.contains('is-open') ? 'hidden' : '';
    input.value = '';
    focusedIdx = -1;
    if (playerAbort) playerAbort.abort();
  }

  function openSearch() {
    closeMobileDrawer();
    backdrop.classList.add('is-open');
    backdrop.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    renderResults('');
    setTimeout(() => input.focus(), 20);
  }

  function goTo(url) {
    closeSearch();
    navigateToUrl(url);
  }

  function makeIconRow(item) {
    const btn = el('button', 'search-result-item');
    btn.type = 'button';
    const left = el('div', 'search-result-left');

    const iconWrap = el('span', 'search-result-icon');
    const img = document.createElement('img');
    img.src = item.icon;
    img.alt = '';
    img.className = 'i8';
    img.width = 15;
    img.height = 15;
    iconWrap.appendChild(img);

    const textCol = el('div');
    textCol.style.minWidth = '0';
    const titleNode = el('div', 'search-result-title', item.title);
    const hex = sanitizeHexColor(item.color);
    if (hex) titleNode.style.color = hex;
    textCol.appendChild(titleNode);
    if (item.sub) textCol.appendChild(el('div', 'search-result-sub', item.sub));

    left.append(iconWrap, textCol);
    btn.append(left, el('span', 'search-result-tag', item.tag));
    btn.addEventListener('click', () => goTo(item.url));
    return btn;
  }

  function makePlayerRow(player, opts = {}) {
    const nick = String(player.nickname || '').trim();
    const btn = el('button', 'search-result-item');
    btn.type = 'button';

    const left = el('div', 'search-result-left');
    const avatar = document.createElement('img');
    avatar.className = 'search-result-avatar';
    const v = player.skinUpdatedAt ? `?v=${player.skinUpdatedAt}` : '';
    avatar.src = player.skinHeadUrl || player.avatarUrl || `https://mc-heads.net/avatar/${encodeURIComponent(player.skinName || nick)}/48${v}`;
    avatar.alt = '';
    avatar.width = 28;
    avatar.height = 28;

    const textCol = el('div');
    textCol.style.minWidth = '0';
    const nickRow = el('div', 'search-result-title');
    nickRow.textContent = nick;
    applyNickStyle(nickRow, {
      colorMode: player.colorMode || 'solid',
      colorPrimary: player.colorPrimary || '#e3e8fd',
      colorSecondary: player.colorSecondary || '#b277ff'
    });
    textCol.appendChild(nickRow);

    const badgeObj = BADGE_CATALOG.find((b) => b.id === player.activeBadge);
    if (opts.isHistoryMatch && player.matchedOldNick) {
      textCol.appendChild(el('div', 'search-result-sub', `Ранее: ${player.matchedOldNick}`));
    } else if (badgeObj && badgeObj.id) {
      const sub = el('div', 'search-result-sub');
      sub.style.display = 'inline-flex';
      sub.style.alignItems = 'center';
      sub.style.gap = '0.3rem';
      const isMtn = (badgeObj.collection || '') === 'mettaneko';
      const glyph = createBadgeIcon(badgeObj.icon, isMtn);
      glyph.style.color = isMtn ? '#ffffff' : badgeObj.color;
      glyph.style.setProperty('--badge-icon-size', '14px');
      sub.append(glyph, document.createTextNode(badgeObj.name));
      textCol.appendChild(sub);
    } else {
      textCol.appendChild(el('div', 'search-result-sub', player.sub || 'Открыть профиль игрока'));
    }

    left.append(avatar, textCol);
    const tagsWrap = el('div', 'search-result-tags');
    tagsWrap.style.display = 'inline-flex';
    tagsWrap.style.alignItems = 'center';
    tagsWrap.style.gap = '0.4rem';
    const myNick = (localStorage.getItem('fuzora_my_nick') || '').toLowerCase();
    if (myNick && player.nickname && player.nickname.toLowerCase() === myNick) {
      const selfTag = el('span', 'search-result-tag', 'Это — Вы!');
      selfTag.style.color = '#e3e8fd';
      selfTag.style.borderColor = 'rgba(227,232,253,0.35)';
      selfTag.style.background = 'rgba(227,232,253,0.12)';
      tagsWrap.appendChild(selfTag);
    }
    const tag = el('span', 'search-result-tag', player.role || 'Игрок');
    const rHex = sanitizeHexColor(player.roleColor);
    if (rHex) {
      tag.style.color = rHex;
      tag.style.borderColor = `${rHex}55`;
      tag.style.background = `${rHex}1a`;
    }
    tagsWrap.appendChild(tag);
    btn.append(left, tagsWrap);
    btn.addEventListener('click', () => goTo(`/profile?player=${encodeURIComponent(nick)}`));
    return btn;
  }

  async function renderResults(rawQuery, apiData = null) {
    const q = rawQuery.trim().toLowerCase();
    const wikiItems = await getWikiItems();
    const frag = document.createDocumentFragment();

    const playersList = Array.isArray(apiData)
      ? [...apiData]
      : (Array.isArray(apiData?.players) ? [...apiData.players] : []);
    const seenNicks = new Set(playersList.map((p) => String(p.nickname || '').trim().toLowerCase()).filter(Boolean));
    const maybeList = Array.isArray(apiData?.maybePlayers)
      ? apiData.maybePlayers.filter((p) => {
          const k = String(p.nickname || '').trim().toLowerCase();
          if (!k || seenNicks.has(k)) return false;
          seenNicks.add(k);
          return true;
        })
      : [];

    if (playersList.length) {
      frag.appendChild(el('div', 'search-group-label', 'Игроки'));
      playersList.slice(0, 5).forEach((p) => frag.appendChild(makePlayerRow(p)));
    }

    if (maybeList.length) {
      frag.appendChild(el('div', 'search-group-label', 'Возможно, это...'));
      maybeList.slice(0, 5).forEach((p) => frag.appendChild(makePlayerRow(p, { isHistoryMatch: true })));
    }

    const matchedStatic = STATIC_SECTIONS.filter(
      (s) => !q || s.title.toLowerCase().includes(q) || s.sub.toLowerCase().includes(q)
    ).slice(0, q ? 5 : 6);

    if (matchedStatic.length) {
      frag.appendChild(el('div', 'search-group-label', 'Разделы и правила'));
      matchedStatic.forEach((item) => frag.appendChild(makeIconRow(item)));
    }

    if (q) {
      const matchedWiki = wikiItems
        .filter((w) => w.title.toLowerCase().includes(q) || w.sub.toLowerCase().includes(q))
        .slice(0, 8);
      if (matchedWiki.length) {
        frag.appendChild(el('div', 'search-group-label', 'Вики'));
        matchedWiki.forEach((item) => frag.appendChild(makeIconRow(item)));
      }
    }

    if (!frag.childElementCount) {
      frag.appendChild(el('div', 'search-empty', 'Ничего не найдено. Введите ник игрока (3-16 символов), крафт, моба или раздел.'));
    }

    resultsEl.replaceChildren(frag);
    focusedIdx = -1;
  }

  input.addEventListener('input', () => {
    const val = input.value;
    renderResults(val, null);

    clearTimeout(playerTimer);
    if (playerAbort) playerAbort.abort();

    const clean = val.trim();
    if (clean.length < 2) return;

    playerTimer = setTimeout(async () => {
      playerAbort = new AbortController();
      try {
        const res = await fetch(`${API_BASE}/api/players/search?q=${encodeURIComponent(clean)}&_=${Date.now()}`, {
          signal: playerAbort.signal,
          cache: 'no-store'
        });
        if (!res.ok) return;
        const data = await res.json();
        const players = Array.isArray(data) ? data : (Array.isArray(data.players) ? data.players : []);
        const maybePlayers = Array.isArray(data.maybePlayers) ? data.maybePlayers : [];
        if (input.value.trim() === clean) {
          renderResults(clean, { players, maybePlayers });
        }
      } catch (_) {}
    }, 220);
  });

  input.addEventListener('keydown', (e) => {
    const items = Array.from(resultsEl.querySelectorAll('.search-result-item'));
    if (!items.length) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      focusedIdx = (focusedIdx + 1) % items.length;
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      focusedIdx = (focusedIdx - 1 + items.length) % items.length;
    } else if (e.key === 'Enter' && focusedIdx >= 0 && items[focusedIdx]) {
      e.preventDefault();
      items[focusedIdx].click();
      return;
    } else {
      return;
    }

    items.forEach((elItem, i) => {
      const active = i === focusedIdx;
      elItem.classList.toggle('is-focused', active);
      if (active) elItem.scrollIntoView({ block: 'nearest' });
    });
  });

  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    if (e.target.closest('#globalSearchBtn, [data-open-search]')) {
      e.preventDefault();
      openSearch();
    }
  });

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (backdrop.classList.contains('is-open')) closeSearch();
      else openSearch();
    } else if (e.key === 'Escape' && backdrop.classList.contains('is-open')) {
      closeSearch();
    }
  });

  escBtn.addEventListener('click', closeSearch);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeSearch();
  });

  // Inline live player & site search inside mobile/tablet drawer
  const mobileInput = document.getElementById('mobileDrawerSearchInput');
  const mobileResults = document.getElementById('mobileDrawerSearchResults');
  const mobileClear = document.getElementById('mobileDrawerSearchClear');

  if (mobileInput && mobileResults) {
    let mobileAbort = null;
    let mobileTimer = null;

    function goFromDrawer(url) {
      mobileInput.value = '';
      mobileResults.hidden = true;
      mobileResults.replaceChildren();
      if (mobileClear) mobileClear.hidden = true;
      if (mobileAbort) mobileAbort.abort();
      closeMobileDrawer();
      navigateToUrl(url);
    }

    function makeDrawerIconRow(item) {
      const btn = makeIconRow(item);
      const clone = btn.cloneNode(true);
      clone.addEventListener('click', () => goFromDrawer(item.url));
      return clone;
    }

    function makeDrawerPlayerRow(player, opts = {}) {
      const nick = String(player.nickname || '').trim();
      const btn = makePlayerRow(player, opts);
      const clone = btn.cloneNode(true);
      clone.addEventListener('click', () => goFromDrawer(`/profile?player=${encodeURIComponent(nick)}`));
      return clone;
    }

    async function renderDrawerResults(rawQuery, apiData = null, isLoading = false) {
      const q = rawQuery.trim().toLowerCase();
      if (!q) {
        mobileResults.hidden = true;
        mobileResults.replaceChildren();
        return;
      }

      const wikiItems = await getWikiItems();
      const frag = document.createDocumentFragment();

      const playersList = Array.isArray(apiData)
        ? [...apiData]
        : (Array.isArray(apiData?.players) ? [...apiData.players] : []);
      const seenNicks = new Set(playersList.map((p) => String(p.nickname || '').trim().toLowerCase()).filter(Boolean));
      const maybeList = Array.isArray(apiData?.maybePlayers)
        ? apiData.maybePlayers.filter((p) => {
            const k = String(p.nickname || '').trim().toLowerCase();
            if (!k || seenNicks.has(k)) return false;
            seenNicks.add(k);
            return true;
          })
        : [];

      if (playersList.length) {
        frag.appendChild(el('div', 'search-group-label', 'Игроки'));
        playersList.slice(0, 5).forEach((p) => frag.appendChild(makeDrawerPlayerRow(p)));
      }

      if (maybeList.length) {
        frag.appendChild(el('div', 'search-group-label', 'Возможно, это...'));
        maybeList.slice(0, 4).forEach((p) => frag.appendChild(makeDrawerPlayerRow(p, { isHistoryMatch: true })));
      }

      const matchedStatic = STATIC_SECTIONS.filter(
        (s) => s.title.toLowerCase().includes(q) || s.sub.toLowerCase().includes(q)
      ).slice(0, 4);

      if (matchedStatic.length) {
        frag.appendChild(el('div', 'search-group-label', 'Разделы'));
        matchedStatic.forEach((item) => frag.appendChild(makeDrawerIconRow(item)));
      }

      const matchedWiki = wikiItems
        .filter((w) => w.title.toLowerCase().includes(q) || w.sub.toLowerCase().includes(q))
        .slice(0, 5);

      if (matchedWiki.length) {
        frag.appendChild(el('div', 'search-group-label', 'Вики'));
        matchedWiki.forEach((item) => frag.appendChild(makeDrawerIconRow(item)));
      }

      if (!frag.childElementCount) {
        frag.appendChild(
          el(
            'div',
            'search-empty',
            isLoading ? 'Ищем игроков...' : 'Ничего не найдено. Введите ник игрока, крафт или раздел.'
          )
        );
      }

      mobileResults.replaceChildren(frag);
      mobileResults.hidden = false;
    }

    mobileInput.addEventListener('input', () => {
      const val = mobileInput.value;
      const clean = val.trim();
      if (mobileClear) mobileClear.hidden = clean.length === 0;

      clearTimeout(mobileTimer);
      if (mobileAbort) mobileAbort.abort();

      if (!clean) {
        mobileResults.hidden = true;
        mobileResults.replaceChildren();
        return;
      }

      renderDrawerResults(val, null, clean.length >= 2);
      if (clean.length < 2) return;

      mobileTimer = setTimeout(async () => {
        mobileAbort = new AbortController();
        try {
          const res = await fetch(`${API_BASE}/api/players/search?q=${encodeURIComponent(clean)}&_=${Date.now()}`, {
            signal: mobileAbort.signal,
            cache: 'no-store'
          });
          if (!res.ok) return;
          const data = await res.json();
          const players = Array.isArray(data) ? data : (Array.isArray(data.players) ? data.players : []);
          const maybePlayers = Array.isArray(data.maybePlayers) ? data.maybePlayers : [];
          if (mobileInput.value.trim() === clean) {
            renderDrawerResults(clean, { players, maybePlayers }, false);
          }
        } catch (_) {}
      }, 220);
    });

    if (mobileClear) {
      mobileClear.addEventListener('click', () => {
        mobileInput.value = '';
        mobileClear.hidden = true;
        mobileResults.hidden = true;
        mobileResults.replaceChildren();
        if (mobileAbort) mobileAbort.abort();
        mobileInput.focus();
      });
    }
  }
}
