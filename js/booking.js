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

  function highlight(id) {
    const profile = $('.profile');
    profile.dataset.coverage = id;
    profile.querySelector('img').alt = 'BMW в профиль. Пакет «' + services[id].name + '». ' + services[id].copy;
    all('[data-package]').forEach(b => b.classList.toggle('selected', b.dataset.package === id));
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
    button.addEventListener('click', () => { selectOne(id); showQuick(); });
    button.addEventListener('focus', () => highlight(id));
    button.addEventListener('pointerdown', () => highlight(id));
    button.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse') highlight(id);
    });
  }
  // Свайп меняет только предпросмотр. Вертикальная прокрутка остаётся нативной.
  const profile = $('.profile');
  const packages = all('[data-package]').map(node => node.dataset.package);
  let start;
  profile.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    start = {id:e.pointerId,x:e.clientX,y:e.clientY};
    profile.setPointerCapture(e.pointerId);
  });
  profile.addEventListener('lostpointercapture', () => { start = null; });
  profile.addEventListener('pointerup', e => {
    if (e.pointerId !== start?.id) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) < 30 || Math.abs(dx) < Math.abs(e.clientY - start.y)) return;
    const current = packages.indexOf(profile.dataset.coverage);
    highlight(packages[(current - Math.sign(dx) + packages.length) % packages.length]);
  });
  $('.blades').addEventListener('pointerleave', e => {
    if (e.pointerType !== 'mouse') return;
    if (!quick.open && !$('.blades :focus-visible')) highlight(services[service.value].ppf ? service.value : 'front');
  });
  refresh();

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
