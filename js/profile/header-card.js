import { API_BASE, apiRequest, getToken, setToken, showToast, DEMO_STATE_KEY, TOKEN_KEY } from './api.js';
import { DEFAULT_ACCENT_COLOR, OWN_ACCENT_STORAGE_KEY, clampAccentLightness, createBadgeIcon } from './state.js';
import { ensureActiveSlider, ensureGlideHoverSlider, observeSlider, positionSlider } from '../sliders.js';

export function applySiteAccentColor(hex) {
  const clean = /^#[0-9a-fA-F]{6}$/.test(String(hex || '').trim()) ? clampAccentLightness(String(hex).trim().toLowerCase(), 60) : DEFAULT_ACCENT_COLOR;
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  const root = document.documentElement;
  root.style.setProperty('--accent', clean);
  root.style.setProperty('--accent-rgb', `${r}, ${g}, ${b}`);
  root.style.setProperty('--accent-soft', `rgba(${r}, ${g}, ${b}, 0.14)`);
  root.style.setProperty('--accent-site', clean);
  root.style.setProperty('--accent-site-hover', '#ffffff');
  root.style.setProperty('--accent-site-soft', `rgba(${r}, ${g}, ${b}, 0.14)`);
  root.style.setProperty('--accent-site-border', `rgba(${r}, ${g}, ${b}, 0.35)`);
}

export function restoreOwnSiteAccent() {
  const cached = localStorage.getItem(OWN_ACCENT_STORAGE_KEY);
  if (cached) {
    applySiteAccentColor(cached);
    return;
  }
  applySiteAccentColor(null);
}

export function applyNickStyle(elNode, profile) {
  if (!elNode || !profile) return;
  const primary = /^#[0-9a-fA-F]{6}$/.test(profile.colorPrimary || '') ? profile.colorPrimary : '#e3e8fd';
  const secondary = /^#[0-9a-fA-F]{6}$/.test(profile.colorSecondary || '') ? profile.colorSecondary : '#b277ff';
  if (profile.colorMode === 'gradient') {
    elNode.style.background = `linear-gradient(90deg, ${primary}, ${secondary})`;
    elNode.style.webkitBackgroundClip = 'text';
    elNode.style.backgroundClip = 'text';
    elNode.style.color = 'transparent';
    elNode.style.webkitTextFillColor = 'transparent';
  } else {
    elNode.style.background = 'none';
    elNode.style.webkitBackgroundClip = '';
    elNode.style.backgroundClip = '';
    elNode.style.color = primary;
    elNode.style.webkitTextFillColor = primary;
  }
}

function resolveProfileAvatarUrl(data, fallbackNick = '') {
  if (data?.skinHeadUrl) return data.skinHeadUrl;
  const skinKey = data?.skinName || data?.nickname || fallbackNick || 'Steve';
  return `https://mc-heads.net/avatar/${encodeURIComponent(skinKey)}/96`;
}

function syncMobileDrawerAuth(isLoggedIn, nick, avatarUrl) {
  const link = document.getElementById('mobileDrawerAuthLink');
  if (!link) return;
  const icon = document.getElementById('mobileDrawerAuthIcon');
  const title = document.getElementById('mobileDrawerAuthTitle');
  const sub = document.getElementById('mobileDrawerAuthSub');

  if (isLoggedIn) {
    link.href = '/profile';
    link.dataset.route = '/profile';
    if (title) title.textContent = nick || 'Профиль';
    if (sub) sub.textContent = 'Открыть профиль игрока';
    if (icon) {
      icon.src = avatarUrl || resolveProfileAvatarUrl(null, nick);
      icon.classList.remove('i8--invert-light');
      icon.classList.add('is-avatar');
    }
  } else {
    link.href = '/auth';
    link.dataset.route = '/auth';
    if (title) title.textContent = 'Авторизация';
    if (sub) sub.textContent = 'Войти через Discord или Telegram';
    if (icon) {
      icon.src = '/assets/icons/login.png';
      icon.classList.add('i8--invert-light');
      icon.classList.remove('is-avatar');
    }
  }
}

