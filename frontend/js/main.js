const API = window.location.origin;
const $ = selector => document.querySelector(selector);
const escapeHtml = value => String(value == null ? '' : value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#039;');

let settings = {};
let navbarItems = [];
let currentPage = null;
let reviewItems = [];
let activeReview = 0;
let siteReviews = [];
let reviewSummary = { average: 0, count: 0 };
let teamMembers = [];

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
  if (!isSafeUrl(value)) return 'none';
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
      return parsed.filter(item => item && typeof item === 'object').map(item => ({
        title: String(item.title || ''),
        text: String(item.text || item.description || ''),
        image: isSafeUrl(item.image || item.url) ? (item.image || item.url) : '',
        category: String(item.category || ''),
        badge: String(item.badge || ''),
        altitude: String(item.altitude || ''),
        coordinates: String(item.coordinates || ''),
        duration: String(item.duration || ''),
        price: String(item.price || ''),
        priceNote: String(item.priceNote || ''),
        author: String(item.author || ''),
        initials: String(item.initials || ''),
        trip: String(item.trip || ''),
        rating: Number(item.rating) || 5,
        details: Array.isArray(item.details) ? item.details.map(value => String(value)) : [],
      }));
    }
  } catch (error) {
    // The CMS accepts both structured JSON and readable, pipe-separated rows.
  }
  return source.split(/\r?\n/).map(line => {
    const [title = '', text = '', image = ''] = line.split('|').map(value => value.trim());
    return { title, text, image: isSafeUrl(image) ? image : '', details: [] };
  }).filter(item => item.title || item.text || item.image);
}

