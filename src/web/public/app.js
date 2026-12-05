(() => {
  const $app = document.getElementById('app');
  let lang = localStorage.getItem('k7lang') || 'ar';
  const t = (k) => (I18N[lang] && I18N[lang][k]) || I18N.ar[k] || k;
  const st = { me: null, guilds: [], schema: null, data: null, gid: null, tab: 'overview', form: {} };

  // ---------- helpers ----------
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
    return el;
  };
  const toast = (msg, cls = '') => { const el = h('div', { class: 't ' + cls }, msg); document.getElementById('toast').append(el); setTimeout(() => el.remove(), 3500); };
  const api = async (path, method = 'GET', body) => {
    const r = await fetch('/api' + path, { method, headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'k7' }, body: body ? JSON.stringify(body) : undefined });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { st.me = null; render(); throw new Error('unauthorized'); }
    if (!r.ok) throw Object.assign(new Error(j.error || 'error'), { data: j });
    return j;
  };
  const setLang = (l) => { lang = l; localStorage.setItem('k7lang', l); document.documentElement.lang = l; document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr'; render(); };
  const guildIcon = (g) => g.icon ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=128` : null;

  // ---------- header ----------
  const header = () => h('header', {},
    h('div', { class: 'logo', onclick: () => { location.hash = ''; } }, 'K7 System'),
    h('div', { class: 'sp' }),
    h('button', { class: 'btn', onclick: () => setLang(lang === 'ar' ? 'en' : 'ar') }, lang === 'ar' ? 'English' : 'عربي'),
    st.me && h('img', { class: 'avatar', src: st.me.user.avatar ? `https://cdn.discordapp.com/avatars/${st.me.user.id}/${st.me.user.avatar}.png?size=64` : 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==' }),
    st.me && h('span', {}, st.me.user.name),
    st.me && h('a', { class: 'btn', href: '/logout' }, t('logout')));

  // ---------- views ----------
  const loginView = () => h('div', { class: 'center' }, h('h1', {}, t('login_title')), h('p', {}, t('login_desc')), h('a', { class: 'btn primary', href: '/login' }, t('login_btn')));

  const serversView = () => h('div', {},
    h('div', { class: 'center', style: 'margin:30px auto 0' }, h('h1', { style: 'font-size:26px' }, t('servers')), h('p', {}, t('servers_desc'))),
    st.guilds.length ? h('div', { class: 'grid' }, st.guilds.map((g) => h('div', { class: 'gcard' },
      guildIcon(g) ? h('img', { src: guildIcon(g) }) : h('div', { class: 'ph' }, g.name.slice(0, 1).toUpperCase()),
      h('div', { class: 'nm' }, g.name),
      g.botIn ? h('button', { class: 'btn primary', onclick: () => { location.hash = `#${g.id}/overview`; } }, t('manage'))
        : h('a', { class: 'btn', target: '_blank', rel: 'noopener', href: `https://discord.com/oauth2/authorize?client_id=${st.me.clientId}&scope=bot%20applications.commands&permissions=8&guild_id=${g.id}&disable_guild_select=true` }, t('add_bot')))))
      : h('p', { class: 'center' }, t('no_servers')));

  // ---------- form fields ----------
  const label = (mod, f) => t(`f.${mod}.${f.k}`);
  const hint = (mod, f) => { const k = `h.${mod}.${f.k}`; return I18N.ar[k] ? h('div', { class: 'hint' }, t(k)) : null; };
  const chOptions = (kind) => st.data.channels.filter((c) => (kind === 'category' ? c.type === 4 : c.type !== 4));

  function chips(items, selected, onChange, prefix = '') {
    const box = h('div', { class: 'chips' });
    const draw = () => { box.replaceChildren(...items.map((it) => h('span', { class: 'chip' + (selected.includes(it.id) ? ' on' : ''), onclick: () => { const i = selected.indexOf(it.id); i >= 0 ? selected.splice(i, 1) : selected.push(it.id); onChange(selected); draw(); } }, prefix + it.name))); };
    draw(); return box;
  }


  // ---------- أدوات مشتركة ----------
  const sw = (checked, onchange) => h('label', { class: 'sw' }, h('input', { type: 'checkbox', checked: !!checked, onchange: (e) => onchange(e.target.checked) }), h('span'));
  const sub = (labelText, control) => h('div', { class: 'row' }, h('label', { class: 'l' }, labelText), control);
  const FONT_STACK = { cairo: 'CairoLa, CairoAr', tajawal: 'TajawalLa, TajawalAr', poppins: 'PoppinsLa, CairoAr' };

  // ---------- محرر الردود التلقائية المتعددة ----------
  function rulesEditor(f, form, l) {
    const list = form[f.k] = (form[f.k] || []).map((r) => ({ ...r }));
    const box = h('div');
    const draw = () => box.replaceChildren(
      ...list.map((r, i) => h('div', { class: 'rule' },
        h('div', { class: 'rule-h' },
          h('input', { type: 'text', value: r.name, maxlength: 60, placeholder: t('rule_name'), oninput: (e) => { r.name = e.target.value; } }),
          sw(r.enabled, (v) => { r.enabled = v; }),
          h('button', { class: 'btn', onclick: () => { if (i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; draw(); } } }, '↑'),
          h('button', { class: 'btn', onclick: () => { if (i < list.length - 1) { [list[i + 1], list[i]] = [list[i], list[i + 1]]; draw(); } } }, '↓'),
          h('button', { class: 'btn danger', onclick: () => { list.splice(i, 1); draw(); } }, '✕')),
        sub(t('rule_trigger'), h('select', { onchange: (e) => { r.trigger = e.target.value; draw(); } }, ['any', 'contains', 'exact', 'startswith'].map((o) => h('option', { value: o, selected: r.trigger === o }, t('tr.' + o))))),
        r.trigger !== 'any' ? h('div', { class: 'row col' }, h('label', { class: 'l' }, t('rule_kw')), h('textarea', { style: 'min-height:60px', oninput: (e) => { r.keywords = e.target.value.split('\n').map((x) => x.trim()).filter(Boolean); } }, (r.keywords || []).join('\n'))) : null,
        h('div', { class: 'row col' }, h('label', { class: 'l' }, t('rule_msg')), h('textarea', { maxlength: 1500, oninput: (e) => { r.message = e.target.value; } }, r.message || ''), h('div', { class: 'hint' }, t('rule_vars'))),
        sub(t('f.autoreply.embed'), sw(r.embed, (v) => { r.embed = v; })),
        sub(t('f.autoreply.reply'), sw(r.reply, (v) => { r.reply = v; })),
        sub(t('f.autoreply.cooldown'), h('input', { type: 'number', min: 0, max: 3600, value: r.cooldown, onchange: (e) => { r.cooldown = parseInt(e.target.value, 10) || 0; } })),
        sub(t('f.autoreply.deleteAfter'), h('input', { type: 'number', min: 0, max: 3600, value: r.deleteAfter, onchange: (e) => { r.deleteAfter = parseInt(e.target.value, 10) || 0; } })),
        h('div', { class: 'row col' }, h('label', { class: 'l' }, t('rule_only')), chips(chOptions('text'), r.channels = [...(r.channels || [])], (v) => { r.channels = v; }, '# ')),
        h('div', { class: 'row col' }, h('label', { class: 'l' }, t('rule_ignch')), chips(chOptions('text'), r.ignoreChannels = [...(r.ignoreChannels || [])], (v) => { r.ignoreChannels = v; }, '# ')),
        h('div', { class: 'row col' }, h('label', { class: 'l' }, t('rule_ignrole')), chips(st.data.roles, r.ignoreRoles = [...(r.ignoreRoles || [])], (v) => { r.ignoreRoles = v; }, '@')))),
      h('button', { class: 'btn', onclick: () => { if (list.length < 25) { list.push({ name: `${t('rule_name')} ${list.length + 1}`, enabled: true, trigger: 'contains', keywords: [], message: '', embed: false, reply: true, cooldown: 10, deleteAfter: 0, channels: [], ignoreChannels: [], ignoreRoles: [] }); draw(); } } }, t('rule_add')));
    draw();
    return h('div', { class: 'row col' }, l, box);
  }

  // ---------- محرر صورة الترحيب ----------
  function welcomeEditor(img) {
    let sel = 'avatar';
    const cv = h('canvas', { class: 'wcanvas' });
    const ctx = cv.getContext('2d');
    const bg = new Image(), av = new Image();
    let bgOk = false, avOk = false;
    const loadBg = () => { bgOk = false; bg.onload = () => { bgOk = true; draw(); }; bg.onerror = () => { bgOk = false; draw(); }; bg.src = `/api/guilds/${st.gid}/welcome/bg?t=${Date.now()}`; };
    av.onload = () => { avOk = true; draw(); };
    if (st.me.user.avatar) av.src = `https://cdn.discordapp.com/avatars/${st.me.user.id}/${st.me.user.avatar}.png?size=256`;
    const vars = (s) => s.replaceAll('{displayname}', st.me.user.name).replaceAll('{username}', st.me.user.username || st.me.user.name).replaceAll('{server}', st.data.guild.name).replaceAll('{count}', String(st.data.guild.members));

    const shapePath = (x, y, size, shape) => {
      const r = size / 2, l = x - r, tp = y - r; ctx.beginPath();
      if (shape === 'circle') ctx.arc(x, y, r, 0, Math.PI * 2);
      else if (shape === 'square') ctx.rect(l, tp, size, size);
      else { const c = size * 0.2; ctx.moveTo(l + c, tp); ctx.arcTo(l + size, tp, l + size, tp + size, c); ctx.arcTo(l + size, tp + size, l, tp + size, c); ctx.arcTo(l, tp + size, l, tp, c); ctx.arcTo(l, tp, l + size, tp, c); ctx.closePath(); }
    };
    const setFont = (L) => { ctx.font = `${L.size}px ${FONT_STACK[L.font]}`; ctx.textAlign = L.align; ctx.textBaseline = 'middle'; };
    const bounds = (key) => {
      if (key === 'avatar') { const a = img.avatar; return { l: a.x - a.size / 2, t: a.y - a.size / 2, w: a.size, h: a.size }; }
      const L = img[key]; setFont(L); const w = ctx.measureText(vars(L.text)).width, hh = L.size * 1.3;
      return { l: L.align === 'center' ? L.x - w / 2 : L.align === 'right' ? L.x - w : L.x, t: L.y - hh / 2, w, h: hh };
    };

    function draw() {
      if (cv.width !== img.w) cv.width = img.w; if (cv.height !== img.h) cv.height = img.h;
      ctx.clearRect(0, 0, img.w, img.h); ctx.fillStyle = img.bgColor; ctx.fillRect(0, 0, img.w, img.h);
      if (bgOk) { const k = Math.max(img.w / bg.width, img.h / bg.height), dw = bg.width * k, dh = bg.height * k; ctx.drawImage(bg, (img.w - dw) / 2, (img.h - dh) / 2, dw, dh); }
      if (img.overlay > 0) { ctx.fillStyle = `rgba(0,0,0,${img.overlay / 100})`; ctx.fillRect(0, 0, img.w, img.h); }
      const a = img.avatar;
      if (a.show) {
        ctx.save(); shapePath(a.x, a.y, a.size, a.shape);
        if (avOk) { ctx.clip(); ctx.drawImage(av, a.x - a.size / 2, a.y - a.size / 2, a.size, a.size); ctx.restore(); } else { ctx.fillStyle = '#2a2a2a'; ctx.fill(); ctx.restore(); }
        if (a.borderWidth > 0) { ctx.lineWidth = a.borderWidth; ctx.strokeStyle = a.borderColor; shapePath(a.x, a.y, a.size, a.shape); ctx.stroke(); }
      }
      for (const key of ['name', 'user', 'extra']) {
        const L = img[key]; if (!L.show || !L.text) continue;
        setFont(L); ctx.fillStyle = L.color;
        if (L.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2; } else { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }
        ctx.fillText(vars(L.text), L.x, L.y); ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      }
      const b = bounds(sel); ctx.save(); ctx.setLineDash([8, 6]); ctx.lineWidth = 2; ctx.strokeStyle = '#4ea1ff'; ctx.strokeRect(b.l - 4, b.t - 4, b.w + 8, b.h + 8); ctx.restore();
    }

    // سحب العناصر
    let drag = null;
    const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * (cv.width / r.width), y: (e.clientY - r.top) * (cv.height / r.height) }; };
    cv.addEventListener('pointerdown', (e) => {
      const p = pos(e);
      const hit = ['extra', 'user', 'name', 'avatar'].find((k) => (k === 'avatar' ? img.avatar.show : img[k].show) && (() => { const b = bounds(k); return p.x >= b.l && p.x <= b.l + b.w && p.y >= b.t && p.y <= b.t + b.h; })());
      if (!hit) return;
      sel = hit; const o = img[hit]; drag = { key: hit, dx: p.x - o.x, dy: p.y - o.y };
      cv.setPointerCapture(e.pointerId); renderControls(); draw();
    });
    cv.addEventListener('pointermove', (e) => { if (!drag) return; const p = pos(e), o = img[drag.key]; o.x = Math.round(p.x - drag.dx); o.y = Math.round(p.y - drag.dy); draw(); });
    const end = () => { if (drag) { drag = null; renderControls(); } };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

    // ازرار التحكم
    const ctl = h('div');
    const num = (key, min, max, obj) => h('input', { type: 'number', min, max, value: obj[key], oninput: (e) => { const v = parseInt(e.target.value, 10); if (!Number.isNaN(v)) { obj[key] = v; draw(); } } });
    const color = (key, obj) => h('input', { type: 'color', value: obj[key], oninput: (e) => { obj[key] = e.target.value; draw(); } });
    const selectOf = (key, opts, tp, obj) => h('select', { onchange: (e) => { obj[key] = e.target.value; draw(); } }, opts.map((o) => h('option', { value: o, selected: obj[key] === o }, t(tp + o))));

    function renderControls() {
      const o = img[sel], rows = [];
      rows.push(h('div', { class: 'chips', style: 'margin-bottom:8px' }, ['avatar', 'name', 'user', 'extra'].map((k) => h('span', { class: 'chip' + (k === sel ? ' on' : ''), onclick: () => { sel = k; renderControls(); draw(); } }, t('wl.' + k)))));
      rows.push(sub(t('wl.show'), sw(o.show, (v) => { o.show = v; draw(); })));
      if (sel === 'avatar') {
        rows.push(sub(t('wl.size'), num('size', 20, 500, o)), sub(t('wl.shape'), selectOf('shape', ['circle', 'rounded', 'square'], 'sh.', o)), sub(t('wl.border'), num('borderWidth', 0, 30, o)), sub(t('wl.bordercolor'), color('borderColor', o)));
      } else {
        rows.push(h('div', { class: 'row col' }, h('label', { class: 'l' }, t('wl.text')), h('input', { type: 'text', style: 'width:100%', maxlength: 120, value: o.text, oninput: (e) => { o.text = e.target.value; draw(); } }), h('div', { class: 'hint' }, t('wl.vars'))),
          sub(t('wl.size'), num('size', 8, 300, o)), sub(t('wl.color'), color('color', o)), sub(t('wl.font'), selectOf('font', ['cairo', 'tajawal', 'poppins'], 'ft.', o)),
          sub(t('wl.align'), selectOf('align', ['left', 'center', 'right'], 'al.', o)), sub(t('wl.shadow'), sw(o.shadow, (v) => { o.shadow = v; draw(); })));
      }
      rows.push(sub('X', num('x', -200, 2000, o)), sub('Y', num('y', -200, 1000, o)));
      ctl.replaceChildren(...rows);
    }

    const fileIn = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp', style: 'display:none', onchange: (e) => {
      const f = e.target.files[0]; if (!f) return;
      if (f.size > 6 * 1024 * 1024) return toast(t('wl.toobig'), 'err');
      const rd = new FileReader();
      rd.onload = async () => { try { await api(`/guilds/${st.gid}/welcome/bg`, 'POST', { data: rd.result }); toast(t('saved'), 'good'); loadBg(); } catch (err) { toast(t('error') + ': ' + err.message, 'err'); } };
      rd.readAsDataURL(f); e.target.value = '';
    } });

    const real = h('img', { class: 'wcanvas', style: 'display:none;margin-top:10px;cursor:default' });
    const canvasRows = h('div', {},
      sub(t('wl.w'), num('w', 400, 1600, img)), sub(t('wl.h'), num('h', 150, 800, img)),
      sub(t('wl.bgcolor'), color('bgColor', img)), sub(t('wl.overlay'), num('overlay', 0, 90, img)),
      h('div', { class: 'actions', style: 'margin-bottom:12px' }, fileIn,
        h('button', { class: 'btn', onclick: () => fileIn.click() }, t('wl.upload')),
        h('button', { class: 'btn danger', onclick: async () => { try { await api(`/guilds/${st.gid}/welcome/bg`, 'DELETE'); loadBg(); toast(t('saved'), 'good'); } catch { toast(t('error'), 'err'); } } }, t('wl.rmbg'))));

    const previewBtn = h('button', { class: 'btn', onclick: async () => {
      try {
        const r = await fetch(`/api/guilds/${st.gid}/welcome/preview`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'k7' }, body: JSON.stringify({ image: img }) });
        if (!r.ok) throw new Error('render'); real.src = URL.createObjectURL(await r.blob()); real.style.display = 'block';
      } catch { toast(t('error'), 'err'); } } }, t('wl.real'));

    document.fonts && Promise.all(['CairoLa', 'CairoAr', 'TajawalLa', 'TajawalAr', 'PoppinsLa'].map((n) => document.fonts.load(`700 20px ${n}`))).then(draw).catch(() => {});
    loadBg(); renderControls(); draw();
    return h('div', { class: 'sec' }, h('h3', {}, t('wl.title')), h('div', { class: 'hint', style: 'margin-bottom:10px' }, t('wl.drag')), cv, ctl, h('hr', { style: 'border:0;border-top:1px solid var(--line);margin:14px 0' }), canvasRows, h('div', { class: 'actions' }, previewBtn), real);
  }

  function field(mod, f, form) {
    const l = h('label', { class: 'l' }, label(mod, f), hint(mod, f));
    const set = (v) => { form[f.k] = v; };
    switch (f.t) {
      case 'bool': return h('div', { class: 'row' }, l, h('label', { class: 'sw' }, h('input', { type: 'checkbox', checked: !!form[f.k], onchange: (e) => set(e.target.checked) }), h('span')));
      case 'int': return h('div', { class: 'row' }, l, h('input', { type: 'number', min: f.min, max: f.max, value: form[f.k], onchange: (e) => set(parseInt(e.target.value, 10)) }));
      case 'select': return h('div', { class: 'row' }, l, h('select', { onchange: (e) => set(e.target.value) }, f.options.map((o) => h('option', { value: o, selected: form[f.k] === o }, t('o.' + o)))));
      case 'text': return h('div', { class: 'row col' }, l, h('textarea', { maxlength: f.max || 2000, oninput: (e) => set(e.target.value) }, form[f.k] || ''));
      case 'emoji': return h('div', { class: 'row' }, l, h('input', { type: 'text', value: form[f.k] || '', onchange: (e) => set(e.target.value.trim()) }));
      case 'userids': return h('div', { class: 'row col' }, l, h('textarea', { oninput: (e) => set(e.target.value.split(/[\s,]+/).filter(Boolean)) }, (form[f.k] || []).join('\n')));
      case 'channel': return h('div', { class: 'row' }, l, h('select', { onchange: (e) => set(e.target.value || null) }, h('option', { value: '' }, t('none')), chOptions(f.kind).map((c) => h('option', { value: c.id, selected: form[f.k] === c.id }, (c.type === 4 ? '' : '# ') + c.name))));
      case 'role': return h('div', { class: 'row' }, l, h('select', { onchange: (e) => set(e.target.value || null) }, h('option', { value: '' }, t('none')), st.data.roles.map((r) => h('option', { value: r.id, selected: form[f.k] === r.id }, r.name))));
      case 'channels': return h('div', { class: 'row col' }, l, chips(chOptions('text'), form[f.k] = [...(form[f.k] || [])], set, '# '));
      case 'roles': return h('div', { class: 'row col' }, l, chips(st.data.roles, form[f.k] = [...(form[f.k] || [])], set, '@'));
      case 'rules': return rulesEditor(f, form, l);
      case 'welcomeimage': return welcomeEditor(form[f.k] = form[f.k] || {});
      case 'categories': {
        const list = form[f.k] = (form[f.k] || []).map((c) => ({ ...c, emoji: c.emoji || '' }));
        const box = h('div'); 
        const draw = () => box.replaceChildren(...list.map((c, i) => h('div', { class: 'cat' },
          h('input', { type: 'text', placeholder: t('cat_label'), value: c.label || '', maxlength: 80, oninput: (e) => { c.label = e.target.value; } }),
          h('input', { type: 'text', placeholder: t('cat_desc'), value: c.description || '', maxlength: 90, oninput: (e) => { c.description = e.target.value; } }),
          h('input', { type: 'text', placeholder: t('cat_emoji'), value: c.emoji || '', oninput: (e) => { c.emoji = e.target.value.trim(); } }),
          h('button', { class: 'btn danger', onclick: () => { list.splice(i, 1); draw(); } }, '✕'))),
          h('button', { class: 'btn', onclick: () => { if (list.length < 25) { list.push({ label: '', description: '', emoji: '' }); draw(); } } }, t('cat_add')));
        draw();
        return h('div', { class: 'row col' }, l, box, h('div', { class: 'hint' }, t('cat_hint')));
      }
    }
  }

  async function saveModule(mod) {
    try { await api(`/guilds/${st.gid}/module/${mod}`, 'POST', st.form[mod]); toast(t('saved'), 'good'); await loadGuild(true); }
    catch (e) { toast(`${t('error')}: ${(e.data?.errors || [e.message]).join(', ')}`, 'err'); }
  }

  function moduleView(mod, extra) {
    if (!st.form[mod]) st.form[mod] = JSON.parse(JSON.stringify(st.data.values[mod]));
    const form = st.form[mod], fields = st.schema.fields[mod];
    const groups = [];
    for (const f of fields) { const g = f.k.includes('.') ? f.k.split('.')[0] : 'general'; let grp = groups.find((x) => x.g === g); if (!grp) groups.push(grp = { g, fs: [] }); grp.fs.push(f); }
    const secs = groups.map((g) => h('div', { class: 'sec' }, mod === 'protection' ? h('h3', {}, t('g.' + g.g)) : null, g.fs.map((f) => field(mod, f, form))));
    return h('div', {}, h('h2', {}, t('m.' + mod)), secs, h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: () => saveModule(mod) }, t('save'))), extra);
  }

  function panelBox(type) {
    const chSel = h('select', {}, chOptions('text').map((c) => h('option', { value: c.id }, '# ' + c.name)));
    const ti = h('input', { type: 'text', placeholder: t('panel_t') }), de = h('textarea', { placeholder: t('panel_d'), style: 'min-height:60px' });
    return h('div', { class: 'sec' }, h('h3', {}, t('panel_title')), h('div', { class: 'hint', style: 'margin-bottom:10px' }, t('panel_hint')),
      h('div', { class: 'row' }, h('label', { class: 'l' }, t('panel_channel')), chSel), h('div', { class: 'row' }, h('label', { class: 'l' }, t('panel_t')), ti), h('div', { class: 'row col' }, de),
      h('div', { class: 'actions' }, h('button', { class: 'btn', onclick: async () => {
        try { await api(`/guilds/${st.gid}/panel/${type}`, 'POST', { channel: chSel.value, title: ti.value, description: de.value }); toast(t('panel_ok'), 'good'); } catch (e) { toast(t('error') + ': ' + e.message, 'err'); } } }, t('panel_send'))));
  }

  function welcomeTest() {
    return h('div', { class: 'sec' }, h('div', { class: 'hint', style: 'margin-bottom:10px' }, t('wl.testhint')),
      h('button', { class: 'btn', onclick: async () => { try { await api(`/guilds/${st.gid}/welcome/test`, 'POST', {}); toast(t('wl.testok'), 'good'); } catch { toast(t('error'), 'err'); } } }, t('wl.test')));
  }

  function overview() {
    const v = st.data.values, on = (b) => h('span', { class: b ? 'on-t' : 'off-t' }, b ? t('on') : t('off'));
    const item = (name, b) => h('div', { class: 'stat' }, h('b', {}, on(b)), h('small', {}, name));
    return h('div', {}, h('h2', {}, t('m.overview')),
      h('div', { class: 'stats' }, h('div', { class: 'stat' }, h('b', {}, st.data.guild.members), h('small', {}, t('members')))),
      h('div', { class: 'stats' }, item(t('m.autoreply'), v.autoreply.enabled), item(t('m.welcome'), v.welcome.enabled), item('Anti-Nuke', v.protection['antinuke.enabled']), item('Anti-Raid', v.protection['antiraid.enabled']),
        item('Anti-Spam', v.protection['antispam.enabled']), item('Anti-Link', v.protection['antilink.enabled']), item('Anti-Bot', v.protection['antibot.enabled']), item(t('m.ticket'), !!v.ticket.logChannel), item(t('m.rating'), !!v.rating.channel), item(t('m.suggest'), !!v.suggest.channel)));
  }

  function textsView() {
    const form = st.form.texts || (st.form.texts = { ...st.data.texts });
    return h('div', {}, h('h2', {}, t('m.texts')), h('p', { class: 'hint' }, t('texts_desc')),
      Object.keys(st.data.textDefaults).map((cmd) => h('div', { class: 'sec' }, h('h3', {}, '/' + cmd), h('textarea', { placeholder: st.data.textDefaults[cmd], oninput: (e) => { form[cmd] = e.target.value; } }, form[cmd] || ''))),
      h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: async () => { try { await api(`/guilds/${st.gid}/texts`, 'POST', form); toast(t('saved'), 'good'); } catch (e) { toast(t('error'), 'err'); } } }, t('save'))));
  }

  function sendView() {
    const chSel = h('select', {}, chOptions('text').map((c) => h('option', { value: c.id }, '# ' + c.name)));
    const ta = h('textarea', {}), ti = h('input', { type: 'text', placeholder: t('send_title') }), em = h('input', { type: 'checkbox' });
    const mn = h('select', {}, h('option', { value: 'none' }, t('send_none')), h('option', { value: 'everyone' }, '@everyone'), h('option', { value: 'here' }, '@here'));
    return h('div', {}, h('h2', {}, t('m.send')), h('div', { class: 'sec' },
      h('div', { class: 'row' }, h('label', { class: 'l' }, t('panel_channel')), chSel), h('div', { class: 'row col' }, h('label', { class: 'l' }, t('send_content')), ta),
      h('div', { class: 'row' }, h('label', { class: 'l' }, t('send_embed')), h('label', { class: 'sw' }, em, h('span'))), h('div', { class: 'row' }, h('label', { class: 'l' }, t('send_title')), ti),
      h('div', { class: 'row' }, h('label', { class: 'l' }, t('send_mention')), mn),
      h('div', { class: 'actions' }, h('button', { class: 'btn primary', onclick: async () => { try { await api(`/guilds/${st.gid}/send`, 'POST', { channel: chSel.value, content: ta.value, embed: em.checked, title: ti.value, mention: mn.value }); toast(t('send_ok'), 'good'); } catch (e) { toast(t('error') + ': ' + e.message, 'err'); } } }, t('send_btn')))));
  }

  const TABS = ['overview', 'autoreply', 'welcome', 'protection', 'ticket', 'rating', 'suggest', 'logs', 'autorole', 'texts', 'send'];
  function dashView() {
    const g = st.data.guild;
    const body = st.tab === 'overview' ? overview() : st.tab === 'texts' ? textsView() : st.tab === 'send' ? sendView()
      : moduleView(st.tab, ['ticket', 'rating', 'suggest'].includes(st.tab) ? panelBox(st.tab) : st.tab === 'welcome' ? welcomeTest() : null);
    return h('div', { class: 'layout' },
      h('nav', { class: 'side' }, h('div', { class: 'gh' }, g.icon ? h('img', { src: g.icon }) : null, h('span', {}, g.name)),
        h('a', { onclick: () => { location.hash = ''; } }, '← ' + t('back')),
        TABS.map((x) => h('a', { class: x === st.tab ? 'on' : '', onclick: () => { location.hash = `#${st.gid}/${x}`; } }, t('m.' + x)))),
      h('main', {}, body));
  }

  // ---------- data / routing ----------
  async function loadGuild(refresh) {
    st.data = await api(`/guilds/${st.gid}`);
    if (refresh) st.form = {};
    render();
  }

  function render() {
    $app.replaceChildren(header());
    if (!st.me) return $app.append(loginView());
    if (!st.gid) return $app.append(serversView());
    if (!st.data || st.data.guild.id !== st.gid) return $app.append(h('div', { class: 'center' }, t('loading')));
    $app.append(dashView());
  }

  async function route() {
    const [gid, tab] = location.hash.slice(1).split('/');
    if (!st.me) return render();
    if (!gid) { st.gid = null; st.data = null; try { st.guilds = await api('/guilds'); } catch {} return render(); }
    if (st.gid !== gid) { st.gid = gid; st.data = null; st.form = {}; render(); try { await loadGuild(); } catch (e) { toast(t('error') + ': ' + e.message, 'err'); location.hash = ''; return; } }
    st.tab = TABS.includes(tab) ? tab : 'overview';
    render();
  }

  async function init() {
    document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    try { st.me = await api('/me'); st.schema = await api('/schema'); } catch {}
    window.addEventListener('hashchange', route);
    await route(); render();
  }
  init();
})();
