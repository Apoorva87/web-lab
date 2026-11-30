// The tagline shows what each role runs on: hover or keyboard focus on desktop, a tap on touch screens.
const tagline = document.querySelector('.tagline');
tagline?.addEventListener('click', () => tagline.classList.toggle('is-open'));