export function syncHeaderAuthButton() {
  const btn = document.querySelector('.header-auth-btn');
  if (!btn) return;
  const label = btn.querySelector('.header-auth-label');
  const btnIcon = btn.querySelector('img');
  const tok = getToken();
  const cachedNick = (localStorage.getItem('fuzora_my_nick') || '').trim();
  let cachedProfile = null;
  try {
    cachedProfile = JSON.parse(localStorage.getItem('fuzora_profile_cache') || 'null');
  } catch {}

  if (tok) {
    const nick = cachedProfile?.nickname || cachedNick;
    const avatarSrc = cachedProfile ? resolveProfileAvatarUrl(cachedProfile, nick) : (nick ? resolveProfileAvatarUrl(null, nick) : '');
    btn.href = '/profile';
    btn.dataset.route = '/profile';
    btn.setAttribute('aria-label', nick ? `Профиль ${nick}` : 'Профиль');
    if (label) label.textContent = 'Профиль';
    if (btnIcon && avatarSrc) {
      btnIcon.src = avatarSrc;
      btnIcon.className = 'header-auth-avatar';
      btnIcon.width = 22;
      btnIcon.height = 22;
    }
    syncMobileDrawerAuth(true, nick, avatarSrc);

    const needsSync = !window.__fuzoraHeaderProfileSynced && !document.getElementById('profileApp');
    if (needsSync) {
      window.__fuzoraHeaderProfileSynced = true;
      apiRequest('/api/me')
        .then((data) => {
          if (data?.nickname) {
            try {
              localStorage.setItem('fuzora_my_nick', data.nickname);
              localStorage.setItem('fuzora_profile_cache', JSON.stringify({
                nickname: data.nickname,
                skinName: data.skinName || '',
                skinHeadUrl: data.skinHeadUrl || ''
              }));
            } catch {}
          }
          if (data?.accentColor) {
            localStorage.setItem(OWN_ACCENT_STORAGE_KEY, data.accentColor);
            applySiteAccentColor(data.accentColor);
          }
          const freshAvatar = resolveProfileAvatarUrl(data, cachedNick);
          if (freshAvatar && btnIcon) {
            btnIcon.src = freshAvatar;
            btnIcon.className = 'header-auth-avatar';
            btnIcon.width = 22;
            btnIcon.height = 22;
          }
          syncMobileDrawerAuth(true, data?.nickname || cachedNick, freshAvatar);
        })
        .catch((err) => {
          // Invalid token in header — clear it to prevent broken state
          if (err?.status === 401) {
            setToken('');
            syncMobileDrawerAuth(false, '', '');
            // Avoid redirect loop: only redirect if we're not already on /auth
            if (window.location.pathname !== '/auth') {
              window.location.href = '/auth';
            }
          }
        });
    }
  } else {
    btn.href = '/auth';
    btn.dataset.route = '/auth';
    btn.setAttribute('aria-label', 'Войти');
    if (label) label.textContent = 'Войти';
    if (btnIcon) {
      btnIcon.src = '/assets/icons/login.png';
      btnIcon.className = 'i8 i8--invert-dark';
      btnIcon.width = 16;
      btnIcon.height = 16;
    }
    syncMobileDrawerAuth(false, '', '');
  }
}

