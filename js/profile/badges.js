import { el } from '../sanitize.js';
import { apiRequest, showToast } from './api.js';
import { BADGE_CATALOG, createBadgeIcon, isImageBadge } from './state.js';
import { ensureGlideHoverSlider, observeSlider, positionSlider } from '../sliders.js';

export function initBadges(ctx) {
  const badgesGrid = document.getElementById('badgesGrid');
  if (!badgesGrid) return { renderBadges: () => {}, syncSlider: () => {} };

  const collectionWrap = document.getElementById('badgeCollectionTabs');
  const collectionSlider = document.getElementById('badgeCollectionSlider');
  const syncSlider = (animate = false) => positionSlider(collectionWrap, collectionSlider, '.pill-tab.is-active', animate);
  ensureGlideHoverSlider(collectionWrap, '.pill-tab', true);
  observeSlider(collectionWrap, syncSlider);
  syncSlider(false);

  const collectionTabs = document.querySelectorAll('[data-badge-collection]');
  collectionTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const col = tab.dataset.badgeCollection || 'mettaneko';
      ctx.setActiveCollection?.(col);
      collectionTabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      syncSlider(true);
      renderBadges();
    });
  });

  function getCatalog() {
    const removedIds = new Set(['mtn_5', 'mtn_6', 'mtn_7', 'metta5', 'metta6', 'metta7', 'niko_1', 'niko_2', 'niko_3', 'niko_4']);
    const state = ctx.getState();
    const serverCatalog = Array.isArray(state.badgeCatalog) ? state.badgeCatalog : [];
    const byId = new Map();
    BADGE_CATALOG.filter((b) => !removedIds.has(b.id)).forEach((b) => byId.set(b.id, b));
    serverCatalog.forEach((b) => {
      if (!b || !b.id || removedIds.has(b.id)) return;
      const existing = byId.get(b.id);
      if (existing) {
        const isPua = /[\uE000-\uF8FF]/.test(String(b.icon || ''));
        byId.set(b.id, {
          ...existing,
          ...b,
          icon: isPua && existing.icon ? existing.icon : (b.icon || existing.icon),
          name: existing.name || b.name
        });
      } else {
        byId.set(b.id, b);
      }
    });
    return Array.from(byId.values());
  }

  function renderBadges() {
    const state = ctx.getState();
    const activeCollection = ctx.getActiveCollection();
    const frag = document.createDocumentFragment();

    if (state.isPublicView && state.notFound) {
      frag.appendChild(el('p', 'profile-note-muted', `Игрока «${state.nickname}» нет на проекте Fuzora.`));
      badgesGrid.replaceChildren(frag);
      return;
    }
    if (state.isPublicView && state.isPrivateView) {
      frag.appendChild(el('p', 'profile-note-muted', 'Этот игрок закрыл свой профиль от просмотра.'));
      badgesGrid.replaceChildren(frag);
      return;
    }

    const catalog = getCatalog();
    const visibleBadges = state.isPublicView
      ? catalog.filter((b) => b.id && state.unlockedBadges.includes(b.id) && (b.collection || 'standard') === activeCollection)
      : catalog.filter((b) => !b.id || (b.collection || 'standard') === activeCollection);

    if (state.isPublicView && !visibleBadges.length) {
      frag.appendChild(el('p', 'profile-note-muted', 'В этой коллекции у игрока пока нет открытых бейджиков.'));
      badgesGrid.replaceChildren(frag);
      return;
    }

    visibleBadges.forEach((badge, idx) => {
      const unlocked = !badge.id || state.unlockedBadges.includes(badge.id);
      const selected = state.activeBadge === badge.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `badge-item${selected ? ' is-selected' : ''}${unlocked ? '' : ' is-locked'}`;
      btn.style.setProperty('--badge-index', String(idx));
      btn.disabled = !unlocked || state.isPublicView;
      if (!unlocked) {
        btn.style.filter = 'grayscale(1)';
        btn.style.opacity = '0.45';
      }

      const top = el('div', 'badge-item-top');
      const symWrap = el('span', 'badge-symbol');
      const isImg = isImageBadge(badge);
      symWrap.style.color = isImg ? '#ffffff' : badge.color;
      symWrap.appendChild(createBadgeIcon(badge.icon, isImg));
      top.appendChild(symWrap);
      top.appendChild(el('span', 'badge-state', selected ? 'Выбран' : unlocked ? 'Доступен' : 'Закрыт'));

      btn.appendChild(top);
      btn.appendChild(el('div', 'badge-name', badge.name));
      btn.appendChild(el('div', 'badge-desc', badge.desc));

      btn.addEventListener('click', async () => {
        state.activeBadge = badge.id;
        ctx.render();
        ctx.saveDemo();
        if (!state.demo) {
          try {
            await apiRequest('/api/profile/badge', {
              method: 'POST',
              body: JSON.stringify({ badgeId: badge.id })
            });
            showToast(`Бейджик «${badge.name}» применён!`);
          } catch (err) {
            showToast(`Ошибка: ${err.message}`);
          }
        } else {
          showToast(`Бейджик «${badge.name}» выбран (предпросмотр)`);
        }
      });
      frag.appendChild(btn);
    });
    badgesGrid.replaceChildren(frag);
  }

  return { renderBadges, syncSlider };
}
