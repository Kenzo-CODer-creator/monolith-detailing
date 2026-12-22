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
  let drag = null;

  // Положение ручки и граница обеих фотографий всегда совпадают.
  function cut(x) {
    const value = clamp(x, 0, 100);
    mask.style.setProperty('--mid', x + '%');
    handle.style.transform = 'translate3d(' + x + '%,0,0)';
    range.value = Math.round(value);
    range.setAttribute('aria-valuetext', 'До ' + range.value + '%, после ' + (100 - range.value) + '%');
    labels[0].style.opacity = clamp(value / 18, 0, 1);
    labels[1].style.opacity = clamp((100 - value) / 22, 0, 1);
  }
  function manual(value) {
    const margin = 31 / split.clientWidth * 100;
    cut(clamp(value, margin, 100 - margin));
  }
  split.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    const rect = split.getBoundingClientRect();
    const handleX = handle.getBoundingClientRect().x;
    const offset = Math.abs(e.clientX - handleX) < 32 ? e.clientX - handleX : 0;
    drag = { id:e.pointerId, left:rect.x + offset, width:rect.width };
    split.setPointerCapture(e.pointerId);
    if (e.pointerType === 'mouse') manual((e.clientX - drag.left) / drag.width * 100);
  });
  function dragTo(e) {
    if (drag?.id === e.pointerId) manual((e.clientX - drag.left) / drag.width * 100);
  }
  split.addEventListener('pointermove', dragTo);
  split.addEventListener('pointerup', dragTo);
  split.addEventListener('lostpointercapture', () => { drag = null; });
  range.addEventListener('input', () => manual(Number(range.value)));
  range.addEventListener('focus', () => {
    if (+range.value === 100 || +range.value === 0) manual(50);
  });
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
    tablet:'(min-width:600px) and (max-width:959px) and (min-height:930px)',
    phone:'(max-width:599px) and (min-height:740px)',
    reduced:'(prefers-reduced-motion:reduce)'
  }, context => {
    const { desktop, tablet, phone, reduced } = context.conditions;
    if (reduced) return;
    const pin = (desktop || tablet || phone) && packages.offsetHeight <= innerHeight + 2;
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
  motion.add('(prefers-reduced-motion:no-preference) and (min-height:520px)', () => {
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
  window.addEventListener('pageshow', () => trigger.refresh());
})();
