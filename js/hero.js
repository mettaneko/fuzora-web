import { positionSlider, ensureActiveSlider, ensureGlideHoverSlider } from './sliders.js';
import { getToken, showToast } from './profile/api.js';

let heroDeckTimer = null;

export function cleanupHeroDeck() {
  if (heroDeckTimer) {
    clearInterval(heroDeckTimer);
    heroDeckTimer = null;
  }
}

export function initHeroVideo() {
  const video = document.getElementById('heroBgVideo');
  if (!video) return;

  video.muted = true;
  video.loop = true;
  video.playsInline = true;

  const ensurePlay = () => {
    if (video.paused) video.play().catch(() => {});
  };

  video.addEventListener('ended', () => {
    video.currentTime = 0;
    video.play().catch(() => {});
  });

  video.addEventListener('canplay', ensurePlay, { once: true });
  ensurePlay();
}

export function initHeroDeckAndSteppers() {
  const ctaBtn = document.getElementById('heroPrimaryCta');
  if (ctaBtn) {
    if (getToken()) {
      ctaBtn.removeAttribute('data-pjax');
      ctaBtn.removeAttribute('data-route');
      ctaBtn.href = '#copy-ip';
      ctaBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg><span>fzr.mttnk.me</span>`;
      ctaBtn.onclick = async (e) => {
        e.preventDefault();
        try {
          await navigator.clipboard.writeText('fzr.mttnk.me');
          showToast('IP скопирован!');
        } catch {
          showToast('IP: fzr.mttnk.me');
        }
      };
    } else {
      ctaBtn.setAttribute('data-pjax', '');
      ctaBtn.setAttribute('data-route', '/auth');
      ctaBtn.href = '/auth';
      ctaBtn.textContent = 'Начать играть';
      ctaBtn.onclick = null;
    }
  }

  const deck = document.getElementById('heroDeck');
  if (!deck) return;

  const statusHint = document.getElementById('deckStatusHint');
  if (statusHint && window.matchMedia && window.matchMedia('(hover: none)').matches) {
    statusHint.textContent = 'Нажмите на этап';
  }

  const deckPills = deck.querySelector('.deck-switch-pills');
  const deckSlider = ensureActiveSlider(deckPills);
  ensureGlideHoverSlider(deckPills, '.deck-switch-btn', false);

  const switchBtns = deck.querySelectorAll('[data-deck-switch]');
  const cards = deck.querySelectorAll('[data-deck-card]');

  let activeCardIdx = 0;
  let manualPauseUntil = 0;
  const MANUAL_PAUSE_MS = 120000;

  function showCard(idx, byUser = false, animate = true) {
    activeCardIdx = idx;
    switchBtns.forEach((btn) => {
      const active = Number(btn.getAttribute('data-deck-switch')) === idx;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    positionSlider(deckPills, deckSlider, '.deck-switch-btn.is-active', animate);
    cards.forEach((card) => {
      const active = Number(card.getAttribute('data-deck-card')) === idx;
      card.classList.toggle('is-active', active);
    });

    if (byUser) manualPauseUntil = Date.now() + MANUAL_PAUSE_MS;
  }

  positionSlider(deckPills, deckSlider, '.deck-switch-btn.is-active', false);

  switchBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.getAttribute('data-deck-switch'));
      showCard(idx, true);
    });
  });

  cleanupHeroDeck();
  heroDeckTimer = setInterval(() => {
    if (Date.now() < manualPauseUntil) return;
    const nextIdx = (activeCardIdx + 1) % cards.length;
    showCard(nextIdx, false);
  }, 7000);

  setupHoverStepper({
    stepperId: 'phaseStepper',
    counterEl: document.getElementById('phaseCounter'),
    nameEl: document.getElementById('phaseName'),
    statusEl: document.getElementById('phaseStatus'),
    dateEl: document.getElementById('phaseDate'),
    descEl: document.getElementById('phaseDesc'),
    items: [
      {
        counter: '1 из 4',
        name: 'Фаза 1: Разработка',
        status: 'Идёт сейчас',
        isActivePhase: true,
        date: 'Этап 1 из 4 · Версия 26.3',
        desc: 'Делаем Vanilla++ контент, балансим мобов, настраиваем бота авторизации и допиливаем крафты.'
      },
      {
        counter: '2 из 4',
        name: 'Фаза 2: Закрытый тест',
        status: 'Впереди',
        isActivePhase: false,
        date: 'Этап 2 из 4 · Скоро',
        desc: 'Тестируем механики, крафты и нагрузку вместе с участниками закрытого бета-теста.'
      },
      {
        counter: '3 из 4',
        name: 'Фаза 3: Подготовка мира',
        status: 'Впереди',
        isActivePhase: false,
        date: 'Этап 3 из 4 · Скоро',
        desc: 'Собираем финальный мир, настраиваем спавн, правила и привязку аккаунтов через бота.'
      },
      {
        counter: '4 из 4',
        name: 'Фаза 4: Запуск Fuzora',
        status: 'Впереди',
        isActivePhase: false,
        date: 'Этап 4 из 4 · Старт сезона',
        desc: 'Открываем сервер для всех игроков на версии 26.3.'
      }
    ],
    onInteract: () => {
      manualPauseUntil = Date.now() + MANUAL_PAUSE_MS;
    }
  });

  setupHoverStepper({
    stepperId: 'seasonStepper',
    counterEl: document.getElementById('seasonCounter'),
    nameEl: document.getElementById('seasonName'),
    statusEl: document.getElementById('seasonStatus'),
    dateEl: document.getElementById('seasonDate'),
    descEl: document.getElementById('seasonDesc'),
    items: [
      {
        counter: '1 из 3',
        name: 'Сезон A: OptiLand',
        status: 'Завершён',
        isActivePhase: false,
        date: 'Даты: 02.02.22 - 12.04.22 · Аксолотль',
        desc: 'Самый первый проект с кучей плагинов, с которого началась история сервера [Сезон А - Аксолотль].'
      },
      {
        counter: '2 из 3',
        name: 'Сезон 1: Rilda Rework',
        status: 'Завершён',
        isActivePhase: false,
        date: 'Даты: 20.12.22 - 25.02.23 · βeta-тест',
        desc: 'Переиздание OptiLand: правки крафтов и первые посохи со своими механиками.'
      },
      {
        counter: '3 из 3',
        name: 'Сезон 2: Fuzora',
        status: 'Скоро',
        isActivePhase: true,
        date: 'В разработке · Версия 26.3',
        desc: 'Второй сезон с обновлёнными Vanilla++ механиками, новыми крафтами и свежим миром.'
      }
    ],
    onInteract: () => {
      manualPauseUntil = Date.now() + MANUAL_PAUSE_MS;
    }
  });
}

function setupHoverStepper(cfg) {
  const stepper = document.getElementById(cfg.stepperId);
  if (!stepper) return;

  const cardEl = stepper.closest('.tracker-card');
  const detailEl = cardEl?.querySelector('.tracker-detail');
  const nodes = Array.from(stepper.querySelectorAll('.tracker-node'));
  const segments = Array.from(cardEl?.querySelectorAll('.tracker-segment') || []);
  let currentIdx = nodes.findIndex((n) => n.classList.contains('is-selected'));
  if (currentIdx < 0) currentIdx = 0;

  function renderSegments(idx) {
    segments.forEach((seg, i) => {
      seg.classList.toggle('is-filled', i < idx);
    });
  }

  function renderStep(idx) {
    const data = cfg.items[idx];
    if (!data) return;
    currentIdx = idx;

    nodes.forEach((node, i) => {
      node.classList.toggle('is-reached', i <= idx);
      node.classList.toggle('is-selected', i === idx);
      node.setAttribute('aria-selected', String(i === idx));
    });

    renderSegments(idx);

    if (cfg.counterEl) cfg.counterEl.textContent = data.counter;
    if (cfg.nameEl) cfg.nameEl.textContent = data.name;
    if (cfg.statusEl) {
      cfg.statusEl.textContent = data.status;
      cfg.statusEl.classList.toggle('tracker-detail-status--active', Boolean(data.isActivePhase));
    }
    if (cfg.dateEl) cfg.dateEl.textContent = data.date;
    if (cfg.descEl) cfg.descEl.textContent = data.desc;

    if (detailEl) {
      detailEl.classList.remove('is-animating');
      void detailEl.offsetWidth;
      detailEl.classList.add('is-animating');
    }
  }

  nodes.forEach((node, idx) => {
    node.addEventListener('mouseenter', () => {
      if (idx !== currentIdx) renderStep(idx);
      else renderSegments(idx);
    });
    node.addEventListener('focus', () => {
      if (idx !== currentIdx) renderStep(idx);
      else renderSegments(idx);
    });
    node.addEventListener('click', () => {
      renderStep(idx);
      if (cfg.onInteract) cfg.onInteract();
    });
  });

  segments.forEach((seg, idx) => {
    seg.addEventListener('mouseenter', () => {
      if (idx !== currentIdx) renderStep(idx);
    });
    seg.addEventListener('click', () => {
      renderStep(idx);
      if (cfg.onInteract) cfg.onInteract();
    });
  });
}