export function initAuthPage() {
  const dcBtn = document.getElementById('dcOAuthBtn');
  const tgBtn = document.getElementById('tgOAuthBtn');
  const regForm = document.getElementById('oauthRegisterForm');
  if (!dcBtn && !tgBtn && !regForm) return;

  if (dcBtn) dcBtn.href = `${API_BASE}/api/auth/discord`;
  if (tgBtn) tgBtn.href = `${API_BASE}/api/auth/telegram`;

  const authMainWrap = document.getElementById('authMainWrap');
  const authDesc = document.getElementById('authDesc');
  const nickInput = document.getElementById('oauthNickInput');
  const completeBtn = document.getElementById('oauthCompleteBtn');
  const regMsg = document.getElementById('oauthRegisterMsg');
  const tgMsg = document.getElementById('telegramAuthMsg');

  function showOauthNickStep(provider, oauthToken) {
    if (authMainWrap) authMainWrap.style.display = 'none';
    if (authDesc) {
      authDesc.textContent = provider === 'discord'
        ? 'Выберите игровой ник для завершения регистрации через Discord.'
        : 'Выберите игровой ник для завершения регистрации через Telegram.';
    }
    if (!regForm) return;
    regForm.style.display = 'flex';
    const completeEndpoint = provider === 'discord' ? '/api/auth/discord/complete' : '/api/auth/telegram/complete';
    regForm.onsubmit = async (e) => {
      e.preventDefault();
      if (regMsg) regMsg.textContent = '';
      const nick = String(nickInput?.value || '').trim();
      if (!/^[a-zA-Z0-9_]{3,16}$/.test(nick)) {
        if (regMsg) regMsg.textContent = 'Никнейм должен содержать 3-16 символов: латиница, цифры или _';
        return;
      }
      if (completeBtn) {
        completeBtn.disabled = true;
        completeBtn.textContent = 'Создание...';
      }
      try {
        const res = await fetch(API_BASE + completeEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: oauthToken, nickname: nick })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Ошибка регистрации');
        setToken(data.token);
        try {
          if (data.nickname) localStorage.setItem('fuzora_my_nick', data.nickname);
        } catch {}
        window.location.href = '/profile?token=' + encodeURIComponent(data.token);
      } catch (err) {
        if (regMsg) regMsg.textContent = err.message;
      } finally {
        if (completeBtn) {
          completeBtn.disabled = false;
          completeBtn.textContent = 'Создать профиль и войти';
        }
      }
    };
  }

  const params = new URLSearchParams(window.location.search);
  const discordToken = params.get('discord_register');
  const telegramToken = params.get('telegram_register');
  if (discordToken) {
    showOauthNickStep('discord', discordToken);
    return;
  }
  if (telegramToken) {
    showOauthNickStep('telegram', telegramToken);
    return;
  }

  const authErr = params.get('error');
  if (authErr === 'telegram_auth_failed' && tgMsg) {
    tgMsg.textContent = 'Не удалось войти через Telegram. Попробуйте снова.';
  } else if (authErr && tgMsg) {
    tgMsg.textContent = 'Ошибка авторизации. Попробуйте снова.';
  }
}

