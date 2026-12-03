const isEasterEggHit = Math.floor(Math.random() * 13) === 12;

export function initEasterEgg() {
  if (!isEasterEggHit) return;
  const title = document.getElementById('heroTitle');
  const desc = document.getElementById('heroDesc');
  const video = document.getElementById('heroBgVideo');

  if (video) {
    video.src = 'assets/meow.mp4';
    video.load();
    video.play().catch(() => {});
  }
  if (title && desc) {
    title.textContent = 'Прогрессирующий OneShot++ Сервер';
    desc.innerHTML = 'Сервер без приватов, доната и лишних плагинов, но с авторскими Vanilla++ механиками. Кстати, вы нашли пасхалку. <span class="dots">Мяу</span>';
  }
}
