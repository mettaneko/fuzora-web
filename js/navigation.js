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
  const backdrop = document.getElementById('mobileDrawerBackdrop');
  if (!btn || !drawer) return;
  drawer.classList.remove('is-open');
  if (backdrop) {
    backdrop.classList.remove('is-open');
    backdrop.setAttribute('aria-hidden', 'true');
  }
  btn.classList.remove('is-open');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-label', 'Открыть меню');
  drawer.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('is-drawer-open');
  document.body.style.overflow = '';
}

export function openMobileDrawer() {
  const btn = document.getElementById('mobileMenuBtn');
  const drawer = document.getElementById('mobileDrawer');
  const backdrop = document.getElementById('mobileDrawerBackdrop');
  if (!btn || !drawer) return;
  drawer.classList.add('is-open');
  if (backdrop) {
    backdrop.classList.add('is-open');
    backdrop.setAttribute('aria-hidden', 'false');
  }
  btn.classList.add('is-open');
  btn.setAttribute('aria-expanded', 'true');
  btn.setAttribute('aria-label', 'Закрыть меню');
  drawer.setAttribute('aria-hidden', 'false');
  document.body.classList.add('is-drawer-open');
  document.body.style.overflow = 'hidden';
}

export function initMobileMenu() {
  const btn = document.getElementById('mobileMenuBtn');
  const drawer = document.getElementById('mobileDrawer');
  const backdrop = document.getElementById('mobileDrawerBackdrop');
  const closeBtn = document.getElementById('mobileDrawerClose');
  if (!btn || !drawer) return;

  btn.addEventListener('click', () => {
    if (drawer.classList.contains('is-open')) closeMobileDrawer();
    else openMobileDrawer();
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', closeMobileDrawer);
  }

  if (backdrop) {
    backdrop.addEventListener('click', closeMobileDrawer);
  }

  drawer.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    const link = e.target.closest('a');
    if (link) closeMobileDrawer();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('is-open')) closeMobileDrawer();
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 1024 && drawer.classList.contains('is-open')) {
      closeMobileDrawer();
    }
  });
}