async function getJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed (${response.status}): ${url}`);
  return response.json();
}

function formatRichText(value) {
  let safe = escapeHtml(value == null ? '' : String(value));
  safe = safe.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  safe = safe.replace(/_([^_\n]+)_/g, '<em>$1</em>');
  return safe.replace(/\*/g, '');
}

function renderParagraphs(content) {
  return String(content || '')
    .split(/\r?\n\s*\r?\n/)
    .map(p => p.trim())
    .filter(Boolean)
    .map(paragraph => `<p>${formatRichText(paragraph)}</p>`)
    .join('');
}

async function init() {
  const slug = location.pathname.replace(/\/+$/, '').split('/').filter(Boolean).pop() || 'home';
  try {
    const [settingsResponse, navbarResponse, pageResponse, reviewsResponse, teamResponse] = await Promise.all([
      getJson(`${API}/api/settings`),
      getJson(`${API}/api/navbar`),
      getJson(`${API}/api/pages/${encodeURIComponent(slug)}`),
      getJson(`${API}/api/reviews`),
      getJson(`${API}/api/team`).catch(() => ({ members: [] })),
    ]);
    settings = settingsResponse.settings || {};
    navbarItems = navbarResponse.items || [];
    currentPage = pageResponse.success ? pageResponse.page : null;
    siteReviews = reviewsResponse.reviews || [];
    reviewSummary = reviewsResponse.summary || reviewSummary;
    teamMembers = teamResponse.members || [];
    renderChrome();
    if (!currentPage) {
      renderNotFound();
      return;
    }
    renderPage(currentPage);
    wireContactForm();
    wireReviewForm();
    wirePageInteractions();
    loadSiteRevision();
    window.setInterval(checkSiteRevision, 10000);
  } catch (error) {
    console.error('Unable to load website content:', error);
    $('#pageContent').innerHTML = `<section class="page-error"><div><h1>Website temporarily unavailable</h1><p>${escapeHtml(error.message)}</p><a class="site-button site-button-orange" href="/">Try again</a></div></section>`;
  }
}

function renderBrand(siteName, logoUrl) {
  const brandMatch = siteName.match(/^(Vasudhaiva)(\s+Tourism(?:\s+Pvt\.?\s*Ltd\.?)?)?(.*)$/i);
  const brandText = brandMatch
    ? `${escapeHtml(brandMatch[1])}<sup class="brand-registered" aria-label="registered trademark">®</sup>${brandMatch[2] ? `<span class="brand-name-tourism">${escapeHtml(brandMatch[2])}</span>` : ''}${escapeHtml(brandMatch[3])}`
    : escapeHtml(siteName);
  return `<img src="${escapeHtml(logoUrl)}" alt=""><span class="brand-copy"><strong>${brandText}</strong><small>TOURISM PVT. LTD.</small></span>`;
}

function phoneHref(value) {
  const number = String(value || '').replace(/[^\d+]/g, '');
  return /^\+?\d{5,}$/.test(number) ? `tel:${number}` : '';
}

function renderChrome() {
  const siteName = settings.site_name || 'Vasudhaiva Tourism Pvt. Ltd.';
  const logoUrl = isSafeUrl(settings.logo_url) && !['/assets/logo.svg', '/frontend/assets/logo.svg'].includes(settings.logo_url)
    ? settings.logo_url
    : '/assets/vasudhaiva-logo.png';
  $('#brandName').innerHTML = renderBrand(siteName, logoUrl);
  $('#footerBrand').innerHTML = renderBrand(siteName, logoUrl);
  $('#siteFavicon').href = logoUrl;
  document.title = `${currentPage?.title || 'Home'} — ${siteName}`;
  $('#footerStatement').textContent = settings.footer_statement || settings.site_tagline || '';
  $('#footerYear').textContent = new Date().getFullYear();

  const links = navbarItems.filter(item => item.is_visible && isSafeUrl(item.url))
    .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  $('#navLinks').innerHTML = links.map((item, index) => {
    const active = currentPage && (item.url === '/' ? currentPage.slug === 'home' : item.url === `/${currentPage.slug}`);
    const memberPortal = item.url === '/admin/';
    return `<a href="${escapeHtml(item.url)}" ${memberPortal ? 'data-member-portal="true"' : ''} ${active ? 'aria-current="page"' : ''}><span>${memberPortal ? '↗' : String(index + 1).padStart(2, '0')}</span>${escapeHtml(item.label)}</a>`;
  }).join('');
  $('#footerLinks').innerHTML = links.filter(item => item.url !== '/admin/').map(item =>
    `<a href="${escapeHtml(item.url)}">${escapeHtml(item.label)}</a>`
  ).join('');

  const contactInfo = [];
  if (settings.contact_email) contactInfo.push(`<a href="mailto:${escapeHtml(settings.contact_email)}">${escapeHtml(settings.contact_email)}</a>`);
  [settings.contact_phone, settings.contact_phone_2, settings.contact_phone_3].filter(Boolean).forEach(phone => {
    const href = phoneHref(phone);
    if (href) contactInfo.push(`<a href="${escapeHtml(href)}">${escapeHtml(phone)}</a>`);
  });
  if (settings.address) contactInfo.push(`<span>${escapeHtml(settings.address)}</span>`);
  $('#footerContact').innerHTML = contactInfo.join('<span aria-hidden="true"> · </span>');
  $('#footerSocial').innerHTML = renderSocialLinks();
}

function renderSocialLinks(heading = '') {
  const linksByKind = {
    instagram: ['instagram', 'Instagram', settings.social_instagram_url],
    facebook: ['facebook', 'Facebook', settings.social_facebook_url],
    whatsapp: ['whatsapp', 'WhatsApp', settings.social_whatsapp_url],
    email: ['email', 'Email', settings.contact_email ? `mailto:${settings.contact_email}` : ''],
    phone: ['phone', 'Phone', phoneHref(settings.contact_phone)],
  };
  const defaultOrder = Object.keys(linksByKind);
  const configuredOrder = String(settings.social_links_order || '').split(',').map(value => value.trim());
  const validOrder = configuredOrder.filter((kind, index) =>
    Object.hasOwn(linksByKind, kind) && configuredOrder.indexOf(kind) === index
  );
  const links = [...validOrder, ...defaultOrder.filter(kind => !validOrder.includes(kind))]
    .map(kind => linksByKind[kind])
    .filter(([kind, _label, href]) => safeSocialHref(kind, href));
  if (!links.length) return '';
  const iconPaths = {
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="18" cy="6" r="1"/>',
    facebook: '<path d="M14 8h3V4h-3a5 5 0 0 0-5 5v3H6v4h3v4h4v-4h3l1-4h-4V9a1 1 0 0 1 1-1z"/>',
    whatsapp: '<path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4A8 8 0 1 1 20 11.5z"/><path d="M9 8.5c.6 2 2 3.5 4.5 4.5l1-1 2 1c-.2 1.5-1.2 2.2-2.5 2-3.5-.6-6.5-3.5-7-7-.2-1.2.6-2.2 2-2.5l1 2z"/>',
    email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
    phone: '<path d="M7 3h10v18H7z"/><path d="M10 6h4M11 18h2"/>',
  };
  return `<div class="social-links">${heading ? `<strong>${escapeHtml(heading)}</strong>` : ''}
    <div class="social-link-list">${links.map(([kind, label, href]) => {
      const external = /^https:/i.test(href);
      return `<a class="social-link social-${kind}" href="${escapeHtml(href)}" aria-label="${label}" title="${label}" ${external ? 'target="_blank" rel="noopener noreferrer"' : ''}>
        <svg viewBox="0 0 24 24" aria-hidden="true">${iconPaths[kind]}</svg><span>${label}</span>
      </a>`;
    }).join('')}</div>
  </div>`;
}

function safeSocialHref(kind, value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const href = value.trim();
  if (kind === 'email') return /^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(href);
  if (kind === 'phone') return /^tel:\+?[\d().\-\s]+$/i.test(href);
  const allowedHosts = {
    instagram: ['instagram.com', 'www.instagram.com'],
    facebook: ['facebook.com', 'www.facebook.com', 'm.facebook.com', 'fb.com', 'www.fb.com'],
    whatsapp: ['wa.me', 'www.whatsapp.com', 'api.whatsapp.com'],
  };
  try {
    const url = new URL(href);
    return url.protocol === 'https:' && allowedHosts[kind]?.includes(url.hostname.toLowerCase()) && url.pathname !== '/';
  } catch {
    return false;
  }
}

function pageSections(page) {
  return (page.sections || [])
    .filter(section => section.is_visible !== false)
    .slice()
    .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
}

function sectionOf(sections, type) {
  return sections.find(section => section.section_type === type);
}

function displayTitle(value) {
  return escapeHtml(value || '').replace(/([.!?])$/, '<em>$1</em>');
}

function renderPage(page) {
  const sections = pageSections(page);
  const hero = sectionOf(sections, 'hero');
  let markup;
  switch (page.slug) {
    case 'home':
      markup = renderHome(sections, hero);
      break;
    case 'destinations':
      markup = renderDestinations(sections);
      break;
    case 'why-us':
      markup = renderWhyUs(sections);
      break;
    case 'our-story':
      markup = renderOurStory(sections);
      break;
    case 'about':
      markup = renderAbout(sections, hero);
      break;
    case 'contact':
      markup = renderContactPage(sections, hero);
      break;
    case 'reviews':
      markup = renderReviewPage(sections);
      break;
    case 'blog':
      markup = renderBlogPage(sections, hero);
      break;
    default:
      markup = renderGenericPage(page, sections, hero);
  }
  $('#pageContent').innerHTML = markup;
  document.title = `${page.title} — ${settings.site_name || 'Vasudhaiva Tourism Pvt. Ltd.'}`;
}

function renderHome(sections, hero) {
  const gallery = sectionOf(sections, 'gallery');
  const stats = parseItems(sectionOf(sections, 'stats')?.content);
  const reviews = sectionOf(sections, 'reviews');
  const cta = sectionOf(sections, 'cta');
  reviewItems = siteReviews;
  activeReview = 0;
  return `${renderHomeHero(hero, stats)}
    ${gallery ? renderGallery(gallery, { home: true }) : ''}
    ${reviews ? renderReviews(reviews) : ''}
    ${cta ? renderCta(cta) : ''}`;
}

function renderHomeHero(hero, stats) {
  const title = hero?.title || 'The world is one family.\nThe mountains,\nour temple.';
  const lines = title.split(/\r?\n/).filter(Boolean);
  const heading = lines.map((line, index) =>
    `<span class="${index > 1 ? 'hero-outline' : ''}">${escapeHtml(line)}</span>`
  ).join('<br>');
  const image = hero?.media_url || '';
  const displayedStats = stats.slice(0, 3);
  return `<section class="home-hero" style="--hero-image:${cssUrl(image)}">
    <div class="hero-copy">
      <p class="eyebrow">${escapeHtml(settings.site_tagline || 'Expeditions for the conscious soul')}</p>
      <h1>${heading}</h1>
      <p class="hero-description">${escapeHtml(hero?.content || '')}</p>
      <div class="hero-actions">
        <a class="site-button site-button-orange" href="/destinations">Explore expeditions <span>→</span></a>
        <a class="site-button site-button-ghost" href="/our-story"><span aria-hidden="true">▶</span> Our ethos</a>
      </div>
      ${renderSocialLinks()}
    </div>
    ${displayedStats.length ? `<div class="hero-stats">${displayedStats.map(item =>
      `<div class="hero-stat"><small>${escapeHtml(item.title)}</small><strong>${escapeHtml(item.text)}</strong></div>`
    ).join('')}</div>` : ''}
    <a class="scroll-cue" href="#home-expeditions">SCROLL<span>⌄</span></a>
  </section>`;
}

function renderPageIntro(section, fallbackTitle, fallbackText) {
  const title = section?.title || fallbackTitle;
  const text = section?.content || fallbackText;
  return `<header class="page-intro"><div><p class="section-kicker">${escapeHtml(section?.eyebrow || '01 — Curated portfolio')}</p><h1>${displayTitle(title)}</h1></div><p>${escapeHtml(text)}</p></header>`;
}

function renderGallery(section, options = {}) {
  const items = parseItems(section.content).filter(item => item.title);
  const categories = [...new Set(items.map(item => item.category).filter(Boolean))];
  const filters = options.filters && categories.length > 1
    ? `<div class="filter-row" role="group" aria-label="Filter expeditions"><button class="filter-chip active" type="button" data-filter="all">All horizons</button>${categories.map(category => `<button class="filter-chip" type="button" data-filter="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join('')}</div>`
    : '';
  return `<section class="content-section expedition-section" ${options.home ? 'id="home-expeditions"' : ''}>
    ${options.home
      ? `<header class="section-head"><div><p class="section-kicker">01 — Curated portfolio</p><h2>${displayTitle(section.title || 'Expeditions with a pulse.')}</h2></div><p>${escapeHtml(section.intro || 'A considered collection of journeys shaped by altitude, culture and the people who call these places home.')}</p></header>`
      : `${renderPageIntro({ ...section, content: options.intro?.content || '' }, 'Expeditions with a pulse.', 'A considered collection of journeys shaped by altitude, culture and the people who call these places home.')}${filters}`}
    <div class="expedition-grid">${items.map(item => renderExpeditionCard(item)).join('')}</div>
  </section>`;
}

function renderExpeditionCard(item) {
  const detailList = item.details.length
    ? `<ul class="expedition-details">${item.details.slice(0, 3).map(detail => `<li>${escapeHtml(detail)}</li>`).join('')}</ul>`
    : '';
  const image = item.image ? `style="background-image:${cssUrl(item.image)}"` : '';
  const badge = item.badge || item.category || 'Signature journey';
  return `<article class="expedition-card" data-category="${escapeHtml(item.category || '')}">
    <div class="expedition-image" ${image}>
      <div class="expedition-badges"><span>${escapeHtml(badge)}</span>${item.altitude ? `<span>▲ ${escapeHtml(item.altitude)}</span>` : ''}</div>
    </div>
    <div class="expedition-body">
      ${item.coordinates ? `<p class="coordinates">⌖ ${escapeHtml(item.coordinates)}</p>` : ''}
      <h3>${escapeHtml(item.title)}</h3>
      ${item.duration ? `<p class="trip-duration">${escapeHtml(item.duration)}</p>` : ''}
      <p>${escapeHtml(item.text)}</p>${detailList}
      <div class="expedition-price">
        <div><small>${escapeHtml(item.priceNote || 'From')}</small><strong>${escapeHtml(item.price || 'Enquire')}</strong></div>
        <a href="/contact?expedition=${encodeURIComponent(item.title)}">Book now ↗</a>
      </div>
    </div>
  </article>`;
}

function renderDestinations(sections) {
  const gallery = sectionOf(sections, 'gallery');
  if (!gallery) return renderGenericPage(currentPage, sections, sectionOf(sections, 'hero'));
  return `<div class="destination-page">${renderGallery(gallery, { filters: true, intro: sectionOf(sections, 'text') })}</div>`;
}

function renderStorySection(section, options = {}) {
  const image = section.media_url ? `style="background-image:${cssUrl(section.media_url)}"` : '';
  const paragraphs = (section.content || '').split(/\n\s*\n/).filter(Boolean)
    .map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join('');
  const principles = parseItems(sectionOf(options.sections || [], 'features')?.content);
  const stats = parseItems(sectionOf(options.sections || [], 'stats')?.content);
  return `<section class="content-section">
    <div class="story-layout">
      <div class="story-image" ${image} role="img" aria-label="${escapeHtml(section.title)}"></div>
      <div class="story-copy">
        <p class="section-kicker">${escapeHtml(section.eyebrow || '03 — Our story')}</p>
        <h2>${displayTitle(section.title)}</h2>
        ${paragraphs}
        ${principles.length ? `<div class="principles">${principles.map(item => `<article class="principle-card"><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></article>`).join('')}</div>` : ''}
        ${stats.length ? `<div class="story-stats">${stats.slice(0,3).map(item => `<div class="story-stat"><strong>${escapeHtml(item.text)}</strong><small>${escapeHtml(item.title)}</small></div>`).join('')}</div>` : ''}
      </div>
    </div>
  </section>`;
}

function renderProcess(section) {
  const items = parseItems(section.content);
  return `<section class="content-section process-section">
    <header class="section-head"><div><p class="section-kicker">The journey protocol</p><h2>${displayTitle(section.title || 'How an odyssey unfolds.')}</h2></div></header>
    <div class="process-grid">${items.map((item, index) => `<article class="process-card"><span class="process-number">${String(index + 1).padStart(2, '0')}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></article>`).join('')}</div>
  </section>`;
}

function renderWhyUs(sections) {
  const why = sectionOf(sections, 'why');
  const featuresSection = sectionOf(sections, 'features');
  const features = parseItems(featuresSection?.content);
  const stats = parseItems(sectionOf(sections, 'stats')?.content);
  const cta = sectionOf(sections, 'cta');
  if (!why) return renderGenericPage(currentPage, sections, sectionOf(sections, 'hero'));
  const image = why.media_url ? `style="background-image:${cssUrl(why.media_url)}"` : '';
  const secondaryImage = featuresSection?.media_url ? `style="background-image:${cssUrl(featuresSection.media_url)}"` : '';
  const icons = ['✦', '▲', '◈', '❋', '♥', '↗'];
  const metrics = stats.slice(0, 3).map((item, idx) =>
    `<article class="why-stat-box">
      <span class="why-stat-index">${String(idx + 1).padStart(2, '0')}</span>
      <strong>${escapeHtml(item.text)}</strong>
      <small>${escapeHtml(item.category || item.title)}</small>
    </article>`
  ).join('');
  return `<section class="page-banner why-hero-banner" style="--hero-image:${cssUrl(why.media_url || '')}">
    <div class="page-banner-copy">
      <p class="section-kicker">02 — Why Vasudhaiva</p>
      <h1>${displayTitle(why.title)}</h1>
      <p>${formatRichText(why.content)}</p>
    </div>
  </section>
  <section class="content-section why-content-section">
    ${metrics ? `<div class="why-stats-row">${metrics}</div>` : ''}
    <div class="why-pillars-grid">
      ${features.map((item, index) => `
        <article class="why-pillar-card">
          <div class="why-pillar-top">
            <span class="value-mark" aria-hidden="true">${icons[index % icons.length]}</span>
            <span class="why-pillar-num">${escapeHtml(item.badge || String(index + 1).padStart(2, '0'))}</span>
          </div>
          <h3>${escapeHtml(item.title)}</h3>
          <p>${formatRichText(item.text)}</p>
        </article>`).join('')}
    </div>
    ${secondaryImage ? `<div class="editorial-split why-split">
      <div class="editorial-media" ${secondaryImage} role="img" aria-label="Responsible journeys across India"></div>
      <div class="editorial-box">
        <p class="section-kicker">Our Compass</p>
        <h2>Vasudhaiva <em>Kutumbakam</em></h2>
        <p>Ancient India’s timeless invitation to lift our minds and embrace the Earth in its entirety — guiding every route, every camp, and every conversation along the road.</p>
        <div class="region-tags">
          <span>Responsible Travel</span>
          <span>Undisturbed Nature</span>
          <span>Living Heritage</span>
          <span>Local Communities</span>
        </div>
      </div>
    </div>` : ''}
  </section>
  ${cta ? `<section class="cta-panel why-closing-cta" style="--cta-image:${cssUrl(cta.media_url || '')}">
    <div>
      <p class="section-kicker">Walk the less-travelled roads</p>
      <h2>${displayTitle(cta.title)}</h2>
      <p>${formatRichText(cta.content)}</p>
      <div class="cta-actions">
        <a class="site-button site-button-orange" href="/destinations">Explore expeditions <span>→</span></a>
        <a class="site-button site-button-ghost" href="/contact">Plan your journey</a>
      </div>
    </div>
  </section>` : ''}`;
}

function renderReviews(section) {
  if (!siteReviews.length) {
    return `<section class="content-section reviews-section" aria-label="Traveller reviews">
      <header class="section-head"><div><p class="section-kicker">04 — Expedition journal</p><h2>${displayTitle(section.title || 'Voices from the summits.')}</h2></div></header>
      <article class="review-card"><p>Be the first to share your journey with us.</p><a class="site-button site-button-ghost" href="/reviews">Share a review</a></article>
    </section>`;
  }
  return `<section class="content-section reviews-section" aria-label="Traveller reviews">
    <header class="section-head"><div><p class="section-kicker">04 — Expedition journal</p><h2>${displayTitle(section.title || 'Voices from the summits.')}</h2></div><a class="text-link" href="/reviews">All traveller reviews ↗</a></header>
    <article class="review-card" aria-live="polite">
      <div id="reviewContent">${reviewMarkup(reviewItems[0])}</div>
    </article>
    <div class="review-controls">
      <button type="button" id="reviewPrev" aria-label="Previous review">‹</button>
      <div class="review-dots" id="reviewDots">${reviewItems.map((_, index) => `<button type="button" data-review="${index}" class="${index === 0 ? 'active' : ''}" aria-label="Show review ${index + 1}"></button>`).join('')}</div>
      <button type="button" id="reviewNext" aria-label="Next review">›</button>
    </div>
  </section>`;
}

function reviewMarkup(review) {
  if (!review) return '<p>No reviews have been added yet.</p>';
  const name = review.name || review.author || 'Traveller';
  const comment = review.comment || review.text || '';
  const initials = name.split(/\s+/).map(part => part[0] || '').join('').slice(0, 2).toUpperCase();
  const date = [review.place, review.review_month, review.review_year].filter(Boolean).join(' · ');
  const rating = Math.min(5, Math.max(1, Number(review.rating) || 5));
  return `<div class="review-stars" role="img" aria-label="${rating} out of 5 stars">${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}</div>
    <blockquote class="review-quote">“${escapeHtml(comment)}”</blockquote>
    <div class="review-meta"><span class="review-avatar">${escapeHtml(initials)}</span><span><strong>${escapeHtml(name)}</strong><small>${escapeHtml(date)}</small></span><span class="review-place">${escapeHtml(review.place || review.category || '')}</span></div>`;
}

function renderCta(section) {
  const image = section.media_url ? `style="--cta-image:${cssUrl(section.media_url)}"` : '';
  const whatsapp = safeSocialHref('whatsapp', settings.social_whatsapp_url) ? settings.social_whatsapp_url : '/contact';
  const openWhatsApp = whatsapp.startsWith('https:') ? 'target="_blank" rel="noopener noreferrer"' : '';
  return `<section class="cta-panel" ${image}><div><p class="section-kicker">Departures open · ${escapeHtml(settings.departure_season || '2027 season')}</p><h2>${displayTitle(section.title)}</h2><p>${escapeHtml(section.content)}</p><div class="cta-actions"><a class="site-button site-button-orange" href="/destinations">View all expeditions <span>→</span></a><a class="site-button site-button-ghost" href="${escapeHtml(whatsapp)}" ${openWhatsApp}>Talk to a guide</a></div></div></section>`;
}

function renderOurStory(sections) {
  const story = sectionOf(sections, 'story');
  const stats = parseItems(sectionOf(sections, 'stats')?.content);
  const horizons = sectionOf(sections, 'horizons');
  const bharat = sectionOf(sections, 'bharat');
  const process = sectionOf(sections, 'process');
  const regionsEarly = ['West Bengal', 'Sikkim', 'Himachal Pradesh', 'Uttarakhand', 'Assam', 'Meghalaya'];
  const regionsNow = ['Kashmir', 'Ladakh', 'Zanskar', 'Himachal Pradesh', 'Andaman Islands'];

  return `${story ? `<section class="page-banner story-hero-banner" style="--hero-image:${cssUrl(story.media_url || '')}">
    <div class="page-banner-copy">
      <p class="section-kicker">03 — Our Story</p>
      <h1>${displayTitle(story.title)}</h1>
      <p>From <strong>2010</strong> under <strong>Charaivati Travels</strong> to <strong>Vasudhaiva Tourism Pvt. Ltd.</strong> — over a decade of eco-conscious discovery across India.</p>
    </div>
  </section>
  <section class="content-section">
    <div class="editorial-split">
      <div class="editorial-media" style="background-image:${cssUrl(story.media_url || '')}" role="img" aria-label="${escapeHtml(story.title)}"></div>
      <div class="editorial-box">
        <p class="section-kicker">Chapter 01 · Since 2010</p>
        <h2>The Beginning — <em>Charaivati Travels</em></h2>
        ${renderParagraphs(story.content)}
        <div class="region-tags">
          ${regionsEarly.map(r => `<span>${escapeHtml(r)}</span>`).join('')}
        </div>
      </div>
    </div>
    ${stats.length ? `<div class="milestones-grid">
      ${stats.map((item, idx) => `
        <article class="milestone-card">
          <span class="milestone-num">${String(idx + 1).padStart(2, '0')}</span>
          <small>${escapeHtml(item.title)}</small>
          <strong>${escapeHtml(item.text)}</strong>
          <p>${escapeHtml(item.category || '')}</p>
        </article>`).join('')}
    </div>` : ''}
  </section>` : ''}
  ${horizons ? `<section class="content-section section-alt">
    <div class="editorial-split is-reversed">
      <div class="editorial-media" style="background-image:${cssUrl(horizons.media_url || '')}" role="img" aria-label="${escapeHtml(horizons.title)}"></div>
      <div class="editorial-box">
        <p class="section-kicker">Chapter 02 · Expanding Horizons</p>
        <h2>${displayTitle(horizons.title)}</h2>
        ${renderParagraphs(horizons.content)}
        <div class="region-tags">
          ${regionsNow.map(r => `<span>${escapeHtml(r)}</span>`).join('')}
        </div>
      </div>
    </div>
  </section>` : ''}
  ${bharat ? `<section class="content-section">
    <div class="editorial-split">
      <div class="editorial-media" style="background-image:${cssUrl(bharat.media_url || '')}" role="img" aria-label="${escapeHtml(bharat.title)}"></div>
      <div class="editorial-box">
        <p class="section-kicker">Chapter 03 · Unity in Diversity</p>
        <h2>${displayTitle(bharat.title)}</h2>
        ${renderParagraphs(bharat.content)}
        <blockquote class="editorial-quote">“The destination is only a moment — the road is everything.”</blockquote>
      </div>
    </div>
  </section>` : ''}
  ${process ? renderProcess(process) : ''}
  <section class="cta-panel" style="--cta-image:${cssUrl(story?.media_url || '')}">
    <div>
      <p class="section-kicker">Continue the journey</p>
      <h2>Walk With Us Across <em>India.</em></h2>
      <p>Discover curated journeys rooted in nature, culture, and genuine human connection.</p>
      <div class="cta-actions">
        <a class="site-button site-button-orange" href="/destinations">Explore destinations <span>→</span></a>
        <a class="site-button site-button-ghost" href="/about">Meet our team</a>
      </div>
    </div>
  </section>`;
}

function renderTeamSection() {
  const cards = teamMembers.map(member => `
    <article class="team-card">
      <div class="team-photo">
        <img src="${escapeHtml(member.photo_url)}" alt="${escapeHtml(member.name)}" loading="lazy">
      </div>
      <div class="team-info">
        <h3>${escapeHtml(member.name)}</h3>
        <p>${escapeHtml(member.position)}</p>
      </div>
    </article>`).join('');
  return `<section class="content-section team-section" aria-label="Our team">
    <header class="section-head">
      <div>
        <p class="section-kicker">Our People</p>
        <h2>Meet the Team<em>.</em></h2>
      </div>
      <p>The people guiding every expedition with warmth, integrity, and deep respect for the land.</p>
    </header>
    <div class="team-grid">${cards || '<p class="review-empty">Team profiles are being updated.</p>'}</div>
  </section>`;
}

function renderAbout(sections, hero) {
  const story = sectionOf(sections, 'story');
  const philosophy = sectionOf(sections, 'philosophy');
  const beyond = sectionOf(sections, 'beyond');
  const call = sectionOf(sections, 'call');
  const features = sectionOf(sections, 'features');
  return `<section class="page-banner about-hero-banner" style="--hero-image:${cssUrl(hero?.media_url || story?.media_url || '')}">
    <div class="page-banner-copy">
      <p class="section-kicker">About Us · Vasudhaiva Kutumbakam</p>
      <h1>${escapeHtml(hero?.title || 'Vasudhaiva Tourism Pvt. Ltd.')}</h1>
      <p>${formatRichText(hero?.content || 'India — A land of countless stories, timeless wisdom and extraordinary diversity.')}</p>
    </div>
  </section>
  ${story ? `<section class="content-section">
    <div class="editorial-split">
      <div class="editorial-media" style="background-image:${cssUrl(story.media_url || '')}" role="img" aria-label="${escapeHtml(story.title)}"></div>
      <div class="editorial-box">
        <p class="section-kicker">Vasudha · Bharat Tirtha</p>
        <h2>${displayTitle(story.title)}</h2>
        ${renderParagraphs(story.content)}
      </div>
    </div>
  </section>` : ''}
  ${(philosophy || beyond) ? `<section class="content-section section-alt">
    <div class="about-dual-grid">
      ${philosophy ? `<article class="about-feature-card">
        ${philosophy.media_url ? `<div class="about-feature-img" style="background-image:${cssUrl(philosophy.media_url)}" role="img" aria-label="${escapeHtml(philosophy.title)}"></div>` : ''}
        <div class="about-feature-body">
          <p class="section-kicker">01 — Vision &amp; Values</p>
          <h2>${displayTitle(philosophy.title)}</h2>
          ${renderParagraphs(philosophy.content)}
        </div>
      </article>` : ''}
      ${beyond ? `<article class="about-feature-card">
        ${beyond.media_url ? `<div class="about-feature-img" style="background-image:${cssUrl(beyond.media_url)}" role="img" aria-label="${escapeHtml(beyond.title)}"></div>` : ''}
        <div class="about-feature-body">
          <p class="section-kicker">02 — Untamed Beauty</p>
          <h2>${displayTitle(beyond.title)}</h2>
          ${renderParagraphs(beyond.content)}
        </div>
      </article>` : ''}
    </div>
  </section>` : ''}
  ${call ? `<section class="content-section about-call-section" style="--call-image:${cssUrl(call.media_url || '')}">
    <div class="about-call-card">
      <p class="section-kicker">03 — Charaiveti, Charaiveti</p>
      <h2>${displayTitle(call.title)}</h2>
      <div class="about-call-copy">${renderParagraphs(call.content)}</div>
      <blockquote class="editorial-quote is-centered">“The Destination Is Nothing. The Road Is Everything.”</blockquote>
      <p class="about-call-finale">The world is waiting! <strong>Come, Fall in love, and EXPLORE.</strong></p>
      <div class="cta-actions">
        <a class="site-button site-button-orange" href="/destinations">Explore journeys <span>→</span></a>
        <a class="site-button site-button-ghost" href="/contact">Start a conversation</a>
      </div>
    </div>
  </section>` : ''}
  ${features ? renderFeatureSection(features) : ''}
  ${renderTeamSection()}`;
}

function renderBanner(section, fallbackTitle) {
  const image = section?.media_url || '';
  return `<section class="page-banner" style="--hero-image:${cssUrl(image)}"><div class="page-banner-copy"><p class="section-kicker">${escapeHtml(settings.site_tagline || 'Vasudhaiva Kutumbakam')}</p><h1>${escapeHtml(section?.title || fallbackTitle)}</h1><p>${escapeHtml(section?.content || '')}</p></div></section>`;
}

function renderFeatureSection(section) {
  const items = parseItems(section.content);
  return `<section class="content-section"><header class="section-head"><div><p class="section-kicker">Our commitments</p><h2>${displayTitle(section.title)}</h2></div></header><div class="values-grid">${items.map((item, index) => `<article class="value-card"><span class="value-mark" aria-hidden="true">${['⌁','↗','✳'][index % 3]}</span><h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.text)}</p></article>`).join('')}</div></section>`;
}

