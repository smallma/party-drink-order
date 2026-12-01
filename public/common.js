export async function api(path, body) {
  const r = await fetch('/api/' + path, body
    ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
    : { cache: 'no-store' });
  const data = await r.json().catch(() => ({ error: '連線有問題，再試一次' }));
  if (!r.ok) throw Object.assign(new Error(data.error || '出錯了'), { status: r.status });
  return data;
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);

export const slug = location.pathname.split('/')[2];

export const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

let toastTimer;
export function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) {
    el = Object.assign(document.createElement('div'), { id: 'toast', role: 'status' });
    document.body.append(el);
  }
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 3500);
}

// iOS 要在使用者點擊時建立 AudioContext 才能出聲
let ctx;
export function unlockAudio() {
  try { ctx ||= new AudioContext(); ctx.resume(); } catch {}
}
export function beep(times = 2) {
  if (!ctx) return;
  for (let i = 0; i < times; i++) {
    const t = ctx.currentTime + i * 0.28;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(ctx.destination);
    o.start(t); o.stop(t + 0.24);
  }
}

// 依杯型和酒色畫的插圖，還沒有照片時用
const GLASS = {
  tall: (c, s) => `<path d="M10.6 30 L45.4 30 L44 77 Q44 80 41 80 L15 80 Q12 80 12 77 Z" fill="${c}"/><path d="M9 6 L47 6 L44 77 Q44 80 41 80 L15 80 Q12 80 12 77 Z" fill="none" stroke="${s}" stroke-width="2"/>`,
  rocks: (c, s) => `<path d="M7.6 46 L48.4 46 L47 77 Q47 80 44 80 L12 80 Q9 80 9 77 Z" fill="${c}"/><circle cx="28" cy="58" r="11" fill="#e9dccb" opacity=".5"/><path d="M6 34 L50 34 L47 77 Q47 80 44 80 L12 80 Q9 80 9 77 Z" fill="none" stroke="${s}" stroke-width="2"/>`,
  stem: (c, s) => `<path d="M13.4 20 L42.6 20 Q42 34 28 41 Q14 34 13.4 20 Z" fill="${c}"/><path d="M12 8 L44 8 Q46 35 28 44 Q10 35 12 8 Z" fill="none" stroke="${s}" stroke-width="2"/><path d="M28 44 L28 77 M18 79 L38 79" stroke="${s}" stroke-width="2" fill="none"/>`,
};
export const glassSvg = (r, stroke = '#ffd0e6') =>
  `<svg width="52" height="84" viewBox="0 0 56 84" aria-hidden="true">${(GLASS[r.glass] || GLASS.tall)(esc(r.color), stroke)}</svg>`;

export const OPTION_LABEL = {
  strength: { light: '酒感輕', strong: '酒感重' },
  sweet: { less: '少甜', more: '多甜' },
  ice: { none: '去冰', less: '少冰' },
  fill: { less: '補滿少', more: '補滿多' },
};
export function optionTags(o) {
  const tags = Object.entries(OPTION_LABEL).map(([k, m]) => m[o[k]]).filter(Boolean);
  if (o.shot) tags.push('+Shot');
  if (o.extraLabel) tags.push(o.extraLabel);
  return tags;
}
