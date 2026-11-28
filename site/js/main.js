'use strict';

// Content is always inserted as text. Optional URLs must pass the policy below.
const $ = (id) => document.getElementById(id);
const text = (value) => typeof value === 'string' ? value.trim() : '';
const list = (value) => Array.isArray(value) ? value : [];
const strings = (value) => list(value).map(text).filter(Boolean);
function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}
function optional(id, value) {
  $(id).textContent = text(value);
  $(id).hidden = !text(value);
}
function safeURL(value, local = false) {
  const raw = text(value);
  if (!raw || /[\s\\\u0000-\u001f]/u.test(raw)) return null;
  try {
    const url = new URL(raw, document.baseURI);
    if (/^https:\/\//i.test(raw) && url.protocol === 'https:' && !url.username && !url.password) return url.href;
    if (local && !/^[/#?]/.test(raw) && !/^[a-z][a-z\d+.-]*:/i.test(raw)) {
      const base = new URL('.', document.baseURI);
      if (url.origin === base.origin && url.pathname.startsWith(base.pathname) && !/%2e|%2f|%5c/i.test(raw)) return url.href;
    }
  } catch { /* Omit invalid optional URLs. */ }
  return null;
}
function dateValue(value) {
  const raw = text(value);
  // Preserve the precision of the source; semester keys are for sorting only.
  if (/^\d{4}-S[12]$/.test(raw)) return `${raw.slice(0, 4)}-${raw.endsWith('1') ? '01' : '07'}`;
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(raw)) return raw;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return '';
  const parsed = new Date(`${raw}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === raw ? raw : '';
}
function timeNode(value) {
  const date = dateValue(value);
  const semester = /^\d{4}-S[12]$/.test(text(value));
  const label = semester ? `${text(value).slice(0, 4)} · ${text(value).at(-1)}º sem.` : date;
  const node = element(date && !semester ? 'time' : 'span', 'date', label);
  if (date && !semester) node.dateTime = date;
  return node;
}
function records(value) {
  const seen = new Set();
  return list(value).filter((item) => {
    if (!item || typeof item !== 'object' || !text(item.title)) return false;
    const id = text(item.id);
    if (id && seen.has(id)) return false;
    if (id) seen.add(id);
    return true;
  }).sort((a, b) => {
    const editorial = Number(a.order || 999) - Number(b.order || 999);
    return editorial || dateValue(b.date).localeCompare(dateValue(a.date));
  });
}
function imageNode(source, alt, eager = false) {
  const url = safeURL(source, true);
  if (!url) return null;
  const img = element('img');
  img.alt = text(alt);
  img.loading = eager ? 'eager' : 'lazy';
  img.src = url;
  img.addEventListener('error', () => {
    const parent = img.parentElement;
    if (parent) parent.classList.remove('has-image');
    img.remove();
    if (parent?.id === 'portrait') parent.hidden = true;
  });
  return img;
}
function tags(values) {
  const ul = element('ul', 'tags');
  for (const value of strings(values)) ul.append(element('li', '', value));
  return ul;
}
function externalLink(link) {
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.append(element('span', 'sr-only', ' (abre em outra guia)'));
  return link;
}
function linksNode(values) {
  const group = element('div', 'project-links');
  for (const item of list(values)) {
    if (!item) continue;
    const url = safeURL(item.url);
    if (!url || !text(item.label)) continue;
    const link = element('a', '', text(item.label));
    link.href = url;
    group.append(externalLink(link));
  }
  return group;
}
function renderProfile(profile) {
  const p = profile && typeof profile === 'object' ? profile : {};
  const name = text(p.name);
  if (name) {
    document.title = `${name} — Portfólio`;
    document.querySelectorAll('.brand-name').forEach((node) => { node.textContent = name; });
    const parts = name.split(/\s+/);
    const initials = `${parts[0][0]}${parts.length > 1 ? parts.at(-1)[0] : ''}/`.toLocaleUpperCase('pt-BR');
    document.querySelectorAll('.wordmark').forEach((node) => { node.textContent = initials; });
    const title = $('home-title');
    title.replaceChildren();
    title.append(element('span', 'sr-only', name));
    const firstName = parts.shift();
    const first = element('span', 'name-line', firstName);
    first.setAttribute('aria-hidden', 'true');
    title.append(first);
    if (parts.length) {
      const serifPart = parts.shift();
      const pixelPart = parts.join(' ');
      const line = element('span', 'name-line surname');
      line.setAttribute('aria-hidden', 'true');
      line.append(element('em', '', serifPart), document.createTextNode(' '), element('span', 'pixel', pixelPart));
      title.append(line);
    }
  }
  optional('headline', p.headline);
  optional('summary', p.summary);
  $('bio').replaceChildren(...text(p.bio).split(/\n\s*\n/).filter(Boolean).map((paragraph, index) => element('p', index === 0 ? 'bio-lead' : '', paragraph)));
  $('biography').hidden = !text(p.bio);
  const photo = imageNode(p.photo, name ? `Retrato de ${name}` : 'Retrato', true);
  if (photo) {
    photo.width = 720;
    photo.height = 960;
    photo.fetchPriority = 'high';
    $('portrait').append(photo);
    $('portrait').hidden = false;
  }
  const art = safeURL(p.hero_art, true);
  if (art) {
    $('hero-art').addEventListener('error', () => { $('hero-art').src = 'assets/contours.svg'; }, { once: true });
    $('hero-art').src = art;
  }
  const areas = strings(p.areas);
  $('areas').replaceChildren(...areas.map((area) => element('li', '', area)));
  $('areas').hidden = !areas.length;
}
function digest(item, activity = false) {
  const article = element('article', 'digest');
  if (activity) article.append(timeNode(item.date));
  else { const img = imageNode(item.image, text(item.image_alt) || text(item.title)); if (img) article.append(img); }
  const copy = element('div');
  const title = element('h3');
  if (!activity && text(item.id)) {
    const link = element('a', '', text(item.title));
    link.href = `#projeto-${text(item.id)}`;
    title.append(link);
  } else title.textContent = text(item.title);
  copy.append(title);
  if (text(item.category)) copy.append(element('p', '', text(item.category)));
  article.append(copy);
  return article;
}
function renderProjects(projects) {
  const featured = projects.filter((item) => item.featured === true).slice(0, 2);
  $('featured-section').hidden = !featured.length;
  $('featured').replaceChildren(...featured.map((item) => digest(item)));
  const categories = [...new Set(projects.map((item) => text(item.category)).filter(Boolean))];
  const filters = $('filters');
  const toggle = $('catalog-toggle');
  filters.hidden = !projects.length;
  filters.replaceChildren(element('span', 'filter-label', 'Filtrar:'));
  let selected = null;
  let expanded = false;
  const choices = [{ label: 'Todos', value: null }, ...categories.map((value) => ({ label: value, value }))];
  const buttons = choices.map((choice) => {
    const button = element('button', '', choice.label);
    button.type = 'button';
    button.setAttribute('aria-controls', 'project-list');
    button.addEventListener('click', () => { selected = choice.value; expanded = choice.value !== null; draw(); });
    filters.append(button);
    return button;
  });
  function draw() {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(selected === choices[i].value)));
    const matching = projects.filter((item) => selected === null || text(item.category) === selected);
    const visible = selected === null && !expanded ? matching.slice(0, 6) : matching;
    $('project-list').replaceChildren(...visible.map((item) => {
      const article = element('article', 'project');
      article.id = `projeto-${text(item.id)}`;
      const number = element('span', 'project-number', String(projects.indexOf(item) + 1).padStart(2, '0'));
      number.setAttribute('aria-hidden', 'true');
      article.append(number, timeNode(item.date));
      const copy = element('div', 'project-copy');
      copy.append(element('h3', '', text(item.title)));
      if (text(item.category)) copy.append(element('p', 'category', text(item.category)));
      if (text(item.summary)) copy.append(element('p', '', text(item.summary)));
      if (strings(item.technologies).length) copy.append(tags(item.technologies));
      const links = linksNode(item.links);
      if (links.childElementCount) copy.append(links);
      article.append(copy);
      const img = imageNode(item.image, text(item.image_alt) || text(item.title));
      if (img) { article.classList.add('has-image'); article.append(img); }
      return article;
    }));
    $('projects-empty').hidden = Boolean(visible.length);
    $('projects-empty').textContent = projects.length ? 'Nenhum projeto nesta categoria.' : 'Nenhum projeto publicado por enquanto.';
    $('project-count').textContent = `${visible.length} ${visible.length === 1 ? 'projeto exibido' : 'projetos exibidos'}.`;
    toggle.hidden = selected !== null || projects.length <= 6;
    toggle.textContent = expanded ? 'Mostrar seleção principal' : `Ver catálogo completo (${projects.length})`;
    toggle.setAttribute('aria-expanded', String(expanded));
  }
  toggle.addEventListener('click', () => { expanded = !expanded; draw(); if (!expanded) $('projetos').scrollIntoView(); });
  draw();
}
function renderActivities(activities) {
  $('recent-section').hidden = !activities.length;
  $('atividades').hidden = !activities.length;
  $('recent').replaceChildren(...activities.slice(0, 2).map((item) => digest(item, true)));
  $('activities').replaceChildren(...activities.map((item) => {
    const article = element('article', 'activity');
    article.append(timeNode(item.date));
    const img = imageNode(item.image, text(item.image_alt) || text(item.title));
    if (img) { article.classList.add('has-image'); article.append(img); }
    const copy = element('div');
    copy.append(element('h4', '', text(item.title)));
    if (text(item.category)) copy.append(element('p', 'category', text(item.category)));
    if (text(item.description)) copy.append(element('p', '', text(item.description)));
    const url = safeURL(item.url);
    if (url) { const link = element('a', '', 'Ver registro'); link.href = url; copy.append(externalLink(link)); }
    article.append(copy);
    return article;
  }));
}
function renderCredentials(data) {
  for (const [key, title, organization] of [['experience', 'role', 'organization'], ['education', 'degree', 'institution']]) {
    const items = list(data[key]).filter((item) => item && (text(item[title]) || text(item[organization])));
    $(`${key}-section`).hidden = !items.length;
    $(key).replaceChildren(...items.map((item) => {
      const article = element('article');
      if (text(item[title])) article.append(element('h4', '', text(item[title])));
      if (text(item[organization])) article.append(element('p', '', text(item[organization])));
      const period = [text(item.start), text(item.end)].filter(Boolean).join(' — ');
      if (period) article.append(element('p', 'period', period));
      if (text(item.description)) article.append(element('p', '', text(item.description)));
      const highlights = strings(item.highlights);
      if (highlights.length) {
        const points = element('ul', 'experience-highlights');
        points.append(...highlights.map((point) => element('li', '', point)));
        article.append(points);
      }
      return article;
    }));
  }
  const skills = strings(data.skills);
  $('skills-section').hidden = !skills.length;
  $('skills').replaceChildren(...skills.map((skill) => {
    const item = element('li');
    const separator = skill.indexOf(':');
    if (separator > 0) {
      item.append(element('strong', '', skill.slice(0, separator)), document.createTextNode(skill.slice(separator)));
    } else item.textContent = skill;
    return item;
  }));
  $('about-empty').hidden = Boolean(text(data.profile?.bio) || !$('experience-section').hidden || !$('education-section').hidden || skills.length || !$('atividades').hidden);
}
function renderContacts(value) {
  const email = text(value?.email);
  $('contacts').replaceChildren();
  $('home-contacts').replaceChildren();
  if (/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email)) {
    const item = element('li');
    const link = element('a', '', email);
    link.href = `mailto:${email}`;
    item.append(link);
    $('contacts').append(item);
    const homeItem = item.cloneNode(true);
    $('home-contacts').append(homeItem);
  }
  for (const [key, label] of [['github', 'GitHub'], ['linkedin', 'LinkedIn']]) {
    const url = safeURL(value?.[key]);
    if (!url) continue;
    const item = element('li');
    const link = element('a', '', label);
    link.href = url;
    item.append(externalLink(link));
    $('contacts').append(item);
    const homeItem = element('li');
    const homeLink = externalLink(element('a', '', label));
    homeLink.href = url;
    homeItem.append(homeLink);
    $('home-contacts').append(homeItem);
  }
  $('contacts').hidden = !$('contacts').childElementCount;
  $('home-contacts').hidden = !$('home-contacts').childElementCount;
}