function renderContactPage(sections, hero) {
  const contact = sectionOf(sections, 'contact');
  const cta = sectionOf(sections, 'cta');
  const header = cta ? renderCta(cta) : renderBanner(hero, currentPage.title);
  const title = contact?.title || 'Your journey begins with one conversation.';
  const details = [];
  [settings.contact_phone, settings.contact_phone_2, settings.contact_phone_3].filter(Boolean).forEach((phone, index) => {
    const href = phoneHref(phone);
    if (href) details.push(`<article class="contact-card"><strong>${index === 0 ? 'Direct hotline' : `Phone ${index + 1}`}</strong><a href="${escapeHtml(href)}">${escapeHtml(phone)}</a></article>`);
  });
  if (settings.contact_email) details.push(`<article class="contact-card"><strong>Email our team</strong><a href="mailto:${escapeHtml(settings.contact_email)}">${escapeHtml(settings.contact_email)}</a></article>`);
  if (settings.address) details.push(`<article class="contact-card"><strong>Basecamp HQ</strong><span>${escapeHtml(settings.address)}</span></article>`);
  if (!details.length) details.push('<article class="contact-card"><strong>Expedition concierge</strong><span>Tell us what you dream of and our team will help shape the route.</span></article>');
  return `${header}<section class="content-section"><div class="contact-layout">
    <div class="contact-copy"><p class="section-kicker">05 — Bespoke concierge</p><h2>${displayTitle(title)}</h2><p>${escapeHtml(contact?.content || 'Share a few details and our expedition team will be in touch to help shape your journey.')}</p><div class="contact-cards">${details.join('')}</div>${renderSocialLinks('Connect with our team')}</div>
    ${contactForm()}
  </div></section>`;
}

