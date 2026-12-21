'use strict';

// Заполняем общие элементы до запуска Shower, не дублируя данные автора в HTML.
const slides = Array.from(document.querySelectorAll('main .slide'));
const layout = document.getElementById('chrome');
const notes = document.getElementById('notes');
const twoDigits = number => String(number).padStart(2, '0');

slides.forEach((slide, index) => {
  const page = slide.querySelector('.page');
  page.append(layout.content.cloneNode(true));
  page.querySelector('.counter').innerHTML =
    twoDigits(index + 1) + ' <span>/ ' + twoDigits(slides.length) + '</span>';
  page.querySelector('[data-action="prev"]').disabled = index === 0;
  page.querySelector('[data-action="next"]').disabled = index === slides.length - 1;
  slide.setAttribute('aria-label', 'Слайд ' + (index + 1) + '. ' + page.querySelector('h1,h2').textContent.trim());
});

// В служебной области Shower оставляем для чтения текст без второй копии кнопок.
function keepOneToolbar() {
  const hiddenTools = document.querySelector('.region .controls');
  if (hiddenTools) hiddenTools.remove();
  for (const link of document.querySelectorAll('.region a')) link.tabIndex = -1;
}
shower.addEventListener('start', () => {
  queueMicrotask(keepOneToolbar);
  shower.addEventListener('slidechange', keepOneToolbar);
});

// Масштабируем страницу целиком, сохраняя исходные пропорции 1440 × 810.
function resize() {
  const scale = slides[0].getBoundingClientRect().width / 1440;
  document.documentElement.style.setProperty('--zoom', scale);
}
new ResizeObserver(resize).observe(slides[0]);
window.addEventListener('resize', resize);

function updateMode() {
  slides.forEach(slide => {
    slide.tabIndex = shower.isListMode ? 0 : -1;
    slide.querySelector('.page').inert = shower.isListMode;
  });
  resize();
}

function showNotes() {
  const current = shower.activeSlide.element;
  const title = current.querySelector('h1,h2').innerText.replace(/\s+/g,' ');
  document.getElementById('notes-title').textContent = title;
  document.getElementById('notes-body').replaceChildren(
    current.querySelector('.speaker').content.cloneNode(true)
  );
  notes.showModal();
  notes.scrollTop = 0;
}

async function toggleScreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    // Полноэкранный режим может быть недоступен внутри окна предпросмотра.
    window.alert('Открыть на весь экран можно в отдельной вкладке браузера клавишей F11.');
  }
}

// Нажатия на кнопки и ссылки обрабатываем до обычного клика по поверхности слайда.
const actions = {
  notes: showNotes,
  grid: () => shower.exitFullMode(),
  fullscreen: toggleScreen,
  prev: () => shower.prev(),
  next: () => shower.next()
};
document.querySelector('main').addEventListener('click', event => {
  if (shower.isListMode) return;
  const link = event.target.closest('.archive a');
  const button = event.target.closest('[data-action]');
  if (!link && !button) return;
  event.preventDefault();
  event.stopPropagation();
  if (link) {
    link.blur();
    shower.goTo(slides.indexOf(document.getElementById(link.hash.slice(1))));
  } else {
    button.blur();
    actions[button.dataset.action]();
  }
}, true);

// Касание текста заметки не должно переключать слайд за диалогом.
document.addEventListener('touchstart', event => {
  if (notes.open) event.stopPropagation();
}, { capture: true, passive: true });

document.getElementById('close').addEventListener('click', () => notes.close());
notes.addEventListener('click', event => {
  if (event.target === notes) {
    const r = notes.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) notes.close();
  }
});
notes.addEventListener('close', () => document.activeElement?.blur());

// Та же клавиатура работает в русской и английской раскладках.
document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.altKey || event.metaKey) return;
  if (notes.open) {
    event.stopPropagation();
    if (event.code === 'KeyM') { event.preventDefault(); notes.close(); }
    return;
  }
  if (event.target.closest('button,a') && ['Enter',' '].includes(event.key)) return;
  if (event.code === 'KeyM' && shower.isFullMode) {
    event.preventDefault();
    showNotes();
  } else if (event.code === 'KeyF') {
    event.preventDefault();
    toggleScreen();
  } else if (shower.isListMode && event.key === 'Enter') {
    event.preventDefault();
    const slide = event.target.closest('section.slide');
    if (slide) shower.goTo(slides.indexOf(slide));
    document.activeElement?.blur();
    shower.enterFullMode();
  } else if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageDown','PageUp','Escape'].includes(event.key)) {
    if (event.target.closest('button,a,section.slide')) {
      event.preventDefault();
      document.activeElement?.blur();
      if (event.key === 'Escape') shower.exitFullMode();
      else if (event.key === 'Home') shower.first();
      else if (event.key === 'End') shower.last();
      else if (['ArrowLeft','ArrowUp','PageUp'].includes(event.key)) shower.prev();
      else shower.next();
    }
  }
}, true);

shower.addEventListener('modechange', updateMode);
shower.addEventListener('start', () => {
  // При первом открытии показываем обложку, обзор доступен по Esc.
  if (!location.hash) shower.enterFullMode();
  updateMode();
});
