const tagline = document.querySelector('.tagline');
tagline?.addEventListener('click', () => tagline.classList.toggle('is-open'));
tagline?.addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); tagline.classList.toggle('is-open'); }
});