function renderReviewPage(sections) {
  const section = sectionOf(sections, 'reviews');
  const moments = sectionOf(sections, 'gallery');
  const average = Math.min(5, Math.max(0, Number(reviewSummary.average) || 0));
  const cards = siteReviews.map(review => `
    <article class="public-review-card">
      <div class="review-stars" role="img" aria-label="${review.rating} out of 5 stars">${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}</div>
      <blockquote>“${escapeHtml(review.comment)}</blockquote>
      <div class="public-review-meta"><strong>${escapeHtml(review.name)}</strong><span>${escapeHtml(review.place)}</span><small>${escapeHtml(review.review_month)} ${escapeHtml(review.review_year)}</small></div>
    </article>`).join('');
  return `<section class="content-section review-page">
    <header class="review-page-header">
      <p class="section-kicker">04 — Expedition journal</p>
      <h1>${displayTitle(section?.title || 'Stories from the trail.')}</h1>
      <p>Real notes from travellers who have explored the world with us.</p>
      <div class="review-average" aria-label="${average.toFixed(1)} out of 5 from ${reviewSummary.count || 0} published reviews">
        <strong>${average.toFixed(1)}</strong><span>out of 5</span>
        <div class="review-average-stars" role="img" aria-label="${average.toFixed(1)} out of 5 stars"><span style="width:${average * 20}%">★★★★★</span><span aria-hidden="true">★★★★★</span></div>
        <small>${reviewSummary.count || 0} published reviews</small>
      </div>
    </header>
    ${renderReviewMoments(moments)}
    <div class="public-review-grid">${cards || '<p class="review-empty">No published reviews yet. You can be the first to share your journey.</p>'}</div>
    <section class="review-form-section">
      <div><p class="section-kicker">Your journey, in your words</p><h2>Share a traveller review.</h2><p>Reviews are checked by our team before they appear publicly. The month and year are recorded automatically when you submit.</p></div>
      <form class="review-form" id="reviewForm">
        <label>Name<input name="name" maxlength="100" required autocomplete="name"></label>
        <label>Phone number<input name="phone" type="tel" maxlength="50" required autocomplete="tel"></label>
        <label class="full">Email address <span>(optional)</span><input name="email" type="email" maxlength="254" autocomplete="email"></label>
        <label class="full">Place you travelled<input name="place" maxlength="180" required placeholder="e.g. Ladakh"></label>
        <fieldset class="rating-field full"><legend>Your rating</legend>
          ${[1, 2, 3, 4, 5].map(rating => `<label><input type="radio" name="rating" value="${rating}" ${rating === 5 ? 'checked' : ''} required><span aria-label="${rating} star${rating > 1 ? 's' : ''}">${'★'.repeat(rating)}</span></label>`).join('')}
        </fieldset>
        <label class="full">Your review<textarea name="comment" rows="5" maxlength="5000" required placeholder="Tell us what made your journey memorable..."></textarea></label>
        <button class="site-button site-button-orange" type="submit">Submit review <span>↗</span></button>
        <span id="reviewMsg" role="status" aria-live="polite"></span>
      </form>
    </section>
  </section>`;
}

