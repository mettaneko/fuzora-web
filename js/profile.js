import { API_BASE, DEMO_STATE_KEY, apiRequest, getToken, setToken, showToast } from './profile/api.js';
import { BADGE_CATALOG, OWN_ACCENT_STORAGE_KEY, createBadgeIcon, createDefaultState } from './profile/state.js';
import { initBadges } from './profile/badges.js';
import { initColors } from './profile/colors.js';
import { initSkins } from './profile/skins.js';
import { initSecurity } from './profile/security.js';
import { initAdmin } from './profile/admin.js';
import {
  applyNickStyle,
  applySiteAccentColor,
  initAuthPage,
  initHeaderCard,
  restoreOwnSiteAccent,
  syncHeaderAuthButton
} from './profile/header-card.js';

export { API_BASE, BADGE_CATALOG, createBadgeIcon, applyNickStyle, syncHeaderAuthButton, initAuthPage, restoreOwnSiteAccent };

let activePingTimer = null;

function extractProfileIdentifier(params) {
  return (
    params.get('id') ||
    params.get('uniqueId') ||
    params.get('unique_id') ||
    params.get('player') ||
    params.get('username') ||
    params.get('user') ||
    ''
  ).trim();
}

function replaceWithCanonicalProfileUrl(uniqueId) {
  if (!uniqueId) return;
  const canonicalPath = '/profile';
  const canonicalSearch = `?id=${encodeURIComponent(uniqueId)}`;
  const targetUrl = `${canonicalPath}${canonicalSearch}${window.location.hash || ''}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash || ''}`;
  if (currentUrl !== targetUrl) {
    window.history.replaceState(window.history.state, '', targetUrl);
  }
}

