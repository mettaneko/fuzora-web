export function initAccordions() {
  const items = document.querySelectorAll('.accordion-item');
  const toggleAllBtn = document.getElementById('faqToggleAll');
  if (!items.length) return;

  function syncToggleAllLabel() {
    if (!toggleAllBtn) return;
    const allOpen = Array.from(items).every((i) => i.classList.contains('is-open'));
    toggleAllBtn.textContent = allOpen ? 'Скрыть всё' : 'Показать всё';
  }

  items.forEach((item) => {
    const trigger = item.querySelector('.accordion-trigger');
    if (!trigger) return;
    trigger.addEventListener('click', () => {
      const open = !item.classList.contains('is-open');
      item.classList.toggle('is-open', open);
      trigger.setAttribute('aria-expanded', String(open));
      syncToggleAllLabel();
    });
  });

  if (toggleAllBtn) {
    toggleAllBtn.addEventListener('click', () => {
      const shouldOpen = Array.from(items).some((i) => !i.classList.contains('is-open'));
      items.forEach((item) => {
        item.classList.toggle('is-open', shouldOpen);
        const trigger = item.querySelector('.accordion-trigger');
        if (trigger) trigger.setAttribute('aria-expanded', String(shouldOpen));
      });
      syncToggleAllLabel();
    });
  }
}
