/* IntelliDocs™ clickwrap widget (1.3.32). Shows your current terms with an “I agree” box and records each acceptance.
   Embed:
     <script src="https://docs.intellisoft-tech.com/clickwrap.js" async></script>
     <div data-intellidocs-clickwrap data-key="cw_…"></div>            (inside your sign-up or checkout form)
   Options on the div:
     data-email-field="email"     name of the form field holding the person's email (default: email)
     data-name-field="name"       name of the field holding their name (optional)
     data-user-id="12345"         your own id for the person, when you know it (optional)
     data-block-submit="false"    let the form submit before the box is ticked (default: blocked)
   On submit the widget records the acceptance and adds a hidden field intellidocs_receipt to the form; your server can
   confirm it with the REST action clickwrap.receipt (API key). Without a form, acceptance is recorded when the box is
   ticked (needs data-user-id or data-email). JavaScript: window.IntelliDocsClickwrap.accept(key, { id, email, name }). */
(function () {
  'use strict';
  var API = 'https://script.google.com/macros/s/AKfycbwOKXG-Hucgd1ORGfHhps-ystEZ6H_tBmFRYt70b75qHsLUAFX8eFInp4t01zKTOl2DzQ/exec';
  if (window.IntelliDocsClickwrap && window.IntelliDocsClickwrap.loaded) return;
  var store = { get: function (k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }, set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } } };
  var cache = {};
  function call(action, payload) {
    if (!/^https?:/.test(API)) return Promise.reject(new Error('Clickwrap is not connected to IntelliDocs yet.'));
    return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, payload: payload }), redirect: 'follow' })
      .then(function (r) { return r.json(); }, function () { throw new Error('Could not reach the terms service. Check your connection.'); })
      .then(function (r) { if (!r.ok) { var e = new Error(r.error || 'Request failed'); e.code = r.code; throw e; } return r.data; });
  }
  function terms(key) { return cache[key] || (cache[key] = call('clickwrap.terms', { key: key }).catch(function (e) { delete cache[key]; throw e; })); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function memoKey(key, who) { return 'idcw:' + key + ':' + String(who.id || who.email || '').toLowerCase(); }
  /** Records an acceptance. who: { id, email, name } */
  function accept(key, who, consent) {
    who = who || {};
    return terms(key).then(function (t) {
      return call('clickwrap.accept', { key: key, version: t.version, hash: t.hash, user: { id: who.id || '', email: who.email || '', name: who.name || '' }, page: location.href.slice(0, 500), ua: navigator.userAgent.slice(0, 300), consent: consent || t.label })
        .then(function (rc) { store.set(memoKey(key, who), { version: rc.version, receipt: rc.id, at: rc.at }); return rc; });
    }).catch(function (e) { if (e.code === 'conflict') { delete cache[key]; } throw e; });
  }
  var CSS = ':host{all:initial;display:block;font:inherit;color:inherit}*{box-sizing:border-box}.w{font-family:inherit;font-size:14px;line-height:1.45;color:inherit;margin:10px 0}.row{display:flex;gap:8px;align-items:flex-start}input{width:18px;height:18px;margin:1px 0 0;flex:none;accent-color:#5635df;cursor:pointer}' +
    'a{color:#5635df;text-decoration:underline;cursor:pointer}.meta{font-size:12px;opacity:.7;margin:3px 0 0 26px}.err{font-size:12.5px;color:#b3263e;margin:4px 0 0 26px}' +
    '.bg{position:fixed;inset:0;background:rgba(20,16,40,.55);display:flex;align-items:center;justify-content:center;z-index:2147483646;padding:16px}.m{background:#fff;color:#1d1a2e;border-radius:14px;max-width:760px;width:100%;max-height:86vh;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.3);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}' +
    '.mh{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border-bottom:1px solid #eee}.mh b{font-size:16px}.mb{padding:16px 22px;overflow:auto;font-size:14.5px;line-height:1.6}.mf{padding:12px 18px;border-top:1px solid #eee;display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:12px;opacity:.85}' +
    'button{font:inherit;border:0;border-radius:9px;padding:8px 14px;cursor:pointer}.x{background:#f1eefb}.ok{background:#5635df;color:#fff;font-weight:700}';
  function mount(el) {
    if (el.__idcw) return; el.__idcw = true;
    var key = el.getAttribute('data-key'), form = el.closest('form'), root = el.attachShadow ? el.attachShadow({ mode: 'open' }) : el;
    var block = el.getAttribute('data-block-submit') !== 'false', emailField = el.getAttribute('data-email-field') || 'email', nameField = el.getAttribute('data-name-field') || '';
    var state = { t: null, checked: false, receipt: null };
    var who = function () {
      var get = function (n) { if (!form || !n) return ''; var f = form.elements[n]; return f && f.value ? String(f.value).trim() : ''; };
      return { id: el.getAttribute('data-user-id') || '', email: el.getAttribute('data-email') || get(emailField), name: el.getAttribute('data-name') || get(nameField) };
    };
    var submits = function () { return form ? Array.prototype.slice.call(form.querySelectorAll('button[type=submit],button:not([type]),input[type=submit]')) : []; };
    var lock = function () { if (block) submits().forEach(function (b) { b.disabled = !state.checked; }); };
    var draw = function (err) {
      var t = state.t; if (!t) return;
      var link = '<a data-open tabindex="0">' + esc(t.name) + '</a>', label = esc(t.label).replace(esc(t.name), link); if (label.indexOf('data-open') < 0) label += ' (' + link + ')';
      var prev = store.get(memoKey(key, who()));
      root.innerHTML = '<style>' + CSS + '</style><div class="w"><label class="row"><input type="checkbox"' + (state.checked ? ' checked' : '') + ' aria-describedby="m"><span>' + label + '</span></label><div class="meta" id="m">Version ' + t.version + (prev && prev.version >= t.required ? ' · you accepted this on ' + new Date(prev.at).toLocaleDateString() : '') + '</div>' + (err ? '<div class="err" role="alert">' + esc(err) + '</div>' : '') + '</div>';
      var cb = root.querySelector('input'); cb.onchange = function () { state.checked = cb.checked; lock(); if (!form && cb.checked) record(); };
      var a = root.querySelector('[data-open]'); a.onclick = function (e) { e.preventDefault(); modal(); }; a.onkeydown = function (e) { if (e.key === 'Enter') modal(); };
    };
    var modal = function () {
      var t = state.t, host = document.createElement('div'), sr = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
      sr.innerHTML = '<style>' + CSS + '</style><div class="bg"><div class="m" role="dialog" aria-modal="true" aria-label="' + esc(t.name) + '"><div class="mh"><b>' + esc(t.name) + '</b><button class="x" data-c aria-label="Close">✕</button></div><div class="mb">' + t.html + '</div><div class="mf"><span>Version ' + t.version + ' · ' + esc((t.org && t.org.name) || '') + '</span><button class="ok" data-a>I agree</button></div></div></div>';
      document.body.appendChild(host);
      var close = function () { host.remove(); };
      sr.querySelector('[data-c]').onclick = close; sr.querySelector('.bg').onclick = function (e) { if (e.target === sr.querySelector('.bg')) close(); };
      sr.querySelector('[data-a]').onclick = function () { state.checked = true; draw(); lock(); close(); if (!form) record(); };
    };
    var record = function () {
      var w = who(); if (!w.id && !w.email) { draw(form ? 'Enter your email first.' : 'This page does not say who is accepting.'); return Promise.reject(new Error('who')); }
      return accept(key, w).then(function (rc) {
        state.receipt = rc;
        if (form) { var h = form.querySelector('input[name=intellidocs_receipt]'); if (!h) { h = document.createElement('input'); h.type = 'hidden'; h.name = 'intellidocs_receipt'; form.appendChild(h); } h.value = rc.id; }
        el.dispatchEvent(new CustomEvent('intellidocs:accepted', { detail: rc, bubbles: true }));
        draw(); return rc;
      }, function (e) { if (e.message !== 'who') { if (e.code === 'conflict') { state.t = null; load(); } draw(e.message); } throw e; });
    };
    var load = function () { terms(key).then(function (t) { state.t = t; draw(); lock(); }, function (e) { root.innerHTML = '<style>' + CSS + '</style><div class="w err" role="alert">' + esc(e.message) + '</div>'; }); };
    if (form) form.addEventListener('submit', function (e) {
      if (state.receipt) return;   // recorded: let the site's own submit run
      if (!state.checked) { if (block) { e.preventDefault(); e.stopImmediatePropagation(); draw('Please accept the ' + (state.t ? state.t.name : 'terms') + ' to continue.'); } return; }
      e.preventDefault(); e.stopImmediatePropagation();
      var sub = e.submitter;
      record().then(function () { if (form.requestSubmit) form.requestSubmit(sub && sub.form === form ? sub : undefined); else form.submit(); }).catch(function () {});
    }, true);
    load();
  }
  function scan() { Array.prototype.forEach.call(document.querySelectorAll('[data-intellidocs-clickwrap]'), mount); }
  window.IntelliDocsClickwrap = { loaded: true, mount: mount, scan: scan, accept: accept, terms: terms };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', scan); else scan();
})();
