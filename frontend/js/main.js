const API = window.location.origin;
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const escapeHtml = value => String(value == null ? '' : value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');

let settings = {};
let navbarItems = [];
let currentPage = null;
let galleryItems = [];
let slides = [];
let currentSlide = 0;
let slideBusy = false;
let slideTimer;
let dates = { checkIn: null, checkOut: null };
let adults = 2;
let children = 0;
let selectedDestination = '';
let pointerX = 0;
let pointerY = 0;

function isSafeUrl(value) {
  if (typeof value !== 'string') return false;
  if (value.startsWith('/') && !value.startsWith('//')) return true;
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

function cssUrl(value) {
  if (!isSafeUrl(value)) return '';
  const escaped = value.replace(/["'()\\\s]/g, character =>
    `%${character.charCodeAt(0).toString(16).padStart(2, '0')}`);
  return `url('${escaped}')`;
}

function parseItems(content) {
  const source = String(content || '').trim();
  if (!source) return [];
  try {
    const parsed = JSON.parse(source);
    if (Array.isArray(parsed)) {
      return parsed.map(item => typeof item === 'string'
        ? { title: item, text: '', image: '' }
        : {
          title: String(item.title || ''),
          text: String(item.text || item.description || ''),
          image: isSafeUrl(item.image || item.url) ? (item.image || item.url) : '',
        });
    }
  } catch (error) {
    // The CMS also accepts readable, pipe-separated rows.
  }
  return source.split(/\r?\n/).map(line => {
    const [title = '', text = '', image = ''] = line.split('|').map(value => value.trim());
    return { title, text, image: isSafeUrl(image) ? image : '' };
  }).filter(item => item.title || item.text || item.image);
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed (${response.status}): ${url}`);
  return response.json();
}

async function loadPage(slug) {
  const data = await getJson(`${API}/api/pages/${encodeURIComponent(slug)}`);
  return data.success ? data.page : null;
}

async function init() {
  const slug = location.pathname.replace(/\/+$/, '').split('/').filter(Boolean).pop() || 'home';
  try {
    const [settingsResponse, navbarResponse, page] = await Promise.all([
      getJson(`${API}/api/settings`),
      getJson(`${API}/api/navbar`),
      loadPage(slug),
    ]);
    settings = settingsResponse.settings || {};
    navbarItems = navbarResponse.items || [];
    currentPage = page;
    if (!currentPage) {
      renderNotFound();
      return;
    }
    const home = slug === 'home' ? currentPage : await loadPage('home');
    renderChrome();
    renderPage(currentPage, home);
    await loadSiteRevision();
    window.setInterval(checkSiteRevision, 10000);
  } catch (error) {
    console.error('Unable to load website content:', error);
    document.body.innerHTML = '<main class="section-error"><h1>Website temporarily unavailable</h1><p>We could not load the live website content. Please try again shortly.</p></main>';
  }
}

function renderChrome() {
  const siteName = settings.site_name || 'Vasudhaiva Tourism';
  const logoUrl = isSafeUrl(settings.logo_url) ? settings.logo_url : '';
  const brandMarkup = `${logoUrl ? `<img src="${escapeHtml(logoUrl)}" alt="">` : ''}<span>${escapeHtml(siteName)}</span>`;
  $('#brandName').innerHTML = brandMarkup;
  $('#brandName').setAttribute('aria-label', siteName);
  $('#footerBrand').innerHTML = brandMarkup;
  $('#footerBrand').setAttribute('aria-label', siteName);
  document.title = `${currentPage.title} — ${siteName}`;
  $('#footerStatement').textContent = settings.footer_statement || settings.site_tagline || '';

  const links = navbarItems.filter(item => item.is_visible && isSafeUrl(item.url))
    .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  $('#navLinks').innerHTML = links.map(item =>
    `<a href="${escapeHtml(item.url)}">${escapeHtml(item.label)}</a>`
  ).join('');
  $('#footerLinks').innerHTML = links.map(item =>
    `<li><a href="${escapeHtml(item.url)}">${escapeHtml(item.label)}</a></li>`
  ).join('');

  const contactInfo = [];
  if (settings.contact_email) {
    contactInfo.push(`<a href="mailto:${escapeHtml(settings.contact_email)}">${escapeHtml(settings.contact_email)}</a>`);
  }
  if (settings.contact_phone) {
    contactInfo.push(`<a href="tel:${escapeHtml(settings.contact_phone.replace(/[^\d+]/g, ''))}">${escapeHtml(settings.contact_phone)}</a>`);
  }
  if (settings.address) contactInfo.push(`<span>${escapeHtml(settings.address)}</span>`);
  $('#footerContact').innerHTML = contactInfo.join('<br>');
  $('#navContact').href = links.find(item => /contact/i.test(item.label))?.url || '/contact';

  $('#brandName').addEventListener('click', event => {
    if ($('#detail').classList.contains('open')) {
      event.preventDefault();
      closeDetail();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  });
  $('.pillbtn').addEventListener('click', () => $('#navLinks').classList.toggle('open'));
  $('#navDestination').addEventListener('click', () =>
    $('#stays').scrollIntoView({ behavior: 'smooth' })
  );
}

function renderPage(page, homePage) {
  const sections = page.sections || [];
  const homeSections = homePage.sections || [];
  const hero = sections.find(section => section.section_type === 'hero') ||
    homeSections.find(section => section.section_type === 'hero') || {
      title: page.title,
      content: settings.site_tagline || '',
      media_url: '',
    };
  const gallery = sections.find(section => section.section_type === 'gallery') ||
    homeSections.find(section => section.section_type === 'gallery');
  galleryItems = gallery ? parseItems(gallery.content).filter(item => item.image) : [];

  const imageSections = [...sections, ...homeSections]
    .filter(section => section.section_type === 'image' && section.media_url)
    .map(section => ({ title: section.title, text: section.content, image: section.media_url }));
  if (!galleryItems.length) galleryItems = imageSections;

  $('#galleryTitle').textContent = gallery?.title || settings.site_tagline || 'Explore the journey';
  const cards = galleryItems;
  $('#destinationLabel').textContent = selectedDestination || 'Explore India';
  $('#pDest').innerHTML = cards.map(item =>
    `<button type="button" class="destination-option" data-destination="${escapeHtml(item.title)}">${escapeHtml(item.title)}</button>`
  ).join('') || '<span>No destinations have been added yet.</span>';
  renderSlides(hero, cards);
  renderCards(cards);
  renderExtraSections(sections);
  wireContactForm();
  $('#seeAll').addEventListener('click', () => $('#stays').scrollIntoView({ behavior: 'smooth' }));
  setupInteractions();
}

function renderSlides(hero, cards) {
  const heroImage = isSafeUrl(hero.media_url) ? hero.media_url : (cards[0]?.image || '');
  slides = [
    { image: heroImage, title: hero.title || currentPage.title, heading: hero.title || currentPage.title, text: hero.content || '' },
    ...cards.filter(item => item.image).slice(0, 2).map(item => ({
      image: item.image,
      title: item.title,
      heading: item.title,
      text: item.text,
    })),
  ];
  if (!slides.length) slides = [{ image: '', title: currentPage.title, heading: currentPage.title, text: '' }];

  const slideRoot = $('#slides');
  slideRoot.innerHTML = slides.map((slide, index) => {
    const words = escapeHtml(slide.title).trim().split(/\s+/).filter(Boolean);
    const title = words.map(word => `<span class="w"><span>${word}</span></span>`).join(' ');
    return `<div class="slide" data-i="${index}" style="z-index:${index === 0 ? 2 : 0};visibility:${index === 0 ? 'visible' : 'hidden'}">
      <div class="ph" style="background-image:${cssUrl(slide.image)}"></div>
      <div class="tint"></div><div class="ttl">${title}</div></div>`;
  }).join('');
  $('#hero').classList.add('intro');
  $('#rail').querySelectorAll('.thumb').forEach(button => button.remove());
  const rail = $('#rail');
  slides.slice(0, 3).forEach((slide, index) => {
    const button = document.createElement('button');
    button.className = 'thumb';
    button.type = 'button';
    button.dataset.i = String(index);
    button.setAttribute('aria-label', `Show ${slide.heading}`);
    button.style.backgroundImage = cssUrl(slide.image);
    button.addEventListener('click', () => goToSlide(index));
    rail.appendChild(button);
  });
  $$('#clouds div').forEach((layer, index) => {
    layer.style.backgroundImage = cssUrl(cards[index]?.image || heroImage);
  });
  $('#topcloud').style.backgroundImage = cssUrl(cards[1]?.image || heroImage);
  $('#cap h3').textContent = slides[0].heading;
  $('#cap p').textContent = slides[0].text;
  requestAnimationFrame(() => startSlideShow());
}

function slideElements() { return $$('#slides .slide'); }
function thumbnails() { return $$('#rail .thumb'); }

function layoutRail(active, instant) {
  const thumbs = thumbnails();
  if (!thumbs.length) return;
  const width = innerWidth;
  const height = Math.max(innerHeight, 680);
  const big = Math.max(96, Math.min(width * .113, 190));
  const small = Math.max(46, Math.min(width * .054, 92));
  const gap = Math.max(8, width * .009);
  const centerX = width * .855;
  let y = 74 + height * .085;
  thumbs.forEach((thumb, index) => {
    const size = index === active ? big : small;
    if (instant) thumb.style.transition = 'none';
    thumb.style.width = thumb.style.height = `${size}px`;
    thumb.style.left = `${centerX - size / 2}px`;
    thumb.style.top = `${y}px`;
    thumb.classList.toggle('on', index === active);
    if (index === active) thumb.dataset.centerY = String(y + size / 2);
    y += size + gap;
    if (instant) {
      thumb.offsetWidth;
      thumb.style.transition = '';
    }
  });
  const centerY = Number(thumbs[Math.min(active, thumbs.length - 1)].dataset.centerY);
  [['#r1', big * .5 + width * .05], ['#r2', big * .5 + width * .108]].forEach(([selector, radius]) => {
    const ring = $(selector);
    ring.style.width = ring.style.height = `${2 * radius}px`;
    ring.style.left = `${centerX - radius}px`;
    ring.style.top = `${centerY - radius}px`;
  });
  const connector = $('#conn');
  const line = Math.max(40, width * .047);
  connector.style.width = `${line}px`;
  connector.style.left = `${centerX - big / 2 - line - width * .008}px`;
  connector.style.top = `${centerY - 1.5}px`;
  const caption = $('#cap');
  const barHeight = Math.max(84, width * .065);
  caption.querySelector('.bar').style.height = `${barHeight}px`;
  caption.style.left = 'auto';
  caption.style.right = `${width - (centerX - big / 2 - line - width * .008) + Math.max(16, width * .014)}px`;
  caption.style.top = `${centerY - barHeight * .42}px`;
}

function setCaption(index, delay = 650) {
  const caption = $('#cap');
  caption.classList.remove('show');
  caption.querySelector('.bar').style.transform = 'scaleY(0)';
  $('#conn').style.transform = 'scaleX(0)';
  window.setTimeout(() => {
    caption.querySelector('h3').textContent = slides[index].heading;
    caption.querySelector('p').textContent = slides[index].text;
    $('#conn').style.transform = 'scaleX(1)';
    caption.querySelector('.bar').style.transform = 'scaleY(1)';
    window.setTimeout(() => caption.classList.add('show'), 180);
  }, delay);
}

const ease = value => value < .5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2;

function goToSlide(index) {
  const elements = slideElements();
  if (slideBusy || index === currentSlide || !elements[index]) return;
  slideBusy = true;
  clearTimeout(slideTimer);
  const from = elements[currentSlide];
  const to = elements[index];
  to.style.visibility = 'visible';
  to.style.zIndex = '3';
  from.style.zIndex = '2';
  elements.forEach((slide, i) => {
    if (i !== currentSlide && i !== index) slide.style.visibility = 'hidden';
  });
  const incoming = to.querySelector('.ph');
  const outgoing = from.querySelector('.ph');
  const mist = $('#mist');
  layoutRail(index);
  setCaption(index);
  const start = performance.now();
  const duration = 1250;
  (function animate() {
    const progress = Math.min(1, (performance.now() - start) / duration);
    const eased = ease(progress);
    const a = (eased * 135 - 35).toFixed(2);
    const b = (eased * 135).toFixed(2);
    const mask = `linear-gradient(to left,#000 ${a}%,rgba(0,0,0,.6) ${((+a + +b) / 2).toFixed(2)}%,transparent ${b}%)`;
    to.style.webkitMaskImage = to.style.maskImage = mask;
    incoming.style.transform = `scale(${1.12 - .08 * eased}) translateX(${(1 - eased) * 2}%)`;
    outgoing.style.transform = `scale(${1.04 + .05 * eased}) translateX(${-eased * 2}%)`;
    mist.style.left = `${100 - (eased * 135 - 17.5)}%`;
    mist.style.opacity = String(Math.sin(Math.PI * progress) * .95);
    if (progress < 1) return requestAnimationFrame(animate);
    to.style.webkitMaskImage = to.style.maskImage = 'none';
    from.style.visibility = 'hidden';
    from.style.zIndex = '0';
    to.style.zIndex = '2';
    mist.style.opacity = '0';
    currentSlide = index;
    slideBusy = false;
    startKenBurns();
    scheduleSlide();
  })();
}

function startKenBurns() {
  const photo = slideElements()[currentSlide]?.querySelector('.ph');
  if (!photo) return;
  const start = performance.now();
  const index = currentSlide;
  (function animate() {
    if (currentSlide !== index || slideBusy) return;
    const elapsed = (performance.now() - start) / 1000;
    photo.style.transform = `scale(${1.04 + Math.min(elapsed, 12) * .0035}) translate(${pointerX * -.6}%,${pointerY * -.5}%)`;
    requestAnimationFrame(animate);
  })();
}

function scheduleSlide() {
  clearTimeout(slideTimer);
  if (slides.length > 1) slideTimer = setTimeout(() => goToSlide((currentSlide + 1) % slides.length), 5200);
}

function startSlideShow() {
  layoutRail(0, true);
  window.setTimeout(() => {
    const hero = $('#hero');
    slideElements()[0]?.querySelectorAll('.w>span').forEach((word, index) => {
      word.style.transition = `transform 1.15s var(--out) ${index * .09}s`;
    });
    thumbnails().forEach((thumb, index) => {
      thumb.style.transition += `, transform .9s var(--out) ${.35 + index * .14}s`;
    });
    hero.classList.remove('intro');
    window.setTimeout(() => thumbnails().forEach(thumb => { thumb.style.transition = ''; }), 1600);
    setCaption(0, 900);
    startKenBurns();
    scheduleSlide();
  }, 250);
}

function renderCards(items) {
  const visible = items.slice(0, 8);
  const cardMarkup = (item, index) => `<button type="button" class="card in" data-card="${index}" aria-label="Explore ${escapeHtml(item.title)}">
    <span class="im" style="background-image:${cssUrl(item.image)}"></span><span class="sh2"></span>
    <span class="meta"><span class="meta-title">${escapeHtml(item.title)}</span><span class="loc">${escapeHtml(item.text)}</span></span>
  </button>`;
  $('#g1').innerHTML = visible.slice(0, 4).map((item, index) => cardMarkup(item, index)).join('');
  $('#g2').innerHTML = visible.slice(4, 8).map((item, index) => cardMarkup(item, index + 4)).join('');
  $$('.stays .card').forEach(card => card.addEventListener('click', () =>
    openDetail(Number(card.dataset.card), card)
  ));
  filterCards();
}

function filterCards() {
  const query = selectedDestination.trim().toLowerCase();
  $$('.stays .card').forEach(card => {
    const item = galleryItems[Number(card.dataset.card)];
    const match = !query || (item && `${item.title} ${item.text}`.toLowerCase().includes(query));
    card.hidden = !match;
  });
}

function renderExtraSections(sections) {
  const root = $('#extraSections');
  root.innerHTML = sections.filter(section => !['hero', 'gallery'].includes(section.section_type))
    .map(section => {
      const title = escapeHtml(section.title || '');
      const content = escapeHtml(section.content || '');
      if (section.section_type === 'contact') {
        return `<section class="extra-section"><h2>${title || 'Contact us'}</h2><p>${content}</p>${contactForm()}</section>`;
      }
      if (section.section_type === 'features') {
        const features = parseItems(section.content);
        return `<section class="extra-section"><h2>${title}</h2><div class="amg">${features.map(item =>
          `<div><span aria-hidden="true">✦</span><strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.text)}</span></div>`
        ).join('')}</div></section>`;
      }
      if (section.section_type === 'image') {
        return `<section class="extra-section"><h2>${title}</h2>${isSafeUrl(section.media_url) ? `<img loading="lazy" src="${escapeHtml(section.media_url)}" alt="${title}" style="max-width:100%;border-radius:12px">` : ''}<p>${content}</p></section>`;
      }
      if (section.section_type === 'cta') {
        return `<section class="extra-section"><h2>${title}</h2><p>${content}</p><a class="bnow" href="/contact">Plan a journey</a></section>`;
      }
      return `<section class="extra-section"><h2>${title}</h2><p>${content}</p></section>`;
    }).join('');
}