async function loadContent() {
  try {
    const response = await fetch('data/content.json');
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!data || typeof data !== 'object' || Array.isArray(data) || !data.profile || !Array.isArray(data.projects) || !Array.isArray(data.activities)) throw new Error('Formato inválido');
    renderProfile(data.profile);
    renderProjects(records(data.projects));
    renderActivities(records(data.activities));
    renderCredentials(data);
    renderContacts(data.social_links);
    const empty = !text(data.profile.name) && !data.projects.length && !data.activities.length;
    $('load-status').textContent = empty ? 'Portfólio em preparação — conteúdo ainda não publicado.' : '';
    $('load-status').hidden = !empty;
  } catch {
    $('load-status').textContent = 'Não foi possível carregar o conteúdo. Tente recarregar a página.';
    $('load-status').setAttribute('role', 'alert');
  }
}
const navLinks = [...document.querySelectorAll('nav a')];
function activate(id) {
  navLinks.forEach((link) => {
    if (link.hash === `#${id}`) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) activate(entry.target.id);
  }, { rootMargin: '-5% 0px -65% 0px', threshold: 0 });
  ['home', 'projetos', 'sobre'].forEach((id) => observer.observe($(id)));
}
navLinks.forEach((link) => link.addEventListener('click', () => activate(link.hash.slice(1))));
loadContent();
