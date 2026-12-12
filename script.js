/* All navigation, biography and contact content is present without JavaScript. */
(() => {
  'use strict';
  const header = document.querySelector('.site-header');
  const toggle = header.querySelector('.menu-toggle');
  const navigation = header.querySelector('#navigation');
  const links = [...header.querySelectorAll('a[href^="#"]')];
  const sections = [...document.querySelectorAll('main section[id]')];
  const mobile = matchMedia('(max-width: 900px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  document.documentElement.classList.add('js');
  document.querySelector('#year').textContent = new Date().getFullYear();
  toggle.hidden = false;

  function menu(open) {
    toggle.setAttribute('aria-expanded', String(open));
    navigation.classList.toggle('is-open', open);
    header.classList.toggle('menu-open', open);
  }
  toggle.addEventListener('click', () => menu(!navigation.classList.contains('is-open')));
  mobile.addEventListener('change', () => menu(false));
  document.addEventListener('click', (event) => {
    if (!toggle.contains(event.target)) menu(false);
  });
  document.addEventListener('focusin', (event) => {
    if (!header.contains(event.target)) menu(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && navigation.classList.contains('is-open')) {
      menu(false);
      toggle.focus();
    }
  });

  const portraits = document.querySelector('.portrait');
  const gallery = portraits.querySelector('.gallery-controls');
  const photos = portraits.querySelector('.photos');
  const images = [...photos.querySelectorAll('img')];
  let current = 0;
  function showPhoto(index) {
    current = (index + images.length) % images.length;
    images.forEach((image, i) => image.setAttribute('aria-hidden', String(i !== current)));
    portraits.querySelector('figcaption p').textContent = current ? 'Outside the office' : 'Based in Tehran';
  }
  gallery.hidden = false;
  showPhoto(0);
  gallery.querySelectorAll('button').forEach((button, i) => {
    button.addEventListener('click', () => showPhoto(current + (i ? 1 : -1)));
  });
  let touch = null;
  photos.addEventListener(
    'touchstart',
    (event) => {
      touch = event.touches.length === 1 ? event.touches[0] : null;
    },
    { passive: true }
  );
  photos.addEventListener(
    'touchend',
    (event) => {
      if (!touch) return;
      const dx = event.changedTouches[0].clientX - touch.clientX;
      const dy = event.changedTouches[0].clientY - touch.clientY;
      if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.4)) showPhoto(current + (dx < 0 ? 1 : -1));
      touch = null;
    },
    { passive: true }
  );

  // Reveal once, without changing the reading order or delaying deep links.
  if ('IntersectionObserver' in window && !reduced.matches) {
    const reveals = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.replace('waiting', 'arrived');
          reveals.unobserve(entry.target);
        }
      },
      { rootMargin: '0px 0px -5%' }
    );
    document.querySelectorAll('[data-reveal]').forEach((el) => {
      if (el.getBoundingClientRect().top < innerHeight * 0.9) return;
      el.classList.add('waiting');
      reveals.observe(el);
    });
  }

  const timeline = document.querySelector('.timeline');
  const entries = [...timeline.children];
  const contact = document.querySelector('#contact');
  let scheduled = false;
  let active;
  function update() {
    scheduled = false;
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const anchor = Math.min(innerHeight * 0.42, header.offsetHeight + 190);
    const currentSection = atEnd
      ? contact
      : sections.filter((s) => s.getBoundingClientRect().top <= anchor).at(-1);
    header.classList.toggle('scrolled', scrollY > 24);
    if (active !== currentSection) {
      active = currentSection;
      links.forEach((link) => {
        if (link.hash === '#' + active?.id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }

    const progress = timeline.getBoundingClientRect();
    if (progress.top < innerHeight && progress.bottom > 0) {
      const guide = reduced.matches ? innerHeight : innerHeight * 0.54;
      const ratio = Math.min(1, Math.max(0, (guide - progress.top) / progress.height));
      timeline.style.setProperty('--time', reduced.matches ? 1 : ratio);
      entries.forEach((entry) =>
        entry.classList.toggle('reached', entry.getBoundingClientRect().top < guide)
      );
    }
    const bottom = contact.getBoundingClientRect();
    if (bottom.top < innerHeight) {
      const shift = reduced.matches ? 0 : (bottom.top - innerHeight * 0.25) * 0.16;
      contact.style.setProperty('--shift', shift + 'px');
    }
  }
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  reduced.addEventListener('change', schedule);
  update();
})();
