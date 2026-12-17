(() => {
  'use strict';
  const dialog = document.getElementById('trivia-archive');
  const open = document.querySelector('[data-trivia-archive-open]');
  const prompt = document.querySelector('[data-trivia-archive-prompt]');
  const close = dialog && dialog.querySelector('[data-trivia-archive-close]');
  if (!dialog || !open || !prompt || !close || typeof dialog.showModal !== 'function') return;

  prompt.hidden = false;
  open.addEventListener('click', () => {
    if (!dialog.open) dialog.showModal();
  });
  close.addEventListener('click', () => dialog.close());
  // Escape and keyboard focus handling are provided by the native dialog.
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
})();
