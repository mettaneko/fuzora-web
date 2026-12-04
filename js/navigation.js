import { positionSlider, ensureGlideHoverSlider } from './sliders.js';

export function normalizeRoute(pathname) {
  let clean = (pathname || '/').split('?')[0].split('#')[0];
  clean = clean.replace(/\/index\.html$/i, '/').replace(/\.html$/i, '');
  if (clean.length > 1) clean = clean.replace(/\/+$/, '');
  return clean === '' ? '/' : clean;
}

export function syncNavActiveAndSlider(pathname, animate = true) {
  const route = normalizeRoute(pathname);

  document.querySelectorAll('.header-nav .nav-link, .mobile-drawer a[data-pjax]').forEach((link) => {
    const linkRoute = link.getAttribute('data-route') || normalizeRoute(new URL(link.href, window.location.origin).pathname);
    link.classList.toggle('is-active', linkRoute === route);
  });

  positionSlider(document.getElementById('headerNav'), document.getElementById('navSlider'), '.nav-link.is-active', animate);
}

export function initHeaderGlidingHover() {
  ensureGlideHoverSlider(document.getElementById('headerNav'), '.nav-link', false);
}

export function closeMobileDrawer() {
  const btn = document.getElementById('mobileMenuBtn');
  const drawer = document.getElementById('mobileDrawer');
  if (!btn || !drawer) return;
  drawer.classList.remove('is-open');
  btn.setAttribute('aria-expanded', 'false');
  drawer.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}

export function initMobileMenu() {
  const btn = document.getElementById('mobileMenuBtn');
  const drawer = document.getElementById('mobileDrawer');
  if (!btn || !drawer) return;

  btn.addEventListener('click', () => {
    const open = !drawer.classList.contains('is-open');
    drawer.classList.toggle('is-open', open);
    btn.setAttribute('aria-expanded', String(open));
    drawer.setAttribute('aria-hidden', String(!open));
    document.body.style.overflow = open ? 'hidden' : '';
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) closeMobileDrawer();
  });
}
