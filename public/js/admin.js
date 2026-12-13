/* NiMSA SE Admin — behaviour. Vanilla JS, no dependencies.
   Contracts (used by the EJS views):
   - [data-open="drawerId"]            opens <dialog class="drawer" id="drawerId">
   - [data-edit='{"action":..,"fields":{name:value},"image":url}'] on an opener: prefills the drawer's form
   - [data-close]                      closes the nearest dialog / sheet
   - [data-confirm="Question"]         on a submit button or link: asks first in a styled dialog
   - .menu > .dots-btn + .menu-pop     popover menus
   - [data-items] container, [data-item] children with data-search="text" and data-<key>="value"
     filters: <select data-filter="key">, search: <input data-search-input>, view: .seg [data-view]
   - .dropzone with input[type=file]   previews into .preview-grid inside it
   - [data-sheet-open="id"]            opens a mobile bottom sheet
*/
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  var icon = function (id, cls) { return '<svg class="ic ' + (cls || '') + '" aria-hidden="true"><use href="#i-' + id + '"/></svg>'; };

  /* ── Toasts ── */
  var toastBox = $('.toasts');
  function toast(msg, type) {
    if (!toastBox) return;
    var t = document.createElement('div');
    t.className = 'toast' + (type === 'error' ? ' error' : '');
    t.setAttribute('role', type === 'error' ? 'alert' : 'status');
    t.innerHTML = icon(type === 'error' ? 'alert' : 'check-circle') + '<span></span><button type="button" aria-label="Dismiss">' + icon('x') + '</button>';
    t.querySelector('span').textContent = msg;
    var kill = function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 320); };
    t.querySelector('button').onclick = kill;
    toastBox.appendChild(t);
    setTimeout(kill, type === 'error' ? 7000 : 4200);
  }
  window.adminToast = toast;
  // Flash messages rendered by the server as .alert → toasts
  $$('.a-flash .alert').forEach(function (a) {
    toast(a.textContent.trim(), a.classList.contains('alert-error') ? 'error' : 'ok');
    a.remove();
  });

  /* ── Dialogs (drawers + confirm) with exit animation ── */
  function openDialog(d) {
    if (!d || d.open) return;
    d.classList.remove('closing');
    d.showModal();
    var f = d.querySelector('[autofocus]') || d.querySelector('.dw-b input:not([type=hidden]):not([type=file]),.dw-b select,.dw-b textarea');
    if (f && matchMedia('(min-width:768px)').matches) setTimeout(function () { f.focus({ preventScroll: true }); }, 60);
  }
  function closeDialog(d, value) {
    if (!d || !d.open || d.classList.contains('closing')) return;
    if (reduce) { d.close(value); return; }
    d.classList.add('closing');
    setTimeout(function () { d.classList.remove('closing'); d.close(value); }, 340);
  }
  $$('dialog').forEach(function (d) {
    d.addEventListener('cancel', function (e) { e.preventDefault(); closeDialog(d, 'cancel'); });
    d.addEventListener('click', function (e) { if (e.target === d) closeDialog(d, 'cancel'); }); // backdrop
  });

  // Prefill a drawer form from an opener's data-edit JSON
  function prefill(d, data) {
    var form = d.querySelector('form');
    if (!form) return;
    if (!form.dataset.addAction) form.dataset.addAction = form.getAttribute('action');
    form.reset();
    clearDropzones(form);
    var title = d.querySelector('[data-mode-title]'), submit = d.querySelector('[data-mode-submit]');
    var delWrap = d.querySelector('[data-edit-only]');
    if (data) {
      form.setAttribute('action', data.action);
      Object.keys(data.fields || {}).forEach(function (name) {
        var v = data.fields[name];
        $$('[name="' + name + '"]', form).forEach(function (el) {
          if (el.type === 'checkbox') el.checked = !!v && v !== 'false';
          else if (el.type === 'radio') el.checked = String(el.value) === String(v);
          else if (el.type !== 'file') el.value = v == null ? '' : v;
        });
      });
      var cur = d.querySelector('.dz-current');
      if (cur) {
        if (data.image) { cur.hidden = false; cur.innerHTML = '<img alt="" src="' + encodeURI(data.image) + '"><span>Current picture. Upload a new one to replace it.</span>'; }
        else { cur.hidden = true; cur.innerHTML = ''; }
      }
      if (title) title.textContent = title.dataset.edit || 'Edit';
      if (submit) submit.textContent = submit.dataset.edit || 'Save changes';
      if (delWrap) {
        delWrap.hidden = !data.del;
        if (data.del) delWrap.setAttribute('formaction', data.del);
      }
      // switch-free choice chips may need the "Other" field shown etc.
      form.dispatchEvent(new Event('prefilled'));
    } else {
      form.setAttribute('action', form.dataset.addAction);
      $$('.dz-current', d).forEach(function (c) { c.hidden = true; c.innerHTML = ''; });
      if (title) title.textContent = title.dataset.add || title.textContent;
      if (submit) submit.textContent = submit.dataset.add || submit.textContent;
      if (delWrap) delWrap.hidden = true;
    }
  }
  // Store the "add" labels once
  $$('[data-mode-title]').forEach(function (t) { if (!t.dataset.add) t.dataset.add = t.textContent; });
  $$('[data-mode-submit]').forEach(function (t) { if (!t.dataset.add) t.dataset.add = t.textContent; });

  document.addEventListener('click', function (e) {
    var op = e.target.closest('[data-open]');
    if (op) {
      e.preventDefault();
      closeMenus(); closeSheets();
      var d = document.getElementById(op.dataset.open);
      if (!d) return;
      var data = null;
      if (op.dataset.edit) { try { data = JSON.parse(op.dataset.edit); } catch (err) { console.error(err); } }
      if (d.querySelector('form[data-edit-form]')) prefill(d, data);
      openDialog(d);
      return;
    }
    var cl = e.target.closest('[data-close]');
    if (cl) {
      var dd = cl.closest('dialog');
      if (dd) { e.preventDefault(); closeDialog(dd, 'cancel'); return; }
      if (cl.closest('.a-sheet')) { e.preventDefault(); closeSheets(); return; }
    }
  });

  // Mark submit buttons busy so double taps do not upload twice
  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (e.defaultPrevented) return;
    var b = e.submitter || f.querySelector('[type=submit]');
    if (b && !b.dataset.noBusy) {
      setTimeout(function () {
        b.disabled = true;
        if (!b.textContent.trim()) return; // icon-only button
        b.textContent = (f.enctype === 'multipart/form-data' && !b.getAttribute('formaction')) ? 'Uploading…' : 'Saving…';
      }, 0);
    }
  });

  /* ── Confirm dialog ── */
  var cDlg = $('#confirmDialog');
  var pending = null;
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-confirm]');
    if (!el || !cDlg) return;
    if (el.dataset.confirmed) { delete el.dataset.confirmed; return; }
    e.preventDefault();
    pending = el;
    $('#confirmTitle').textContent = el.dataset.confirm;
    $('#confirmText').textContent = el.dataset.confirmText || 'This cannot be undone.';
    var ok = $('#confirmOk');
    ok.textContent = el.dataset.confirmOk || 'Delete';
    ok.className = 'btn ' + (el.dataset.confirmTone === 'safe' ? 'btn-primary' : 'btn-danger');
    closeMenus();
    openDialog(cDlg);
  }, true);
  if (cDlg) {
    $('#confirmOk').addEventListener('click', function () {
      var el = pending; pending = null;
      closeDialog(cDlg, 'ok');
      if (!el) return;
      if (el.form) { el.dataset.confirmed = '1'; if (el.form.requestSubmit) el.form.requestSubmit(el); else el.click(); }
      else if (el.href) location.href = el.href;
      else { el.dataset.confirmed = '1'; el.click(); }
    });
  }

  /* ── Popover menus ── */
  function closeMenus(except) { $$('.menu.open').forEach(function (m) { if (m !== except) { m.classList.remove('open'); var b = m.querySelector('[aria-expanded]'); if (b) b.setAttribute('aria-expanded', 'false'); } }); }
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.menu > .dots-btn, .menu > [data-menu-btn]');
    if (btn) {
      e.preventDefault(); e.stopPropagation();
      var m = btn.parentElement, willOpen = !m.classList.contains('open');
      closeMenus(m);
      if (willOpen) {
        var r = btn.getBoundingClientRect();
        m.classList.toggle('up', window.innerHeight - r.bottom < 220 && r.top > 240);
      }
      m.classList.toggle('open', willOpen);
      btn.setAttribute('aria-expanded', String(willOpen));
      return;
    }
    if (!e.target.closest('.menu-pop')) closeMenus();
  });

  /* ── Mobile sheets ── */
  var scrim = $('.a-scrim');
  var drawer = $('#aDrawer'), donut = $('.a-burger');
  function setDrawer(open) {
    if (!drawer) return;
    drawer.classList.toggle('open', open); drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
    root.classList.toggle('drawer-open', open);
    if (donut) { donut.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    if (open) { if (scrim) scrim.classList.add('open'); document.body.classList.add('locked'); setTimeout(function () { var x = $('.a-drawer-x'); x && x.focus({ preventScroll: true }); }, 50); }
  }
  function closeSheets() { if (drawer && drawer.classList.contains('open')) { setDrawer(false); if (donut) donut.focus({ preventScroll: true }); } $$('.a-sheet.open').forEach(function (s) { s.classList.remove('open'); s.setAttribute('aria-hidden', 'true'); }); if (scrim) scrim.classList.remove('open'); document.body.classList.remove('locked'); }
  document.addEventListener('click', function (e) {
    var o = e.target.closest('[data-sheet-open]');
    if (!o) return;
    e.preventDefault();
    var s = document.getElementById(o.dataset.sheetOpen);
    if (!s) return;
    var open = s.classList.contains('open');
    closeSheets();
    if (!open) { s.classList.add('open'); s.setAttribute('aria-hidden', 'false'); if (scrim) scrim.classList.add('open'); document.body.classList.add('locked'); }
  });
  if (scrim) scrim.addEventListener('click', closeSheets);
  $$('[data-drawer-toggle]').forEach(function (b) { b.addEventListener('click', function () { var o = !drawer.classList.contains('open'); closeSheets(); setDrawer(o); }); });
  $$('[data-drawer-close]').forEach(function (b) { b.addEventListener('click', closeSheets); });
  // swipe the menu left to close it
  if (drawer) (function () {
    var x0 = null, dx = 0;
    drawer.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; dx = 0; drawer.style.transition = 'none'; }, { passive: true });
    drawer.addEventListener('touchmove', function (e) { if (x0 == null) return; dx = Math.min(0, e.touches[0].clientX - x0); drawer.style.transform = 'translateX(' + dx + 'px)'; }, { passive: true });
    drawer.addEventListener('touchend', function () { if (x0 == null) return; drawer.style.transition = ''; drawer.style.transform = ''; if (dx < -70) closeSheets(); x0 = null; });
  })();
  // swipe a sheet down to close
  $$('.a-sheet').forEach(function (s) {
    var y0 = null, dy = 0;
    s.addEventListener('touchstart', function (e) { if (s.scrollTop > 0) return; y0 = e.touches[0].clientY; dy = 0; s.style.transition = 'none'; }, { passive: true });
    s.addEventListener('touchmove', function (e) { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); s.style.transform = 'translateY(' + dy + 'px)'; }, { passive: true });
    s.addEventListener('touchend', function () { if (y0 == null) return; s.style.transition = ''; s.style.transform = ''; if (dy > 90) closeSheets(); y0 = null; });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { closeMenus(); closeSheets(); closeSearch(); }
    // "/" or Ctrl+K focuses global search
    if ((e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      var s = $('#globalSearch'); if (s && s.offsetParent) { e.preventDefault(); s.focus(); s.select(); }
    }
  });

  /* ── Sidebar collapse (state set pre-paint in the layout) ── */
  var root = document.documentElement;
  $$('[data-collapse]').forEach(function (b) {
    b.addEventListener('click', function () {
      var c = !root.classList.contains('side-collapsed');
      var apply = function () { root.classList.toggle('side-collapsed', c); };
      if (document.startViewTransition && !reduce) document.startViewTransition(apply); else apply();
      store.set('adminSide', c ? 'rail' : 'full');
      b.setAttribute('aria-label', c ? 'Expand sidebar' : 'Collapse sidebar');
    });
  });

  /* ── Theme toggle (shared "theme" key with the public site) ── */
  $$('[data-theme-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      var apply = function () { root.setAttribute('data-theme', next); store.set('theme', next); };
      if (document.startViewTransition && !reduce) {
        var r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
        var rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        root.classList.add('vt-theme');
        var t = document.startViewTransition(apply);
        t.ready.then(function () {
          root.animate({ clipPath: ['circle(0 at ' + x + 'px ' + y + 'px)', 'circle(' + rad + 'px at ' + x + 'px ' + y + 'px)'] },
            { duration: 520, easing: 'cubic-bezier(.22,1,.36,1)', pseudoElement: '::view-transition-new(root)' });
        });
        t.finished.then(function () { root.classList.remove('vt-theme'); });
      } else {
        root.classList.add('theme-switching'); apply();
        setTimeout(function () { root.classList.remove('theme-switching'); }, 400);
      }
    });
  });

  /* ── Pins (sidebar "Pinned" section, stored per browser) ── */
  var pinBox = $('#pinned');
  function readPins() { try { return JSON.parse(store.get('adminPins') || '[]'); } catch (e) { return []; } }
  function renderPins() {
    if (!pinBox) return;
    var pins = readPins();
    var wrap = pinBox.closest('.a-pinned');
    pinBox.innerHTML = '';
    pins.forEach(function (p) {
      var a = document.createElement('a');
      a.className = 'a-ni'; a.href = p.href; a.style.setProperty('--ni-ink', 'var(--i-' + p.key + ')');
      a.innerHTML = '<span class="sw"></span><span class="t"></span>';
      a.querySelector('.t').textContent = p.label;
      if (location.pathname === p.href) a.setAttribute('aria-current', 'page');
      pinBox.appendChild(a);
    });
    if (wrap) wrap.hidden = !pins.length;
    $$('[data-pin]').forEach(function (b) {
      var on = pins.some(function (p) { return p.key === b.dataset.pin; });
      var lab = b.querySelector('.t') || b;
      lab.textContent = on ? 'Unpin from sidebar' : 'Pin to sidebar';
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pin]');
    if (!b) return;
    e.preventDefault();
    var pins = readPins(), key = b.dataset.pin;
    var i = pins.findIndex(function (p) { return p.key === key; });
    if (i > -1) { pins.splice(i, 1); toast(b.dataset.label + ' unpinned'); }
    else { pins.push({ key: key, label: b.dataset.label, href: b.dataset.href }); toast(b.dataset.label + ' pinned to the sidebar'); }
    store.set('adminPins', JSON.stringify(pins.slice(0, 6)));
    closeMenus(); renderPins();
  });
  renderPins();

  /* ── Search, filters and view toggle for item lists ── */
  $$('[data-items]').forEach(function (list) {
    var scope = list.closest('[data-list-scope]') || document;
    var input = $('[data-search-input]', scope);
    var selects = $$('[data-filter]', scope);
    var none = $('.no-match', scope);
    function apply() {
      var q = input ? input.value.trim().toLowerCase() : '';
      var shown = 0;
      $$('[data-item]', list).forEach(function (it) {
        var ok = !q || (it.dataset.search || it.textContent).toLowerCase().indexOf(q) > -1;
        selects.forEach(function (s) { if (ok && s.value && it.dataset[s.dataset.filter] !== s.value) ok = false; });
        it.hidden = !ok; if (ok) shown++;
      });
      selects.forEach(function (s) { var p = s.closest('.fpill'); if (p) p.classList.toggle('on', !!s.value); });
      // hide empty groups
      $$('[data-group]', scope).forEach(function (g) { g.hidden = !$$('[data-item]:not([hidden])', g).length; });
      if (none) none.classList.toggle('show', shown === 0 && $$('[data-item]', list).length > 0);
    }
    if (input) input.addEventListener('input', apply);
    selects.forEach(function (s) { s.addEventListener('change', apply); });
    // ?q= from the global search
    var q0 = new URLSearchParams(location.search).get('q');
    if (q0 && input) { input.value = q0; apply(); }
  });
  $$('.seg').forEach(function (seg) {
    var key = 'adminView:' + location.pathname;
    var lists = $$('[data-items]');
    function set(v) {
      lists.forEach(function (l) { l.classList.toggle('is-list', v === 'list'); });
      $$('[data-view]', seg).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.view === v)); });
    }
    set(store.get(key) || 'grid');
    seg.addEventListener('click', function (e) {
      var b = e.target.closest('[data-view]'); if (!b) return;
      var go = function () { set(b.dataset.view); };
      if (document.startViewTransition && !reduce) document.startViewTransition(go); else go();
      store.set(key, b.dataset.view);
    });
  });

  /* ── Global search (searches the folder names + current page items) ── */
  var gs = $('#globalSearch'), gr = $('#globalResults');
  var places = [];
  try { places = JSON.parse(($('#searchIndex') || {}).textContent || '[]'); } catch (e) {}
  function closeSearch() { if (gr) gr.classList.remove('open'); }
  if (gs && gr) {
    var idx = -1;
    var timer = null, seq = 0;
    var esc = function (t) { return String(t).replace(/[<>&"]/g, ''); };
    var draw = function (hits, q, loading) {
      idx = -1;
      gr.innerHTML = '';
      hits.slice(0, 12).forEach(function (h) {
        var a = document.createElement('a');
        a.href = h.href;
        if (h.key) { a.style.setProperty('--tint', 'var(--t-' + h.key + ')'); a.style.setProperty('--ink2', 'var(--i-' + h.key + ')'); }
        a.innerHTML = '<span class="tile">' + icon(h.icon || 'folder', 'sm') + '</span><span class="t"></span>' + (h.kind ? '<span class="k"></span>' : '');
        a.querySelector('.t').textContent = h.label;
        if (h.kind) a.querySelector('.k').textContent = h.kind;
        gr.appendChild(a);
      });
      if (!hits.length) gr.innerHTML = '<div class="empty">' + (loading ? 'Searching…' : 'Nothing matches “' + esc(q) + '”.') + '</div>';
      else if (loading) gr.insertAdjacentHTML('beforeend', '<div class="empty">Searching…</div>');
      gr.classList.add('open');
    };
    var render = function () {
      var q = gs.value.trim();
      var ql = q.toLowerCase();
      if (!q) { closeSearch(); return; }
      var places_ = places.filter(function (p) { return (p.label + ' ' + (p.words || '')).toLowerCase().indexOf(ql) > -1; })
        .map(function (p) { return { label: p.label, href: p.href, key: p.key, icon: p.icon, kind: 'Page' }; });
      var wait = q.length >= 2;
      draw(places_, q, wait);
      clearTimeout(timer);
      if (!wait) return;
      var my = ++seq;
      timer = setTimeout(function () {
        fetch('/admin/search?q=' + encodeURIComponent(q), { headers: { Accept: 'application/json' } })
          .then(function (r) { return r.ok ? r.json() : []; })
          .catch(function () { return []; })
          .then(function (items) { if (my === seq && gs.value.trim() === q) draw(places_.concat(items), q, false); });
      }, 180);
    };
    gs.addEventListener('input', render);
    gs.addEventListener('focus', render);
    gs.addEventListener('keydown', function (e) {
      var links = $$('a', gr);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); if (!links.length) return;
        idx = (idx + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
        links.forEach(function (l, i) { l.classList.toggle('on', i === idx); });
      } else if (e.key === 'Enter') {
        e.preventDefault(); var l = links[idx > -1 ? idx : 0]; if (l) l.click();
      }
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('.a-search')) closeSearch(); });
  }

  /* ── Dropzones ── */
  function clearDropzones(scope) {
    $$('.dropzone, .drop-zone', scope).forEach(function (z) {
      z.classList.remove('has-file');
      var g = z.querySelector('.preview-grid'); if (g) g.innerHTML = '';
      var t = z.querySelector('.dz-text b, .drop-zone-text'); if (t && t.dataset.orig) t.textContent = t.dataset.orig;
    });
  }
  $$('.dropzone, .drop-zone').forEach(function (z) {
    var input = z.querySelector('input[type=file]'); if (!input) return;
    var grid = z.querySelector('.preview-grid');
    var label = z.querySelector('.dz-text b, .drop-zone-text');
    if (label) label.dataset.orig = label.textContent;
    ['dragenter', 'dragover'].forEach(function (ev) { z.addEventListener(ev, function () { z.classList.add('over', 'dragover'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { z.addEventListener(ev, function () { z.classList.remove('over', 'dragover'); }); });
    input.addEventListener('change', function () {
      var files = Array.prototype.slice.call(input.files || []);
      z.classList.toggle('has-file', files.length > 0);
      if (label) label.textContent = files.length ? (files.length === 1 ? files[0].name : files.length + ' files chosen') : label.dataset.orig;
      if (!grid) return;
      grid.innerHTML = '';
      files.slice(0, 20).forEach(function (f) {
        var d = document.createElement('div'); d.className = 'preview-item';
        if (/^image\//.test(f.type)) { var img = new Image(); img.alt = ''; img.src = URL.createObjectURL(f); d.appendChild(img); }
        else { d.innerHTML = '<div style="display:grid;place-items:center;height:100%;color:var(--muted)">' + icon('file') + '</div>'; }
        grid.appendChild(d);
      });
    });
  });

  /* ── Password reveal ── */
  $$('.password-toggle').forEach(function (b) {
    b.addEventListener('click', function () {
      var i = b.parentElement.querySelector('input'); if (!i) return;
      var show = i.type === 'password'; i.type = show ? 'text' : 'password';
      b.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      b.innerHTML = icon(show ? 'eye' : 'lock', 'sm');
    });
  });

  /* ── Tabs ── */
  $$('[data-tabs]').forEach(function (wrap) {
    var btns = $$('[role=tab]', wrap);
    function sel(id, push) {
      btns.forEach(function (b) { var on = b.dataset.tab === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
      $$('[data-tab-panel]').forEach(function (p) { p.hidden = p.dataset.tabPanel !== id; });
      if (push) history.replaceState(null, '', '#' + id);
    }
    btns.forEach(function (b) { b.addEventListener('click', function () { sel(b.dataset.tab, true); }); });
    var h = location.hash.slice(1);
    sel(btns.some(function (b) { return b.dataset.tab === h; }) ? h : btns[0] && btns[0].dataset.tab, false);
  });

  /* ── ?add=1 opens this page's add form (links from the "What are you adding?" pickers) ── */
  var params = new URLSearchParams(location.search);
  if (params.get('add')) {
    var primary = $('[data-primary-add]');
    if (primary) setTimeout(function () { primary.click(); }, reduce ? 0 : 180);
    params.delete('add');
    history.replaceState(null, '', location.pathname + (params.toString() ? '?' + params : '') + location.hash);
  }

  /* ── Mobile top bar shadow on scroll ── */
  var mtop = $('.a-mtop');
  if (mtop) addEventListener('scroll', function () { mtop.classList.toggle('scrolled', scrollY > 4); }, { passive: true });

  /* ── Staggered reveal of cards on load ── */
  if (!reduce) {
    var n = 0;
    $$('.stats > *, .folders > *, [data-items] > *, .box, .att-row').forEach(function (el) {
      if (n > 24) return;
      el.classList.add('rv'); el.style.setProperty('--i', n++);
    });
  }

  /* ── Sidebar indicator: one floating pill that glides between items ── */
  (function () {
    var nav = $('.a-nav'); if (!nav) return;
    var ind = document.createElement('span');
    ind.className = 'a-ind'; ind.setAttribute('aria-hidden', 'true');
    nav.insertBefore(ind, nav.firstChild); nav.classList.add('has-ind');
    var cur = null;
    var mode = function () { return root.classList.contains('side-collapsed') ? 'rail' : 'full'; };
    var active = function () { return nav.querySelector('.a-ni[aria-current="page"]'); };
    function set(r, instant) {
      if (instant || reduce) ind.style.transition = 'none';
      ind.style.width = r.w + 'px'; ind.style.height = r.h + 'px';
      ind.style.transform = 'translate(' + r.x + 'px,' + r.y + 'px)';
      ind.style.opacity = 1;
      if (instant || reduce) { void ind.offsetWidth; ind.style.transition = ''; }
    }
    function rect(el) { return { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }; }
    function place(el, instant) {
      cur = el;
      if (!el || !el.offsetParent) { ind.style.opacity = 0; return; }
      ind.classList.toggle('is-hover', el.getAttribute('aria-current') !== 'page');
      set(rect(el), instant);
    }
    // Start where the pill was on the previous page, then glide to this page's item
    var prev = null;
    try { prev = JSON.parse(sessionStorage.getItem('adminInd') || 'null'); } catch (e) {}
    if (prev && prev.m === mode()) set(prev, true);
    requestAnimationFrame(function () { place(active(), !(prev && prev.m === mode())); });
    nav.addEventListener('mouseover', function (e) { var a = e.target.closest('.a-ni'); if (a && a !== cur) place(a); });
    nav.addEventListener('focusin', function (e) { var a = e.target.closest('.a-ni'); if (a) place(a); });
    nav.addEventListener('mouseleave', function () { place(active()); });
    nav.addEventListener('focusout', function (e) { if (!nav.contains(e.relatedTarget)) place(active()); });
    nav.addEventListener('click', function (e) {
      var a = e.target.closest('.a-ni'); if (!a) return;
      var r = rect(a); r.m = mode();
      try { sessionStorage.setItem('adminInd', JSON.stringify(r)); } catch (err) {}
    });
    // Keep it glued while the sidebar collapses/expands or pins change the list
    if (window.ResizeObserver) new ResizeObserver(function () { place(cur || active(), true); }).observe(nav);
    new MutationObserver(function () { place(active(), true); }).observe(root, { attributes: true, attributeFilter: ['class'] });
  })();

  /* ── Section folders: link picker, remember the open folder in forms, "Move to folder" ── */
  (function () {
    var sf = $('[data-folder-section]'); if (!sf) return;
    var param = sf.dataset.folderParam || '', base = sf.dataset.folderPath;
    // No folders yet: offer "New folder" next to the page's main button instead of an empty grid
    var hasFolders = false; try { hasFolders = JSON.parse(sf.dataset.folderOptions || '[]').length > 0; } catch (e) {}
    var acts = $('.ph-acts');
    if (!hasFolders && !param && acts) {
      var nb = document.createElement('button');
      nb.type = 'button'; nb.className = 'btn btn-secondary'; nb.setAttribute('data-open', 'folderDrawer');
      nb.innerHTML = icon('folder') + 'New folder';
      acts.insertBefore(nb, acts.firstChild);
    }
    // New/edit folder drawer: show the matching picker and keep linkRef in sync
    var fd = $('#folderDrawer form');
    if (fd) {
      var ref = fd.querySelector('[name="linkRef"]');
      var sync = function () {
        var k = (fd.querySelector('[name="linkKind"]:checked') || {}).value || '';
        $$('[data-link-for]', fd).forEach(function (w) {
          var on = w.dataset.linkFor === k; w.hidden = !on;
          var sel = w.querySelector('select'); if (on && sel && ref.value) sel.value = ref.value;
        });
        if (!k) ref.value = '';
      };
      $$('[name="linkKind"]', fd).forEach(function (r) { r.addEventListener('change', function () { ref.value = ''; sync(); }); });
      $$('[data-link-select]', fd).forEach(function (sel) { sel.addEventListener('change', function () { ref.value = sel.value; }); });
      fd.addEventListener('prefilled', sync);
      fd.addEventListener('reset', function () { setTimeout(sync, 0); });
      sync();
    }
    // Forms that add or edit items in this section remember which folder is open
    var inFolder = param && param !== 'unfiled' ? param : '';
    $$('form').forEach(function (f) {
      var act = f.getAttribute('action') || '';
      if (act.indexOf(base) !== 0 || f.closest('#folderDrawer') || f.closest('#moveDialog')) return;
      var add = function (n, v) {
        if (f.querySelector('[name="' + n + '"]')) return;
        var i = document.createElement('input'); i.type = 'hidden'; i.name = n; i.setAttribute('value', v); f.appendChild(i);
      };
      if (f.closest('dialog.drawer')) add('folder', inFolder);
      add('returnFolder', param);
    });
    // "Move to folder" in every item menu that has an Edit action
    var md = $('#moveDialog');
    if (!md) return;
    $$('[data-item] .menu-pop').forEach(function (pop) {
      var item = pop.closest('[data-item]');
      var ed = pop.querySelector('[data-edit]') || (item && item.querySelector('[data-edit]'));
      if (!ed) return;
      var data; try { data = JSON.parse(ed.dataset.edit); } catch (e) { return; }
      var m = /\/([a-f0-9]{24})\/edit$/.exec(data.action || ''); if (!m) return;
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'menuitem');
      b.innerHTML = icon('folder') + 'Move to folder';
      b.addEventListener('click', function () {
        closeMenus();
        md.querySelector('[name="ids"]').value = m[1];
        var title = item && item.dataset.title;
        md.querySelector('[data-move-what]').textContent = title ? '“' + title + '”' : 'Choose where it should go.';
        md.querySelector('select[name="folder"]').value = inFolder;
        openDialog(md);
      });
      var first = pop.firstElementChild; pop.insertBefore(b, first ? first.nextSibling : null);
    });
  })();
})();