function renderReviewMoments(section) {
  const moments = parseItems(section?.content).filter(item => item.image).slice(0, 3);
  if (!moments.length) return '';
  return `<section class="review-traveller-gallery" aria-label="${escapeHtml(section.title || 'Traveller moments')}">
    ${moments.map((item, index) => `<figure>
      <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title || 'Traveller journey moment')}" loading="lazy">
      <figcaption>${escapeHtml(item.title || `Journey moment ${index + 1}`)}</figcaption>
    </figure>`).join('')}
  </section>`;
}

function renderBlogPage(sections, hero) {
  const story = sectionOf(sections, 'text');
  const paragraphs = (story?.content || '').split(/\r?\n\s*\r?\n/).map(value => value.trim()).filter(Boolean);
  const copy = paragraphs.length
    ? paragraphs.map(paragraph => `<p>${escapeHtml(paragraph)}</p>`).join('')
    : '<p>We are gathering field notes, local voices, and thoughtful guides to the places that make a journey linger. Our journal is coming soon.</p>';
  return `${renderBanner(hero, currentPage.title)}
    <section class="content-section blog-coming-soon">
      <div class="blog-coming-copy">
        <p class="section-kicker">Field notes · Coming soon</p>
        <h2>${displayTitle(story?.title || 'Stories are on their way.')}</h2>
        ${copy}
        <a class="site-button site-button-orange" href="/destinations">Explore journeys <span>→</span></a>
      </div>
    </section>`;
}

