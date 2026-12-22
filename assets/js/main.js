/* SWAIS COEUS · interactions */
(() => {
  /* ---------- Regions and languages ----------
     The page is written in English. Every other language is an encrypted
     dictionary in assets/i18n, loaded only when that region is chosen. */
  const REGIONS = [
    { id: 'eu', lang: 'en', name: 'Europe', sub: 'English' },
    { id: 'de', lang: 'de', name: 'Deutschland', sub: 'Deutsch', file: 'de' },
    { id: 'fr', lang: 'fr', name: 'France', sub: 'Français', file: 'fr' },
    { id: 'pl', lang: 'pl', name: 'Polska', sub: 'Polski', file: 'pl' },
    { id: 'ch', lang: 'de-CH', name: 'Schweiz', sub: 'Deutsch', file: 'ch' },
    { id: 'no', lang: 'nb', name: 'Norge', sub: 'Norsk', file: 'no' }
  ];
  const FLAG = {
    eu: '<rect width="28" height="20" fill="#039"/>' + Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return `<circle cx="${(14 + 6 * Math.sin(a)).toFixed(2)}" cy="${(10 - 6 * Math.cos(a)).toFixed(2)}" r="1" fill="#fc0"/>`; }).join(''),
    de: '<rect width="28" height="20" fill="#000"/><rect y="6.67" width="28" height="6.67" fill="#d00"/><rect y="13.33" width="28" height="6.67" fill="#ffce00"/>',
    fr: '<rect width="28" height="20" fill="#fff"/><rect width="9.33" height="20" fill="#0055a4"/><rect x="18.67" width="9.33" height="20" fill="#ef4135"/>',
    pl: '<rect width="28" height="20" fill="#fff"/><rect y="10" width="28" height="10" fill="#dc143c"/>',
    ch: '<rect width="28" height="20" fill="#d52b1e"/><rect x="12" y="4" width="4" height="12" fill="#fff"/><rect x="8" y="8" width="12" height="4" fill="#fff"/>',
    no: '<rect width="28" height="20" fill="#ba0c2f"/><rect x="8" width="6" height="20" fill="#fff"/><rect y="7" width="28" height="6" fill="#fff"/><rect x="9.5" width="3" height="20" fill="#00205b"/><rect y="8.5" width="28" height="3" fill="#00205b"/>'
  };
  const flag = (id) => `<svg class="flag" viewBox="0 0 28 20" aria-hidden="true">${FLAG[id]}</svg>`;
  let regionId = 'eu';
  try { regionId = localStorage.getItem('swais-region') || 'eu'; } catch (e) {}
  const region = REGIONS.find(r => r.id === regionId) || REGIONS[0];
  let DICT = null;
  const fill = (o, vars) => { if (vars) for (const k in vars) o = o.split('{' + k + '}').join(vars[k]); return o; };
  const tr = (en) => (DICT && DICT.get(en)) || en;                                   // text that also exists in the page
  const t = (id, en, vars) => fill((DICT && DICT.get('@' + id)) || en, vars);        // text that only exists in this script

    function i18nUnits(rootEl) {
    const INL = new Set(['STRONG', 'EM', 'B', 'I', 'BR', 'SPAN', 'A', 'SMALL', 'SUP', 'SUB', 'U', 'MARK', 'ABBR']);
    const norm = (s) => s.replace(/\s+/g, ' ').trim();
    const letters = (s) => /\p{L}{2}/u.test(s);
    const out = [];
    const inlineOnly = (el) => [...el.children].every(c => INL.has(c.tagName) && !c.id && !c.hasAttribute('data-count') && inlineOnly(c));
    const hasText = (el) => [...el.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim());
    const walk = (el) => {
      const tag = el.tagName.toLowerCase();
      if (tag === 'script' || tag === 'style' || tag === 'svg' || tag === 'noscript' || el.hasAttribute('data-noi18n')) return;
      ['placeholder', 'aria-label', 'title', 'alt'].forEach(a => {
        const v = el.getAttribute(a);
        if (v && letters(v)) out.push({ kind: 'a', el, attr: a, key: norm(v) });
      });
      if (hasText(el) && inlineOnly(el)) {
        if (el.children.length) { const k = norm(el.innerHTML); if (letters(el.textContent)) out.push({ kind: 'h', el, key: k }); }
        else { const k = norm(el.textContent); if (letters(k)) out.push({ kind: 'x', el, key: k }); }
        return;
      }
      [...el.childNodes].forEach(n => {
        if (n.nodeType === 3) { const k = norm(n.nodeValue); if (k && letters(k)) out.push({ kind: 't', node: n, key: k }); }
        else if (n.nodeType === 1) walk(n);
      });
    };
    walk(rootEl);
    return out;
  }
  const applyDict = () => {
    i18nUnits(document.body).forEach(u => {
      const v = DICT.get(u.key);
      if (!v) return;
      if (u.kind === 'a') u.el.setAttribute(u.attr, v);
      else if (u.kind === 'h') u.el.innerHTML = v;
      else if (u.kind === 'x') u.el.textContent = v;
      else { const raw = u.node.nodeValue; u.node.nodeValue = raw.match(/^\s*/)[0] + v + raw.match(/\s*$/)[0]; }
    });
    document.documentElement.lang = region.lang;
    document.title = t('title', document.title);
  };
  const loadDict = () => {
    if (!region.file || !window.crypto || !crypto.subtle) return Promise.resolve();
    let raw = window.__swk;
    if (!raw) { try { const k = sessionStorage.getItem('swais-gate-k'); if (k) raw = Uint8Array.from(atob(k), c => c.charCodeAt(0)); } catch (e) {} }
    if (!raw) return Promise.resolve();
    return fetch('assets/i18n/' + region.file + '.bin')
      .then(r => { if (!r.ok) throw new Error('no dictionary'); return r.arrayBuffer(); })
      .then(buf => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt'])
        .then(k => crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(buf, 0, 12) }, k, new Uint8Array(buf, 12))))
      .then(pt => { DICT = new Map(JSON.parse(new TextDecoder().decode(pt))); applyDict(); })
      .catch(() => { DICT = null; });
  };

  const boot = () => {
  /* ---------- Lead delivery ----------
     Leave endpoint empty to fall back to the visitor's email app (mailto).
     To receive leads directly, set it, e.g. 'https://formsubmit.co/ajax/you@example.com'
     (the request is a JSON POST, so any JSON form endpoint works). */
  const LEAD = { endpoint: '', to: 'prompt@swais.in', cc: 'murty.varanasi@swais.in' };

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const body = document.body;
  const root = document.documentElement;
  const store = {
    get: (k) => { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { sessionStorage.setItem(k, v); } catch (e) {} }
  };

  /* ---------- Loader ---------- */
  const loader = $('#loader');
  const minTime = reduce ? 0 : 1900;
  const start = performance.now();
  let finished = false;
  let readyAt = Infinity;
  const finish = () => {
    if (finished) return;
    finished = true;
    const wait = Math.max(0, minTime - (performance.now() - start));
    setTimeout(() => {
      loader && loader.classList.add('done');
      body.classList.remove('is-loading');
      setTimeout(() => { body.classList.add('ready'); readyAt = performance.now(); }, 250);
      setTimeout(() => loader && loader.remove(), 1300);
    }, wait);
  };
  if (document.readyState === 'complete') finish();
  else window.addEventListener('load', finish, { once: true });
  setTimeout(finish, 4500);

  /* ---------- Theme (light by default) ---------- */
  $('#themeToggle').addEventListener('click', () => {
    const t = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', t);
    try { sessionStorage.setItem('swais-theme-s', t); } catch (e) {}   // dark lasts only for this visit; every new visit opens light
  });

  /* ---------- Nav ---------- */
  const nav = $('#nav');
  const prog = $('#progress');
  const navLinks = $$('.nav-links a');
  const sections = navLinks.map(a => $(a.getAttribute('href'))).filter(Boolean);
  let lastY = 0, ticking = false;
  const onScroll = () => {
    const y = scrollY;
    nav.classList.toggle('scrolled', y > 20);
    nav.classList.toggle('hide', y > lastY && y > 500 && !body.classList.contains('menu-open'));
    lastY = y;
    const h = document.documentElement.scrollHeight - innerHeight;
    const frac = h > 0 ? y / h : 0;
    prog.style.transform = `scaleX(${frac})`;
    let cur = null;
    sections.forEach(s => { if (s.getBoundingClientRect().top < innerHeight * .4) cur = s.id; });
    navLinks.forEach(a => a.classList.toggle('current', a.getAttribute('href') === '#' + cur));
    updateTimeline();
    if (frac > .45) maybePopup('scroll');
    ticking = false;
  };
  addEventListener('scroll', () => { if (!ticking) { requestAnimationFrame(onScroll); ticking = true; } }, { passive: true });

  /* ---------- Mobile menu ---------- */
  const burger = $('#burger');
  const toggleMenu = (open) => {
    body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', open);
    burger.setAttribute('aria-label', open ? t('closemenu', 'Close menu') : tr('Open menu'));
  };
  burger.addEventListener('click', () => toggleMenu(!body.classList.contains('menu-open')));
  $$('#mobileMenu a').forEach(a => a.addEventListener('click', () => toggleMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') { toggleMenu(false); toggleChat(false); closeModal(); } });

  /* ---------- Reveal on scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      en.target.classList.add('in');
      en.target.querySelectorAll('[data-count]').forEach(countUp);
      io.unobserve(en.target);
    });
  }, { threshold: .15, rootMargin: '0px 0px -8% 0px' });
  $$('.reveal, .steps').forEach(el => io.observe(el));

  function countUp(el) {
    if (el.dataset.done) return;
    el.dataset.done = 1;
    const end = parseFloat(el.dataset.count);
    const dec = parseInt(el.dataset.dec || 0, 10);
    if (reduce) { el.textContent = end.toFixed(dec); return; }
    const dur = 1800, t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      el.textContent = (end * (1 - Math.pow(1 - p, 4))).toFixed(dec);
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  /* ---------- Role tabs ---------- */
  const tabs = $$('.role-tab');
  const views = $$('.role-view');
  const setRole = (i) => {
    tabs.forEach((t, j) => { t.classList.toggle('active', i === j); t.setAttribute('aria-selected', i === j); });
    views.forEach((v, j) => v.classList.toggle('active', i === j));
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => { setRole(i); t.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); });
    t.addEventListener('keydown', e => {
      const k = e.key;
      if (k === 'ArrowDown' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowLeft') {
        e.preventDefault();
        const n = (i + (k === 'ArrowDown' || k === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        tabs[n].focus(); setRole(n);
      }
    });
  });

  /* ---------- Timeline ---------- */
  const tl = $('#timeline'), bar = $('#tlBar'), counter = $('#whyCount');
  const reasons = $$('.reason');
  function updateTimeline() {
    if (!tl) return;
    const r = tl.getBoundingClientRect();
    const mid = innerHeight * .55;
    const p = Math.min(1, Math.max(0, (mid - r.top) / r.height));
    bar.style.height = (p * (r.height - 16)) + 'px';
    let active = 0;
    reasons.forEach((el, i) => {
      const on = el.getBoundingClientRect().top < mid;
      el.classList.toggle('on', on);
      if (on) active = i;
    });
    const txt = String(active + 1).padStart(2, '0');
    if (counter && counter.textContent !== txt) counter.textContent = txt;
  }

  /* ---------- Card spotlight, magnetic buttons, parallax ---------- */
  $$('.card').forEach(c => c.addEventListener('pointermove', e => {
    const r = c.getBoundingClientRect();
    c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
    c.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }));
  if (!reduce && finePointer) {
    $$('.magnetic').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .18}px, ${(e.clientY - r.top - r.height / 2) * .28}px)`;
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
    const orbit = $('.orbit-wrap');
    addEventListener('pointermove', e => {
      if (scrollY > innerHeight) return;
      orbit.style.translate = `${(e.clientX / innerWidth - .5) * 14}px ${(e.clientY / innerHeight - .5) * 14}px`;
    }, { passive: true });
  }

  /* =========================================================
     LEADS: one pipeline for the contact form, popup and chat
     ========================================================= */
  let leadSent = store.get('swais-lead') === '1';

  function submitLead(d) {
    const phone = d.phone ? `${d.cc || ''} ${d.phone}`.trim() : '';
    const lead = {
      name: d.name, email: d.email, phone, organisation: d.org || '',
      interest: d.interest || 'Book a demo', message: d.message || '',
      source: d.source, page: location.href.split('?')[0], submitted: new Date().toISOString()
    };
    leadSent = true; store.set('swais-lead', '1');
    if (LEAD.endpoint) {
      return fetch(LEAD.endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ _subject: `New SWAIS COEUS lead: ${lead.name} (${lead.interest})`, _template: 'table', _captcha: 'false', ...lead })
      }).then(r => { if (!r.ok) throw new Error('send failed'); return 'sent'; });
    }
    const subject = `SWAIS COEUS: ${lead.interest} request from ${lead.name}${lead.organisation ? ' (' + lead.organisation + ')' : ''}`;
    const text = [`Interest: ${lead.interest}`, `Name: ${lead.name}`, `Organisation: ${lead.organisation}`, `Email: ${lead.email}`, `Phone: ${lead.phone}`, '', lead.message].join('\n');
    location.href = `mailto:${LEAD.to}?cc=${LEAD.cc}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
    return Promise.resolve('mailto');
  }
  const first = (n) => (n ? ', ' + String(n).trim().split(' ')[0] : '');
  const doneText = (how, name) => how === 'sent'
    ? t('thanks1', 'Thanks{n}. Your request is in and our team will contact you within one working day.', { n: first(name) })
    : t('thanks2', 'Thanks{n}. Your email app has opened with your request filled in. Just press send and our team will reply within one working day.', { n: first(name) });

  const shake = (el) => el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 300 });
  const validEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim());

  $$('.lead-form').forEach(form => {
    form.addEventListener('submit', e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(form));
      if (d._honey) return;
      $$('.err', form).forEach(x => x.classList.remove('err'));
      const bad = [];
      if (!String(d.name || '').trim()) bad.push(form.querySelector('[name="name"]'));
      if (!validEmail(d.email || '')) bad.push(form.querySelector('[name="email"]'));
      const ph = String(d.phone || '').replace(/[\s\-()]/g, '');
      if (ph && !/^\+?\d{6,15}$/.test(ph)) bad.push(form.querySelector('[name="phone"]'));
      if (!d.consent) bad.push(form.querySelector('[name="consent"]'));
      if (bad.length) {
        bad.forEach(i => { const w = i.closest('.field, .consent'); w.classList.add('err'); shake(w); });
        bad[0].focus();
        return;
      }
      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      const show = (how) => {
        const done = form.querySelector('.form-done');
        done.querySelector('.done-msg').textContent = doneText(how, d.name);
        done.hidden = false;
        form.classList.add('is-done');
      };
      submitLead({ ...d, source: form.dataset.source }).then(show).catch(() => {
        LEAD.endpoint = '';
        submitLead({ ...d, source: form.dataset.source }).then(show);
      });
    });
    form.addEventListener('input', e => { const w = e.target.closest('.err'); w && w.classList.remove('err'); });
  });

  /* CTA buttons preselect the interest on the main form */
  $$('[data-interest]').forEach(a => a.addEventListener('click', () => {
    const r = $(`#contactForm input[name="interest"][value="${a.dataset.interest}"]`);
    if (r) r.checked = true;
    if (finePointer) setTimeout(() => { const n = $('#f-name'); n && n.focus({ preventScroll: true }); }, 900);
  }));

  /* ---------- Popup: once per session, only after real interest ---------- */
  const modal = $('#leadModal');
  let popped = store.get('swais-pop') === '1';
  function maybePopup(reason) {
    if (popped || leadSent || !modal) return;
    const since = performance.now() - readyAt;
    if (since < 12000) return;                                   // never in the first 12 seconds
    if (reason === 'time' && since < 45000) return;              // timed trigger after 45 seconds
    if (body.classList.contains('chat-open') || body.classList.contains('menu-open')) return;
    const c = $('#contact').getBoundingClientRect();
    if (c.top < innerHeight && c.bottom > 0) return;             // not while the form is already on screen
    popped = true; store.set('swais-pop', '1');
    modal.hidden = false;
    body.style.overflow = 'hidden';
    if (finePointer) setTimeout(() => $('#m-name').focus(), 500);
  }
  function closeModal() {
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    body.style.overflow = '';
  }
  if (modal) {
    $$('[data-close]', modal).forEach(b => b.addEventListener('click', closeModal));
    setInterval(() => maybePopup('time'), 5000);
    document.addEventListener('mouseout', e => { if (!e.relatedTarget && e.clientY <= 0) maybePopup('exit'); });
  }

  /* =========================================================
     CHAT: SWAIS Sage (answers from site content + demo booking)
     ========================================================= */
  const chatEl = $('#chat'), fab = $('#chatFab'), bubble = $('#chatBubble');
  const chatBody = $('#chatBody'), chips = $('#chatChips'), chatForm = $('#chatForm'), chatInput = $('#chatInput');
  let greeted = false, asked = 0, flow = null;
  const KB = [
    { w: .4, k: ['coeus', 'swais', 'what do you do', 'who are you', 'about you', 'what is it'], a: 'SWAIS COEUS is an all-in-one, EU-compliant AI platform for schools. It unites teachers, students, parents and administrators in one place, with real-time AI translation, AI-guided learning paths and live reports for school leaders.', go: '#features' },
    { k: ['role', 'edunexus', 'campus admin', 'leadership', 'parent', 'instructor', 'guest', 'workspace', 'watchspace', 'dashboard', 'admin'], a: 'The platform has seven roles: five workspaces (EduNexus, Campus Admin, Student, Instructor, Leadership) and two watchspaces (Parent, Guest). Each one is built for what that person actually does, all connected by real-time data.', go: '#platform' },
    { k: ['feature', 'capabilit', 'module', 'what can', 'function'], a: 'SWAIS COEUS connects 12 core functional and AI capabilities, including an adaptive AI core, multi-standard grading, two-way AI language translation, AI predictive analytics and audit-ready compliance.', go: '#features' },
    { k: ['language', 'translat', 'multilingual', 'german', 'french', 'spanish'], a: 'The platform is multilingual, with two-way AI language translation across all European languages. The Parent-Teacher Dialogue Board lets families and teachers talk in their own languages.', offer: true },
    { k: ['tutor', 'student', 'learn', 'homework', 'doubt', 'sage', 'mock', 'practice'], a: 'Every student gets an AI-guided learning path with pre-loaded curriculum chapters, assignment reminders and unlimited practice and mock tests. The path adapts to each student\'s performance and spots knowledge gaps early.' },
    { k: ['teachers', 'teacher', 'grading', 'paperwork', 'lesson', 'syllabus', 'quiz'], a: 'Instructors get automated lesson plans, monthly syllabus pacing, an auto test and quiz generator and multi-standard grading (ECTS, IB, national curricula), so they spend less time on paperwork and more time teaching.' },
    { k: ['multi-campus', 'campuses', 'group of schools', 'mis', 'report', 'benchmark', 'principal'], a: 'EduNexus is one command center for every campus: live MIS reports, comparative statements and cross-campus benchmarking, with one-click access to any campus.', go: '#platform' },
    { k: ['pilot', 'trial', 'start', 'test', 'try'], a: 'Most schools start with a three-month pilot: one class, one subject, one section of 30 to 40 students. We measure concept clarity, engagement and assessment outcomes before scaling.', go: '#pilot', offer: true },
    { k: ['industr', 'vertical', 'enterprise', 'logistic', 'manufactur', 'bank', 'health', 'warehouse', 'commerce', 'supply'], a: 'Beyond education, SWAIS builds AI for ten industry verticals, including logistics, supply chain, warehousing, manufacturing, banking and healthcare.', go: '#enterprise' },
    { k: ['saraf', 'heritage', 'founder', 'family', 'ashish', 'history', 'backed', 'who is behind'], a: 'SWAIS COEUS is backed by the Saraf family\'s seven decades of industrial leadership, international diplomacy and philanthropy. Chairman Mr. Ashish Saraf channelled that legacy into AI and digital infrastructure.', go: '#heritage' },
    { k: ['privacy', 'data', 'gdpr', 'secure', 'security', 'complian', 'audit'], a: 'SWAIS COEUS is built around GDPR and EU data protection standards, with role-based access control, privacy-first messaging and audit-ready logs. Our team can walk you through the details for your institution.', offer: true },
    { k: ['price', 'cost', 'pricing', 'fee', 'quote', 'how much'], a: 'Pricing depends on the number of campuses and roles, so our team prepares a proposal for each institution.', offer: true },
    { book: true, k: ['demo', 'book', 'call', 'meeting', 'contact', 'talk', 'human', 'sales', 'interested'] },
    { k: ['hello', 'hi', 'hey', 'hallo', 'good morning'], a: 'Hello! What would you like to know about SWAIS COEUS?' }
  ];
  KB.forEach((it, i) => { if (it.a) it.a = t('kb' + i, it.a); });
  t('kw', '').split('|').forEach((list, i) => { if (KB[i] && list) KB[i].k = KB[i].k.concat(list.split(',').map(x => x.trim()).filter(Boolean)); });
  const CHIPS = [tr('Book a free demo'), t('chip1', 'What is SWAIS COEUS?'), t('chip2', 'Which languages?'), t('chip3', 'How is data protected?'), t('chip4', 'How does a pilot work?')];
  const skipWord = t('skipw', 'skip').toLowerCase();
  const isSkip = (v) => { const x = v.trim().toLowerCase(); return x === 'skip' || x === skipWord; };
  const esc = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bookBtn = ' <button type="button" class="link-btn" data-book>' + tr('Book a free demo') + '</button>';
  const add = (html, who) => {
    const m = document.createElement('div');
    m.className = 'msg ' + who;
    m.innerHTML = html;
    chatBody.appendChild(m);
    chatBody.scrollTop = chatBody.scrollHeight;
    m.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', () => toggleChat(false)));
    m.querySelectorAll('[data-book]').forEach(b => b.addEventListener('click', () => { add(tr('Book a free demo'), 'me'); startBooking(); }));
    return m;
  };
  const botSay = (html, then) => {
    const t = document.createElement('div');
    t.className = 'msg bot typing';
    t.innerHTML = '<i></i><i></i><i></i>';
    chatBody.appendChild(t);
    chatBody.scrollTop = chatBody.scrollHeight;
    setTimeout(() => { t.remove(); add(html, 'bot'); then && then(); }, reduce ? 50 : 600 + Math.min(900, html.length * 4));
  };
  const hit = (s, k) => k.length < 4 ? new RegExp('\\b' + k + '\\b').test(s) : s.includes(k);

  /* demo booking conversation */
  const STEPS = [
    { key: 'name', q: () => t('st0', 'Great, let\'s set up your free demo. What\'s your name?') },
    { key: 'email', q: (d) => t('st1', 'Thanks{n}. What\'s your work email?', { n: esc(first(d.name)) }), check: validEmail, bad: t('st1bad', 'That doesn\'t look like an email address. Could you check it?') },
    { key: 'phone', q: () => t('st2', 'And a phone number we can reach you on? Include the country code, or type "skip".'), check: (v) => isSkip(v) || /^\+?[\d\s\-()]{6,20}$/.test(v.trim()), bad: t('st2bad', 'Please type a phone number using digits, or "skip".') },
    { key: 'org', q: () => t('st3', 'Last one: which school or organisation are you with?') }
  ];
  function startBooking() {
    if (leadSent) { botSay(t('already', 'You\'ve already sent us a request. Our team will be in touch within one working day.')); return; }
    flow = { i: 0, d: {} };
    chips.hidden = true;
    botSay(STEPS[0].q(flow.d));
  }
  function bookingStep(v) {
    const st = STEPS[flow.i];
    if (st.check && !st.check(v)) { botSay(st.bad); return; }
    flow.d[st.key] = isSkip(v) ? '' : v.trim();
    flow.i++;
    if (flow.i < STEPS.length) { botSay(STEPS[flow.i].q(flow.d)); return; }
    const d = flow.d; flow = null; chips.hidden = false;
    botSay(t('sending', 'Perfect. Sending your demo request for {org}...', { org: esc(d.org || t('yourorg', 'your organisation')) }), () => {
      submitLead({ name: d.name, email: d.email, phone: d.phone, org: d.org, interest: 'Book a demo', message: 'Requested via the website chat.', source: 'Chat' })
        .then(how => botSay(how === 'sent' ? t('done', 'Done! Our team will contact you within one working day.') : t('donemail', 'Your email app has opened with your details filled in. Press send and our team will contact you within one working day.')))
        .catch(() => botSay(t('err', 'Something went wrong sending that. Please use the <a href="#contact">contact form</a> instead.')));
    });
  }
  const answer = (q) => {
    const s = q.toLowerCase();
    let best = null, score = 0;
    KB.forEach(item => {
      const n = item.k.reduce((acc, k) => acc + (hit(s, k) ? k.length : 0), 0) * (item.w || 1);
      if (n > score) { score = n; best = item; }
    });
    if (best && best.book) { startBooking(); return null; }
    if (!best) return t('fallback', 'Good question. Our team can answer that properly on a short call.') + bookBtn;
    asked++;
    const more = best.go ? ` <a href="${best.go}">${t('showme', 'Show me')}</a>` : '';
    return best.a + more + (best.offer || asked % 2 === 0 ? '<br><br>' + t('usecase', 'Want to see it with your own use case?') + bookBtn : '');
  };
  const renderChips = () => {
    chips.innerHTML = '';
    CHIPS.forEach(c => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = c;
      b.addEventListener('click', () => ask(c));
      chips.appendChild(b);
    });
  };
  const ask = (q) => {
    q = q.trim();
    if (!q) return;
    add(esc(q), 'me');
    if (flow) { bookingStep(q); return; }
    const a = answer(q);
    if (a) botSay(a);
  };
  const hideBubble = () => {
    if (!bubble || bubble.hidden) return;
    bubble.classList.add('out');
    setTimeout(() => { bubble.hidden = true; }, 350);
  };
  function toggleChat(open) {
    if (!chatEl) return;
    body.classList.toggle('chat-open', open);
    fab.setAttribute('aria-expanded', open);
    fab.setAttribute('aria-label', open ? t('closechat', 'Close chat') : tr('Open chat'));
    if (open) {
      body.classList.add('chat-seen');
      hideBubble();
      closeModal();
      if (!greeted) {
        greeted = true;
        renderChips();
        botSay(t('greet', 'Hi, I\'m SWAIS Sage. I can tell you about the platform, its seven roles, languages and data protection, or set up a free demo for you. What would you like to know?'));
      }
      if (finePointer) setTimeout(() => chatInput.focus(), 400);
    }
  }
  fab.addEventListener('click', () => toggleChat(!body.classList.contains('chat-open')));
  chatForm.addEventListener('submit', e => { e.preventDefault(); ask(chatInput.value); chatInput.value = ''; });

  /* "You have a new message." bubble */
  if (bubble) {
    const showBubble = () => {
      if (body.classList.contains('chat-seen') || store.get('swais-bubble') === 'x') return;
      bubble.hidden = false;
      setTimeout(() => bubble.classList.add('typed'), reduce ? 0 : 1400);
    };
    const waitReady = setInterval(() => {
      if (body.classList.contains('ready')) { clearInterval(waitReady); setTimeout(showBubble, 3500); }
    }, 200);
    bubble.addEventListener('click', e => {
      if (e.target.closest('.cb-close')) { store.set('swais-bubble', 'x'); hideBubble(); return; }
      toggleChat(true);
    });
  }

  /* ---------- Region switcher ---------- */
  (function initRegion() {
    const label = t('region', 'Change region');
    const inner = flag(region.id) + '<span>' + esc(label) + '</span>';
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'region-btn'; btn.setAttribute('aria-label', label); btn.title = label; btn.innerHTML = inner;
    const actions = $('.nav-actions');
    actions.insertBefore(btn, actions.firstChild);
    const mob = document.createElement('button');
    mob.type = 'button'; mob.className = 'region-mobile'; mob.innerHTML = inner;
    $('#mobileMenu').appendChild(mob);
    const m = document.createElement('div');
    m.className = 'region-modal'; m.hidden = true;
    m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-label', label);
    m.innerHTML = '<div class="region-backdrop" data-rclose></div><div class="region-card">'
      + '<button type="button" class="region-x" data-rclose aria-label="' + esc(tr('Close')) + '">&times;</button>'
      + '<h3>' + esc(t('regiontitle', 'Choose your region')) + '</h3><p>' + esc(t('regionsub', 'The whole site switches to your language.')) + '</p>'
      + '<div class="region-grid">' + REGIONS.map(r => `<button type="button" class="region-opt${r.id === region.id ? ' on' : ''}" data-region="${r.id}" lang="${r.lang}">${flag(r.id)}<span><b>${r.name}</b><small>${r.sub}</small></span></button>`).join('') + '</div></div>';
    body.appendChild(m);
    const open = (o) => {
      m.hidden = !o;
      if (o) { toggleMenu(false); const cur = m.querySelector('.region-opt.on'); cur && cur.focus(); }
    };
    btn.addEventListener('click', () => open(true));
    mob.addEventListener('click', () => open(true));
    m.addEventListener('click', e => {
      if (e.target.closest('[data-rclose]')) { open(false); return; }
      const o = e.target.closest('[data-region]');
      if (!o) return;
      if (o.dataset.region === region.id) { open(false); return; }
      try { localStorage.setItem('swais-region', o.dataset.region); } catch (err) {}
      scrollTo(0, 0);
      location.reload();
    });
    addEventListener('keydown', e => { if (e.key === 'Escape') open(false); });
  })();

  $('#yr').textContent = new Date().getFullYear();
  onScroll();
  };

  loadDict().then(boot, boot);
})();
