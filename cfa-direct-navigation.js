/* Direct, bilingual navigation. Existing forms, chat, content/RLS and payment handlers remain authoritative. */
(function () {
  'use strict';
  if (window.CFADirectNavigation) return;
  const $ = id => document.getElementById(id);
  const tr = (sk, en) => currentLanguage === 'en' ? en : sk;
  const viewport = document.querySelector('meta[name="viewport"]');
  const normalViewport = viewport?.getAttribute('content');
  const mobileViewport = 'width=device-width,initial-scale=1,viewport-fit=cover';
  const focusPages = ['donatePage','privateUsersPage','fatraPage','facePage','contactPage'];
  let active = null, generation = 0, queued = false, ownsViewport = false;
  const labels = {
    team:['Náš tím','Our team'],messages: ['Správy a komunita','Messages and community'],
    orders: ['Objednávky','Orders'],
    contact: ['Kontakt','Contact'],
    partners: ['Partneri a podpora','Partners and support'],
    gallery: ['Galéria','Gallery'], archive: ['Archív podujatí','Past events'],
    awards: ['Poďakovania a ocenenia','Appreciation and awards'],
    sponsors: ['Sponzori a partneri','Sponsors and partners'], grants: ['Finančná podpora a granty','Financial support and grants']
  };
  function node(tag, text, cls) {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  }
  function text(n, sk, en) { n.dataset.navSk = sk; n.dataset.navEn = en; n.textContent = tr(sk, en); return n; }
  function button(sk, en, fn, cls) {
    const b = text(node('button', undefined, cls), sk, en);
    b.type = 'button'; b.addEventListener('click', fn); return b;
  }
  function translate(root) {
    for (const n of root.querySelectorAll('[data-nav-sk]')) n.textContent = tr(n.dataset.navSk, n.dataset.navEn);
    for (const n of root.querySelectorAll('[data-nav-lang]')) n.setAttribute('aria-pressed', String(n.dataset.navLang === currentLanguage));
  }
  function languageControls() {
    const box = node('div', undefined, 'cfa-direct-languages');
    for (const [lang, label] of [['sk','🇸🇰 SK'],['en','🇬🇧 EN']]) {
      const b = button(label, label, () => window.setLanguage(lang));
      b.dataset.navLang = lang;
      b.setAttribute('aria-label', lang === 'sk' ? 'Slovenčina' : 'English / Angličtina');
      box.append(b);
    }
    return box;
  }
  function setViewport(value) { if (viewport && viewport.getAttribute('content') !== value) viewport.setAttribute('content', value); }
  function visible(id) { const n = $(id); return !!n && n.style.display === 'block'; }
  function sync() {
    queued = false;
    const chat = visible('chatPage') || visible('privateChatPage');
    const direct = !chat && focusPages.some(visible);
    document.documentElement.classList.toggle('cfa-direct-page', direct);
    const popup = !!active?.dialog?.open;
    if (chat) { ownsViewport = false; return; } // Chat has its own tested viewport controller.
    if (direct || popup) { ownsViewport = true; setViewport(mobileViewport); }
    else if (ownsViewport) { ownsViewport = false; setViewport(normalViewport); }
  }
  function schedule() { if (!queued) { queued = true; requestAnimationFrame(sync); } }
  const observer = new MutationObserver(schedule);
  observer.observe(document.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['style','open']});
  if (viewport) new MutationObserver(schedule).observe(viewport, {attributes:true,attributeFilter:['content']});
  const toolbar = node('div', undefined, 'cfa-direct-page-toolbar');
  toolbar.append(button('← Späť','← Back', () => history.back()),button('⌂ Domov','⌂ Home', () => window.showHome()),languageControls());
  document.querySelector('.container')?.prepend(toolbar);
  function stripMarker() {
    if (!history.state?.cfaDirectNav) return;
    const state = {...history.state}; delete state.cfaDirectNav;
    history.replaceState(state, '', location.href);
  }
  function close(reason = 'dismiss') {
    generation++;
    const previous = active;
    active = null;
    previous?.dialog.close();
    if (previous && history.state?.cfaDirectNav === previous.token) {
      if (reason === 'dismiss') history.back(); else stripMarker();
    }
    schedule();
  }
  function attach(dialog, kind, mode, existingToken) {
    const token = existingToken || 'cfa-' + Date.now() + '-' + (++generation);
    active = {dialog, kind, mode, token};
    dialog.classList.add('cfa-direct-dialog');
    dialog.dataset.navKind = kind;
    if (history.state?.cfaDirectNav !== token) history.pushState({...history.state, cfaDirectNav:token}, '', location.href);
    dialog.addEventListener('cancel', event => { if (active?.dialog !== dialog) return; event.preventDefault(); close(); });
    dialog.addEventListener('close', () => {
      if (active?.dialog !== dialog) return;
      active = null; generation++;
      if (history.state?.cfaDirectNav === token) history.back();
      schedule();
    });
    translate(dialog); schedule();
  }
  function chooser(kind, existingToken) {
    const d = node('dialog', undefined, 'cfa-direct-chooser');
    const head = node('header', undefined, 'cfa-direct-dialog-head');
    const title = text(node('h2'), ...labels[kind]);
    title.id = 'cfaDirectTitle'; d.setAttribute('aria-labelledby', title.id);
    head.append(title, button('✕ Zavrieť','✕ Close', () => close()));
    const body = node('div', undefined, 'cfa-direct-dialog-body');
    d.append(head, languageControls(), body);
    d.addEventListener('close', () => d.remove());
    document.body.append(d); attach(d, kind, 'chooser', existingToken); d.showModal();
    return body;
  }
  function choice(parent, icon, sk, en, subSK, subEN, run) {
    const b = node('button', undefined, 'cfa-direct-choice'); b.type = 'button';
    const picture = node('span', undefined, 'cfa-direct-choice-icon');if(window.CFAInterface)picture.append(window.CFAInterface.icon(icon==='🛒'?'basket':icon==='🎨'?'facepaint':'arrow'));else picture.textContent=icon; picture.setAttribute('aria-hidden','true');
    const words = node('span', undefined, 'cfa-direct-choice-words');
    words.append(text(node('strong'),sk,en),text(node('span'),subSK,subEN));
    b.append(picture,words,node('span','›','cfa-direct-choice-arrow'));
    b.addEventListener('click', () => { close('destination'); run(); schedule(); });
    parent.append(b);
  }
  const footer = $('kontakt');
  const publicContact = {
    name: footer?.querySelector('strong')?.textContent?.trim() || 'Community For All',
    email: footer?.querySelector('a[href^="mailto:"]')?.getAttribute('href') || null,
    details: footer?.querySelector('p')?.textContent?.trim() || ''
  };
  function renderChooser(kind, token) {
    const body = chooser(kind, token);
    if (kind === 'messages') {
      choice(body,'✉️','Súkromné správy','Private messages','Jednotlivci a skupiny','People and groups',() => window.openPrivateUsers());
      choice(body,'💬','Komunitný chat','Community chat','Spoločná diskusia komunity','Talk with the community',() => window.openCommunityChat());
    } else if (kind === 'orders') {
      choice(body,'🛒','Fatra Potraviny Rugby','Fatra Potraviny Rugby','Otvoriť objednávku potravín','Open a grocery order',() => window.showFatra());
      choice(body,'🎨','Tinuška – Maľovanie na tvár','Tinuška – Face Painting','Otvoriť ponuku a objednávku','Open services and ordering',() => window.showFace());
    } else if (kind === 'partners') {
      choice(body,'🤝',...labels.sponsors,'Organizácie a ľudia, ktorí nás podporujú','Organisations and people who support us',() => openContent('sponsors'));
      choice(body,'♥',...labels.grants,'Podpora našich komunitných aktivít','Support for our community activities',() => openContent('grants'));
    } else if (kind === 'contact') {
      const card = node('section', undefined, 'cfa-direct-contact');
      card.append(node('strong', publicContact.name),node('p', publicContact.details));
      if (publicContact.email?.startsWith('mailto:')) {
        const link = node('a', publicContact.email.slice(7)); link.href = publicContact.email; card.append(link);
      }
      body.append(card);
      choice(body,'✉️','Napísať cez formulár','Send a message','Otvoriť kontaktný formulár','Open the contact form',() => window.showContact());
    }
    translate(active.dialog);
  }
  async function openContent(kind, token) {
    close('replace');
    const body = chooser(kind, token);
    const pending = active, userId = currentUser?.id || null;
    body.append(text(node('p',undefined,'cfa-direct-loading'),'Načítavam…','Loading…'));
    try {
      const api = window.CFACommunityContent;
      if (!api?.openSection) throw Error('Unavailable');
      await api.ready?.();
      if (active !== pending || (currentUser?.id || null) !== userId) return;
      const old = pending.dialog;
      active = null; old.close();
      const dialog = api.openSection(kind);
      if (!dialog) throw Error('Unavailable');
      const title = dialog.querySelector('.cfa-content-toolbar h2');
      if (title) text(title,...labels[kind]);
      dialog.querySelector('.cfa-content-toolbar')?.after(languageControls());
      attach(dialog,kind,'content',pending.token);
      dialog.scrollTop = 0;
    } catch (_) {
      if (active === pending) {
        body.replaceChildren(text(node('p'),'Obsah sa nepodarilo otvoriť. Skúste znova.','Could not open the content. Please try again.'));
        body.append(button('Skúsiť znova','Try again',() => openContent(kind,pending.token)));
      }
    }
  }
  function navigate(kind) {
    if (window.CFAPasswordRecovery?.pending) { window.showResetPassword(); return; }
    if (['messages','orders','events'].includes(kind) && !requireLogin()) return;
    if (['team','gallery','archive','awards','sponsors','grants'].includes(kind)) { openContent(kind); return; }
    close('destination');
    if (kind === 'donate') window.showDonate();
    else if (kind === 'events') window.showEvents();
    else renderChooser(kind);
    schedule();
  }
  // Capture before the previous anchor-scroll listeners, without replacing original form actions.
  const targets = {cfaTeam:'team',podpora:'donate',sluzby:'orders',objednavky:'orders',kontakt:'contact',galeria:'gallery',archiv:'archive',partneri:'partners',ocenenia:'awards',podujatia:'events'};
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button > 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const n = event.target.closest?.('a,button'); if (!n || n.closest('.cfa-direct-dialog')) return;
    let kind = null;
    if (n.matches('a[href^="#"]') && n.closest('#cfaApprovedHeader,#homePage')) kind = targets[n.getAttribute('href').slice(1)];
    if (n.dataset.cfaAction === 'messages') kind = 'messages';
    if (n.closest('#cfaApprovedBottom') && n.querySelector('[data-sk="Správy"]')) kind = 'messages';
    if (!kind) return;
    event.preventDefault(); event.stopImmediatePropagation(); navigate(kind);
  }, true);
  window.addEventListener('popstate', event => { if (active && event.state?.cfaDirectNav !== active.token) { const d=active.dialog;active=null;generation++;d.close();schedule(); } });
  const previousLanguage = window.setLanguage;
  window.setLanguage = function () {
    const content = active?.mode === 'content' ? active : null;
    if (content) active = null; // Existing content translation closes its dialogs.
    const result = previousLanguage.apply(this,arguments);
    translate(toolbar);
    if (active) translate(active.dialog);
    if (content) openContent(content.kind, content.token);
    return result;
  };
  supabaseClient.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT') close('destination'); });
  translate(toolbar); schedule();
  window.CFADirectNavigation = {open:navigate,refresh:schedule,version:1};
})();