export function initHeaderCard(ctx) {
  const tabsWrap = document.getElementById('profileSectionTabs');
  const tabsSlider = document.getElementById('profileSectionSlider') || ensureActiveSlider(tabsWrap);
  const tabs = document.querySelectorAll('[data-profile-tab]');
  const panels = document.querySelectorAll('[data-profile-panel]');
  const subTabsWrap = document.getElementById('appearanceSubTabs');
  const subTabsSlider = document.getElementById('appearanceSubSlider') || ensureActiveSlider(subTabsWrap);
  const subTabs = document.querySelectorAll('[data-appearance-tab]');
  const subPanels = document.querySelectorAll('[data-appearance-panel]');
  const secSubTabsWrap = document.getElementById('securitySubTabs');
  const secSubTabsSlider = document.getElementById('securitySubSlider') || ensureActiveSlider(secSubTabsWrap);
  const secSubTabs = document.querySelectorAll('[data-security-tab]');
  const secSubPanels = document.querySelectorAll('[data-security-panel]');
  let skipSyncUntil = 0;

  function syncTabSlider(animate = false) {
    if (!animate && Date.now() < skipSyncUntil) return;
    positionSlider(tabsWrap, tabsSlider, '.pill-tab.is-active', animate);
    if (subTabsWrap && subTabsSlider) {
      positionSlider(subTabsWrap, subTabsSlider, '.pill-tab.is-active', animate);
    }
    if (secSubTabsWrap && secSubTabsSlider) {
      positionSlider(secSubTabsWrap, secSubTabsSlider, '.pill-tab.is-active', animate);
    }
  }

  if (tabsWrap) {
    ensureGlideHoverSlider(tabsWrap, '.pill-tab', true);
    observeSlider(tabsWrap, () => syncTabSlider(false));
  }
  if (subTabsWrap) {
    ensureGlideHoverSlider(subTabsWrap, '.pill-tab', true);
    observeSlider(subTabsWrap, () => positionSlider(subTabsWrap, subTabsSlider, '.pill-tab.is-active', false));
  }
  if (secSubTabsWrap) {
    ensureGlideHoverSlider(secSubTabsWrap, '.pill-tab', true);
    observeSlider(secSubTabsWrap, () => positionSlider(secSubTabsWrap, secSubTabsSlider, '.pill-tab.is-active', false));
  }

  function switchSecuritySubTab(subKey, animate = true) {
    secSubTabs.forEach((t) => {
      const active = t.dataset.securityTab === subKey;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    if (secSubTabsWrap && secSubTabsSlider) {
      positionSlider(secSubTabsWrap, secSubTabsSlider, '.pill-tab.is-active', animate);
    }
    secSubPanels.forEach((p) => {
      const show = p.dataset.securityPanel === subKey;
      p.hidden = !show;
      if (show) {
        p.classList.remove('is-panel-entering');
        void p.offsetWidth;
        p.classList.add('is-panel-entering');
      }
    });
    ctx.syncSliders?.(false, { skipTabs: true });
    requestAnimationFrame(() => ctx.syncSliders?.(false, { skipTabs: true }));
  }

  secSubTabs.forEach((t) => {
    t.addEventListener('click', () => switchSecuritySubTab(t.dataset.securityTab, true));
  });

  function switchAppearanceSubTab(subKey, animate = true) {
    subTabs.forEach((t) => {
      const active = t.dataset.appearanceTab === subKey;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    if (subTabsWrap && subTabsSlider) {
      positionSlider(subTabsWrap, subTabsSlider, '.pill-tab.is-active', animate);
    }
    subPanels.forEach((p) => {
      const show = p.dataset.appearancePanel === subKey;
      p.hidden = !show;
      if (show) {
        p.classList.remove('is-panel-entering');
        void p.offsetWidth;
        p.classList.add('is-panel-entering');
      }
    });
    ctx.syncSliders?.(false, { skipTabs: true });
    requestAnimationFrame(() => ctx.syncSliders?.(false, { skipTabs: true }));
    if (subKey === 'skin' && window.__fuzoraRenderSkin3d) {
      window.__fuzoraRenderSkin3d();
    }
  }

  subTabs.forEach((t) => {
    t.addEventListener('click', () => switchAppearanceSubTab(t.dataset.appearanceTab, true));
  });

  function switchTab(key, animate = true) {
    tabs.forEach((t) => {
      const active = t.dataset.profileTab === key;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-selected', String(active));
    });
    if (animate) skipSyncUntil = Date.now() + 260;
    syncTabSlider(animate);
    panels.forEach((p) => {
      const show = p.dataset.profilePanel === key;
      p.hidden = !show;
      if (show) {
        p.classList.remove('is-panel-entering');
        void p.offsetWidth;
        p.classList.add('is-panel-entering');
      }
    });
    ctx.syncSliders?.(false, { skipTabs: true });
    requestAnimationFrame(() => ctx.syncSliders?.(false, { skipTabs: true }));
    if (key === 'appearance') {
      if (subTabsWrap && subTabsSlider) {
        positionSlider(subTabsWrap, subTabsSlider, '.pill-tab.is-active', false);
      }
      const activeSub = document.querySelector('[data-appearance-tab].is-active')?.dataset.appearanceTab;
      if (activeSub === 'skin' && window.__fuzoraRenderSkin3d) {
        window.__fuzoraRenderSkin3d();
      }
    }
    if (key === 'security' && secSubTabsWrap && secSubTabsSlider) {
      positionSlider(secSubTabsWrap, secSubTabsSlider, '.pill-tab.is-active', false);
    }
  }

  tabs.forEach((t) => {
    t.addEventListener('click', () => switchTab(t.dataset.profileTab, true));
  });

  syncTabSlider(false);
  document.fonts?.ready.then(() => ctx.syncSliders?.(false));
  window.addEventListener('resize', () => ctx.syncSliders?.(false));

  return { switchTab, syncTabSlider };
}
