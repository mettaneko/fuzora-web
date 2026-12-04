export function applySliderCoords(container, slider, active) {
  const cRect = container.getBoundingClientRect();
  const aRect = active.getBoundingClientRect();
  if (cRect.width === 0 || aRect.width === 0 || aRect.height === 0) return false;
  const x = aRect.left - cRect.left - container.clientLeft;
  const y = aRect.top - cRect.top - container.clientTop;
  slider.style.width = `${aRect.width}px`;
  slider.style.height = `${aRect.height}px`;
  slider.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  slider.style.opacity = '1';
  return true;
}

export function positionSlider(container, slider, activeSelector, animate = true) {
  if (!container || !slider) return;
  const active = container.querySelector(activeSelector);
  if (!active) {
    slider.style.opacity = '0';
    return;
  }

  const wasHidden = slider.style.opacity === '0' || getComputedStyle(slider).opacity === '0';

  if (!animate) {
    const prevTransition = slider.style.transition;
    slider.style.transition = 'none';
    const applied = applySliderCoords(container, slider, active);
    if (applied) slider.offsetHeight;
    slider.style.transition = prevTransition;
  } else if (wasHidden) {
    const prevTransition = slider.style.transition;
    slider.style.transition = 'none';
    const applied = applySliderCoords(container, slider, active);
    if (applied) {
      const baseTransform = slider.style.transform;
      slider.style.transform = `${baseTransform} scale(0.92)`;
      slider.style.opacity = '0';
      slider.offsetHeight;
      slider.style.transition = prevTransition;
      slider.style.transform = baseTransform;
      slider.style.opacity = '1';
    } else {
      slider.style.transition = prevTransition;
    }
  } else {
    applySliderCoords(container, slider, active);
  }
}

export function observeSlider(container, syncFn) {
  if (!container || typeof ResizeObserver === 'undefined' || container.dataset.sliderObserved === '1') return;
  container.dataset.sliderObserved = '1';
  const ro = new ResizeObserver(() => syncFn(false));
  ro.observe(container);
}

export function ensureActiveSlider(container) {
  if (!container) return null;
  let slider = container.querySelector('.glide-active-slider');
  if (!slider) {
    slider = document.createElement('div');
    slider.className = 'glide-active-slider';
    slider.setAttribute('aria-hidden', 'true');
    container.prepend(slider);
  }
  return slider;
}

export function updatePillSlider(container, animate = false) {
  if (!container) return;
  const slider = container.querySelector('.pill-slider, .glide-active-slider') || ensureActiveSlider(container);
  positionSlider(container, slider, '.pill-tab.is-active, .mode-switch-btn.is-active', animate);
}

export function ensureGlideHoverSlider(container, itemSelector, smallRadius = false) {
  if (!container || container.dataset.glideHoverBound === '1') return;
  container.dataset.glideHoverBound = '1';

  const hoverSlider = document.createElement('div');
  hoverSlider.className = smallRadius ? 'glide-hover-slider glide-hover-slider--sm' : 'glide-hover-slider';
  hoverSlider.setAttribute('aria-hidden', 'true');
  container.prepend(hoverSlider);

  let isHoverInside = false;

  container.querySelectorAll(itemSelector).forEach((item) => {
    item.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      if (!isHoverInside) {
        hoverSlider.style.transition = 'none';
        applySliderCoords(container, hoverSlider, item);
        hoverSlider.style.opacity = '0';
        hoverSlider.offsetHeight;
        hoverSlider.style.transition = '';
        isHoverInside = true;
      } else {
        applySliderCoords(container, hoverSlider, item);
      }
      hoverSlider.style.opacity = item.classList.contains('is-active') ? '0' : '1';
    });

    item.addEventListener('click', () => {
      hoverSlider.style.opacity = '0';
    });
  });

  container.addEventListener('pointerleave', () => {
    isHoverInside = false;
    hoverSlider.style.opacity = '0';
  });
}
