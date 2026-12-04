export const TOKEN_KEY = 'fuzora_auth_token';
export const DEMO_STATE_KEY = 'fuzora_demo_profile';

export const API_BASE = window.FUZORA_API_BASE ?? 'https://api.fuzora.mttnk.me:38443';

// One-time extraction: runs on first getToken() call to handle OAuth redirect
// tokens from URL before any localStorage check.
let _urlTokenExtracted = false;

function _extractUrlToken() {
  if (_urlTokenExtracted) return;
  _urlTokenExtracted = true;

  const params = new URLSearchParams(window.location.search);
  const urlToken = params.get('token');
  console.log('[fuzora:auth] _extractUrlToken called, URL:', window.location.href, 'token found:', !!urlToken);
  if (urlToken) {
    try {
      localStorage.setItem(TOKEN_KEY, urlToken);
      console.log('[fuzora:auth] Token saved to localStorage, length:', urlToken.length);
    } catch (e) {
      console.error('[fuzora:auth] Failed to save token to localStorage:', e);
    }
    // Clean the URL: remove ?token=xxx so reload doesn't re-trigger
    const cleanUrl = window.location.pathname + window.location.hash;
    if (window.location.search) {
      history.replaceState(null, '', cleanUrl);
      console.log('[fuzora:auth] URL cleaned to:', cleanUrl);
    }
  }
}

export function getToken() {
  // Extract URL token BEFORE checking localStorage — this ensures that on
  // the very first page load after an OAuth redirect (e.g. /profile?token=xxx),
  // the token is saved to localStorage synchronously, before any header or
  // auth-state check runs.
  _extractUrlToken();

  const stored = localStorage.getItem(TOKEN_KEY);
  if (stored) return stored;

  // Legacy fallback: if _extractUrlToken was bypassed, try again here.
  const params = new URLSearchParams(window.location.search);
  const urlToken = params.get('token');
  if (urlToken) {
    localStorage.setItem(TOKEN_KEY, urlToken);
    const cleanUrl = window.location.pathname + window.location.hash;
    if (window.location.search) {
      history.replaceState(null, '', cleanUrl);
    }
    return urlToken;
  }
  return '';
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function clearAllAuthStorage() {
  const keysToRemove = [
    TOKEN_KEY,
    DEMO_STATE_KEY,
    'fuzora_my_id',
    'fuzora_my_nick',
    'fuzora_profile_cache',
    'fuzora_user',
    'fuzora_own_accent'
  ];
  keysToRemove.forEach((k) => {
    try { localStorage.removeItem(k); } catch {}
    try { sessionStorage.removeItem(k); } catch {}
  });
  try {
    document.cookie.split(';').forEach((c) => {
      const name = c.split('=')[0].trim();
      if (name && /fuzora|auth|token|session/i.test(name)) {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
      }
    });
  } catch {}
}

export async function logoutUser() {
  const token = getToken();
  if (token) {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
    } catch {}
  }
  clearAllAuthStorage();
  try {
    const root = document.documentElement;
    root.style.removeProperty('--accent');
    root.style.removeProperty('--accent-hover');
    root.style.removeProperty('--accent-rgb');
    root.style.removeProperty('--accent-glow');
  } catch {}
  window.location.href = '/auth';
}

export async function apiRequest(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export function showToast(msg) {
  let elNode = document.getElementById('profileToast');
  if (!elNode) {
    elNode = document.createElement('div');
    elNode.id = 'profileToast';
    elNode.className = 'profile-toast';
    elNode.setAttribute('role', 'status');
    elNode.setAttribute('aria-live', 'polite');
    document.body.appendChild(elNode);
  }
  elNode.textContent = msg;
  elNode.classList.add('is-visible');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => elNode.classList.remove('is-visible'), 2800);
}

let _authConfigPromise = null;
export function fetchAuthConfig() {
  if (!_authConfigPromise) {
    _authConfigPromise = fetch(`${API_BASE}/api/auth/config`)
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}));
  }
  return _authConfigPromise;
}

export async function mountTelegramWidget(container, callbackName, { size = 'large', emptyText = 'Telegram-виджет не настроен (укажите TELEGRAM_BOT_USERNAME на сервере)' } = {}) {
  if (!container) return false;
  container.innerHTML = '';
  const cfg = await fetchAuthConfig();
  const botUsername = String(cfg?.telegramBotUsername || '').replace(/^@/, '').trim();
  if (!botUsername) {
    const note = document.createElement('span');
    note.style.cssText = 'font-size:12px;color:var(--text-muted);text-align:center;';
    note.textContent = emptyText;
    container.appendChild(note);
    return false;
  }
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://telegram.org/js/telegram-widget.js?22';
  script.setAttribute('data-telegram-login', botUsername);
  script.setAttribute('data-size', size);
  script.setAttribute('data-radius', '10');
  script.setAttribute('data-onauth', `${callbackName}(user)`);
  script.setAttribute('data-request-access', 'write');
  container.appendChild(script);
  return true;
}