function renderGenericPage(page, sections, hero) {
  const bodySections = sections.filter(section => section.section_type !== 'hero').map(section => {
    if (section.section_type === 'gallery') return renderGallery(section);
    if (section.section_type === 'features') return renderFeatureSection(section);
    if (section.section_type === 'process') return renderProcess(section);
    if (section.section_type === 'reviews') {
      reviewItems = parseItems(section.content);
      activeReview = 0;
      return renderReviews(section);
    }
    if (section.section_type === 'contact') return renderContactPage([section], hero);
    return `<section class="content-section"><header class="section-head"><div><p class="section-kicker">${escapeHtml(section.section_type)}</p><h2>${displayTitle(section.title)}</h2></div><p>${escapeHtml(section.content)}</p></header></section>`;
  }).join('');
  return `${renderBanner(hero, page.title)}${bodySections}`;
}

function contactForm() {
  const expedition = new URLSearchParams(location.search).get('expedition') || '';
  return `<form class="contact-form" id="contactForm">
    <label>Full name<input name="name" maxlength="100" required autocomplete="name" placeholder="Your name"></label>
    <label>Email address<input name="email" type="email" maxlength="254" required autocomplete="email" placeholder="you@example.com"></label>
    <label>Phone / WhatsApp<input name="phone" type="tel" maxlength="50" autocomplete="tel" placeholder="+91"></label>
    <label>Desired expedition<input name="expedition" maxlength="150" value="${escapeHtml(expedition)}" placeholder="Where would you like to go?"></label>
    <label>Month of travel<select name="travelMonth"><option value="">Select a month</option>${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'].map(month => `<option value="${month}">${month}</option>`).join('')}</select></label>
    <label>Group size<select name="groupSize"><option value="">Select group size</option>${Array.from({ length: 10 }, (_, index) => `<option value="${index + 1}">${index + 1}</option>`).join('')}<option value="More than 10">More than 10</option></select></label>
    <label class="full">Tell us about the journey you dream of<textarea name="details" rows="4" maxlength="9000" required placeholder="Altitude comfort, interests, special occasions..."></textarea></label>
    <button class="site-button site-button-orange" type="submit">Send enquiry <span>↗</span></button>
    <span id="contactMsg" role="status" aria-live="polite"></span>
  </form>`;
}

