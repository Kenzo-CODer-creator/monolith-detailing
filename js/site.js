(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => document.querySelectorAll(selector);
  const config = window.SITE_CONFIG;
  const mobile = matchMedia('(max-width:959px)');
  function setPoster(video) {
    const source = video.dataset.poster;
    video.poster = mobile.matches ? source.replace('./assets/','./assets/mobile/') : source;
  }
  setPoster($('#intro'));
  if (!mobile.matches) setPoster($('#step4 video'));
  // Ждём только первый кадр и шрифты. Видео может догружаться уже на странице.
  const cover = $('.arrival');
  const poster = new Image();
  poster.src = $('#intro').poster;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  const assets = Promise.allSettled([poster.decode(), document.fonts.ready]);
  const skip = location.hash || matchMedia('(prefers-reduced-motion: reduce)').matches || !cover.offsetWidth;
  // Считаем от появления силуэта, чтобы время подключения к серверу не съедало анимацию.
  const elapsed = cover.getAnimations()[0]?.currentTime || 0;
  const minimum = Math.max(0, 880 - elapsed);
  const loaded = Promise.all([assets,wait(minimum)]);
  const interrupted = new Promise(resolve => {
    const controller = new AbortController();
    const dismiss = () => { controller.abort(); resolve(); };
    ['pointerdown','keydown','wheel','touchstart'].forEach(event =>
      window.addEventListener(event,dismiss,{once:true,passive:true,signal:controller.signal}));
    setTimeout(dismiss,Math.max(0,2000-elapsed));
  });
  window.entryReady = (skip ? Promise.resolve() : Promise.race([loaded,interrupted])).then(() => {
    cover.classList.add('ready');
    cover.style.pointerEvents = 'none';
    if (skip) cover.remove();
    else setTimeout(() => cover.remove(),460);
  });
  const header = $('header');
  const menu = $('.menu');
  const screens = [...all('[data-screen]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  all('[data-brand]').forEach(node => node.textContent = config.brand);
  // Большая надпись реагирует и на движение мыши, и на скольжение пальца.
  const signature = $('.wordmark');
  $('footer .brand').setAttribute('aria-label', config.brand + ' — наверх');
  all('footer [data-brand]').forEach(label => {
    label.replaceChildren(...Array.from(config.brand, (letter, index) => {
      const slot = document.createElement('span');
      slot.className = 'glyph';
      slot.style.setProperty('--n', index);
      const ink = document.createElement('i');
      ink.textContent = ink.dataset.letter = letter;
      slot.append(ink);
      return slot;
    }));
  });
  const letters = [...signature.querySelectorAll('.glyph')];
  let lit, release;
  function illuminate(letter) {
    if (lit === letter) return;
    lit?.classList.remove('hot');
    lit = letter;
    lit?.classList.add('hot');
  }
  function follow(e) {
    if (!e.isPrimary) return;
    clearTimeout(release);
    const target = e.pointerType === 'touch' ? document.elementFromPoint(e.clientX, e.clientY) : e.target;
    const letter = target?.closest('.glyph');
    illuminate(letter && signature.contains(letter) ? letter : null);
  }
  signature.addEventListener('pointerover', follow);
  signature.addEventListener('pointermove', follow);
  signature.addEventListener('pointerdown', follow);
  signature.addEventListener('pointerup', e => {
    if (e.pointerType !== 'mouse') release = setTimeout(() => illuminate(null),550);
  });
  signature.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') illuminate(null); });
  signature.addEventListener('pointercancel', () => illuminate(null));
  $('footer .brand').addEventListener('focus', e => {
    if (e.target.matches(':focus-visible')) illuminate(letters[Math.floor(letters.length / 2)]);
  });
  $('footer .brand').addEventListener('blur', () => illuminate(null));
  all('.phone').forEach(node => {
    node.href = 'tel:+' + config.phone.replace(/\D/g, '');
    node.querySelector('span').textContent = config.phone;
    node.setAttribute('aria-label', 'Позвонить ' + config.phone);
  });
  const logo = new URL(config.logo, document.baseURI);
  if (logo.origin === location.origin) {
    document.documentElement.style.setProperty('--logo', 'url("' + logo.href + '")');
  }

  function toggleMenu(open) {
    header.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.querySelector('use').setAttribute('href', open ? '#i-x' : '#i-menu');
  }
  menu.addEventListener('click', event => {
    toggleMenu(!header.classList.contains('open'));
    if (!event.detail && header.classList.contains('open')) $('nav a').focus();
  });
  document.addEventListener('click', e => {
    if (header.classList.contains('open') && !menu.contains(e.target)) toggleMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && header.classList.contains('open')) {
      toggleMenu(false);
      menu.focus();
    }
  });
  header.addEventListener('focusout', e => {
    if (!header.contains(e.relatedTarget)) toggleMenu(false);
  });
  matchMedia('(min-width:1050px)').addEventListener('change', () => toggleMenu(false));

  // Прямые ссылки ведут сразу к рабочему состоянию закреплённой сцены.
  function go(id, smooth) {
    const target = document.getElementById(id);
    if (!target || (!screens.includes(target) && id !== 'signature')) return;
    const scene = window.ScrollTrigger?.getById(id);
    let top = target.getBoundingClientRect().top + scrollY;
    if (scene?.pin) top = scene.start + (scene.end - scene.start) * (id === 'result' ? .44 : .91);
    window.scrollTo({ top, behavior: smooth && !reduced.matches ? 'smooth' : 'instant' });
    target.tabIndex = -1;
    target.focus({preventScroll:true});
  }
  all('a[href^="#"]').forEach(link => link.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    link.closest('dialog')?.close();
    toggleMenu(false);
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    go(link.hash.slice(1), e.detail !== 0);
  }));
  window.addEventListener('popstate', () => go(location.hash.slice(1) || 'home', false));
  window.addEventListener('load', () => {
    if (location.hash) requestAnimationFrame(() => go(location.hash.slice(1), false));
  });

  // Подсветка следует за мышью или клавиатурой и возвращается к текущему разделу.
  const nav = $('#nav');
  const glide = $('.nav-glide');
  let hovered = null;
  let active;
  function placeGlide() {
    const focused = nav.querySelector('a:focus-visible');
    const link = hovered || focused || nav.querySelector('a[aria-current]');
    if (!link || !link.offsetWidth) {
      glide.style.opacity = '0';
      return;
    }
    const first = glide.style.opacity !== '1';
    if (first) glide.style.transitionProperty = 'opacity';
    glide.style.width = link.offsetWidth + 'px';
    glide.style.transform = 'translateX(' + link.offsetLeft + 'px)';
    glide.style.opacity = '1';
    if (first) requestAnimationFrame(() => { glide.style.transitionProperty = ''; });
  }
  nav.addEventListener('pointerover', e => {
    if (e.pointerType === 'mouse') {
      hovered = e.target.closest('a');
      placeGlide();
    }
  });
  nav.addEventListener('pointerleave', () => { hovered = null; placeGlide(); });
  nav.addEventListener('focusin', placeGlide);
  nav.addEventListener('focusout', () => requestAnimationFrame(placeGlide));
  new ResizeObserver(placeGlide).observe(nav);
  document.fonts.ready.then(placeGlide);

  // Вне новогодних каникул страница возвращается к обычному оформлению.
  const today = new Date();
  const december = today.getMonth() === 11 && today.getDate() >= 15;
  if (config.holidays && (december || (today.getMonth() === 0 && today.getDate() <= 8))) {
    document.documentElement.classList.add('winter');
    $('.greeting span').textContent = december ? 'С наступающим ' + (today.getFullYear() + 1) + ' годом!' : 'С Новым годом!';
    $('.greeting').hidden = false;
  }

  // На телефоне при прокрутке читаем готовые координаты, без повторного расчёта блоков.
  let starts = [];
  function measureScreens() {
    if (mobile.matches) starts = screens.map(item => item.getBoundingClientRect().top + scrollY);
    locationBar();
  }
  function locationBar() {
    const threshold = innerHeight * .42;
    let screen;
    for (let i = screens.length - 1; i >= 0; i--) {
      const top = mobile.matches ? starts[i] - scrollY : screens[i].getBoundingClientRect().top;
      if (top <= threshold) { screen = screens[i]; break; }
    }
    header.classList.toggle('scrolled', scrollY > 50);
    if (!screen || active === screen) return;
    active = screen;
    $('.counter b').textContent = String(screens.indexOf(screen) + 1).padStart(2, '0');
    all('nav a, .head-book').forEach(link => {
      if (link.hash === '#' + screen.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    placeGlide();
  }
  window.addEventListener('scroll', locationBar, {passive:true});
  const layoutObserver = new ResizeObserver(measureScreens);
  screens.forEach(section => layoutObserver.observe(section));
  window.addEventListener('resize', locationBar);
  mobile.addEventListener('change',measureScreens);
  measureScreens();

  // Вкладки оставляют весь текст в HTML.
  for (const group of all('.switch, .steps')) {
    group.addEventListener('click', e => {
      const current = e.target.closest('button');
      if (!current || current.getAttribute('aria-pressed') === 'true') return;
      if (group.matches('.switch')) {
        const words = current.getAttribute('aria-controls') === 'ppf'
          ? ['Присмотритесь','к','краям'] : ['Загляните','в','швы'];
        const heading = $('.section-top h2');
        if (!heading.children.length) heading.textContent = words.join(' ');
        else [...heading.children].forEach((word,i) => word.textContent = words[i]);
        if (!reduced.matches) window.gsap?.fromTo(heading,{opacity:.4, y:6},{opacity:1,y:0,duration:.32,overwrite:true});
      }
      for (const button of group.querySelectorAll('button')) {
        const panel = document.getElementById(button.getAttribute('aria-controls'));
        button.setAttribute('aria-pressed', String(current === button));
        panel.hidden = current !== button;
        if (panel.hidden) panel.querySelector('video')?.pause();
        else {
          const clip = panel.querySelector('video');
          if (clip && !clip.poster) setPoster(clip);
          clip?.play().catch(() => {});
          if (!reduced.matches) {
            window.gsap?.fromTo([...panel.children], {opacity:.25, y:14},
              {opacity:1, y:0, duration:.46, stagger:.055, ease:'power3.out', overwrite:true});
          }
        }
      }
      window.ScrollTrigger?.refresh();
    });
  }
  all('[data-open]').forEach(button => button.addEventListener('click', () =>
    document.getElementById(button.dataset.open).showModal()));
  all('dialog').forEach(dialog => {
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    });
  });

  // Беззвучный фон. Если браузер ограничил автозапуск, пробуем после жеста и возврата.
  const film = $('#intro');
  let nearHero = true;
  function resume() {
    // За пределами первого экрана декодер телефона свободен для ролика с водой.
    if (mobile.matches && (!nearHero || document.hidden)) {
      if (!film.paused) film.pause();
    } else if (!document.hidden && film.paused) film.play().catch(() => {});
  }
  film.muted = true;
  resume();
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pageshow', resume);
  document.addEventListener('pointerdown', resume, {passive:true});
  document.addEventListener('keydown', resume);
  new IntersectionObserver(([entry]) => {
    nearHero = entry.isIntersecting;
    resume();
  },{rootMargin:'160px 0px'}).observe(film);
  mobile.addEventListener('change',resume);
  new IntersectionObserver(([entry]) => {
    const test = $('#step4 video');
    if (entry.isIntersecting && !test.closest('article').hidden) test.play().catch(() => {});
    else test.pause();
  }).observe($('#step4'));

  // Листаем сообщения без автосмены, чтобы их успевали прочитать.
  const messages = [...all('.chat blockquote')];
  let index = 0;
  const track = $('.review-track');
  const dots = messages.map(() => track.appendChild(document.createElement('span')));
  dots[0].classList.add('current');
  function slide(direction) {
    dots[index].classList.remove('current');
    index = (index + direction + messages.length) % messages.length;
    dots[index].classList.add('current');
    messages.forEach((el,i) => el.hidden = i !== index);
    if (!reduced.matches) window.gsap?.fromTo(messages[index],
      {opacity:.15,x:18*direction}, {opacity:1,x:0,duration:.36,ease:'power3.out',overwrite:true});
  }
  all('[data-slide]').forEach(button => button.addEventListener('click', () => slide(Number(button.dataset.slide))));
  const chat = $('.chat');
  let touch = null;
  chat.addEventListener('pointerdown', e => {
    if (mobile.matches && e.isPrimary && e.pointerType !== 'mouse') {
      touch = {id:e.pointerId,x:e.clientX,y:e.clientY};
    }
  },{passive:true});
  chat.addEventListener('pointercancel',() => { touch = null; });
  chat.addEventListener('pointerup',e => {
    if (e.pointerId !== touch?.id) return;
    const dx = e.clientX - touch.x;
    const dy = e.clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > Math.max(34,Math.abs(dy) * 1.3)) slide(-Math.sign(dx));
  },{passive:true});
})();
