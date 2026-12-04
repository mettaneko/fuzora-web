import { normalizeRoute, syncNavActiveAndSlider, closeMobileDrawer } from './navigation.js';

const pageCache = new Map();
let navToken = 0;

function stripHtmlFromPathname(pathname) {
  let clean = (pathname || '/')
    .replace(/\/index\.html$/i, '/')
    .replace(/\.html$/i, '');
  if (clean.length > 1) clean = clean.replace(/\/+$/, '');
  return clean || '/';
}

// Чистим старые ссылки с .html или лишним слешем в адресной строке (/profile.html?id=1 -> /profile?id=1)
(function cleanInitialUrl() {
  const cleanPath = stripHtmlFromPathname(window.location.pathname);
  if (cleanPath !== window.location.pathname) {
    history.replaceState(history.state, '', cleanPath + window.location.search + window.location.hash);
  }
  try { sessionStorage.removeItem('__fuzora_404_guard'); } catch (_) {}
})();

function getCacheKey(urlObj) {
  return normalizeRoute(urlObj.pathname);
}

async function fetchPageDoc(urlObj) {
  const key = getCacheKey(urlObj);
  if (pageCache.has(key)) return pageCache.get(key);

  const cleanPath = stripHtmlFromPathname(urlObj.pathname);
  const candidates = [cleanPath];
  if (cleanPath !== '/') {
    candidates.push(`${cleanPath}.html`);
  } else {
    candidates.push('/index.html');
  }

  for (const target of candidates) {
    try {
      const fetchUrl = target + (urlObj.search || '');
      const res = await fetch(fetchUrl, { headers: { 'X-Requested-With': 'pjax' } });
      if (res.ok) {
        const html = await res.text();
        pageCache.set(key, html);
        return html;
      }
    } catch (_) {}
  }
  throw new Error('Failed to load page');
}

export function scrollToHashOrTop(hash, smooth) {
  if (hash) {
    const target = document.getElementById(hash.slice(1));
    if (target) {
      target.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
      return;
    }
  }
  window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'instant' });
}

let pjaxNavigateFn = null;

export function navigateToUrl(rawUrl) {
  const urlObj = new URL(rawUrl, window.location.href);
  urlObj.pathname = stripHtmlFromPathname(urlObj.pathname);

  if (pjaxNavigateFn && urlObj.origin === window.location.origin) {
    const sameDoc =
      getCacheKey(urlObj) === getCacheKey(window.location) &&
      urlObj.search === window.location.search;
    if (sameDoc) {
      if (urlObj.hash) {
        history.pushState({ url: urlObj.href }, '', urlObj.pathname + urlObj.search + urlObj.hash);
        scrollToHashOrTop(urlObj.hash, true);
      } else {
        history.pushState({ url: urlObj.href }, '', urlObj.pathname + urlObj.search);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      syncNavActiveAndSlider(urlObj.pathname, true);
      closeMobileDrawer();
      return;
    }
    syncNavActiveAndSlider(urlObj.pathname, true);
    pjaxNavigateFn(urlObj, true);
  } else {
    window.location.href = urlObj.href;
  }
}

export function initPjaxRouter({ onBeforeSwap, onAfterSwap }) {
  if (window.location.protocol === 'file:' || !window.history || !window.fetch) return;

  const prefetchHandler = (e) => {
    if (!(e.target instanceof Element)) return;
    const link = e.target.closest('a[data-pjax]');
    if (!link) return;
    const urlObj = new URL(link.href, window.location.origin);
    urlObj.pathname = stripHtmlFromPathname(urlObj.pathname);
    if (urlObj.origin !== window.location.origin) return;
    if (getCacheKey(urlObj) === getCacheKey(window.location)) return;
    fetchPageDoc(urlObj).catch(() => {});
  };

  document.addEventListener('pointerenter', prefetchHandler, true);
  document.addEventListener('focusin', prefetchHandler);

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!(e.target instanceof Element)) return;

    const link = e.target.closest('a[data-pjax]');
    if (!link || link.target === '_blank') return;

    const urlObj = new URL(link.href, window.location.origin);
    urlObj.pathname = stripHtmlFromPathname(urlObj.pathname);
    if (urlObj.origin !== window.location.origin) return;

    const targetRoute = getCacheKey(urlObj);
    const currentRoute = getCacheKey(window.location);

    if (targetRoute === currentRoute && urlObj.search === window.location.search) {
      e.preventDefault();
      if (urlObj.hash) {
        history.pushState({ url: urlObj.href }, '', urlObj.pathname + urlObj.search + urlObj.hash);
        scrollToHashOrTop(urlObj.hash, true);
      } else {
        history.pushState({ url: urlObj.href }, '', urlObj.pathname + urlObj.search);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      syncNavActiveAndSlider(urlObj.pathname, true);
      closeMobileDrawer();
      return;
    }

    e.preventDefault();
    syncNavActiveAndSlider(urlObj.pathname, true);
    navigateSeamless(urlObj, true);
  });

  window.addEventListener('popstate', () => {
    const urlObj = new URL(window.location.href);
    urlObj.pathname = stripHtmlFromPathname(urlObj.pathname);
    navigateSeamless(urlObj, false);
  });

  pjaxNavigateFn = navigateSeamless;

  async function navigateSeamless(urlObj, push) {
    const myToken = ++navToken;
    closeMobileDrawer();

    try {
      const htmlPromise = fetchPageDoc(urlObj);
      const liveMain = document.querySelector('#pjax-root');
      if (liveMain) liveMain.classList.add('is-leaving');

      const [html] = await Promise.all([
        htmlPromise,
        new Promise((r) => setTimeout(r, 140))
      ]);
      if (myToken !== navToken) return;

      const parsed = new DOMParser().parseFromString(html, 'text/html');
      const nextMain = parsed.querySelector('#pjax-root');

      if (!nextMain || !document.querySelector('#pjax-root')) {
        window.location.href = urlObj.href;
        return;
      }

      if (getCacheKey(urlObj) === '/wiki' && !document.querySelector('link[href*="minecraft.woff2"]')) {
        const preload = document.createElement('link');
        preload.rel = 'preload';
        preload.as = 'font';
        preload.type = 'font/woff2';
        preload.crossOrigin = 'anonymous';
        preload.href = '/fonts/minecraft.woff2';
        document.head.appendChild(preload);
      }

      const currentMain = document.querySelector('#pjax-root');
      if (!currentMain) return;
      if (onBeforeSwap) onBeforeSwap();
      currentMain.querySelectorAll('video').forEach((v) => v.pause());
      document.title = parsed.title || document.title;
      currentMain.replaceWith(nextMain);

      if (push) {
        const cleanPath = stripHtmlFromPathname(urlObj.pathname);
        history.pushState({ url: urlObj.href }, '', cleanPath + urlObj.search + urlObj.hash);
      }
      syncNavActiveAndSlider(urlObj.pathname, true);
      if (onAfterSwap) onAfterSwap();
      scrollToHashOrTop(urlObj.hash, false);

      nextMain.classList.add('is-entering');
      setTimeout(() => nextMain.classList.remove('is-entering'), 280);
    } catch (_) {
      if (myToken === navToken) window.location.href = urlObj.href;
    }
  }
}
