(() => {
  'use strict';
  const gsap = window.gsap;
  const trigger = window.ScrollTrigger;
  const split = document.querySelector('.split');
  const range = split.querySelector('input');
  const mask = split.querySelector('.after');
  const handle = split.querySelector('.cut');
  const labels = document.querySelectorAll('.split-labels h2');
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  const mobile = matchMedia('(max-width:959px)');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const wipe = split.querySelector('.wipe');
  const modes = [...document.querySelectorAll('[data-view]')];
  let drag = null, held = false, change = null;
  let position = 50, selected, lastValue;

  // На телефоне двигаем две лёгкие плоскости в противоположные стороны.
  // Фото остаётся на месте, меняется только граница между кадрами.
  function cut(x) {
    position = x;
    const value = clamp(x, 0, 100);
    if (mobile.matches) {
      wipe.style.transform = 'translate3d(' + x / 1.5 + '%,0,0) skewX(-12deg)';
      mask.style.transform = 'skewX(12deg) translate3d(' + -x + '%,0,0)';
      handle.classList.toggle('is-away', x < 12.5 || x > 99);
      const mode = x >= 100 ? 100 : x <= 0 ? 0 : 50;
      if (mode !== selected) {
        selected = mode;
        modes.forEach(btn => btn.setAttribute('aria-pressed',String(+btn.dataset.view === mode)));
      }
    } else {
      mask.style.setProperty('--mid', x + '%');
      labels[0].style.opacity = clamp(value / 18, 0, 1);
      labels[1].style.opacity = clamp((100 - value) / 22, 0, 1);
    }
    handle.style.transform = 'translate3d(' + x + '%,0,0)';
    if (lastValue !== Math.round(value)) {
      lastValue = Math.round(value);
      range.value = lastValue;
      range.setAttribute('aria-valuetext', 'До ' + lastValue + '%, после ' + (100 - lastValue) + '%');
    }
  }
  function stopChange() {
    change?.kill();
    change = null;
  }
  function switchView(value) {
    held = true;
    stopChange();
    const target = value === 0 ? -10 : value === 100 ? 110 : 50;
    if (still.matches || !gsap) return cut(target);
    const from = { x:position };
    change = gsap.to(from, {x:target, duration:.47, ease:'power2.inOut', onUpdate:() => cut(from.x)});
  }
  modes.forEach(button => button.addEventListener('click',() => switchView(+button.dataset.view)));
  function manual(value, width) {
    stopChange();
    held = mobile.matches;
    const margin = (mobile.matches ? 24 : 31) / width * 100;
    const shift = mobile.matches ? 6.48 : 0;
    cut(clamp(value,margin + shift,100 - margin + shift));
  }
  function cancelDrag() {
    drag = null;
    split.classList.remove('moving');
  }
  // Вертикальному жесту сразу отдаём страницу. Касание без движения работает как нажатие.
  split.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    const rect = split.getBoundingClientRect();
    const handleX = rect.left + rect.width * (position - (mobile.matches ? 6.48 : 0)) / 100;
    const offset = Math.abs(e.clientX - handleX) < 32 ? e.clientX - handleX : 0;
    drag = { id:e.pointerId, left:rect.x + offset, width:rect.width, x:e.clientX, y:e.clientY, locked:false };
    if (e.pointerType === 'mouse') {
      split.setPointerCapture(e.pointerId);
      move(e,true);
    }
  },{passive:true});
  function move(e,up) {
    if (drag?.id !== e.pointerId) return;
    if (!drag.locked) {
      const dx = Math.abs(e.clientX - drag.x), dy = Math.abs(e.clientY - drag.y);
      if (dy > dx && dy > 5) return cancelDrag();
      if (!up && dx < 5) return;
      drag.locked = true;
      if (mobile.matches) split.classList.add('moving');
    }
    manual((e.clientX - drag.left) / drag.width * 100 + (mobile.matches ? 6.48 : 0),drag.width);
  }
  split.addEventListener('pointermove', e => move(e,false), {passive:true});
  split.addEventListener('pointerup', e => {
    if (e.pointerId === drag?.id) { move(e,true); cancelDrag(); }
  }, {passive:true});
  split.addEventListener('pointercancel',cancelDrag);
  split.addEventListener('lostpointercapture',cancelDrag);
  range.addEventListener('input', () => {
    if (!mobile.matches) return manual(+range.value,split.clientWidth);
    stopChange();
    held = true;
    cut(+range.value);
  });
  range.addEventListener('focus', () => {
    if (+range.value === 100 || +range.value === 0) manual(50,split.clientWidth);
  });
  function resetView() {
    stopChange();
    cancelDrag();
    held = false;
    mask.style.removeProperty('transform');
    wipe.style.removeProperty('transform');
    handle.classList.remove('is-away');
    cut(50);
  }
  mobile.addEventListener('change',resetView);
  still.addEventListener('change',resetView);
  cut(50);
  if (!gsap || !trigger) return;
  gsap.registerPlugin(trigger);
  trigger.config({ignoreMobileResize:true});

  const motion = gsap.matchMedia();
  const packages = document.getElementById('packages');
  const profile = packages.querySelector('.profile');
  const blades = gsap.utils.toArray('.blade');

  // Сохраняем пробелы, чтобы слова переносились и копировались как обычный текст.
  function wordsOf(line, lift = true) {
    const words = line.textContent.trim().split(/\s+/).map(value => {
      const part = document.createElement('span');
      if (lift) part.className = 'word-reveal';
      part.textContent = value;
      return part;
    });
    line.replaceChildren(...words.flatMap((word,i) => i ? [' ',word] : [word]));
    return words;
  }
  function plain(line) { line.replaceChildren(line.textContent); }

  // Шапка и две строки заголовка входят в одном ритме.
  motion.add('(prefers-reduced-motion:no-preference)', () => {
    const intro = gsap.timeline({paused:true,defaults:{ease:'power3.out'}});
    const lines = gsap.utils.toArray('h1 b');
    const words = lines.flatMap(line => wordsOf(line));
    intro.fromTo('.head', {y:-14,opacity:.2}, {y:0,opacity:1,duration:.52},0)
      .fromTo(words, {yPercent:103,rotationX:-46,opacity:0},
        {yPercent:0,rotationX:0,opacity:1,duration:.84,stagger:.085,
          onComplete:() => lines.forEach(plain)},.045)
      .fromTo('.eyebrow, #promise, .filmbar, .dock', {y:15,opacity:0},
        {y:0,opacity:1,duration:.64,stagger:.07},.12);
    const ready = window.entryReady || Promise.resolve();
    ready.then(() => { if (intro.parent) intro.play(); });
    gsap.to('.pitch',{yPercent:-23,opacity:.15,ease:'none',scrollTrigger:{
      trigger:'#home',start:'top top',end:'bottom 40%',scrub:.2
    }});
    gsap.fromTo('.film', {scale:1.04}, {scale:1,yPercent:10,ease:'none',
      scrollTrigger:{trigger:'#home',start:'top top',end:'bottom top',scrub:.2}});
    return () => { intro.kill(); lines.forEach(plain); };
  });

  // На коротком экране не удерживаем секцию. Каждая строка доступна с первого кадра.
  motion.add({
    desktop:'(min-width:960px) and (min-height:640px)',
    compact:'(max-width:959px)',
    reduced:'(prefers-reduced-motion:reduce)'
  }, context => {
    const { desktop, reduced } = context.conditions;
    if (reduced) return;
    const pin = desktop && packages.offsetHeight <= innerHeight + 2;
    const tl = gsap.timeline({
      scrollTrigger:{id:pin ? 'packages' : 'compact', trigger:packages,
        start:pin ? 'top top' : 'top 90%', end:pin ? () => '+=' + innerHeight * .52 : 'top 10%',
        scrub:true,pin,anticipatePin:1,invalidateOnRefresh:true,refreshPriority:2},
      defaults:{ease:'power2.out'}
    });
    tl.fromTo(profile,{rotationX:15,rotationY:-11,scale:.82,xPercent:-6,opacity:.72},
        {rotationX:0,rotationY:0,scale:1,xPercent:0,opacity:1,duration:.83},0)
      .fromTo(blades,{xPercent:6,opacity:.72},
        {xPercent:0,opacity:1,duration:.55,stagger:.075},0)
      .fromTo(profile.querySelectorAll('.pin'), {opacity:.68},{opacity:1,stagger:.07,duration:.48},.03)
      .to({},{duration:.17},.83);
  });

  // Траектория Parallax Studio привязана к ScrollTrigger без второго движка прокрутки.
  motion.add('(prefers-reduced-motion:no-preference) and (max-width:959px)', () => {
    // Без закрепления. В середине движения есть пауза для сравнения обеих половин.
    const path = window.ParallaxStudio.track([[0,.94],[.1,.84],[.39,.5],[.61,.5],[.92,.17],[1,.14]]);
    const render = self => {
      if (held || drag?.locked) return;
      const x = path(self.progress)[0] * 100;
      if (Math.abs(position - x) > .035) cut(x);
    };
    const enter = self => { held = false; stopChange(); render(self); };
    trigger.create({id:'result',trigger:'#result',start:'top 61%',end:'top -46%',
      onEnter:enter,onEnterBack:enter,onUpdate:render,onRefresh:render});
    return resetView;
  });
  motion.add('(prefers-reduced-motion:no-preference) and (min-width:960px) and (min-height:520px)', () => {
    const path = window.ParallaxStudio.track([[0,1],[.08,1],[.44,.5],[.82,0],[1,0]]);
    const render = self => {
      if (drag) return;
      const [fraction] = path(self.progress);
      const pastEdge = (split.clientHeight * .16246 + 30) / split.clientWidth * 100;
      const x = fraction >= .5 ? 50 + (fraction - .5) * 2 * (50 + pastEdge) : 13 + fraction * 74;
      cut(x);
    };
    trigger.create({id:'result',trigger:'#result',pin:true,start:'top top',end:() => '+=' + innerHeight * 1.15,
      scrub:true, anticipatePin:1, onUpdate:render, onRefresh:render, refreshPriority:1});
    return () => cut(50);
  });
  // Каждый заголовок успевает раскрыться, даже если быстро перейти по ссылке в меню.
  motion.add('(prefers-reduced-motion:no-preference)', () => {
    const titles = gsap.utils.toArray('.section-top h2, #process h2, .package-intro h2, .warranty-title');
    const onView = (element, start = 'top 94%') => ({
      trigger:element, start, end:'bottom top', toggleActions:'play none restart reset'
    });
    titles.forEach(title => {
      const pin = trigger.getById('packages');
      const anchored = pin && title.closest('#packages');
      const offset = () => title.getBoundingClientRect().top - packages.getBoundingClientRect().top;
      const scene = onView(title);
      if (anchored) {
        scene.start = () => pin.start + offset() - innerHeight * .94;
        scene.end = () => pin.end + offset() + title.offsetHeight;
      }
      gsap.fromTo(wordsOf(title),{opacity:.08,yPercent:66,rotationX:-44},
        {opacity:1,yPercent:0,rotationX:0,duration:.72,stagger:.09,ease:'power3.out',scrollTrigger:scene});
    });
    const finalTitle = document.querySelector('.reviews h2');
    gsap.fromTo('.reviews h2 > span', {opacity:.12,yPercent:54,rotationX:-40},
      {opacity:1,yPercent:0,rotationX:0,duration:.74,stagger:.11,ease:'power3.out',scrollTrigger:onView(finalTitle)});

    // В описаниях свет проходит по словам вслед за прокруткой.
    const copy = gsap.utils.toArray('.warranty p, .reviews > p, .comparison h3 + p');
    copy.forEach(line => {
      gsap.fromTo(wordsOf(line,false),{opacity:.32},{opacity:1,stagger:.16,duration:.42,ease:'none',
        scrollTrigger:{trigger:line,start:'top 96%',end:'top 73%',scrub:.2}});
    });
    // Разные карточки могут занимать несколько экранов на телефоне.
    for (const selector of ['.steps button', '.warranty article','.final form','.testimonials']) {
      const elements = gsap.utils.toArray(selector);
      const groups = selector === '.warranty article' ? elements.map(item => [item]) : [elements];
      groups.forEach(group => gsap.fromTo(group,{y:38,opacity:.32},
        {y:0,opacity:1,ease:'power3.out',duration:.72,stagger:.08,scrollTrigger:onView(group[0],'top 97%')}));
    }
    // Кадры в скрытых вкладках запускаются только при реальном появлении на экране.
    const media = gsap.utils.toArray('.comparison figure, .step');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.target.classList.toggle('in-shot',entry.isIntersecting));
    });
    media.forEach(item => observer.observe(item));

    // Въезд букв и реакция на курсор идут на разных слоях.
    const wordmark = document.querySelector('.wordmark');
    gsap.fromTo(wordmark.querySelectorAll('.glyph'),{yPercent:60,opacity:.12,rotationX:-60},
      {yPercent:0,opacity:1,rotationX:0,ease:'power3.out',duration:.78,stagger:.052,
        scrollTrigger:{...onView(wordmark,'top 97%'),toggleClass:'arrived'}});
    return () => {
      observer.disconnect();
      media.forEach(item => item.classList.remove('in-shot'));
      wordmark.classList.remove('arrived');
      [...titles,...copy].forEach(plain);
    };
  });
  document.fonts.ready.then(() => trigger.refresh());
  window.addEventListener('pageshow', event => { if (event.persisted || !mobile.matches) trigger.refresh(); });
})();
