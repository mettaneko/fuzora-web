import { normalizeRoute, syncNavActiveAndSlider, closeMobileDrawer } from './navigation.js';

const pageCache = new Map();
let navToken = 0;

// Чистим старые ссылки с .html в адресной строке (/profile.html?x=1 -> /profile?x=1)
(function cleanHtmlSuffix() {
  const p = window.location.pathname;
  if (!/\.html$/.test(p)) return;
  const clean = p.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  history.replaceState(history.state, '', (clean || '/') + window.location.search + window.location.hash);
})();

function getCacheKey(urlObj) {
  return normalizeRoute(urlObj.pathname);
}

async function fetchPageDoc(urlObj) {
  const key = getCacheKey(urlObj);
  if (pageCache.has(key)) return pageCache.get(key);

  const candidates = [urlObj.pathname];
  if (!urlObj.pathname.endsWith('.html') && urlObj.pathname !== '/') {
    candidates.push(urlObj.pathname.replace(/\/$/, '') + '.html');
  } else if (urlObj.pathname === '/') {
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
    if (urlObj.origin !== window.location.origin) return;

    const targetRoute = getCacheKey(urlObj);
    const currentRoute = getCacheKey(window.location);

    if (targetRoute === currentRoute && urlObj.search === window.location.search) {
      e.preventDefault();
      if (urlObj.hash) {
        history.pushState({ url: urlObj.href }, '', urlObj.pathname + urlObj.hash);
        scrollToHashOrTop(urlObj.hash, true);
      } else {
        history.pushState({ url: urlObj.href }, '', urlObj.pathname);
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
    navigateSeamless(new URL(window.location.href), false);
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
        preload.href = 'fonts/minecraft.woff2';
        document.head.appendChild(preload);
      }

      const currentMain = document.querySelector('#pjax-root');
      if (!currentMain) return;
      if (onBeforeSwap) onBeforeSwap();
      currentMain.querySelectorAll('video').forEach((v) => v.pause());
      document.title = parsed.title || document.title;
      currentMain.replaceWith(nextMain);

      if (push) {
        history.pushState({ url: urlObj.href }, '', urlObj.pathname + urlObj.search + urlObj.hash);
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
