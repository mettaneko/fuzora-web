import { positionSlider } from './sliders.js';
import { initMobileMenu, initHeaderGlidingHover, syncNavActiveAndSlider } from './navigation.js';
import { initPjaxRouter } from './router.js';
import { initHeroVideo, initHeroDeckAndSteppers, cleanupHeroDeck } from './hero.js';
import { initFeatureTabs } from './features.js';
import { initAccordions } from './accordion.js';
import { initWikiCardsAndSearch, initDocsScrollSpy, cleanupDocsScrollSpy } from './wiki.js';
import { initEasterEgg } from './easter-egg.js';
import { syncHeaderAuthButton, initAuthPage, initProfilePage, restoreOwnSiteAccent } from './profile.js';
import { initGlobalSearch } from './search.js';

let scrollRevealObserver = null;

function initScrollReveal() {
  if (scrollRevealObserver) {
    scrollRevealObserver.disconnect();
    scrollRevealObserver = null;
  }

  const targets = document.querySelectorAll(
    '#pjax-root .showcase-card, #pjax-root .link-card, #pjax-root .faq-section .accordion-item, #pjax-root .rule-card, #pjax-root .callout, #pjax-root .mod-card, #pjax-root .auth-card'
  );
  if (!targets.length) return;

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || typeof IntersectionObserver === 'undefined') {
    targets.forEach((el) => el.classList.add('is-revealed'));
    return;
  }

  const vh = window.innerHeight || 800;
  scrollRevealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          scrollRevealObserver?.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
  );

  targets.forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < vh * 0.96) {
      el.classList.add('is-revealed');
    } else {
      el.classList.add('reveal-block');
      scrollRevealObserver.observe(el);
    }
  });
}

function initPageModules() {
  initHeroVideo();
  initHeroDeckAndSteppers();
  initFeatureTabs();
  initAccordions();
  initWikiCardsAndSearch();
  initDocsScrollSpy();
  initEasterEgg();
  syncHeaderAuthButton();
  initAuthPage();
  initProfilePage();
  initScrollReveal();
}

function syncAllSliders(animate = false) {
  syncNavActiveAndSlider(window.location.pathname, animate);
  positionSlider(document.getElementById('featureTabs'), document.getElementById('featureSlider'), '.pill-tab.is-active', animate);
  const deckPills = document.querySelector('#heroDeck .deck-switch-pills');
  if (deckPills) positionSlider(deckPills, deckPills.querySelector('.glide-active-slider'), '.deck-switch-btn.is-active', animate);
}

document.addEventListener('DOMContentLoaded', () => {
  restoreOwnSiteAccent();
  initMobileMenu();
  initHeaderGlidingHover();
  initGlobalSearch();
  initPjaxRouter({
    onBeforeSwap: () => {
      cleanupDocsScrollSpy();
      cleanupHeroDeck();
      restoreOwnSiteAccent();
    },
    onAfterSwap: () => {
      restoreOwnSiteAccent();
      initPageModules();
    }
  });
  initPageModules();
  syncAllSliders(false);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => syncAllSliders(false));
  }

  window.addEventListener('resize', () => syncAllSliders(false));
});

window.addEventListener('load', () => {
  document.querySelectorAll('#heroBgVideo, .showcase-promo-video').forEach((video) => {
    video.play().catch(() => {});
  });
});