export function initProfilePage() {
  const root = document.getElementById('profileApp');
  if (!root) return;

  if (activePingTimer) {
    clearInterval(activePingTimer);
    activePingTimer = null;
  }

  const params = new URLSearchParams(window.location.search);
  const urlToken = params.get('token');
  if (urlToken) {
    getToken();
  }
  syncHeaderAuthButton();

  if (params.get('error') === 'discord_already_linked') showToast('Этот аккаунт Discord уже привязан к другому профилю');
  if (params.get('discord_linked') === '1') showToast('Discord успешно привязан!');
  if (params.get('error') === 'telegram_already_linked') showToast('Этот аккаунт Telegram уже привязан к другому профилю');
  if (params.get('error') === 'telegram_auth_failed') showToast('Не удалось привязать Telegram. Попробуйте снова.');
  if (params.get('telegram_linked') === '1') showToast('Telegram успешно привязан!');

  // Строгое разделение state:
  // - authUser: данные текущего авторизованного пользователя (/api/me)
  // - viewedProfile: данные просматриваемого профиля (/api/profile/:identifier)
  // - activeState: итоговый state для рендера, никогда не смешивающий поля чужого профиля с authUser
  let authUser = null;
  let viewedProfile = null;
  let activeState = createDefaultState();

  const requestedIdentifier = extractProfileIdentifier(params);
  let activeCollection = 'mettaneko';
  let headerCardApi = { syncTabSlider: () => {} };
  let badgesApi = { renderBadges: () => {}, syncSlider: () => {} };
  let colorsApi = { renderColors: () => {}, syncSlider: () => {} };
  let skinsApi = { updateSkinCooldownUI: () => {}, renderSkin3d: () => {}, syncSlider: () => {} };
  let securityApi = { renderSecurity: () => {} };
  let adminApi = { renderAdmin: () => {}, loadDb: () => {} };

  function setOwnState(meData) {
    authUser = meData;
    viewedProfile = null;
    activeState = {
      ...createDefaultState(),
      ...meData,
      isPublicView: false,
      isPrivateView: false,
      notFound: false,
      demo: false
    };
    const uid = String(meData?.unique_id || meData?.uniqueId || '').trim();
    const nick = String(meData?.username || meData?.nickname || '').trim();
    try {
      if (uid && !meData?.needsNick) localStorage.setItem('fuzora_my_id', uid);
      if (nick && !meData?.needsNick) localStorage.setItem('fuzora_my_nick', nick);
    } catch {}
  }

  function setPublicState(profileData) {
    viewedProfile = profileData;
    const isPrivate = Boolean(profileData?.isPrivate);
    activeState = {
      ...createDefaultState(),
      ...profileData,
      isPublicView: true,
      isPrivate,
      isPrivateView: isPrivate,
      notFound: false,
      demo: false
    };
  }

  function setNotFoundState(identifier) {
    viewedProfile = null;
    activeState = {
      ...createDefaultState(),
      nickname: identifier || 'Player',
      isPublicView: true,
      isPrivate: false,
      isPrivateView: false,
      notFound: true,
      demo: false
    };
  }

  const ctx = {
    getState: () => activeState,
    getAuthUser: () => authUser,
    getViewedProfile: () => viewedProfile,
    getActiveCollection: () => activeCollection,
    setActiveCollection: (col) => { activeCollection = col || 'mettaneko'; },
    saveDemo: () => {
      if (activeState.demo) localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(activeState));
    },
    flashButton: (btn, ok) => {
      if (!btn) return;
      btn.classList.add(ok ? 'is-saved' : 'is-error');
      setTimeout(() => btn.classList.remove('is-saved', 'is-error'), 1200);
    },
    render: () => {
      const state = activeState;
      const nickEl = document.getElementById('profileNickText');
      if (nickEl) {
        nickEl.textContent = state.username || state.nickname || 'Player';
        applyNickStyle(nickEl, state);
      }
      const avatarEl = document.getElementById('profileAvatarImg');
      if (avatarEl) {
        avatarEl.src = state.skinHeadUrl || state.avatarUrl || `https://mc-heads.net/avatar/${encodeURIComponent(state.skinName || state.nickname || 'Steve')}/96`;
      }

      const badgeChip = document.getElementById('profileBadgeChip');
      if (badgeChip) {
        const catalog = Array.isArray(state.badgeCatalog) && state.badgeCatalog.length ? state.badgeCatalog : BADGE_CATALOG;
        const catalogMatch = state.activeBadge ? BADGE_CATALOG.find((b) => b.id === state.activeBadge) : null;
        const rawMatch = state.activeBadge ? catalog.find((b) => b.id === state.activeBadge) : null;
        const badgeObj = catalogMatch || rawMatch;
        badgeChip.replaceChildren();
        if (badgeObj && badgeObj.id) {
          badgeChip.classList.remove('is-empty');
          badgeChip.appendChild(createBadgeIcon(badgeObj.icon, badgeObj.collection === 'mettaneko'));
          badgeChip.style.color = state.badgeColor || badgeObj.color || '#e3e8fd';
          badgeChip.title = badgeObj.name;
        } else {
          badgeChip.classList.add('is-empty');
          badgeChip.removeAttribute('title');
        }
      }

      const isPublic = Boolean(state.isPublicView);
      const isPrivateView = Boolean(isPublic && state.isPrivate);
      const isNotFoundView = Boolean(isPublic && state.notFound);
      const isAnyPublicView = isPublic || isNotFoundView;

      const onlineEl = document.getElementById('profileOnlineStatus');
      if (onlineEl) {
        onlineEl.classList.remove('is-server', 'is-site', 'is-offline', 'profile-meta-blurred');
        if (isNotFoundView) {
          onlineEl.classList.add('is-offline');
          onlineEl.innerHTML = '<span class="profile-online-dot"></span>Не в сети';
        } else if (isPrivateView) {
          onlineEl.classList.add('is-offline', 'profile-meta-blurred');
          onlineEl.innerHTML = '<span class="profile-online-dot"></span>Скрыто';
        } else {
          const st = state.onlineStatus || 'offline';
          onlineEl.classList.add(st === 'server' ? 'is-server' : st === 'site' ? 'is-site' : 'is-offline');
          const label = st === 'server' ? 'В игре' : st === 'site' ? 'На сайте' : 'Не в сети';
          onlineEl.innerHTML = `<span class="profile-online-dot"></span>${label}`;
        }
      }

      const regEl = document.getElementById('profileRegisteredAt');
      if (regEl) {
        regEl.classList.toggle('profile-meta-blurred', isPrivateView);
        regEl.textContent = isPrivateView
          ? '••.••.••••'
          : (state.createdAt ? new Date(state.createdAt).toLocaleDateString('ru-RU') : '—');
      }

      const firstJoinEl = document.getElementById('profileFirstJoinAt');
      if (firstJoinEl) {
        firstJoinEl.classList.toggle('profile-meta-blurred', isPrivateView);
        if (isPrivateView) {
          firstJoinEl.textContent = 'Скрыто';
        } else if (state.firstJoinAt) {
          firstJoinEl.textContent = new Date(state.firstJoinAt).toLocaleDateString('ru-RU');
        } else if (!isPublic) {
          firstJoinEl.innerHTML = `<button type="button" class="profile-ip-copy-btn" id="profileCopyIpBtn" title="Скопировать IP-сервера"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span>fzr.mttnk.me</span></button>`;
          const copyBtn = document.getElementById('profileCopyIpBtn');
          if (copyBtn) {
            copyBtn.addEventListener('click', async () => {
              try {
                await navigator.clipboard.writeText('fzr.mttnk.me');
                showToast('IP скопирован!');
              } catch {
                showToast('IP: fzr.mttnk.me');
              }
            });
          }
        } else {
          firstJoinEl.textContent = 'Не заходил';
        }
      }

      const nickHistoryWrap = document.getElementById('profileNickHistoryWrap');
      const nickHistoryTags = document.getElementById('profileNickHistoryTags');
      const nickHistoryHiddenNote = document.getElementById('profileNickHistoryHiddenNote');
      const clearNickHistoryBtn = document.getElementById('profileClearNickHistoryBtn');
      if (nickHistoryWrap && nickHistoryTags) {
        const currentLower = String(state.nickname || '').trim().toLowerCase();
        const rawHistory = Array.isArray(state.nickHistory) ? state.nickHistory : [];
        const seenNicks = new Set(currentLower ? [currentLower] : []);
        const prevNicks = [];
        for (let i = rawHistory.length - 1; i >= 0; i--) {
          const entry = rawHistory[i];
          const candidate = typeof entry === 'string'
            ? entry.trim()
            : String(entry?.oldNick || entry?.nickname || '').trim();
          const lower = candidate.toLowerCase();
          if (!candidate || seenNicks.has(lower)) continue;
          seenNicks.add(lower);
          prevNicks.push(candidate);
        }
        nickHistoryTags.replaceChildren();
        const shouldHideForViewer = isPublic && Boolean(state.hideNickHistory);
        if (clearNickHistoryBtn) {
          clearNickHistoryBtn.hidden = isPublic;
        }
        if (prevNicks.length && !shouldHideForViewer) {
          prevNicks.forEach((nick) => {
            const tag = document.createElement('span');
            tag.className = 'profile-nick-history-tag';
            tag.textContent = nick;
            nickHistoryTags.appendChild(tag);
          });
          if (nickHistoryHiddenNote) {
            nickHistoryHiddenNote.hidden = isPublic || !state.hideNickHistory;
          }
          nickHistoryWrap.hidden = false;
        } else {
          if (nickHistoryHiddenNote) nickHistoryHiddenNote.hidden = true;
          nickHistoryWrap.hidden = true;
        }
      }

      const dcBadge = document.getElementById('badgeStatusDiscord');
      if (dcBadge) {
        const linked = Boolean(state.dcLinked && state.dcId);
        dcBadge.classList.toggle('is-linked', linked);
        if (linked) {
          dcBadge.href = `https://discord.com/users/${state.dcId}`;
          dcBadge.target = '_blank';
          dcBadge.rel = 'noopener noreferrer';
          dcBadge.style.opacity = '1';
          dcBadge.style.pointerEvents = 'auto';
          dcBadge.title = 'Профиль Discord';
        } else {
          dcBadge.removeAttribute('href');
          dcBadge.removeAttribute('target');
          dcBadge.style.opacity = '0.4';
          dcBadge.style.pointerEvents = 'none';
          dcBadge.title = 'Discord не привязан';
        }
      }

      const tgBadge = document.getElementById('badgeStatusTelegram');
      if (tgBadge) {
        const linked = Boolean(state.tgLinked);
        tgBadge.classList.toggle('is-linked', linked);
        if (linked && state.tgUsername) {
          tgBadge.href = `https://t.me/${state.tgUsername}`;
          tgBadge.target = '_blank';
          tgBadge.rel = 'noopener noreferrer';
          tgBadge.style.opacity = '1';
          tgBadge.style.pointerEvents = 'auto';
          tgBadge.title = `Telegram: @${state.tgUsername}`;
        } else if (linked) {
          tgBadge.removeAttribute('href');
          tgBadge.removeAttribute('target');
          tgBadge.style.opacity = '1';
          tgBadge.style.pointerEvents = 'none';
          tgBadge.title = 'Telegram привязан';
        } else {
          tgBadge.removeAttribute('href');
          tgBadge.removeAttribute('target');
          tgBadge.style.opacity = '0.4';
          tgBadge.style.pointerEvents = 'none';
          tgBadge.title = 'Telegram не привязан';
        }
      }

      const privateOverlay = document.getElementById('profilePrivateOverlay');
      if (privateOverlay) {
        privateOverlay.hidden = !isPrivateView;
        const showcaseCard = document.getElementById('profileShowcaseCard');
        const syncPrivateOverlayWidth = () => {
          if (!showcaseCard || privateOverlay.hidden) return;
          const width = Math.round(showcaseCard.getBoundingClientRect().width);
          if (width > 0) {
            privateOverlay.style.width = `${width}px`;
            privateOverlay.style.maxWidth = '100%';
          }
        };
        if (isPrivateView && showcaseCard) {
          syncPrivateOverlayWidth();
          requestAnimationFrame(syncPrivateOverlayWidth);
          if (typeof ResizeObserver !== 'undefined' && !showcaseCard._privateWidthObserver) {
            const observer = new ResizeObserver(syncPrivateOverlayWidth);
            observer.observe(showcaseCard);
            showcaseCard._privateWidthObserver = observer;
          }
        }
      }

      const notFoundOverlay = document.getElementById('profileNotFoundOverlay');
      if (notFoundOverlay) {
        notFoundOverlay.hidden = !isNotFoundView;
      }

      const showcaseCard = document.getElementById('profileShowcaseCard');
      if (showcaseCard) {
        showcaseCard.hidden = isNotFoundView;
      }

      const tabsWrap = document.getElementById('profileSectionTabs')?.closest('.pill-tabs-wrap');
      if (tabsWrap) tabsWrap.hidden = isNotFoundView || isPrivateView;
      const gridEl = document.querySelector('.profile-grid');
      if (gridEl) gridEl.hidden = isNotFoundView || isPrivateView;
      const actionsEl = document.querySelector('.profile-banner-actions');
      if (actionsEl) actionsEl.hidden = isAnyPublicView;
      document.querySelectorAll('[data-profile-tab="account"], [data-profile-tab="security"], [data-profile-tab="admin"]').forEach((b) => {
        if (isAnyPublicView) b.hidden = true;
        else if (b.dataset.profileTab !== 'admin') b.hidden = false;
      });
      ['profileRefreshBtn', 'profileLogoutBtn'].forEach((id) => {
        const b = document.getElementById(id);
        if (b) b.hidden = isAnyPublicView;
      });
      const pill2fa = document.getElementById('profile2faPill');
      if (pill2fa) pill2fa.hidden = isNotFoundView;
      const pillApi = document.getElementById('profileApiPill');
      if (pillApi) pillApi.hidden = isNotFoundView;

      const appearancePanel = document.querySelector('[data-profile-panel="appearance"]');
      const appearanceSubTabsWrap = document.getElementById('appearanceSubTabsWrap');
      const colorsSubPanel = document.querySelector('[data-appearance-panel="colors"]');
      const badgesSubPanel = document.querySelector('[data-appearance-panel="badges"]');
      const skinSubPanel = document.querySelector('[data-appearance-panel="skin"]');
      const accountPanel = document.querySelector('[data-profile-panel="account"]');
      const securityPanel = document.querySelector('[data-profile-panel="security"]');
      const adminPanel = document.querySelector('[data-profile-panel="admin"]');

      if (isAnyPublicView) {
        if (appearancePanel) appearancePanel.hidden = false;
        if (appearanceSubTabsWrap) appearanceSubTabsWrap.hidden = true;
        if (colorsSubPanel) colorsSubPanel.hidden = false;
        if (badgesSubPanel) badgesSubPanel.hidden = false;
        if (skinSubPanel) skinSubPanel.hidden = true;
        if (accountPanel) accountPanel.hidden = true;
        if (securityPanel) securityPanel.hidden = true;
        if (adminPanel) adminPanel.hidden = true;
      }

      const editOnlySelectors = [
        '#colorModeSwitch',
        '#colorSwatches',
        '#nickColorPickersRow',
        '#saveColorBtnWrap',
        '#siteAccentEditorRow',
        '#roleColorEditorRow',
        '#badgeColorEditorRow'
      ];
      editOnlySelectors.forEach((sel) => {
        const elNode = document.querySelector(sel);
        if (elNode) elNode.hidden = isAnyPublicView;
      });
      ['#siteAccentEditorRow', '#roleColorEditorRow'].forEach((sel) => {
        const sectionCard = document.querySelector(sel)?.closest('.color-section-card');
        if (sectionCard) sectionCard.hidden = isAnyPublicView;
      });
      const publicStyleBox = document.getElementById('publicStyleBox');
      if (publicStyleBox) publicStyleBox.hidden = !isAnyPublicView;

      const adminTabBtn = document.getElementById('adminTabBtn');
      if (adminTabBtn) {
        const roleLower = String(state.role || '').trim().toLowerCase();
        const isAdmin = !isPublic && (
          Boolean(state.isAdmin) ||
          roleLower === 'owner' ||
          roleLower === 'admin' ||
          roleLower === 'владелец' ||
          String(state.nickname || '').toLowerCase() === 'mettaneko'
        );
        adminTabBtn.hidden = !isAdmin;
      }

      if (!isPublic && !state.demo) {
        if (state.accentColor) {
          localStorage.setItem(OWN_ACCENT_STORAGE_KEY, state.accentColor);
        } else {
          localStorage.removeItem(OWN_ACCENT_STORAGE_KEY);
        }
      }
      if (state.accentColor) {
        applySiteAccentColor(state.accentColor);
      } else if (!isPublic) {
        applySiteAccentColor(null);
      }

      try { badgesApi.renderBadges?.(); } catch (e) { console.error('[profile:render:badges]', e); }
      try { colorsApi.renderColors?.(); } catch (e) { console.error('[profile:render:colors]', e); }
      try { skinsApi.renderSkin3d?.(); } catch (e) { console.error('[profile:render:skins]', e); }
      try { skinsApi.updateSkinCooldownUI?.(); } catch (e) { console.error('[profile:render:skinCooldown]', e); }
      try { ctx.updateSkinModelUI?.(); } catch (e) { console.error('[profile:render:skinModel]', e); }
      try { securityApi.renderSecurity?.(); } catch (e) { console.error('[profile:render:security]', e); }
      try { adminApi.renderAdmin?.(); } catch (e) { console.error('[profile:render:admin]', e); }
      ctx.syncSliders?.(false);
      requestAnimationFrame(() => ctx.syncSliders?.(false));
    }
  };

  ctx.syncSliders = (animate = false, opts = {}) => {
    if (!opts.skipTabs) headerCardApi.syncTabSlider?.(animate);
    if (!opts.skipBadges) badgesApi.syncSlider?.(animate);
    if (!opts.skipColors) colorsApi.syncSlider?.(animate);
    if (!opts.skipSkins) skinsApi.syncSlider?.(animate);
  };

  try { headerCardApi = initHeaderCard(ctx); } catch (e) { console.error('[profile:header-card]', e); }
  try { badgesApi = initBadges(ctx); } catch (e) { console.error('[profile:badges]', e); }
  try { colorsApi = initColors(ctx); } catch (e) { console.error('[profile:colors]', e); }
  try { skinsApi = initSkins(ctx); } catch (e) { console.error('[profile:skins]', e); }
  try { securityApi = initSecurity(ctx); } catch (e) { console.error('[profile:security]', e); }
  try { adminApi = initAdmin(ctx); } catch (e) { console.error('[profile:admin]', e); }

  document.getElementById('adminTabBtn')?.addEventListener('click', () => {
    adminApi.loadDb?.(true);
  });

  document.getElementById('profileRefreshBtn')?.addEventListener('click', async () => {
    const tok = getToken();
    if (!tok || activeState.isPublicView) return;
    try {
      const meData = await apiRequest('/api/me');
      setOwnState(meData);
      ctx.render();
      showToast('Профиль обновлён');
    } catch (err) {
      showToast(`Ошибка: ${err.message}`);
    }
  });

  function startOwnPresencePing() {
    const doPing = () => {
      if (!getToken() || activeState.isPublicView) return;
      apiRequest('/api/profile/ping', { method: 'POST' })
        .then((res) => {
          if (res?.onlineStatus && activeState.onlineStatus !== res.onlineStatus) {
            activeState.onlineStatus = res.onlineStatus;
            ctx.render();
          }
        })
        .catch(() => {});
    };
    doPing();
    activePingTimer = setInterval(doPing, 60000);
  }

  (async () => {
    const tok = getToken();

    // 1. Загружаем текущего авторизованного пользователя отдельно в authUser (если есть токен)
    if (tok) {
      try {
        authUser = await apiRequest('/api/me');
        const uid = String(authUser?.unique_id || authUser?.uniqueId || '').trim();
        const nick = String(authUser?.username || authUser?.nickname || '').trim();
        if (uid && !authUser?.needsNick) localStorage.setItem('fuzora_my_id', uid);
        if (nick && !authUser?.needsNick) localStorage.setItem('fuzora_my_nick', nick);
      } catch (err) {
        if (err?.status === 401) {
          setToken('');
          authUser = null;
          syncHeaderAuthButton();
          if (!requestedIdentifier && window.location.pathname !== '/auth') {
            window.location.href = '/auth';
            return;
          }
        } else if (!requestedIdentifier) {
          showToast(`Ошибка загрузки профиля: ${err?.message || 'Сервер недоступен'}`);
        }
      }
    }

    // 2. Если в URL указан идентификатор игрока (?id=... или ?player=...) — грузим через единый эндпоинт
    if (requestedIdentifier) {
      try {
        const profileData = await apiRequest(`/api/profile/${encodeURIComponent(requestedIdentifier)}`);
        const canonicalId = String(profileData?.unique_id || profileData?.uniqueId || '').trim();

        // Тихо заменяем URL на канонический /profile?id=<unique_id> без .html
        if (canonicalId) {
          replaceWithCanonicalProfileUrl(canonicalId);
        }

        const authId = String(authUser?.unique_id || authUser?.uniqueId || '').trim().toLowerCase();
        const isOwnProfile = Boolean(authUser && !authUser.needsNick && authId && canonicalId && authId === canonicalId.toLowerCase());

        if (isOwnProfile) {
          setOwnState(authUser);
          startOwnPresencePing();
        } else {
          setPublicState(profileData);
        }
      } catch (err) {
        if (err?.status === 404 || err?.message === 'player_not_found') {
          setNotFoundState(requestedIdentifier);
        } else {
          showToast(`Ошибка загрузки профиля: ${err?.message || 'Сервер недоступен'}`);
          setNotFoundState(requestedIdentifier);
        }
      }
      ctx.render();
      return;
    }

    // 3. Без идентификатора в URL — открываем свой профиль (authUser)
    if (authUser) {
      setOwnState(authUser);
      startOwnPresencePing();
    }
    ctx.render();
  })();
}