function contactForm() {
  return `<form class="contact-form" id="contactForm">
    <label>Name<input name="name" maxlength="100" required autocomplete="name"></label>
    <label>Email<input name="email" type="email" maxlength="254" required autocomplete="email"></label>
    <label class="full">Phone (optional)<input name="phone" type="tel" maxlength="50" autocomplete="tel"></label>
    <label class="full">Message<textarea name="message" rows="5" maxlength="10000" required></textarea></label>
    <button type="submit">Send enquiry</button><span id="contactMsg" class="full" aria-live="polite"></span>
  </form>`;
}

function wireContactForm() {
  const form = $('#contactForm');
  if (!form) return;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const message = $('#contactMsg');
    button.disabled = true;
    button.textContent = 'Sending…';
    try {
      const response = await fetch(`${API}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Unable to send your message.');
      message.textContent = 'Thank you. Your enquiry has been received.';
      form.reset();
    } catch (error) {
      message.textContent = error.message || 'Unable to send your message.';
    } finally {
      button.disabled = false;
      button.textContent = 'Send enquiry';
    }
  });
}

function openDetail(index, card) {
  const item = galleryItems[index];
  if (!item) return;
  const title = escapeHtml(item.title);
  const text = escapeHtml(item.text);
  const contactUrl = `/contact?destination=${encodeURIComponent(item.title)}`;
  $('#dwrap').innerHTML = `<div class="crumb"><a href="/" data-home>Home</a><i>›</i><span>${escapeHtml(currentPage.title)}</span><i>›</i><span>${title}</span></div>
    <div class="dgrid"><div><div class="dmain"><div class="im" style="background-image:${cssUrl(item.image)}"></div></div>
    <div class="dinfo"><h1>${title}</h1><h2>Discover this journey</h2><p class="ab">${text}</p>
    <a class="bnow" href="${contactUrl}">Ask about this journey</a></div></div>`;
  const detail = $('#detail');
  detail.scrollTop = 0;
  detail.classList.add('open');
  $('#nav').classList.add('solid');
  const from = card.getBoundingClientRect();
  const main = detail.querySelector('.dmain');
  main.style.visibility = 'hidden';
  requestAnimationFrame(() => {
    const to = main.getBoundingClientRect();
    const fly = $('#fly');
    fly.style.backgroundImage = cssUrl(item.image);
    fly.style.display = 'block';
    const start = performance.now();
    (function animate() {
      const progress = Math.min(1, (performance.now() - start) / 700);
      const eased = ease(progress);
      fly.style.left = `${from.left + (to.left - from.left) * eased}px`;
      fly.style.top = `${from.top + (to.top - from.top) * eased}px`;
      fly.style.width = `${from.width + (to.width - from.width) * eased}px`;
      fly.style.height = `${from.height + (to.height - from.height) * eased}px`;
      if (progress < 1) return requestAnimationFrame(animate);
      main.style.visibility = 'visible';
      fly.style.display = 'none';
    })();
  });
  detail.querySelector('.dinfo').animate(
    [{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: 700, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }
  );
}

function closeDetail() {
  $('#detail').classList.remove('open');
  onScroll();
}

function setupInteractions() {
  const search = $('#search');
  const month = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  let picking = 'in';
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const formatDate = date => date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  function drawCalendar() {
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const first = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
    const days = new Date(year, monthIndex + 1, 0).getDate();
    let markup = `<h4><button type="button" data-month="-1">‹</button>${monthNames[monthIndex]} ${year}<button type="button" data-month="1">›</button></h4><div class="g">`;
    markup += ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map(day => `<span>${day}</span>`).join('');
    markup += '<i></i>'.repeat(first);
    for (let day = 1; day <= days; day++) {
      const date = new Date(year, monthIndex, day);
      const time = date.getTime();
      let className = '';
      if (dates.checkIn && time === dates.checkIn.getTime()) className = 's';
      else if (dates.checkOut && time === dates.checkOut.getTime()) className = 'e';
      else if (dates.checkIn && dates.checkOut && time > dates.checkIn.getTime() && time < dates.checkOut.getTime()) className = 'in';
      if (picking === 'out' && dates.checkIn && time < dates.checkIn.getTime()) className += ' x';
      markup += `<button type="button" class="${className}" data-date="${time}">${day}</button>`;
    }
    $('#pCal').innerHTML = `${markup}</div>`;
  }

  search.addEventListener('click', event => {
    const monthChange = event.target.closest('[data-month]');
    if (monthChange) {
      event.stopPropagation();
      month.setMonth(month.getMonth() + Number(monthChange.dataset.month));
      drawCalendar();
      return;
    }
    const destination = event.target.closest('[data-destination]');
    if (destination) {
      event.stopPropagation();
      selectedDestination = destination.dataset.destination;
      $('#destinationLabel').textContent = selectedDestination;
      $$('.pop').forEach(popover => popover.classList.remove('open'));
      filterCards();
      $('#stays').scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const dateButton = event.target.closest('[data-date]');
    if (dateButton && event.target.closest('#pCal')) {
      event.stopPropagation();
      const date = new Date(Number(dateButton.dataset.date));
      if (picking === 'in') {
        dates.checkIn = date;
        dates.checkOut = null;
        picking = 'out';
        $('#ciL').textContent = formatDate(date);
        $('#coL').textContent = 'Add date';
        drawCalendar();
      } else {
        if (dates.checkIn && date <= dates.checkIn) return;
        dates.checkOut = date;
        picking = 'in';
        $('#coL').textContent = formatDate(date);
        $$('.pop').forEach(popover => popover.classList.remove('open'));
      }
      return;
    }
    const guestButton = event.target.closest('[data-g]');
    if (guestButton) {
      event.stopPropagation();
      if (guestButton.dataset.g === 'a') adults = Math.max(1, adults + Number(guestButton.dataset.d));
      else children = Math.max(0, children + Number(guestButton.dataset.d));
      $('#ga').textContent = adults;
      $('#gc').textContent = children;
      $('#gL').textContent = `${adults + children} traveller${adults + children === 1 ? '' : 's'}`;
      return;
    }
    if (event.target.closest('.pop')) return;
    if (event.target.closest('#send')) {
      $$('.pop').forEach(popover => popover.classList.remove('open'));
      filterCards();
      $('#stays').scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const field = event.target.closest('.fld');
    if (!field) return;
    const wasOpen = field.classList.contains('act') && $$('.pop.open').length;
    $$('.pop').forEach(popover => popover.classList.remove('open'));
    $$('.fld').forEach(button => button.classList.toggle('act', button === field));
    if (wasOpen) return;
    const type = field.dataset.p;
    if (type === 'in' || type === 'out') {
      picking = type === 'out' && dates.checkIn ? 'out' : 'in';
      drawCalendar();
      $('#pCal').style.left = type === 'in' ? '24%' : '44%';
      $('#pCal').classList.add('open');
    } else if (type === 'gst') {
      $('#pGst').classList.add('open');
    } else if (type === 'dest') {
      $('#pDest').classList.add('open');
    }
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('#search')) $$('.pop').forEach(popover => popover.classList.remove('open'));
    if (!event.target.closest('.nav') && !event.target.closest('.pillbtn')) $('#navLinks').classList.remove('open');
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeDetail();
  });
}

function onScroll() {
  const y = window.scrollY;
  const height = window.innerHeight;
  const slidesRoot = $('#slides');
  if (slidesRoot) slidesRoot.style.transform = `translateY(${y * .42}px)`;
  $('#clouds').style.transform = `translateY(${-y * .38}px) scale(${1 + y / height * .35})`;
  const topCloud = $('#topcloud');
  topCloud.style.opacity = String(Math.min(1, y / (height * .45)));
  topCloud.style.transform = `scaleY(-1) translateY(${-y * .25}px)`;
  const rail = $('#rail');
  rail.style.transform = `translateY(${y * .2}px)`;
  rail.style.opacity = String(Math.max(0, 1 - y / (height * .5)));
  $('#nav').classList.toggle('solid', y > height * .3);
}

async function loadSiteRevision() {
  const data = await getJson(`${API}/api/version`);
  window.siteRevision = data.revision || '';
}

async function checkSiteRevision() {
  if (!window.siteRevision || document.visibilityState !== 'visible') return;
  try {
    const data = await getJson(`${API}/api/version`);
    if (data.revision !== window.siteRevision && !document.querySelector('input:focus,textarea:focus')) {
      location.reload();
    }
  } catch (error) {
    console.error('Website update check failed:', error);
  }
}

function renderNotFound() {
  $('#hero').classList.add('hide');
  $('#search').classList.add('hide');
  $('#stays').classList.add('hide');
  $('#extraSections').innerHTML = `<section class="section-error"><h1>Page not found</h1><p>This page is not published.</p><a class="bnow" href="/">Return home</a></section>`;
  renderChrome();
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', () => {
  if (thumbnails().length) layoutRail(currentSlide, true);
  onScroll();
});
window.addEventListener('pointermove', event => {
  pointerX = (event.clientX / innerWidth - .5) * 2;
  pointerY = (event.clientY / innerHeight - .5) * 2;
  const cursor = $('#cur');
  cursor.style.transform = `translate(${event.clientX}px,${event.clientY}px)`;
  cursor.classList.toggle('hov', Boolean(event.target.closest('button,a,.card,.thumb,.fld')));
});
window.addEventListener('pointerdown', () => $('#cur').classList.add('down'));
window.addEventListener('pointerup', () => $('#cur').classList.remove('down'));
window.addEventListener('click', event => {
  if (event.target.closest('#detail a[href]') || event.target.closest('.crumb a')) return;
  if (event.target.closest('[data-home]')) {
    event.preventDefault();
    closeDetail();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
});

document.addEventListener('DOMContentLoaded', init);
