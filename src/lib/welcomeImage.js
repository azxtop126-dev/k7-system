const path = require('path');
const fs = require('fs');
const { createCanvas, GlobalFonts, loadImage } = require('@napi-rs/canvas');
const { normalizeImage } = require('../web/schema');

const FD = path.join(__dirname, '..', 'web', 'public', 'fonts');
for (const [file, name] of [['cairo-arabic-700-normal.woff', 'CairoAr'], ['cairo-latin-700-normal.woff', 'CairoLa'], ['tajawal-arabic-700-normal.woff', 'TajawalAr'],
  ['tajawal-latin-700-normal.woff', 'TajawalLa'], ['poppins-latin-700-normal.woff', 'PoppinsLa']]) GlobalFonts.registerFromPath(path.join(FD, file), name);

// نفس القائمة موجودة في الواجهة (app.js)
const STACK = { cairo: 'CairoLa, CairoAr', tajawal: 'TajawalLa, TajawalAr', poppins: 'PoppinsLa, CairoAr' };
const BG_DIR = path.join(__dirname, '..', '..', 'data', 'welcome');
const bgPath = (gid) => path.join(BG_DIR, `${gid}.jpg`);

const fillVars = (s, v) => s.replaceAll('{displayname}', v.displayName).replaceAll('{username}', v.username).replaceAll('{server}', v.server).replaceAll('{count}', String(v.count));

function shapePath(ctx, shape, x, y, size) {
  const r = size / 2, l = x - r, t = y - r;
  ctx.beginPath();
  if (shape === 'circle') ctx.arc(x, y, r, 0, Math.PI * 2);
  else if (shape === 'square') ctx.rect(l, t, size, size);
  else { const c = size * 0.2; ctx.moveTo(l + c, t); ctx.arcTo(l + size, t, l + size, t + size, c); ctx.arcTo(l + size, t + size, l, t + size, c); ctx.arcTo(l, t + size, l, t, c); ctx.arcTo(l, t, l + size, t, c); ctx.closePath(); }
}

async function fetchImage(url) {
  const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 8000);
  try { const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error('avatar'); return await loadImage(Buffer.from(await r.arrayBuffer())); }
  finally { clearTimeout(to); }
}

// cfgRaw: اعدادات الصورة، info: {guildId, avatarUrl, displayName, username, server, count}
async function render(cfgRaw, info) {
  const cfg = normalizeImage(cfgRaw);
  const c = createCanvas(cfg.w, cfg.h), ctx = c.getContext('2d');
  ctx.fillStyle = cfg.bgColor; ctx.fillRect(0, 0, cfg.w, cfg.h);

  if (info.guildId && fs.existsSync(bgPath(info.guildId))) {
    try {
      const bg = await loadImage(fs.readFileSync(bgPath(info.guildId)));
      const k = Math.max(cfg.w / bg.width, cfg.h / bg.height), dw = bg.width * k, dh = bg.height * k;
      ctx.drawImage(bg, (cfg.w - dw) / 2, (cfg.h - dh) / 2, dw, dh);
    } catch {}
  }
  if (cfg.overlay > 0) { ctx.fillStyle = `rgba(0,0,0,${cfg.overlay / 100})`; ctx.fillRect(0, 0, cfg.w, cfg.h); }

  const a = cfg.avatar;
  if (a.show) {
    try {
      const img = await fetchImage(info.avatarUrl);
      ctx.save(); shapePath(ctx, a.shape, a.x, a.y, a.size); ctx.clip();
      ctx.drawImage(img, a.x - a.size / 2, a.y - a.size / 2, a.size, a.size); ctx.restore();
    } catch { ctx.fillStyle = '#2a2a2a'; shapePath(ctx, a.shape, a.x, a.y, a.size); ctx.fill(); }
    if (a.borderWidth > 0) { ctx.lineWidth = a.borderWidth; ctx.strokeStyle = a.borderColor; shapePath(ctx, a.shape, a.x, a.y, a.size - a.borderWidth / 2 * 0); ctx.stroke(); }
  }

  for (const key of ['name', 'user', 'extra']) {
    const L = cfg[key]; if (!L.show || !L.text) continue;
    ctx.font = `${L.size}px ${STACK[L.font]}`; ctx.fillStyle = L.color; ctx.textAlign = L.align; ctx.textBaseline = 'middle';
    if (L.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 2; } else { ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; }
    ctx.fillText(fillVars(L.text, info), L.x, L.y);
  }
  return c.toBuffer('image/png');
}

// رفع خلفية: يتأكد انها صورة حقيقية ويعيد ترميزها JPEG (يمسح اي بيانات مخفية)
async function saveBackground(gid, buf) {
  const sig = buf.subarray(0, 12);
  const okType = (sig[0] === 0x89 && sig[1] === 0x50 && sig[2] === 0x4e && sig[3] === 0x47) || (sig[0] === 0xff && sig[1] === 0xd8 && sig[2] === 0xff) || (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP');
  if (!okType) throw new Error('type');
  const img = await loadImage(buf);
  if (img.width < 50 || img.height < 50 || img.width * img.height > 40e6) throw new Error('size');
  const k = Math.min(1, 1920 / img.width), w = Math.round(img.width * k), h = Math.round(img.height * k);
  const c = createCanvas(w, h), ctx = c.getContext('2d'); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h);
  fs.mkdirSync(BG_DIR, { recursive: true });
  fs.writeFileSync(bgPath(gid), c.toBuffer('image/jpeg', 90));
}
const deleteBackground = (gid) => { try { fs.unlinkSync(bgPath(gid)); } catch {} };

module.exports = { render, saveBackground, deleteBackground, bgPath, STACK };
