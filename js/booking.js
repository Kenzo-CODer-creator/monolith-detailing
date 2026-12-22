(() => {
  'use strict';
  const config = window.SITE_CONFIG;
  const services = config.services;
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const quick = $('#quick');
  const detailed = $('#detailed');
  const preview = $('#preview');
  const heroClass = $('.dock select[name=car]');
  const service = $('.dock select[name=service]');
  const choices = all('.choice input');
  const money = n => 'от ' + n.toLocaleString('ru-RU') + ' ₽';
  const price = id => services[id].prices[heroClass.selectedIndex];
  const title = id => (services[id].ppf ? 'PPF — ' : '') + services[id].name;
  const chosen = () => choices.filter(el => el.checked).map(el => el.value);
  const total = ids => ids.reduce((sum, id) => sum + price(id), 0);
  let busy = false;
  let nextTime = 0;

  // Один класс автомобиля для всех точек входа.
  function refresh() {
    const id = service.value;
    const lines = all('h1 b');
    if (lines[0].textContent !== services[id].heading[0]) {
      lines.forEach((line,i) => line.textContent = services[id].heading[i]);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        window.gsap?.fromTo(lines, {yPercent:60,opacity:.15},
          {yPercent:0, opacity:1, duration:.44, stagger:.055, ease:'power3.out', overwrite:true});
        window.gsap?.fromTo($('#promise'), {opacity:.25},{opacity:1, duration:.38, overwrite:true});
      }
    }
    const updatePrice = (node,value) => {
      if (node.textContent === value) return;
      node.textContent = value;
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        window.gsap?.fromTo(node, {opacity:.4, y:6},{opacity:1,y:0,duration:.32,overwrite:true,ease:'power3.out'});
      }
    };
    updatePrice($('#estimate-price'), money(price(id)));
    $('#promise').textContent = services[id].copy;
    all('[data-price]').forEach(label => label.textContent = money(price(label.dataset.price)));
    updatePrice($('#detailed output'), chosen().length ? money(total(chosen())) : '0 ₽');
    if (services[id].ppf) highlight(id);
  }
  all('select[name=car]').forEach(select => select.addEventListener('change', () => {
    heroClass.value = detailed.elements.car.value = select.value;
    refresh();
  }));
  function selectOne(id) {
    service.value = id;
    choices.forEach(input => input.checked = input.value === id);
    refresh();
  }
  service.addEventListener('change', () => selectOne(service.value));
  for (const choice of choices) choice.addEventListener('change', () => {
    // Пакеты плёнки перекрывают друг друга, поэтому выбираем ровно один.
    if (choice.checked) {
      if (services[choice.value].ppf) {
        choices.forEach(input => {
          if (input !== choice && services[input.value].ppf) input.checked = false;
        });
      }
      service.value = choice.value;
    } else if (chosen().length) service.value = chosen()[0];
    refresh();
  });

  // Разворачиваем копию фото без переноса закреплённого блока и без повторения SVG-идентификаторов.
  const profile = $('.viewer .profile');
  const inspection = $('#inspection');
  const enlarged = profile.cloneNode(true);
  enlarged.querySelector('linearGradient').id = 'inspect-tint';
  enlarged.querySelector('g[fill]').setAttribute('fill','url(#inspect-tint)');
  const packages = all('[data-package]').map(node => node.dataset.package);
  const share = $('.share');
  let sharedTimer;
  function resetShare() {
    clearTimeout(sharedTimer);
    share.classList.remove('copied');
    share.querySelector('span').textContent = 'Ссылка на пакет';
  }
  function highlight(id) {
    if (!packages.includes(id)) return;
    if (profile.dataset.coverage !== id) resetShare();
    for (const figure of [profile,enlarged]) {
      figure.dataset.coverage = id;
      figure.querySelector('img').alt = 'BMW в профиль. Пакет «' + services[id].name + '». ' + services[id].copy;
      figure.querySelectorAll('.pin').forEach(button => {
        button.setAttribute('aria-pressed',String(button.dataset.zone === id));
      });
    }
    all('[data-package]').forEach(b => b.classList.toggle('selected', b.dataset.package === id));
    $('#model-title').textContent = services[id].name;
    $('.model-order p').textContent = heroClass.selectedOptions[0].textContent + ' · ' + services[id].copy;
    $('.model-order .cta span').textContent = 'Заявка · ' + money(price(id));
  }
  // Меняем только пакет плёнки. Уже выбранные полировка, керамика и химчистка остаются.
  function chooseCoverage(id) {
    if (!packages.includes(id)) return;
    service.value = id;
    choices.filter(el => services[el.value].ppf).forEach(el => el.checked = el.value === id);
    refresh();
  }
  function showQuick() {
    const id = service.value;
    $('#quick .total span').textContent = title(id) + ' · ' + heroClass.selectedOptions[0].textContent;
    $('#quick output').textContent = money(price(id));
    $('#quick .summary').textContent = services[id].copy;
    clear(quick.querySelector('form'));
    quick.showModal();
    quick.scrollTop = 0;
  }
  $('#calculate').addEventListener('click', showQuick);
  for (const button of all('[data-package]')) {
    const id = button.dataset.package;
    button.addEventListener('click', () => { chooseCoverage(id); showQuick(); });
    button.addEventListener('focus', () => highlight(id));
    button.addEventListener('pointerdown', () => highlight(id));
    button.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse') highlight(id);
    });
  }
  // Вертикальные жесты оставляем браузеру. После свайпа отменяем только сопутствующий клик.
  for (const figure of [profile,enlarged]) {
    let start, swiped = false;
    figure.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0) return;
      swiped = false;
      start = {id:e.pointerId,x:e.clientX,y:e.clientY};
      e.target.setPointerCapture(e.pointerId);
    });
    figure.addEventListener('pointercancel', () => { start = null; });
    figure.addEventListener('pointerup', e => {
      if (e.pointerId !== start?.id) return;
      const dx = e.clientX - start.x, dy = e.clientY - start.y;
      start = null;
      if (Math.abs(dx) < 30 || Math.abs(dx) < Math.abs(dy)) return;
      swiped = true;
      const current = packages.indexOf(figure.dataset.coverage);
      chooseCoverage(packages[(current - Math.sign(dx) + packages.length) % packages.length]);
    });
    figure.addEventListener('click', e => {
      if (swiped && e.detail) return;
      const pin = e.target.closest('[data-zone]');
      if (pin) chooseCoverage(pin.dataset.zone);
      else if (e.target.matches('.zone')) chooseCoverage(packages.find(id => e.target.classList.contains(id)));
    });
  }
  $('.expand').addEventListener('click', () => {
    highlight(profile.dataset.coverage);
    inspection.querySelector('.model-stage').append(enlarged);
    inspection.showModal();
    inspection.scrollTop = 0;
  });
  inspection.addEventListener('close', () => { if (!inspection.open) enlarged.remove(); });
  $('.model-order .cta').addEventListener('click', () => {
    chooseCoverage(profile.dataset.coverage);
    inspection.close();
    showQuick();
  });

  // При копировании строим новую ссылку только из проверенных кода пакета и класса.
  share.addEventListener('click', async () => {
    const url = new URL(location.protocol === 'file:' ? $('link[rel=canonical]').href : location.pathname, location.href);
    url.searchParams.set('ppf',profile.dataset.coverage);
    url.searchParams.set('car',heroClass.value);
    url.hash = 'packages';
    try {
      await navigator.clipboard.writeText(url.href);
      resetShare();
      share.classList.add('copied');
      share.querySelector('span').textContent = 'Скопировано';
      sharedTimer = setTimeout(resetShare,2400);
    } catch {
      const field = $('#package-link input');
      field.value = url.href;
      $('#package-link').showModal();
      field.select();
    }
  });
  $('.blades').addEventListener('pointerleave', e => {
    if (e.pointerType !== 'mouse') return;
    if (!quick.open && !$('.blades :focus-visible')) highlight(services[service.value].ppf ? service.value : 'front');
  });
  const query = new URLSearchParams(location.search);
  const shared = query.get('ppf');
  if (packages.includes(shared)) {
    const car = query.get('car');
    if ([...heroClass.options].some(option => option.value === car)) {
      heroClass.value = detailed.elements.car.value = car;
    }
    selectOne(shared);
  } else refresh();

  // В ссылке только публичное имя. Черновик пользователь переносит сам.
  function telegramLink() {
    if (!/^[a-z][a-z0-9_]{1,28}bot$/i.test(config.telegram)) throw new Error('telegram');
    return 'https://t.me/' + config.telegram;
  }
  const clean = text => text.trim().replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ');
  function validContact(value) {
    if (value.startsWith('@')) return /^@[A-Za-z][A-Za-z0-9_]{4,31}$/.test(value);
    return /^(?:\+7|8)[ -]?(?:\(\d{3}\)|\d{3})[ -]?\d{3}[ -]?\d{2}[ -]?\d{2}$/.test(value);
  }
  function fail(input, message) {
    input.form.querySelector('.error').textContent = message;
    input.setAttribute('aria-invalid', 'true');
    input.focus();
  }
  function clear(form) {
    form.querySelector('.error').textContent = '';
    form.querySelectorAll('[aria-invalid]').forEach(el => el.removeAttribute('aria-invalid'));
  }

  async function submit(event) {
    event.preventDefault();
    const form = event.target;
    const fields = form.elements;
    if (busy || fields.company_site.value) return;
    clear(form);
    const ids = form === detailed ? chosen() : [service.value];
    const client = fields.client?.value.trim();
    const contact = fields.contact.value.trim();
    const note = clean(fields.note?.value || '');
    if (!ids.length) return fail(choices[0], 'Выберите хотя бы одну услугу.');
    if (fields.client && !/^\p{L}[\p{L} '\u2019-]{0,48}\p{L}$/u.test(client)) {
      return fail(fields.client, 'Укажите имя буквами, минимум две буквы.');
    }
    if (!validContact(contact)) {
      return fail(fields.contact, 'Введите номер в формате +7 900 123-45-67 или имя Telegram с @.');
    }
    if (note.length > 400) return fail(fields.note, 'Сократите комментарий до 400 знаков.');
    if (!fields.consent.checked) return fail(fields.consent, 'Для заявки нужно согласие на обработку данных.');
    if (Date.now() < nextTime) {
      form.querySelector('.error').textContent = 'Подождите несколько секунд перед повторной заявкой.';
      return;
    }
    const summary = ['Здравствуйте! Хочу уточнить стоимость в ' + config.brand + '.',
      heroClass.selectedOptions[0].textContent, ids.map(title).join(', '), money(total(ids))].join('\n');
    const draft = [summary, note, client, contact].filter(Boolean).join('\n');
    const payload = {
      car: heroClass.value, services: ids, client, contact, note, consent: true
    };
    busy = true;
    const submitButton = form.querySelector('[type=submit]');
    submitButton.disabled = true;
    try {
      // Для боевого режима сервер проверяет согласие и сам считает цену по идентификаторам.
      if (config.leadEndpoint === '/api/lead') {
        const response = await fetch('/api/lead', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload), redirect: 'error', signal: AbortSignal.timeout(10000)
        });
        if (!response.ok || (await response.json()).ok !== true) throw new Error('lead');
      }
      nextTime = Date.now() + 5000;
      $('#preview-title').textContent = config.leadEndpoint === '/api/lead' ? 'Заявка принята' : 'Проверьте заявку';
      $('.status').textContent = config.leadEndpoint === '/api/lead'
        ? 'Сервер подтвердил приём заявки.'
        : 'Заявка ещё не отправлена. Скопируйте её и откройте бота. Для связи с мастером отправьте команду /operator, затем вставьте текст до 500 знаков.';
      $('.draft').textContent = draft;
      $('.copy').textContent = 'Скопировать заявку';
      $('#preview a').href = telegramLink();
      preview.showModal();
    } catch {
      form.querySelector('.error').textContent = 'Сервер не подтвердил заявку. Попробуйте ещё раз или позвоните в студию.';
    } finally {
      busy = false;
      submitButton.disabled = false;
    }
  }

  for (const form of document.forms) {
    form.addEventListener('submit', submit);
    form.addEventListener('input', () => clear(form));
  }
  $('.copy').addEventListener('click', async event => {
    const button = event.currentTarget;
    try {
      await navigator.clipboard.writeText($('.draft').textContent);
      button.textContent = 'Заявка скопирована';
    } catch {
      window.getSelection().selectAllChildren($('.draft'));
      button.textContent = 'Текст выделен. Скопируйте его вручную';
    }
  });
})();
