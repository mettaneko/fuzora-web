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