function wireContactForm() {
  const form = $('#contactForm');
  if (!form) return;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const message = $('#contactMsg');
    const values = Object.fromEntries(new FormData(form));
    const enquiry = [
      values.details,
      values.expedition && `Desired expedition: ${values.expedition}`,
      values.travelMonth && `Month of travel: ${values.travelMonth}`,
      values.groupSize && `Group size: ${values.groupSize}`,
    ].filter(Boolean).join('\n\n');
    button.disabled = true;
    button.textContent = 'Sending…';
    try {
      const response = await fetch(`${API}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: values.name, email: values.email, phone: values.phone, message: enquiry }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Unable to send your message.');
      message.textContent = 'Thank you. Your enquiry has reached our team.';
      form.reset();
    } catch (error) {
      message.textContent = error.message || 'Unable to send your enquiry.';
    } finally {
      button.disabled = false;
      button.innerHTML = 'Send enquiry <span>↗</span>';
    }
  });
}

function wireReviewForm() {
  const form = $('#reviewForm');
  if (!form) return;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    const status = $('#reviewMsg');
    const values = Object.fromEntries(new FormData(form));
    button.disabled = true;
    button.textContent = 'Submitting…';
    try {
      const response = await fetch(`${API}/api/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(values),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Unable to submit your review.');
      status.textContent = result.message;
      form.reset();
      form.querySelector('input[name="rating"][value="5"]').checked = true;
    } catch (error) {
      status.textContent = error.message || 'Unable to submit your review.';
    } finally {
      button.disabled = false;
      button.innerHTML = 'Submit review <span>↗</span>';
    }
  });
}

function wirePageInteractions() {
  $('#menuToggle').addEventListener('click', () => {
    const open = $('#navLinks').classList.toggle('is-open');
    $('#menuToggle').setAttribute('aria-expanded', String(open));
    $('#menuToggle').setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });
  $('#navLinks').addEventListener('click', event => {
    if (event.target.closest('a')) $('#navLinks').classList.remove('is-open');
  });
  $('.filter-row')?.addEventListener('click', event => {
    const button = event.target.closest('[data-filter]');
    if (!button) return;
    const category = button.dataset.filter;
    $('.filter-chip.active')?.classList.remove('active');
    button.classList.add('active');
    document.querySelectorAll('.expedition-card[data-category]').forEach(card => {
      card.hidden = category !== 'all' && card.dataset.category !== category;
    });
  });
  $('#reviewPrev')?.addEventListener('click', () => showReview(activeReview - 1));
  $('#reviewNext')?.addEventListener('click', () => showReview(activeReview + 1));
  $('#reviewDots')?.addEventListener('click', event => {
    const button = event.target.closest('[data-review]');
    if (button) showReview(Number(button.dataset.review));
  });
}

function showReview(index) {
  if (!reviewItems.length) return;
  activeReview = (index + reviewItems.length) % reviewItems.length;
  $('#reviewContent').innerHTML = reviewMarkup(reviewItems[activeReview]);
  $('#reviewDots').querySelectorAll('[data-review]').forEach((button, buttonIndex) =>
    button.classList.toggle('active', buttonIndex === activeReview)
  );
}

function renderNotFound() {
  $('#pageContent').innerHTML = '<section class="page-error"><div><h1>Page not found</h1><p>This page is not published.</p><a class="site-button site-button-orange" href="/">Return home</a></div></section>';
}

let siteRevision = '';
async function loadSiteRevision() {
  try {
    const data = await getJson(`${API}/api/version`);
    siteRevision = data.revision || '';
  } catch (error) {
    console.error('Unable to check for website updates:', error);
  }
}

async function checkSiteRevision() {
  if (!siteRevision || document.visibilityState !== 'visible') return;
  try {
    const data = await getJson(`${API}/api/version`);
    if (data.revision !== siteRevision && !document.querySelector('input:focus,textarea:focus')) {
      location.reload();
    }
  } catch (error) {
    console.error('Website update check failed:', error);
  }
}

window.addEventListener('scroll', () => {
  $('#siteNav')?.classList.toggle('is-scrolled', window.scrollY > 24);
}, { passive: true });

document.addEventListener('DOMContentLoaded', init);
