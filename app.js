// Minhas Metas — versão web (iPhone). Mesmos dados e cálculos do app Android.
'use strict';

// ======================================================= utilidades
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pad2 = (n) => String(n).padStart(2, '0');
// Cores guardadas como inteiro ARGB (igual ao Android) — conversões
const toCss = (c) => '#' + ((c >>> 0) & 0xFFFFFF).toString(16).padStart(6, '0').toUpperCase();
const fromCss = (h) => (0xFF000000 | parseInt(h.replace('#', ''), 16)) | 0;
const lum = (c) => { const r = (c >>> 16) & 255, g = (c >>> 8) & 255, b = c & 255; return (r * 299 + g * 587 + b * 114) / 1000; };
const contrastOn = (c) => (lum(c) > 150 ? '#1C1C1C' : '#FFFFFF');

// ======================================================= datas (mês = {y, m} com m 1..12)
const ymKey = (ym) => `${ym.y}-${pad2(ym.m)}`;
const parseYm = (k) => { const [y, m] = k.split('-').map(Number); return { y, m }; };
const ymCmp = (a, b) => (a.y - b.y) || (a.m - b.m);
const addMonths = (ym, n) => { const t = ym.y * 12 + (ym.m - 1) + n; return { y: Math.floor(t / 12), m: (t % 12) + 1 }; };
const daysIn = (ym) => new Date(ym.y, ym.m, 0).getDate();
const dow = (ym, d) => new Date(ym.y, ym.m - 1, d).getDay(); // 0 = domingo
const nowYm = () => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() + 1 }; };
const today = () => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }; };
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const monthName = (ym) => `${MESES[ym.m - 1]} ${ym.y}`;
const dayLabel = (ym, d) => `${DIAS[dow(ym, d)]} ${pad2(d)}/${pad2(ym.m)}`;

// ======================================================= formatação
const fMoney = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const fNum = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const fPct = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const TYPES = { MOEDA: 'Valor (R$)', NUMERO: 'Quantidade', PERCENTUAL: 'Percentual (%)' };
const fmtVal = (v, t) => t === 'MOEDA' ? fMoney.format(v) : t === 'PERCENTUAL' ? fNum.format(v) + '%' : fNum.format(v);
const fmtIn = (v) => v == null ? '' : fNum.format(v);
const fmtPct = (v) => fPct.format(v) + '%';

function parseNumber(s) {
  let t = String(s ?? '').replace(/R\$/g, '').replace(/%/g, '').replace(/\s/g, '').trim();
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t);
  return isFinite(n) ? n : null;
}

// ======================================================= cálculos (iguais ao Calc.kt)
const Calc = {
  suggestedWorkDays(ym) { const r = []; for (let d = 1; d <= daysIn(ym); d++) { const w = dow(ym, d); if (w !== 0 && w !== 6) r.push(d); } return r; },
  bandFor(pct, bands) { const s = [...bands].sort((a, b) => a.min - b.min); let r = s[0]; for (const b of s) if (pct >= b.min) r = b; return r; },
  compute(ym, workDays, daysBefore, goal, actualsByDay, t) {
    const w = [...new Set(workDays)].sort((a, b) => a - b); const n = w.length;
    const x = Math.min(Math.max(daysBefore, 0), Math.max(0, n - 1));
    const goalDays = n - x; const targetDay = goalDays > 0 ? w[goalDays - 1] : null;
    const done = Object.values(actualsByDay).reduce((a, b) => a + b, 0);
    const missing = goal - done; const pct = goal > 0 ? done / goal * 100 : 0;
    const cur = { y: t.y, m: t.m }; const c = ymCmp(ym, cur);
    const startDay = c < 0 ? Infinity : c > 0 ? 1 : (actualsByDay[t.d] != null ? t.d + 1 : t.d);
    const remaining = targetDay == null ? 0 : w.filter((d) => d >= startDay && d <= targetDay).length;
    const dailyNeeded = missing <= 0 ? 0 : remaining > 0 ? missing / remaining : null;
    const dailyOriginal = goalDays > 0 ? goal / goalDays : 0;
    const elapsed = c < 0 ? n : c > 0 ? 0 : w.filter((d) => d < startDay).length;
    const avg = elapsed > 0 ? done / elapsed : 0;
    const projection = elapsed > 0 ? done + avg * (n - elapsed) : 0;
    return { goal, done, pct, missing, totalWorkDays: n, goalDays, targetDay, remainingDays: remaining, dailyNeeded, dailyOriginal, dailyAverage: avg, projection };
  },
  dailyTargetOn(ym, workDays, daysBefore, goal, actualsByDay, day) {
    if (goal <= 0) return null;
    const before = {}; for (const [d, v] of Object.entries(actualsByDay)) if (+d < day) before[d] = v;
    const t = { y: ym.y, m: ym.m, d: day };
    const r = this.compute(ym, workDays, daysBefore, goal, before, t);
    if (r.dailyNeeded != null) return r.dailyNeeded;
    return this.compute(ym, workDays, 0, goal, before, t).dailyNeeded;
  },
};

// ======================================================= dados (mesmo JSON do Android)
const PRESETS = [
  ['Verde', [0xFF1B5E20, 0xFFF1F5F1, 0xFFFFFFFF, 0xFF1C1C1C, 0xFF666666]],
  ['Azul', [0xFF0D47A1, 0xFFF0F4FA, 0xFFFFFFFF, 0xFF1C1C1C, 0xFF5F6B7A]],
  ['Roxo', [0xFF5E35B1, 0xFFF5F2FB, 0xFFFFFFFF, 0xFF1C1C1C, 0xFF6B6577]],
  ['Laranja', [0xFFE65100, 0xFFFFF6EF, 0xFFFFFFFF, 0xFF1C1C1C, 0xFF6F625A]],
  ['Escuro', [0xFF26A69A, 0xFF121212, 0xFF1F1F1F, 0xFFEDEDED, 0xFFA0A0A0]],
].map(([n, a]) => [n, { primary: a[0] | 0, background: a[1] | 0, card: a[2] | 0, text: a[3] | 0, textSecondary: a[4] | 0 }]);
// Tema único do app (Grafite + Ciano), igual para todas as empresas
const THEME_LIGHT = { primary: 0xFF0891B2 | 0, background: 0xFFF2F4F7 | 0, card: 0xFFFFFFFF | 0, text: 0xFF151A21 | 0, textSecondary: 0xFF5B6573 | 0 };
const TEMA_KEY = 'minhas-metas-tema';
let LIGHT = (() => { try { return localStorage.getItem(TEMA_KEY) === 'claro'; } catch (e) { return false; } })();
const THEME = { primary: 0xFF22D3EE | 0, background: 0xFF0E1116 | 0, card: 0xFF171B22 | 0, text: 0xFFE8EDF3 | 0, textSecondary: 0xFF8B95A3 | 0 };
// Fontes que o administrador pode escolher (Google Fonts)
const FONT_INFO = {
  'Inter': ['Moderna (padrão)', 'wght@400;500;600;700;800'],
  'Space Grotesk': ['Tech moderna', 'wght@400;500;600;700'],
  'Orbitron': ['Futurista', 'wght@400;500;600;700;800'],
  'Exo 2': ['Esportiva', 'wght@400;500;600;700;800'],
  'Rajdhani': ['Painel digital', 'wght@400;500;600;700'],
  'Lexend': ['Limpa e larga', 'wght@400;500;600;700;800'],
  'Comfortaa': ['Arredondada', 'wght@400;500;600;700'],
  'Oswald': ['Condensada', 'wght@400;500;600;700'],
};
const FONTS = Object.keys(FONT_INFO);
const fontLoaded = new Set(['Inter']);
function loadFont(f) {
  if (!FONTS.includes(f) || fontLoaded.has(f)) return; fontLoaded.add(f);
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?family=${f.replace(/ /g, '+')}:${FONT_INFO[f][1]}&display=swap`; document.head.appendChild(l);
}
const defaultBands = () => [{ min: 0, color: 0xFFD32F2F | 0 }, { min: 70, color: 0xFFF9A825 | 0 }, { min: 90, color: 0xFF7CB342 | 0 }, { min: 100, color: 0xFF2E7D32 | 0 }];
const SORTS = [['CADASTRO', 'Ordem de cadastro'], ['PCT_DESC', '% da meta: maior → menor'], ['PCT_ASC', '% da meta: menor → maior'], ['REAL_DESC', 'Realizado: maior → menor'], ['REAL_ASC', 'Realizado: menor → maior'], ['FALTA_DESC', 'Falta: maior → menor'], ['FALTA_ASC', 'Falta: menor → maior'], ['NOME', 'Nome (A → Z)']];
const HIST_ORDERS = ['Mais recente primeiro', 'Mais antigo primeiro', '% médio: maior → menor', '% médio: menor → maior'];
const KEY = 'minhas-metas-dados';
const newId = () => 'i' + Date.now().toString(36) + Math.floor(Math.random() * 1000);

let S; // estado
function freshState() {
  return { version: 1, indicators: [{ id: newId(), name: 'Vendas (R$)', type: 'MOEDA' }, { id: newId() + 'b', name: 'Quantidade de vendas', type: 'NUMERO' }],
    months: {}, bands: defaultBands(), palette: { ...PRESETS[0][1] }, sortMode: 'CADASTRO', historyOrder: 0, defaultDaysBefore: 3, fontScale: 1, icons: {}, companyName: '', companyLogo: null, companyColor: 0, companySize: 16, collapsed: [], cardOrder: {} };
}
function normalize(o) {
  const s = freshState();
  s.indicators = (o.indicators || []).map((i) => ({ id: String(i.id), name: String(i.name), type: TYPES[i.type] ? i.type : 'NUMERO', ...(i.inverse ? { inverse: true } : {}), ...(i.allOrNothing ? { allOrNothing: true } : {}), ...(i.avg ? { avg: true } : {}), ...(i.gate ? { gate: true } : {}), 
    levels: (i.levels || []).map((l) => ({ pct: Number(l.pct) || 0, value: Number(l.value) || 0, unit: Comm.unitOf(l.unit, i) })).sort((a, b) => a.pct - b.pct) }));
  s.months = {};
  for (const [k, m] of Object.entries(o.months || {})) {
    const actuals = {};
    for (const [d, dm] of Object.entries(m.actuals || {})) if (dm && Object.keys(dm).length) actuals[d] = { ...dm };
    s.months[k] = { workDays: (m.workDays || []).map(Number), daysBefore: m.daysBefore ?? 3, goals: { ...(m.goals || {}) }, actuals };
  }
  s.bands = (o.bands || []).length ? o.bands.map((b) => ({ min: Number(b.min), color: b.color | 0 })) : defaultBands();
  if (o.palette) s.palette = { ...o.palette };
  s.sortMode = SORTS.some((x) => x[0] === o.sortMode) ? o.sortMode : 'CADASTRO';
  s.historyOrder = o.historyOrder ?? 0;
  s.defaultDaysBefore = o.defaultDaysBefore ?? 3;
  s.fontScale = o.fontScale ?? 1;
  s.collapsed = Array.isArray(o.collapsed) ? o.collapsed : [];
  s.dashHidden = Array.isArray(o.dashHidden) ? o.dashHidden.map(String) : [];
  s.companyName = o.companyName || '';
  s.companyLogo = o.companyLogo || null;
  s.companyBanner = o.companyBanner || null;
  s.fontFamily = FONTS.includes(o.fontFamily) ? o.fontFamily : 'Inter';
  s.logoPos = ['left', 'center', 'right'].includes(o.logoPos) ? o.logoPos : 'center';
  s.logoSize = Math.min(180, Math.max(48, Number(o.logoSize) || 96));
  s.navStyle = ['1', '2', '3', '4'].includes(String(o.navStyle)) ? String(o.navStyle) : '4';
  s.pulse = Math.min(10, Math.max(0, o.pulse == null ? 6 : Math.round(Number(o.pulse)) || 0));
  s.companyColor = (o.companyColor | 0) || 0;
  s.cardOrder = (o.cardOrder && typeof o.cardOrder === 'object') ? JSON.parse(JSON.stringify(o.cardOrder)) : {};
  s.companySize = Number(o.companySize) || 16;
  s.icons = { ...(o.icons || {}) }; // id -> base64 (sem prefixo data:)
  return s;
}
function load() {
  try { const t = localStorage.getItem(KEY); S = t ? normalize(JSON.parse(t)) : freshState(); }
  catch (e) { S = freshState(); }
}
function save() {
  if (EDIT) { saveCompanySoon(); return; }
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('Sem espaço para salvar. Remova algum ícone.'); }
  if (Cloud.loggedIn()) { Cloud.set({ dirty: true }); clearTimeout(pushT); pushT = setTimeout(pushNow, 3000); }
}
function month(ym) {
  const k = ymKey(ym);
  if (!S.months[k]) S.months[k] = { workDays: Calc.suggestedWorkDays(ym), daysBefore: S.defaultDaysBefore, goals: {}, actuals: {} };
  return S.months[k];
}
const actualsFor = (m, id) => { const r = {}; for (const [d, dm] of Object.entries(m.actuals)) if (dm[id] != null) r[d] = dm[id]; return r; };
const hasAnyData = (m) => Object.values(m.goals).some((v) => v !== 0) || Object.values(m.actuals).some((x) => Object.keys(x).length);

// ======================================================= estado de tela
let ym = nowYm();
let tab = 0;
let showAllDays = false;
const TABS = [['▦', 'Painel'], ['✎', 'Lançar venda'], ['◎', 'Metas'], ['☰', 'Histórico'], ['⚙', 'Config'], ['🏢', 'Empresa'], ['💰', 'Comissão']];
// Ícones do menu de baixo (4 estilos escolhidos no Painel Master → Config)
const NAV_KEYS = ['painel', 'lancar', 'metas', 'historico', 'config', 'empresa', 'comissao'];
const NAV_L = {
  painel: '<rect x="3" y="12" width="4" height="9" rx="1"/><rect x="10" y="7" width="4" height="14" rx="1"/><rect x="17" y="3" width="4" height="18" rx="1"/>',
  lancar: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  metas: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  historico: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/><path d="M12 7v5l3 2"/>',
  config: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  empresa: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 21v-4h6v4M8 7h2M14 7h2M8 11h2M14 11h2"/>',
  comissao: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.6-1-1.7-1.5-3-1.5-1.7 0-3 .9-3 2.2 0 3.1 6 1.6 6 4.6 0 1.3-1.3 2.2-3 2.2-1.4 0-2.6-.6-3.2-1.6M12 6v2M12 16v2"/>',
  dash: '<path d="M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/><path d="M12 3v12M7 8l5-5 5 5"/>',
};
const NAV_E = { painel: '📊', lancar: '✍️', metas: '🎯', historico: '🗓️', config: '⚙️', empresa: '🏢', comissao: '💰', dash: '📤' };
const NAV_C = { painel: '#22D3EE,#0EA5E9', lancar: '#34D399,#059669', metas: '#F87171,#DC2626', historico: '#A78BFA,#7C3AED', config: '#94A3B8,#475569', empresa: '#60A5FA,#2563EB', comissao: '#FBBF24,#D97706', dash: '#F472B6,#DB2777' };
const NAV_STYLES = [['1', 'Linha fina'], ['2', 'Preenchido'], ['3', 'Emoji colorido'], ['4', 'Quadrados coloridos']];
function navIcon(key) {
  const st = String(S.navStyle || '4'), svg = `<svg viewBox="0 0 24 24">${NAV_L[key]}</svg>`;
  if (st === '3') return `<span class="i ne">${NAV_E[key]}</span>`;
  if (st === '4') return `<span class="i nsq" style="background:linear-gradient(135deg,${NAV_C[key]})">${svg}</span>`;
  return `<span class="i nsv">${svg}</span>`;
}
const visibleTabs = () => (EDIT ? [5, 2, 4] : LOCKED() ? (isMaster() ? [0, 1, 6, 3, 4] : [0, 1, 6, 3]) : [0, 1, 2, 3, 4]);
// "Quanto menor, melhor" (ex.: inadimplência): % = meta ÷ realizado; falta = quanto passou do limite
const invertResult = (r) => ({ ...r, pct: r.goal <= 0 ? 0 : r.done > 0 ? Math.min(r.goal / r.done * 100, 999) : 999, missing: Math.max(r.done - r.goal, 0), dailyNeeded: null, dailyOriginal: null, projection: null });
// Tudo ou nada: bateu a meta = 100%, não bateu = 0% (com "quanto menor, melhor": até a meta = 100%, acima = 0%)
const allOrNothing = (ind, r) => { if (r.goal <= 0) return r; const ok = ind.inverse ? r.done <= r.goal : r.done >= r.goal; return { ...r, pct: ok ? 100 : 0 }; };
// Média do mês (ex.: itens por cliente): realizado = média dos dias lançados; meta dia = a própria meta
const avgResult = (r, acts) => { const vs = Object.values(acts); const done = vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : 0; const missing = r.goal - done;
  return { ...r, done, pct: r.goal > 0 ? done / r.goal * 100 : 0, missing, dailyNeeded: missing <= 0 ? 0 : r.goal, dailyOriginal: r.goal, dailyAverage: done, projection: done }; };
const dayTarget = (ind, m, d, mym = ym) => { const g = m.goals[ind.id] ?? 0; if (ind.inverse || g <= 0) return null; if (ind.avg) return g; return Calc.dailyTargetOn(mym, m.workDays, m.daysBefore, g, actualsFor(m, ind.id), d); };
const result = (ind, m, mym = ym) => { const acts = actualsFor(m, ind.id); let r = Calc.compute(mym, m.workDays, m.daysBefore, m.goals[ind.id] ?? 0, acts, today()); if (ind.avg) r = avgResult(r, acts); if (ind.inverse) r = invertResult(r); return ind.allOrNothing ? allOrNothing(ind, r) : r; };
const bandColor = (pct) => toCss(Calc.bandFor(pct, S.bands)?.color ?? S.palette.primary);
const iconSrc = (id) => S.icons[id] ? (S.icons[id].startsWith('data:') ? S.icons[id] : 'data:image/png;base64,' + S.icons[id]) : null;
function iconHtml(ind, cls, placeholder) {
  const src = iconSrc(ind.id);
  if (src) return `<img class="ico ${cls}" src="${src}" alt="">`;
  if (placeholder) return `<div class="ico ${cls} ph">${esc(ind.name.trim().slice(0, 1).toUpperCase())}</div>`;
  return '';
}
// Selo de % com cara de lâmpada acesa (3D, com brilho em volta)
const lamp = (txt, bg) => `<span class="pill lamp" style="--lc:${bg};color:${contrastOn(fromCss(bg))}">${esc(txt)}</span>`;
const pill = (txt, bg) => `<span class="pill" style="background:${bg};color:${contrastOn(fromCss(bg))}">${esc(txt)}</span>`;
const bar = (pct, color, cls = '') => `<div class="bar ${cls}"><div style="width:${Math.min(Math.max(pct, 0), 100)}%;background:${color}"></div></div>`;
const row = (l, v, opts = {}) => `<div class="row"><span class="l">${esc(l)}</span><span class="v ${opts.b ? 'b' : ''}" style="${opts.c ? 'color:' + opts.c : ''}">${esc(v)}</span></div>`;

function sorted(list, mode) {
  const a = [...list];
  const by = { PCT_DESC: (x, y) => y[1].pct - x[1].pct, PCT_ASC: (x, y) => x[1].pct - y[1].pct, REAL_DESC: (x, y) => y[1].done - x[1].done, REAL_ASC: (x, y) => x[1].done - y[1].done,
    FALTA_DESC: (x, y) => y[1].missing - x[1].missing, FALTA_ASC: (x, y) => x[1].missing - y[1].missing, NOME: (x, y) => x[0].name.toLowerCase().localeCompare(y[0].name.toLowerCase(), 'pt-BR') }[mode];
  return by ? a.sort(by) : a;
}

// ======================================================= tema e esqueleto
// Intensidade do pulso do mês (0 = desligado, 10 = forte)
const PULSE_NAMES = ['Desligado', 'Bem fraco', 'Fraco', 'Fraco', 'Médio', 'Médio', 'Normal', 'Forte', 'Forte', 'Muito forte', 'Máximo'];
function applyPulse(n) {
  const r = document.documentElement.style, k = n / 6;
  r.setProperty('--pls', (1 + 0.13 * k).toFixed(3)); r.setProperty('--plg', Math.min(1, 0.6 * k).toFixed(2));
  r.setProperty('--plb', Math.round(28 * k) + 'px'); r.setProperty('--pld', (1.4 + (10 - n) * 0.08).toFixed(2) + 's');
  document.body.classList.toggle('nopulse', n === 0);
}
function applyTheme() {
  applyPulse(S.pulse ?? 6);
  S.palette = { ...(LIGHT ? THEME_LIGHT : THEME) }; S.companyColor = 0;
  document.body.classList.toggle('light', LIGHT);
  const p = S.palette, r = document.documentElement.style;
  r.setProperty('--primary', toCss(p.primary)); r.setProperty('--on-primary', contrastOn(p.primary));
  r.setProperty('--bg', toCss(p.background)); r.setProperty('--card', toCss(p.card));
  r.setProperty('--text', toCss(p.text)); r.setProperty('--text2', toCss(p.textSecondary));
  const dark = lum(p.background) < 128;
  r.setProperty('--line', dark ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.08)');
  r.setProperty('--track', dark ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.1)');
  r.setProperty('--fs', S.fontScale);
  loadFont(S.fontFamily); r.setProperty('--font', `'${S.fontFamily}'`);
  document.querySelector('meta[name=theme-color]').content = LIGHT ? '#FFFFFF' : '#11161D';
}

const NAVKEY = 'minhas-metas-tela';
function saveNav() { try { sessionStorage.setItem(NAVKEY, JSON.stringify({ tab, ym: ymKey(ym), cid: EDIT?.cid || null, sc: $('#main')?.scrollTop || 0 })); } catch (e) {} }
function readNav() { try { return JSON.parse(sessionStorage.getItem(NAVKEY) || 'null'); } catch (e) { return null; } }
function render() {
  if (!visibleTabs().includes(tab)) tab = visibleTabs()[0];
  applyTheme();
  const isNow = ymCmp(ym, nowYm()) === 0;
  const logo = '';
  const lh = tab === 0 ? S.logoSize : Math.round(S.logoSize / 2);
  const bigLogo = S.companyLogo ? `<div class="biglogo pos-${S.logoPos}" style="--lh:${lh}px"><img src="data:image/png;base64,${S.companyLogo}" alt=""></div>` : '';
  $('#hdr').style.backgroundImage = S.companyBanner ? `${LIGHT ? 'linear-gradient(rgba(255,255,255,.35),rgba(255,255,255,.9))' : 'linear-gradient(rgba(14,17,22,.25),rgba(14,17,22,.88))'},url(data:image/jpeg;base64,${S.companyBanner})` : '';
  const title = S.companyName.trim() || 'Minhas Metas';
  $('#hdr').innerHTML = bigLogo + `<div class="toprow">${logo}<div style="flex:1;min-width:0"><div class="t" style="font-weight:700;font-size:calc(${S.companySize}px*var(--fs));line-height:1.2;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;${S.companyColor ? 'color:' + toCss(S.companyColor) : ''}">${esc(title)}</div>${Cloud.loggedIn() ? `<div style="font-size:calc(12px*var(--fs));opacity:.9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">👤 ${esc(Cloud.get().name || Cloud.get().email)}</div>` : ''}</div><button class="fbtn" data-a="theme" title="Tela clara ou escura" aria-label="Tela clara ou escura">${LIGHT ? '🌙' : '☀️'}</button><button class="fbtn" data-a="font" data-v="-1">A−</button><button class="fbtn" data-a="font" data-v="1">A+</button>${Cloud.loggedIn() && !EDIT ? '<button class="fbtn" data-a="syncnow" title="Sincronizar" aria-label="Sincronizar">⟳</button>' : ''}${Cloud.loggedIn() && !EDIT ? '<button class="fbtn" data-a="logout" style="background:var(--primary);color:#04121A;border-color:var(--primary)">Sair</button>' : ''}</div>` +
    (tab !== 4 ? `<div class="month"><button data-a="prev" aria-label="Mês anterior">‹</button><div class="name" data-a="now"><span data-a="now">${monthName(ym)}</span></div><button data-a="next" aria-label="Próximo mês">›</button></div>` +
      (isNow ? '' : '<div class="hint">Toque no mês para voltar ao mês atual</div>') : '');
  $('#nav').className = 'ns' + String(S.navStyle || '4');
  $('#nav').innerHTML = visibleTabs().map((k) => `<button class="${k === tab ? 'sel' : ''}" data-a="tab" data-v="${k}">${navIcon(NAV_KEYS[k])}${TABS[k][1]}</button>`).join('') + (EDIT || !S.indicators.length ? '' : `<button data-a="dash">${navIcon('dash')}Dashboard</button>`);
  const c = $('#content');
  c.innerHTML = [painel, lancar, metas, historico, cores, empresaTab, comissaoTab][tab]();
  setupCollapse(c);
  afterRender[tab]?.();
  if (!onLogin) saveNav();
}
const afterRender = {};

// Recolher / expandir cada quadro
function cardKey(card) { const f = card.firstElementChild; const t = f && (f.matches('h3,.n,.b') ? f : f.querySelector('h3,.n,.b')) || f; const tc = t ? (() => { const x = t.cloneNode(true); x.querySelectorAll('.csum').forEach((e) => e.remove()); return x.textContent; })() : ''; return tab + ':' + (tc || '').replace(/\s+/g, ' ').trim().slice(0, 40) + (tab === 1 ? '/' + ym.m : ''); }
function setupCollapse(c) {
  let cards = [...c.querySelectorAll(':scope > .card')].filter((cd) => cd.firstElementChild && cd.children.length >= 2);
  for (const card of cards) card.dataset.key = cardKey(card);
  const saved = S.cardOrder[tab];
  if (saved && cards.length > 1) {
    const marks = cards.map((cd) => { const m = document.createComment(''); cd.before(m); return m; });
    const sorted = cards.map((cd, i) => [cd, i]).sort((a, b) => { const ia = saved.indexOf(a[0].dataset.key), ib = saved.indexOf(b[0].dataset.key); return (ia < 0 ? 1e4 + a[1] : ia) - (ib < 0 ? 1e4 + b[1] : ib); }).map((x) => x[0]);
    sorted.forEach((cd, i) => marks[i].replaceWith(cd));
    cards = sorted;
  }
  if (cards.length > 1) {
    const bar = document.createElement('div'); bar.className = 'collbar';
    bar.innerHTML = (saved ? '<button class="link" style="color:var(--text2)" data-a="ordreset">Ordem padrão</button>' : '') + '<button class="link" data-a="collall" data-v="1">Recolher tudo</button><button class="link" data-a="collall" data-v="0">Expandir tudo</button>';
    c.prepend(bar);
  }
  for (const card of cards) {
    const first = card.firstElementChild;
    const head = document.createElement('div'); head.className = 'chead';
    card.insertBefore(head, first); head.appendChild(first);
    const k = card.dataset.key;
    if (cards.length > 1) { const h = document.createElement('span'); h.className = 'drag'; h.textContent = '⠿'; h.setAttribute('aria-label', 'Arrastar para mudar a ordem'); head.appendChild(h); dragSetup(h, card, c); }
    const btn = document.createElement('button'); btn.className = 'chev'; btn.dataset.a = 'collapse'; btn.setAttribute('aria-label', 'Recolher ou expandir');
    head.appendChild(btn);
    card.classList.toggle('collapsed', S.collapsed.includes(k));
  }
}
function dragSetup(h, card, c) {
  let lastY = 0, ty = 0;
  const items = () => [...c.querySelectorAll(':scope > .card[data-key]')].filter((x) => x.querySelector(':scope > .chead > .drag'));
  const gap = (el) => el.getBoundingClientRect().height + parseFloat(getComputedStyle(el).marginBottom || 0);
  h.addEventListener('pointerdown', (e) => {
    e.preventDefault(); h.setPointerCapture(e.pointerId); lastY = e.clientY; ty = 0; card.classList.add('dragging');
  });
  h.addEventListener('pointermove', (e) => {
    if (!card.classList.contains('dragging')) return;
    ty += e.clientY - lastY; lastY = e.clientY;
    const list = items(), i = list.indexOf(card), next = list[i + 1], prev = list[i - 1];
    if (next && ty > gap(next) / 2) { const g = gap(next); next.after(card); ty -= g; }
    else if (prev && ty < -gap(prev) / 2) { const g = gap(prev); prev.before(card); ty += g; }
    card.style.transform = `translateY(${ty}px)`;
  });
  const end = () => {
    if (!card.classList.contains('dragging')) return;
    card.classList.remove('dragging'); card.style.transform = '';
    S.cardOrder[tab] = items().map((x) => x.dataset.key); save();
  };
  h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
  h.addEventListener('click', (e) => e.stopPropagation());
}
function stepper(m) {
  const maxX = Math.max(0, m.workDays.length - 1);
  return `<h3>Bater a meta antes do fim do mês</h3><p class="sub">Quantos dias úteis antes do último dia útil você quer ter a meta batida.</p>
  <div class="stepper"><button class="btn o" data-a="x" data-v="-1">−</button><span class="val">${m.daysBefore}</span><button class="btn o" data-a="x" data-v="1">+</button><span class="muted">${m.daysBefore === 1 ? 'dia útil antes' : 'dias úteis antes'}</span></div>
  <div class="chips">${[0, 2, 3, 4, 5].map((x) => `<button class="btn ${m.daysBefore === Math.min(x, maxX) && m.daysBefore === x ? '' : 'o'}" data-a="xset" data-v="${x}">${x === 0 ? 'No último dia' : x}</button>`).join('')}</div>`;
}

function antecipacaoCard(m) {
  const w = [...m.workDays].sort((a, b) => a - b);
  let h = '<div class="card">' + stepper(m) + '<div style="height:10px"></div>';
  if (!w.length) h += '<div class="b" style="color:#D32F2F">Nenhum dia útil marcado neste mês. Marque na aba Metas.</div>';
  else {
    const r = Calc.compute(ym, w, m.daysBefore, 1, {}, today());
    h += row('Dias úteis no mês', w.length) + row('Dias para bater a meta', r.goalDays) + row('Meta batida até', dayLabel(ym, r.targetDay), { b: 1 });
    if (S.indicators[0]) h += row('Dias úteis restantes até lá', result(S.indicators[0], m).remainingDays, { b: 1, c: 'var(--primary)' });
  }
  h += '</div>';
  return h;
}

/** Aba Comissão do vendedor: só leitura, com o resumo do mês e os níveis de cada indicador. */
function comissaoTab() {
  const m = month(ym);
  if (!S.indicators.length) return '<div class="card"><h3>Nenhum indicador cadastrado.</h3><p class="sub">O gestor ainda não cadastrou os indicadores da sua empresa.</p></div>';
  const list = S.indicators.map((i) => [i, result(i, m)]);
  const withC = list.filter(([ind, r]) => Comm.compute(ind.levels || [], r.goal, r.done, ind.type, r.pct));
  if (!withC.length) return '<div class="card"><h3>💰 Comissão</h3><p class="sub">O gestor ainda não cadastrou comissão para os seus indicadores.</p></div>';
  const ok = bandColor(1000), t2 = toCss(S.palette.textSecondary);
  const tot0 = commTotals(list), gate = gateInfo(list), gc = gate.ok ? '#22C55E' : '#F87171';
  let h = `<div class="card"><h3>💰 Minha comissão${tot0.length ? `<span class="csum">${tot0.map((x) => `<i style="--fc:${gc}">${x.raw}${gate.ok ? '' : ' 🔒'}</i>`).join('')}</span>` : ''}</h3>` +
    (gate.has ? `<div class="gatebar" style="--fc:${gc}">${gate.ok ? '🔓' : '🔒'} <b>${esc(gate.names.join(', '))}</b> ${gate.ok ? 'batido: comissão liberada.' : 'não batido: a comissão em vermelho está perdida até bater a meta.'}</div>` : '') + `<div class="tblwrap"><table class="mt"><tr><th>Indicador</th><th>%</th><th>Ganhando</th><th>Máximo</th></tr>`;
  for (const [ind, r] of withC) {
    const c = Comm.compute(ind.levels || [], r.goal, r.done, ind.type, r.pct);
    h += `<tr><td class="nm"><div class="icn">${iconHtml(ind, 'sm', true)}<span>${indName(ind)}</span></div></td><td>${lamp(fPct.format(r.pct) + '%', bandColor(r.pct))}</td><td><b style="color:${c.level ? (gate.ok ? ok : '#F87171') : t2}">${esc(c.nowText)}</b></td><td>${esc(c.maxText)}</td></tr>`;
  }
  const tot = commTotals(list);
  if (tot.length) h += `<tr class="tot"><td class="nm" colspan="2">Total</td><td style="color:${gc}">${tot.map((x) => x.raw).join('<br>')}${gate.ok ? '' : ' 🔒<div style="font-size:.75em;font-weight:600">perdida</div>'}</td><td>${tot.map((x) => x.max).join('<br>')}</td></tr>`;
  h += '</table></div><p class="sub" style="margin:8px 0 0">Verde = já está ganhando. Máximo = quanto ganha se bater o nível mais alto.</p></div>';
  return h + commRulesTable(list);
}

function painel() {
  const m = month(ym);
  let h = '';
  if (!S.indicators.length) return h + '<div class="card"><h3>Nenhum indicador cadastrado.</h3>' + (LOCKED() ? '<p class="sub">O gestor ainda não cadastrou os indicadores da sua empresa.</p></div>' : '<p class="sub">Cadastre seus indicadores na aba Metas.</p><button class="btn" data-a="tab" data-v="2">Ir para Metas</button></div>');
  h += sortSelector();
  const list = sorted(S.indicators.map((i) => [i, result(i, m)]), S.sortMode);
  h += metasTable(list);
  return h;
}

// Tabela "Minhas metas": uma linha por indicador (Meta, Real, %, Falta, comissão) e o total de comissão
const fmtShort = (v, t) => (t === 'PERCENTUAL' ? fNum.format(v) + '%' : fNum.format(v));
// Trava da comissão: indicadores marcados com "gate" precisam bater 100%, senão a comissão do mês zera
const indName = (ind) => esc(ind.name) + (ind.gate ? ' <span title="Meta-chave: trava a comissão">🔑</span>' : '');
const gateInfo = (list) => { const g = list.filter(([ind, r]) => ind.gate && r.goal > 0); return { has: g.length > 0, ok: g.every(([, r]) => r.pct >= 100), names: g.map(([ind]) => ind.name) }; };
function hComm(rs) {
  const tot = commTotals(rs); if (!tot.length) return '';
  const gate = gateInfo(rs), c = gate.ok ? '#22C55E' : '#F87171';
  return `<span class="hcomm" style="--fc:${c}" title="${gate.has ? (gate.ok ? 'Trava batida' : 'Trava não batida: ' + esc(gate.names.join(', '))) : ''}">💰 ${tot.map((x) => x.raw).join(' + ')}${gate.has ? (gate.ok ? ' 🔓' : ' 🔒') : ''}</span>`;
}
function commTotals(list) {
  const gate = gateInfo(list);
  // soma separada: % (unidade 1) e R$ (as outras). Possível = ganho do nível mais alto ao bater a meta dele.
  const t = { pct: [0, 0], money: [0, 0] };
  for (const [ind, r] of list) {
    const c = Comm.compute(ind.levels || [], r.goal, r.done, ind.type, r.pct); if (!c) continue;
    const k = c.top.unit === 1 ? 'pct' : 'money';
    t[k][0] += c.current; t[k][1] += Math.max(Comm.gain(c.top, r.goal * c.top.pct / 100, ind.type), c.level === c.top ? c.current : 0);
  }
  const fmt = (k, v) => (k === 'pct' ? fmtIn(Math.round(v * 100) / 100) + '%' : fMoney.format(v));
  const raw = { pct: t.pct[0], money: t.money[0] };
  if (!gate.ok) { t.pct[0] = 0; t.money[0] = 0; }
  return ['pct', 'money'].filter((k) => t[k][1] > 0).map((k) => ({ now: fmt(k, t[k][0]), raw: fmt(k, raw[k]), max: fmt(k, t[k][1]) }));
}
const openInd = new Set();
function metasTable(list) {
  const ok = bandColor(1000), t2 = toCss(S.palette.textSecondary);
  let h = `<div class="card"><h3>◎ Minhas metas em ${monthName(ym)}</h3><div class="tblwrap"><table class="mt mt6"><tr><th>Indicador</th><th>Meta</th><th>Real</th><th>%</th><th>Falta</th><th>Meta dia</th></tr>`;
  const mm = month(ym);
  for (const [ind, r] of list) {
    const dt = r.goal <= 0 ? '—' : r.missing <= 0 ? `<span style="color:${ok}">✓</span>` : `<b style="color:var(--primary)">${esc(dailyText(ind, r, mm).replace(/,00$/, ''))}</b>`;
    h += `<tr${r.goal > 0 && r.pct < 100 ? ' class="low"' : ''} data-a="inddays" data-v="${ind.id}" style="cursor:pointer"><td class="nm"><div class="icn">${iconHtml(ind, 'sm', true)}<span>${indName(ind)}</span><span class="cv">${openInd.has(ind.id) ? '▴' : '▾'}</span></div></td><td>${r.goal > 0 ? fmtShort(r.goal, ind.type) : '—'}</td><td><b>${fmtShort(r.done, ind.type)}</b></td><td>${r.goal > 0 ? lamp(fPct.format(r.pct) + '%', bandColor(r.pct)) : '—'}</td><td>${r.goal <= 0 ? '—' : r.missing > 0 ? fmtShort(r.missing, ind.type) : `<span style="color:${ok}">✓</span>`}</td><td>${dt}</td></tr>`;
    if (openInd.has(ind.id)) h += `<tr class="casc"><td colspan="6"><div class="cascin">${indDaysHtml(ind.id, true)}</div></td></tr>`;
  }
  return h + '</table></div><p class="sub" style="margin:8px 0 0">Toque num indicador para abrir as vendas dia a dia.</p></div>';
}
function indDaysHtml(id, onlySold) {
  const ind = S.indicators.find((x) => x.id === id); if (!ind) return;
  const m = month(ym), t = today(), work = new Set(m.workDays), goal = m.goals[id] ?? 0, acts = actualsFor(m, id);
  const lastDay = ymCmp(ym, t) < 0 ? daysIn(ym) : ymCmp(ym, t) === 0 ? t.d : 0;
  const ok = '#4ADE80', bad = '#F87171';
  let h = `<div class="tblwrap"><table class="mt mt6"><tr><th>Dia</th><th>Meta dia</th><th>Real</th><th>%</th><th>Gap</th></tr>`, sT = 0, sR = 0, n = 0;
  for (let d = 1; d <= lastDay; d++) {
    const v = m.actuals[d]?.[id]; if (onlySold ? v == null : (!work.has(d) && v == null)) continue;
    const tg = dayTarget(ind, m, d);
    const real = v ?? 0, pct = tg > 0 ? real / tg * 100 : null, gap = tg != null ? real - tg : null;
    if (tg != null) sT += tg; sR += real; n++;
    h += `<tr><td class="nm">${esc(dayLabel(ym, d))}</td><td>${tg != null ? fmtShort(tg, ind.type) : '—'}</td><td><b>${v != null ? fmtShort(v, ind.type) : '—'}</b></td><td>${pct != null ? lamp(fPct.format(pct) + '%', bandColor(pct)) : '—'}</td><td style="color:${gap == null ? 'inherit' : gap >= 0 ? ok : bad};font-weight:700">${gap == null ? '—' : (gap >= 0 ? '+' : '−') + fmtShort(Math.abs(gap), ind.type)}</td></tr>`;
  }
  if (!n) h += `<tr><td colspan="5" class="sub">${onlySold ? 'Nenhuma venda lançada neste mês.' : 'Nenhum dia útil até hoje neste mês.'}</td></tr>`;
  else { if (ind.avg) { const vs = Object.values(acts); sR = vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : 0; sT = goal > 0 ? goal : 0; } const g = sR - sT, p = sT > 0 ? sR / sT * 100 : null; h += `<tr class="tot"><td class="nm">${ind.avg ? 'Média' : 'Total'}</td><td>${sT ? fmtShort(sT, ind.type) : '—'}</td><td>${fmtShort(sR, ind.type)}</td><td>${p != null ? fPct.format(p) + '%' : '—'}</td><td style="color:${g >= 0 ? ok : bad}">${sT ? (g >= 0 ? '+' : '−') + fmtShort(Math.abs(g), ind.type) : '—'}</td></tr>`; }
  h += '</table></div><p class="sub" style="margin:8px 0 0">Meta dia = quanto precisava vender naquele dia para bater a meta do mês. Gap = real − meta dia (verde sobrou, vermelho faltou).</p>';
  return h;
}
function commRulesTable(list) {
  const withL = list.filter(([ind]) => ind.levels?.length); if (!withL.length) return '';
  let h = '<div class="card"><h3>📋 Como eu ganho comissão</h3><p class="sub">Regra da empresa, igual para todos.</p><div class="tblwrap"><table class="mt"><tr><th>Indicador</th><th>A partir de</th><th>Ganho</th></tr>';
  for (const [ind] of withL) [...ind.levels].sort((a, b) => a.pct - b.pct).forEach((l, i) => { h += `<tr><td class="nm">${i ? '' : indName(ind)}</td><td>${fmtIn(l.pct)}% da meta</td><td><b>${esc(Comm.gainText(l, ind.type))}</b></td></tr>`; });
  const tot = commTotals(list);
  if (tot.length) h += `<tr class="tot"><td class="nm" colspan="2">Total possível (se bater tudo)</td><td>${tot.map((x) => x.max).join('<br>')}</td></tr>`;
  return h + '</table></div></div>';
}

// ======================================================= dashboard (imagem)
function dailyText(ind, r, m) {
  if (r.goal <= 0) return '—';
  if (r.missing <= 0) return 'Meta batida ✓';
  if (ind.inverse) return 'Baixar ' + fmtVal(r.missing, ind.type);
  if (r.dailyNeeded != null) return fmtVal(r.dailyNeeded, ind.type);
  const e = Calc.compute(ym, m.workDays, 0, r.goal, actualsFor(m, ind.id), today());
  return e.dailyNeeded != null ? fmtVal(e.dailyNeeded, ind.type) : '—';
}
const loadImg = (src) => new Promise((res) => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
async function drawDashboard(land) {
  const m = month(ym), pal = S.palette;
  const hid = new Set(S.dashHidden || []);
  const list = sorted(S.indicators.filter((i) => !hid.has(i.id)).map((i) => [i, result(i, m)]), S.sortMode);
  const items = await Promise.all(list.map(async ([ind, r]) => ({ ind, r, icon: await loadImg(iconSrc(ind.id)), daily: dailyText(ind, r, m), comm: Comm.compute(ind.levels || [], r.goal, r.done, ind.type, r.pct) })));
  const logo = await loadImg(S.companyLogo ? 'data:image/png;base64,' + S.companyLogo : null);
  const W = land ? 1920 : 1080, pad = 40, gap = 22, cols = land ? 2 : 1;
  const dGate = gateInfo(S.indicators.map((i) => [i, result(i, m)])); if (!dGate.ok) for (const it of items) if (it.comm) it.comm = { ...it.comm, nowText: it.comm.nowText + ' 🔒 perdida' };
  const withGoal = items.filter((i) => i.r.goal > 0), comms = items.map((i) => i.comm).filter(Boolean);
  const avg = withGoal.length ? withGoal.reduce((a, i) => a + i.r.pct, 0) / withGoal.length : 0;
  const tiles = [['% médio das metas', fmtPct(avg), bandColor(avg)], ['Metas batidas', `${withGoal.filter((i) => i.r.missing <= 0).length} de ${withGoal.length}`, toCss(pal.text)]];
  const tCols = land ? tiles.length : 2, tRows = Math.ceil(tiles.length / tCols), headH = 190, tileH = 134, cardH = 300 + (comms.length ? 94 : 0), rows = Math.ceil(items.length / cols);
  const H = pad + headH + 28 + tRows * tileH + (tRows - 1) * 20 + 28 + rows * cardH + Math.max(0, rows - 1) * gap + 30 + 50 + pad;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const FONT = '-apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  const on = contrastOn(pal.primary), line = lum(pal.background) < 128 ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.07)';
  const rr = (x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const fit = (t, maxW) => { if (c.measureText(t).width <= maxW) return t; while (t && c.measureText(t + '…').width > maxW) t = t.slice(0, -1); return t + '…'; };
  const text = (t, x, y, size, col, bold, align = 'left', maxW = 1e4) => { c.font = `${bold ? '700 ' : ''}${size}px ${FONT}`; c.fillStyle = col; c.textAlign = align; c.fillText(fit(String(t), maxW), x, y); c.textAlign = 'left'; };
  const img = (im, x, y, size) => { const sc = Math.min(size / im.width, size / im.height), w = im.width * sc, h = im.height * sc; c.drawImage(im, x + (size - w) / 2, y + (size - h) / 2, w, h); };
  c.fillStyle = toCss(pal.background); c.fillRect(0, 0, W, H);
  let y = pad;
  rr(pad, y, W - 2 * pad, headH, 28, toCss(pal.primary));
  let x = pad + 36;
  if (logo) { rr(x, y + 47, 96, 96, 18, '#fff'); img(logo, x + 6, y + 53, 84); x += 120; }
  const nameMax = W - pad - 36 - (land ? 560 : 330) - x;
  const email = Cloud.loggedIn() ? (Cloud.get().name || Cloud.get().email) : null;
  text(S.companyName.trim() || 'Minhas Metas', x, y + (email ? 92 : 108), land ? 46 : 40, S.companyColor ? toCss(S.companyColor) : on, true, 'left', nameMax);
  if (email) text('👤 ' + email, x, y + 136, 24, on, false, 'left', nameMax);
  const d = new Date();
  text(monthName(ym), W - pad - 36, y + 92, land ? 42 : 36, on, true, 'right');
  text(`atualizado em ${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} às ${pad2(d.getHours())}:${pad2(d.getMinutes())}`, W - pad - 36, y + 132, 21, on, false, 'right');
  y += headH + 28;
  const tw = (W - 2 * pad - (tCols - 1) * 20) / tCols;
  tiles.forEach(([l, v, col], i) => {
    const tx = pad + (i % tCols) * (tw + 20), ty = y + Math.floor(i / tCols) * (tileH + 20);
    rr(tx, ty, tw, tileH, 24, line); rr(tx + 1, ty + 1, tw - 2, tileH - 2, 23, toCss(pal.card));
    text(l, tx + 28, ty + 46, 22, toCss(pal.textSecondary), false, 'left', tw - 50); text(v, tx + 28, ty + 104, 42, col, true, 'left', tw - 50);
  });
  y += tRows * tileH + (tRows - 1) * 20 + 28;
  const cw = (W - 2 * pad - (cols - 1) * gap) / cols, t2 = toCss(pal.textSecondary), tx1 = toCss(pal.text);
  items.forEach((it, i) => {
    const cx = pad + (i % cols) * (cw + gap), cy = y + Math.floor(i / cols) * (cardH + gap), r = it.r;
    const col = r.goal > 0 ? bandColor(r.pct) : t2;
    rr(cx, cy, cw, cardH, 24, line); rr(cx + 1, cy + 1, cw - 2, cardH - 2, 23, toCss(pal.card));
    const ix = cx + 28, right = cx + cw - 28;
    if (it.icon) img(it.icon, ix, cy + 26, 64); else { rr(ix, cy + 26, 64, 64, 16, toCss(pal.primary)); text(it.ind.name.slice(0, 1).toUpperCase(), ix + 32, cy + 69, 30, on, true, 'center'); }
    const pt = r.goal > 0 ? fmtPct(r.pct) : 'sem meta'; c.font = `700 28px ${FONT}`; const pw = c.measureText(pt).width + 40;
    rr(right - pw, cy + 34, pw, 48, 24, col); text(pt, right - pw / 2, cy + 68, 28, contrastOn(fromCss(col)), true, 'center');
    text(it.ind.name + (it.ind.gate ? ' 🔑' : ''), ix + 82, cy + 70, 32, tx1, true, 'left', right - pw - 20 - (ix + 82));
    rr(ix, cy + 106, right - ix, 22, 11, lum(pal.card) < 128 ? 'rgba(255,255,255,.15)' : 'rgba(0,0,0,.08)');
    if (r.goal > 0) rr(ix, cy + 106, Math.max(0.02, Math.min(r.pct, 100) / 100) * (right - ix), 22, 11, col);
    let ly = cy + 170;
    const rowL = (l, v, vc = tx1) => { text(l, ix, ly, 25, t2); text(v, right, ly, 25, vc, true, 'right', (right - ix) * 0.6); ly += 40; };
    rowL('Realizado', fmtVal(r.done, it.ind.type), col);
    rowL('Meta do mês', r.goal > 0 ? fmtVal(r.goal, it.ind.type) : '—');
    if (r.goal > 0) rowL(r.missing > 0 ? 'Falta' : 'Acima da meta', fmtVal(Math.abs(r.missing), it.ind.type)); else ly += 40;
    rowL('Meta dia', it.daily);
    if (comms.length) {
      rr(ix, ly - 14, right - ix, 60, 16, bandColor(1000) + '1A');
      if (it.comm) { text('💰 Comissão agora: ' + it.comm.nowText, ix + 18, ly + 25, 24, tx1, true, 'left', (right - ix) * 0.62); text('máx. ' + it.comm.maxText, right - 18, ly + 25, 24, t2, false, 'right'); }
      else text('Sem comissão cadastrada', ix + 18, ly + 25, 22, t2);
    }
  });
  y += rows * cardH + Math.max(0, rows - 1) * gap + 30;
  text('Gerado pelo app Minhas Metas', W / 2, y + 24, 20, t2, false, 'center');
  return new Promise((res) => cv.toBlob(res, 'image/png'));
}
function dashDialog() {
  const hid = new Set(S.dashHidden || []);
  const body = `<p class="sub" style="margin-top:0">Marque os indicadores que vão aparecer na imagem. Fica guardado para a próxima vez.</p>
    <div class="row" style="gap:8px;margin-bottom:6px"><button class="btn o" data-x="all" style="padding:4px 12px">Marcar todos</button><button class="btn o" data-x="none" style="padding:4px 12px">Desmarcar todos</button></div>
    <div class="dashpick">${S.indicators.map((ind) => `<label><input type="checkbox" value="${esc(ind.id)}" ${hid.has(ind.id) ? '' : 'checked'}><div class="icn">${iconHtml(ind, 'sm', true)}<span>${indName(ind)}</span></div></label>`).join('')}</div>
    <label class="f" style="margin-top:12px">Formato da imagem</label>`;
  const go = (land) => (sh) => {
    const boxes = [...sh.querySelectorAll('.dashpick input')];
    if (!boxes.some((b) => b.checked)) { toast('Marque pelo menos um indicador'); return false; }
    S.dashHidden = boxes.filter((b) => !b.checked).map((b) => b.value); save();
    makeDash(land);
  };
  const sh = modal('Compartilhar dashboard', body, [['Cancelar', 'o', null], ['📱 Retrato', '', go(false)], ['🖥 Paisagem', '', go(true)]]);
  sh.addEventListener('click', (e) => { const x = e.target.closest('[data-x]')?.dataset.x; if (x) sh.querySelectorAll('.dashpick input').forEach((b) => { b.checked = x === 'all'; }); });
}
async function makeDash(land) {
  toast('Gerando imagem…');
  try {
    const blob = await drawDashboard(land), name = `dashboard-${ymKey(ym)}-${land ? 'paisagem' : 'retrato'}.png`;
    const url = URL.createObjectURL(blob);
    modal('Dashboard pronto', `<img src="${url}" alt="Dashboard" style="width:100%;border-radius:10px;border:1px solid var(--line)"><p class="sub">Toque em Compartilhar para mandar no WhatsApp, e-mail etc. (ou segure a imagem para salvar).</p>`,
      [['Fechar', 'o', null], ['Compartilhar', '', () => { shareOrDownload(blob, name); }]]);
  } catch (e) { toast('Não foi possível gerar a imagem'); }
}

// ======================================================= comissão
const Comm = {
  // unidade do ganho de cada nível: 0 = valor fixo em R$; 1 = percentual; 2 = pelo realizado (% das vendas em R$, ou R$ por unidade em quantidade)
  unitOf(u, ind) {
    if (typeof u === 'number' && u >= 0 && u <= 2) return u;
    if (u === '%') return 1; if (u === 'real') return 2; if (u === 'R$') return 0;
    const m = Number(ind.commMode ?? (ind.commPct ? 1 : 0)); return m === 1 ? 2 : m >= 2 ? 1 : 0; // versões antigas
  },
  unitKey: (u) => (u === 1 ? '%' : u === 2 ? 'real' : 'R$'),
  unitLabels: (type) => ['R$ fixo', '%', type === 'MOEDA' ? '% das vendas' : 'R$ por unidade'],
  gain: (l, done, type) => (l.unit === 2 ? (type === 'MOEDA' ? done * l.value / 100 : done * l.value) : l.value),
  fmt: (v, l) => (l.unit === 1 ? fmtIn(v) + '%' : fMoney.format(v)),
  gainText: (l, type) => (l.unit === 1 ? fmtIn(l.value) + '%' : l.unit === 2 ? (type === 'MOEDA' ? fmtIn(l.value) + '% das vendas' : fMoney.format(l.value) + ' por unidade') : fMoney.format(l.value)),
  levelText: (l, type) => `A partir de ${fmtIn(l.pct)}% da meta → ` + Comm.gainText(l, type),
  summary: (levels, type) => [...levels].sort((a, b) => a.pct - b.pct).map((l) => `${fmtIn(l.pct)}% → ` + Comm.gainText(l, type)).join(' · '),
  compute(levels, goal, done, type, rpct) {
    if (!levels.length || goal <= 0) return null;
    const sorted = [...levels].sort((a, b) => a.pct - b.pct), pct = rpct ?? done / goal * 100;
    const level = [...sorted].reverse().find((l) => pct >= l.pct) || null, next = sorted.find((l) => l.pct > pct) || null, top = sorted[sorted.length - 1];
    const current = level ? Comm.gain(level, done, type) : 0;
    return { level, next, top, current, missingForNext: next ? Math.max(0, goal * next.pct / 100 - done) : 0,
      nowText: level ? Comm.fmt(current, level) : Comm.fmt(0, top),
      nextText: next ? Comm.fmt(Comm.gain(next, goal * next.pct / 100, type), next) : '',
      maxText: Comm.fmt(Math.max(Comm.gain(top, goal * top.pct / 100, type), level === top ? current : 0), top) };
  },
};
// Quadro temático "Minha comissão": verde onde está comissionando, vermelho onde não, e o resumo em R$
function commissionSummary(comms) {
  const past = ymCmp(ym, nowYm()) < 0, GREEN = '#2E7D32', RED = '#C62828';
  const money = comms.filter(([, c]) => c.top.unit !== 1);
  const maxOf = (c) => parseNumber(c.maxText.replace(/[^\d,.-]/g, '')) || 0;
  let can = 0, got = 0;
  for (const [, c] of money) { can += maxOf(c); got += c.level && c.level.unit !== 1 ? c.current : 0; }
  const lost = Math.max(0, can - got);
  const tile = (icon, label, value, color) => `<div style="flex:1;min-width:0;border-radius:14px;padding:10px 8px;text-align:center;background:${color}1F;border:1.5px solid ${color}55">
    <div style="font-size:1.5em;line-height:1.1">${icon}</div><div style="font-size:.78em;color:var(--text2);margin-top:2px">${label}</div><div class="b" style="color:${color};font-size:1.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${value}</div></div>`;
  let h = `<div class="card"><h3>💰 Minha comissão em ${monthName(ym)}</h3>`;
  if (money.length) h += `<div style="display:flex;gap:8px;margin:8px 0 12px">${tile('💰', 'Poderia ganhar', fMoney.format(can), toCss(S.palette.primary))}${tile('💵', 'Ganhei', fMoney.format(got), GREEN)}${tile(past ? '❌' : '⏳', past ? 'Perdi' : 'Ainda falta', fMoney.format(lost), RED)}</div>`;
  for (const [ind, c, r] of comms) {
    const ok = !!c.level, col = ok ? GREEN : RED;
    h += `<div style="padding:9px 10px;margin:6px 0;border-radius:12px;background:${col}14;border-left:5px solid ${col}"><div style="display:flex;align-items:center;gap:10px">
      <div style="font-size:1.45em">${ok ? '💵' : '🚫'}</div>
      <div style="flex:1;min-width:0"><div class="b" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${indName(ind)}</div>
        <div class="sub" style="margin:0">${ok ? 'Comissionando: ' + esc(Comm.levelText(c.level, ind.type)) : `Ainda não comissiona (1º nível: ${fmtIn(Math.min(...ind.levels.map((l) => l.pct)))}% da meta)`}</div></div>
      <div style="text-align:right"><div class="b" style="color:${col}">${c.nowText}</div><div class="sub" style="margin:0">de ${c.maxText}</div></div></div>
      <div style="display:flex;gap:4px 10px;margin-top:6px;padding-top:6px;border-top:1px dashed ${col}55;font-size:.82em;color:var(--text2);flex-wrap:wrap"><span>🎯 Meta <b style="color:var(--text)">${fmtVal(r.goal, ind.type)}</b></span><span>📈 Realizado <b style="color:var(--text)">${fmtVal(r.done, ind.type)}</b></span>${r.missing > 0 ? `<span>${past ? '❌ Faltou' : '⏳ Falta'} <b style="color:${RED}">${fmtVal(r.missing, ind.type)}</b></span>` : `<span style="color:${GREEN};font-weight:700">✓ Meta batida</span>`}</div></div>`;
  }
  if (money.length && money.length < comms.length) h += '<p class="sub" style="margin-top:6px">O resumo soma só as comissões em reais. As comissões em % aparecem em cada indicador.</p>';
  return h + '</div>';
}
function commissionBox(ind, r) {
  const c = Comm.compute(ind.levels || [], r.goal, r.done, ind.type, r.pct); if (!c) return '';
  const ok = bandColor(1000), t2 = toCss(S.palette.textSecondary);
  let h = `<div class="goalbox" style="background:${ok}1A"><div class="b">💰 Comissão</div>` + row('Ganhando agora', c.nowText, { b: 1, c: c.current > 0 ? ok : t2 }) +
    `<p class="sub" style="margin:0">${c.level ? 'Nível atingido: ' + esc(Comm.levelText(c.level, ind.type)) : `Ainda não chegou no 1º nível (${fmtIn(Math.min(...ind.levels.map((l) => l.pct)))}% da meta)`}</p>`;
  if (c.next) h += row(`Próximo nível (${fmtIn(c.next.pct)}%)`, c.nextText, { b: 1, c: toCss(S.palette.primary) }) + `<p class="sub" style="margin:0">Faltam ${fmtVal(c.missingForNext, ind.type)} para chegar lá</p>`;
  h += row(`Ganho máximo (${fmtIn(c.top.pct)}%)`, c.maxText);
  for (const l of [...ind.levels].sort((a, b) => a.pct - b.pct)) { const ok2 = r.pct >= l.pct; h += `<div style="font-size:.85em;color:${ok2 ? ok : t2};${ok2 ? 'font-weight:700' : ''}">${ok2 ? '✓' : '○'} ${esc(Comm.levelText(l, ind.type))}</div>`; }
  return h + '</div>';
}

function sortSelector() {
  return `<div class="row" style="margin-bottom:10px"><span class="muted">Ordenar:</span><button class="btn o" data-a="sort">${SORTS.find((s) => s[0] === S.sortMode)[1]} ▾</button></div>`;
}

function indicatorCard(ind, r, m) {
  const col = bandColor(r.pct);
  let h = `<div class="card"><div class="top">${iconHtml(ind, '', false)}<span class="n">${indName(ind)}</span>${r.goal > 0 ? lamp(fmtPct(r.pct), col) : pill('sem meta', toCss(S.palette.textSecondary))}</div>
  <div style="height:8px"></div>${bar(r.pct, col)}<div style="height:8px"></div>`;
  if (r.goal <= 0) return h + '<p class="sub">Defina a meta deste mês na aba Metas.</p>' + row('Realizado', fmtVal(r.done, ind.type)) + '</div>';
  h += row('Meta do mês', fmtVal(r.goal, ind.type)) + row('Realizado', fmtVal(r.done, ind.type), { b: 1, c: col });
  h += r.missing > 0 ? row('Falta', fmtVal(r.missing, ind.type)) : row('Acima da meta', fmtVal(-r.missing, ind.type), { b: 1, c: bandColor(1000) });
  h += row('Meta dia original', fmtVal(r.dailyOriginal, ind.type));
  h += commissionBox(ind, r);
  h += '<div class="goalbox">';
  if (r.missing <= 0) h += `<div class="b" style="font-size:1.2em;color:${bandColor(1000)}">Meta batida! ✓</div>`;
  else if (r.dailyNeeded == null) {
    h += '<div class="b" style="color:#D32F2F">Prazo da meta antecipada encerrado</div>';
    const e = Calc.compute(ym, m.workDays, 0, r.goal, actualsFor(m, ind.id), today());
    if (e.dailyNeeded != null && e.remainingDays > 0) h += `<p class="sub" style="margin:4px 0 0">Para bater até o último dia útil do mês:</p><div class="big">${fmtVal(e.dailyNeeded, ind.type)}</div><p class="sub">pelos próximos ${e.remainingDays} ${e.remainingDays === 1 ? 'dia útil' : 'dias úteis'}</p>`;
    else h += `<p class="sub">Ainda faltam ${fmtVal(r.missing, ind.type)}.</p>`;
  } else h += `<p class="sub" style="margin:0">Meta dia para bater em ${r.goalDays} dias úteis</p><div class="big">${fmtVal(r.dailyNeeded, ind.type)}</div><p class="sub" style="margin:0">pelos próximos ${r.remainingDays} ${r.remainingDays === 1 ? 'dia útil' : 'dias úteis'}</p>`;
  h += '</div>';
  if (r.dailyAverage > 0) {
    const pp = r.projection / r.goal * 100;
    h += row('Média diária realizada', fmtVal(r.dailyAverage, ind.type)) + row('Projeção no fim do mês', `${fmtVal(r.projection, ind.type)} (${fmtPct(pp)})`, { c: bandColor(pp) });
  }
  return h + '</div>';
}

// ======================================================= LANÇAR
function dayLine(ind, v, target) {
  let h = `<div style="padding:6px 0 2px"><div class="top">${iconHtml(ind, 'sm', true)}<span class="n" style="font-size:.95em">${indName(ind)}</span>`;
  if (v != null && target != null) {
    const hit = target <= 0 || v >= target; const pct = target > 0 ? v / target * 100 : 100; const col = bandColor(pct);
    h += pill((hit ? '✓ ' : '✗ ') + (target > 0 ? fmtPct(pct) : 'meta batida'), col) + '</div>';
    h += `<div class="sub" style="margin:2px 0 3px">Lançado: <b style="color:${col}">${fmtVal(v, ind.type)}</b> &nbsp;·&nbsp; Meta dia: <b style="color:var(--text)">${fmtVal(target, ind.type)}</b></div>` + bar(pct, col, 'xs');
  } else if (v != null) h += `<span class="b">${fmtVal(v, ind.type)}</span></div><div class="sub">${ind.inverse ? 'Quanto menor, melhor' : 'Sem meta definida neste mês'}</div>`;
  else h += `<span class="b" style="color:var(--primary);font-size:.87em">Meta dia: ${target != null ? fmtVal(target, ind.type) : '—'}</span></div>`;
  return h + '</div>';
}

function lancar() {
  const m = month(ym);
  if (!S.indicators.length) return LOCKED() ? '<div class="card"><p>O gestor ainda não cadastrou os indicadores da sua empresa.</p></div>' : '<div class="card"><p>Cadastre indicadores na aba Metas para lançar o realizado.</p><button class="btn" data-a="tab" data-v="2">Ir para Metas</button></div>';
  let h = `<div class="row" style="margin-bottom:10px"><span class="l">Digite o realizado direto no dia. Salva sozinho.</span><button class="btn o" data-a="alldays">${showAllDays ? 'Só dias úteis' : 'Todos os dias'}</button></div>`;
  const work = new Set(m.workDays); const t = today(); const isCur = ymCmp(ym, t) === 0;
  // só hoje e os dias que já passaram (sem dias futuros)
  const lastDay = ymCmp(ym, t) < 0 ? daysIn(ym) : isCur ? t.d : 0;
  const days = []; for (let d = 1; d <= lastDay; d++) if (showAllDays || work.has(d) || (m.actuals[d] && Object.keys(m.actuals[d]).length)) days.push(d);
  if (!days.length) h += lastDay ? '<p class="muted">Nenhum dia útil marcado. Ajuste na aba Metas.</p>' : '<p class="muted">Este mês ainda não começou.</p>';
  for (const d of days) {
    const isToday = isCur && d === t.d; const isWork = work.has(d); const vals = m.actuals[d] || {}; const has = Object.keys(vals).length > 0;
    const open = has || isToday || openDays.has(d);
    h += `<div class="card day ${isToday ? 'today' : ''}" style="padding:10px 14px"><div class="top" data-a="dayt" data-v="${d}" style="cursor:pointer"><span class="b" style="font-size:1.07em;${isWork ? '' : 'color:var(--text2)'}">${dayLabel(ym, d)}</span>${isToday ? pill('hoje', toCss(S.palette.primary)) : ''}${isWork ? '' : '<span class="sub" style="margin:0">não útil</span>'}${daySum(m, d)}<span style="flex:1"></span><span class="b dst" data-st="${d}" style="color:var(--primary);font-size:.87em">${open ? '' : '+ lançar'}</span></div>`;
    if (open) {
      for (const ind of S.indicators) h += editLine(ind, vals[ind.id], dayTarget(ind, m, d), d);
      if (has) h += `<div style="text-align:right;margin-top:6px"><button class="link r" data-a="dayclear" data-v="${d}">Limpar dia</button></div>`;
    }
    h += '</div>';
  }
  return h;
}

// Lançar venda: edição direto no cartão do dia (salva ao sair do campo)
const openDays = new Set();
function daySum(m, d) {
  const vals = m.actuals[d]; if (!vals) return '';
  let hit = 0, miss = 0;
  for (const ind of S.indicators) { const v = vals[ind.id]; if (v == null) continue; const tg = dayTarget(ind, m, d); if (tg == null) continue; if (tg <= 0 || v >= tg) hit++; else miss++; }
  return hit + miss ? `<span class="csum"><i style="--fc:#22C55E">✓ ${hit}</i><i style="--fc:#F87171">✗ ${miss}</i></span>` : '';
}
function editLine(ind, v, target, d) {
  let st = '';
  if (v != null && target != null) { const pct = target > 0 ? v / target * 100 : 100; st = pill(((target <= 0 || v >= target) ? '✓ ' : '✗ ') + (target > 0 ? fmtPct(pct) : 'batida'), bandColor(pct)); }
  return `<div class="eline"><div class="icn">${iconHtml(ind, 'sm', true)}<div style="min-width:0"><div class="n">${indName(ind)}</div><div class="sub" style="margin:0">Meta dia: <b style="color:var(--primary)">${target != null ? fmtVal(target, ind.type) : '—'}</b> <span data-pl="${d}_${ind.id}">${st}</span></div></div></div>
    <input class="num ein" inputmode="decimal" data-ed="${d}" data-id="${ind.id}" value="${esc(fmtIn(v))}" placeholder="0"></div>`;
}
afterRender[1] = () => {
  document.querySelectorAll('input[data-ed]').forEach((inp) => {
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const all = [...document.querySelectorAll('input[data-ed]')]; const nx = all[all.indexOf(inp) + 1]; nx ? nx.focus() : inp.blur(); } });
    inp.addEventListener('change', () => {
      const m = month(ym), d = +inp.dataset.ed, id = inp.dataset.id, v = parseNumber(inp.value);
      const map = { ...(m.actuals[d] || {}) }; if (v == null) delete map[id]; else map[id] = v;
      if (Object.keys(map).length) m.actuals[d] = map; else delete m.actuals[d];
      save(); inp.classList.add('saved'); setTimeout(() => inp.classList.remove('saved'), 900);
      const ind = S.indicators.find((x) => x.id === id), pl = document.querySelector(`[data-pl="${d}_${id}"]`);
      if (ind && pl) { const tg = dayTarget(ind, m, d); pl.innerHTML = v != null && tg != null ? pill(((tg <= 0 || v >= tg) ? '✓ ' : '✗ ') + (tg > 0 ? fmtPct(v / tg * 100) : 'batida'), bandColor(tg > 0 ? v / tg * 100 : 100)) : ''; }
    });
  });
};
function dayDialog(d) {
  const m = month(ym); const cur = m.actuals[d] || {};
  const body = S.indicators.map((ind) => `<label class="f" style="display:flex;align-items:center;gap:8px;margin-top:12px">${iconHtml(ind, 'md', true)}<span>${indName(ind)} · ${TYPES[ind.type]}</span></label><input class="num" inputmode="decimal" data-id="${ind.id}" value="${esc(fmtIn(cur[ind.id]))}" placeholder="0">`).join('') +
    '<p class="sub" style="margin-top:10px">Deixe em branco o que não teve lançamento.</p>';
  modal(`Realizado em ${dayLabel(ym, d)}/${ym.y}`, body, [
    ['Limpar dia', 'g', () => { delete m.actuals[d]; save(); render(); }],
    ['Cancelar', 'o', null],
    ['Salvar', '', (sh) => {
      const map = {}; sh.querySelectorAll('input[data-id]').forEach((i) => { const v = parseNumber(i.value); if (v != null) map[i.dataset.id] = v; });
      if (Object.keys(map).length) m.actuals[d] = map; else delete m.actuals[d];
      save(); render();
    }],
  ]);
}

// ======================================================= METAS
function metas() {
  const m = month(ym);
  let h = indicadoresCard(m) + commissionCard();
  h += `<div class="card"><h3>Importar/Exportar metas e comissão</h3><p class="sub">Exporte as metas de todos os meses para uma planilha .xlsx, edite no Excel e importe de volta. Colunas: Mês (AAAA-MM), Indicador, Tipo, Meta. A aba Comissão traz os níveis de comissão de cada indicador (a partir de % da meta, ganho e forma do ganho). Indicador com nome novo é criado na importação. A planilha é a mesma do app Android.</p>
  <div class="btns"><button class="btn" data-a="xlsout">Exportar Excel</button><button class="btn o" data-a="xlsin">Importar Excel</button></div></div>`;
  // calendário
  const sel = new Set(m.workDays); const off = dow(ym, 1);
  h += `<div class="card"><h3>Dias úteis de ${monthName(ym)}</h3><p class="sub">Sugerimos segunda a sexta. Toque num dia para marcar ou desmarcar (feriados, sábados trabalhados…).</p><div class="cal">` +
    ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((x) => `<div class="h">${x}</div>`).join('') + '<div></div>'.repeat(off);
  for (let d = 1; d <= daysIn(ym); d++) h += `<div class="d ${sel.has(d) ? 'on' : ''}" data-a="wd" data-v="${d}">${d}</div>`;
  h += `</div><p class="b" style="color:var(--primary)" id="wdcount">${sel.size} dias úteis selecionados</p><div class="btns"><button class="btn o" data-a="wdsuggest">Sugerir seg–sex</button><button class="btn g" data-a="wdclear">Desmarcar todos</button></div></div>`;
  h += antecipacaoCard(m);
  return h;
}
function indicadoresCard(m) {
  const who = EDIT ? EDIT.sellers.find((x) => x.email === EDIT.sgSel) : null;
  let h = `<div class="card"><h3>Indicadores e metas de ${monthName(ym)}</h3>` + (EDIT ? sellerPicker() + (who ? `<p class="sub">Metas só de <b>${esc(who.name || who.email)}</b>. Em branco, usa a meta padrão (em cinza).</p>` : '<p class="sub">Meta padrão: vale para todos os vendedores que não têm meta própria.</p>') : '') + `<p class="sub">Digite a meta do mês embaixo de cada indicador (salva sozinha). Toque no ícone para escolher uma imagem. Use ▲▼ para mudar a ordem.</p>`;
  S.indicators.forEach((ind, i) => {
    h += `<div class="row" style="padding:10px 0 2px"><span data-a="icon" data-v="${ind.id}" style="cursor:pointer">${iconHtml(ind, 'lg', true)}</span><div style="flex:1"><div class="b">${indName(ind)}</div><div class="sub" style="margin:0">${TYPES[ind.type]}</div><div class="sub" style="margin:0;${ind.levels?.length ? 'color:var(--primary);font-weight:700' : ''}">💰 ${ind.levels?.length ? 'Comissão: ' + esc(Comm.summary(ind.levels, ind.type)) : 'Sem comissão'}</div></div>
      <button class="link" data-a="up" data-v="${i}" ${i ? '' : 'disabled style="opacity:.3"'}>▲</button><button class="link" data-a="down" data-v="${i}" ${i < S.indicators.length - 1 ? '' : 'disabled style="opacity:.3"'}>▼</button>
      <button class="link" data-a="edit" data-v="${ind.id}">Editar</button><button class="link r" data-a="del" data-v="${ind.id}">Excluir</button></div>
      <div class="row" style="padding:0 0 8px 52px;gap:8px"><span class="sub" style="margin:0;white-space:nowrap">Meta do mês:</span>${who ? sellerGoalInput(who.email, ind, m, 'flex:1') : `<input class="num" inputmode="decimal" data-goal="${ind.id}" value="${esc(fmtIn(m.goals[ind.id]))}" placeholder="0" style="flex:1">`}</div>`;
  });
  if (!S.indicators.length) h += '<p class="muted">Nenhum indicador ainda. Toque em + Adicionar indicador.</p>';
  const prev = S.months[ymKey(addMonths(ym, -1))];
  if (EDIT) {
    const pg = EDIT.sellerGoals[ymKey(addMonths(ym, -1))] || {}, pn = monthName(addMonths(ym, -1));
    const hasWho = who && Object.keys(pg[who.email] || {}).length, hasAny = Object.keys(pg).length || (prev && Object.keys(prev.goals).length);
    return h + '<div class="btns"><button class="btn" data-a="add">+ Adicionar indicador</button></div>' +
      (hasWho || hasAny ? `<div class="btns" style="margin-top:8px">${hasWho ? `<button class="btn o" data-a="copysg">🔁 Repetir metas de ${esc(pn)} de ${esc(who.name || who.email)}</button>` : ''}${hasAny ? `<button class="btn o" data-a="copysgall">🔁 Repetir metas de ${esc(pn)} para todos os vendedores</button>` : ''}</div>` : '') + '</div>';
  }
  return h + '<div class="btns"><button class="btn" data-a="add">+ Adicionar indicador</button>' + (prev && Object.keys(prev.goals).length ? '<button class="btn o" data-a="copygoals">Copiar metas do mês anterior</button>' : '') + '</div></div>';
}
afterRender[2] = () => {
  wireSellerGoals();
  const m = month(ym);
  document.querySelectorAll('input[data-goal]').forEach((inp) => inp.addEventListener('input', () => {
    const v = parseNumber(inp.value); if (v == null) delete m.goals[inp.dataset.goal]; else m.goals[inp.dataset.goal] = v; save();
  }));
};

function indicatorDialog(existing) {
  let type = existing?.type ?? 'MOEDA';
  const lv = (existing?.levels || []).map((l) => ({ ...l }));
  const body = `<label class="f">Nome do indicador</label><input class="txt" id="indname" value="${esc(existing?.name ?? '')}" placeholder="Ex.: Faturamento, Clientes novos, Ticket médio">
    <label class="f" style="margin-top:14px">Tipo de valor</label><div id="types"></div>
    <label class="row" style="margin-top:12px;gap:8px;cursor:pointer"><input type="checkbox" id="indinv" ${existing?.inverse ? 'checked' : ''} style="width:20px;height:20px"><span>Quanto menor, melhor <span class="sub">(ex.: inadimplência)</span></span></label>
    <label class="row" style="margin-top:8px;gap:8px;cursor:pointer"><input type="checkbox" id="indaon" ${existing?.allOrNothing ? 'checked' : ''} style="width:20px;height:20px"><span>Tudo ou nada <span class="sub">(bateu a meta = 100%, não bateu = 0%)</span></span></label>
    <label class="row" style="margin-top:8px;gap:8px;cursor:pointer"><input type="checkbox" id="indavg" ${existing?.avg ? 'checked' : ''} style="width:20px;height:20px"><span>Média do mês, não soma <span class="sub">(ex.: itens por cliente; meta dia = a própria meta)</span></span></label>
    <label class="row" style="margin-top:8px;gap:8px;cursor:pointer"><input type="checkbox" id="indgate" ${existing?.gate ? 'checked' : ''} style="width:20px;height:20px"><span>Trava a comissão <span class="sub">(se não bater esta meta, a comissão do mês zera)</span></span></label>
    <label class="f" style="margin-top:14px">Meta de ${monthName(ym)}</label><input class="num" inputmode="decimal" id="indgoal" value="${esc(fmtIn(existing ? month(ym).goals[existing.id] : null))}" placeholder="0">
    <h3 style="margin-top:18px">Comissão</h3>${EDIT ? '<p class="sub"><b>Vale igual para todos os vendedores da empresa.</b></p>' : ''}<p class="sub">Quanto você ganha ao atingir cada % da meta. Ex.: 90% da meta → R$ 300; 100% → R$ 500. Em cada nível, escolha se o ganho é valor fixo (R$), percentual (%) ou pelo realizado. Deixe sem níveis se este indicador não paga comissão.</p>
    <div id="clevels"></div><button class="btn o" data-x="addlv" style="margin-top:6px">+ Adicionar nível</button>` +
    (existing ? `<label class="f" style="margin-top:14px">Ícone</label><div class="row">${iconHtml(existing, 'lg', true)}<button class="btn o" data-x="pick">${iconSrc(existing.id) ? 'Trocar imagem' : 'Escolher imagem'}</button>${iconSrc(existing.id) ? '<button class="btn r" data-x="rm">Remover</button>' : ''}</div>` : '');
  const sh = modal(existing ? 'Editar indicador' : 'Novo indicador', body, [
    ['Cancelar', 'o', null],
    ['Salvar', '', (sh) => {
      const n = $('#indname', sh).value.trim();
      if (!n) { $('#indname', sh).placeholder = 'Informe um nome'; $('#indname', sh).focus(); return false; }
      let ind = existing; if (ind) { ind.name = n; ind.type = type; } else { ind = { id: newId(), name: n, type }; S.indicators.push(ind); }
      if ($('#indinv', sh).checked) ind.inverse = true; else delete ind.inverse;
      if ($('#indaon', sh).checked) ind.allOrNothing = true; else delete ind.allOrNothing;
      if ($('#indavg', sh).checked) ind.avg = true; else delete ind.avg;
      if ($('#indgate', sh).checked) ind.gate = true; else delete ind.gate;
      delete ind.commMode; delete ind.commPct; ind.levels = lv.filter((l) => l.pct > 0).sort((a, b) => a.pct - b.pct);
      const gv = parseNumber($('#indgoal', sh).value); const gm = month(ym); if (gv == null) delete gm.goals[ind.id]; else gm.goals[ind.id] = gv;
      save(); render();
    }],
  ]);
  const paintLv = levelsEditor($('#clevels', sh), lv, () => type);
  sh.querySelector('[data-x=addlv]').addEventListener('click', () => { addLevel(lv); paintLv(); });
  const paint = () => { $('#types', sh).innerHTML = Object.entries(TYPES).filter(([k]) => k !== 'PERCENTUAL').map(([k, l]) => `<div class="opt ${k === type ? 'sel' : ''}" data-t="${k}">${k === type ? '◉' : '○'}&nbsp; ${l}</div>`).join(''); };
  paint();
  $('#types', sh).addEventListener('click', (e) => { const t = e.target.closest('[data-t]'); if (t) { type = t.dataset.t; paint(); paintLv(); } });
  sh.querySelector('[data-x=pick]')?.addEventListener('click', () => { closeModal(); pickIcon(existing.id); });
  sh.querySelector('[data-x=rm]')?.addEventListener('click', () => { delete S.icons[existing.id]; save(); closeModal(); render(); });
  if (!existing) setTimeout(() => $('#indname', sh).focus(), 50);
}

// Editor de níveis de comissão (usado no indicador e na comissão em massa)
function addLevel(lv) { const last = lv.reduce((a, l) => (!a || l.pct > a.pct ? l : a), null); lv.push({ pct: last ? last.pct + 10 : 100, value: last ? last.value : 0, unit: last ? last.unit : 0 }); }
function levelsEditor(box, lv, typeOf) {
  const paint = () => {
    const type = typeOf();
    box.innerHTML = lv.map((l, i) => `<div style="padding:6px 0"><div class="row" style="gap:6px"><span style="margin:0">${i + 1}º nível: a partir de</span><input class="num" inputmode="decimal" data-lp="${i}" value="${esc(fmtIn(l.pct))}" placeholder="100" style="flex:1;min-width:0"><span style="margin:0">% da meta</span><button class="link r" data-x="rmlv" data-i="${i}" style="font-size:1.2em">✕</button></div>
      <div class="row" style="gap:6px;margin-top:4px"><span style="margin:0">ganho</span><input class="num" inputmode="decimal" data-lv="${i}" value="${esc(fmtIn(l.value))}" placeholder="0" style="flex:1;min-width:0"><span class="seg">${Comm.unitLabels(type).map((t, u) => `<button data-x="unit" data-i="${i}" data-u="${u}" class="${l.unit === u ? 'on' : ''}">${t}</button>`).join('')}</span></div></div>`).join('') || '<p class="sub" style="margin:4px 0">Sem comissão</p>';
  };
  paint();
  box.addEventListener('input', (e) => { const t = e.target; const v = parseNumber(t.value); if (t.dataset.lp != null && v != null) lv[+t.dataset.lp].pct = v; if (t.dataset.lv != null) lv[+t.dataset.lv].value = v ?? 0; });
  box.addEventListener('click', (e) => { const t = e.target.closest('[data-x=rmlv]'); if (t) { lv.splice(+t.dataset.i, 1); paint(); } const u = e.target.closest('[data-x=unit]'); if (u) { lv[+u.dataset.i].unit = +u.dataset.u; paint(); } });
  return paint;
}
// Comissão em massa: uma tela com a regra de todos os indicadores; vale igual para todos os vendedores da empresa
function commissionCard() {
  if (!EDIT || !S.indicators.length) return '';
  return `<div class="card"><h3>💰 Comissão da empresa</h3><p class="sub">A comissão é <b>uma só para todos os vendedores</b> desta empresa (a meta é que é individual). Configure aqui a regra de todos os indicadores de uma vez.</p>` +
    S.indicators.map((ind) => `<div class="sub" style="margin:2px 0"><b>${indName(ind)}:</b> ${ind.levels?.length ? esc(Comm.summary(ind.levels, ind.type)) : 'sem comissão'}</div>`).join('') +
    '<div class="btns" style="margin-top:8px"><button class="btn" data-a="commall">Configurar comissão de todos</button></div></div>';
}
function commissionAllDialog() {
  const work = S.indicators.map((ind) => ({ ind, lv: (ind.levels || []).map((l) => ({ ...l })) }));
  const body = '<p class="sub">Vale igual para todos os vendedores desta empresa. Ex.: 90% da meta → R$ 300; 100% → R$ 500. Deixe sem níveis o indicador que não paga comissão.</p>' +
    work.map((w, i) => `<div style="border-top:1px solid var(--line);margin-top:10px;padding-top:8px"><div class="b">${esc(w.ind.name)}</div><div data-box="${i}"></div>
      <div class="btns" style="margin-top:4px"><button class="btn o" data-x="add" data-i="${i}">+ Nível</button>${i === 0 && work.length > 1 ? '<button class="btn o" data-x="copy">Usar esta regra em todos</button>' : ''}</div></div>`).join('');
  const sh = modal('💰 Comissão de todos', body, [
    ['Cancelar', 'o', null],
    ['Salvar', '', () => {
      for (const w of work) { delete w.ind.commMode; delete w.ind.commPct; w.ind.levels = w.lv.filter((l) => l.pct > 0).sort((a, b) => a.pct - b.pct); }
      save(); render(); toast('Comissão salva para todos os vendedores');
    }],
  ]);
  const painters = work.map((w, i) => levelsEditor(sh.querySelector(`[data-box="${i}"]`), w.lv, () => w.ind.type));
  sh.querySelectorAll('[data-x=add]').forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.i; addLevel(work[i].lv); painters[i](); }));
  sh.querySelector('[data-x=copy]')?.addEventListener('click', () => {
    const src = work[0].lv;
    work.forEach((w, i) => { if (!i) return; w.lv.splice(0, w.lv.length, ...src.map((l) => ({ ...l, unit: l.unit < Comm.unitLabels(w.ind.type).length ? l.unit : 0 }))); painters[i](); });
    toast('Regra copiada para todos os indicadores');
  });
}

function pickFile(accept, cb) {
  const f = $('#filepick'); f.value = ''; f.accept = accept;
  f.onchange = () => { if (f.files[0]) cb(f.files[0]); };
  f.click();
}

function pickIcon(id) {
  pickFile('image/*', async (file) => {
    try {
      const url = URL.createObjectURL(file);
      const img = await new Promise((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = err; i.src = url; });
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      const cv = document.createElement('canvas'); cv.width = cv.height = 192;
      cv.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 192, 192);
      URL.revokeObjectURL(url);
      S.icons[id] = cv.toDataURL('image/png').split(',')[1];
      save(); render(); toast('Ícone atualizado');
    } catch (e) { toast('Não foi possível usar essa imagem'); }
  });
}

function pickBanner() {
  pickFile('image/*', async (file) => {
    try {
      const url = URL.createObjectURL(file);
      const img = await new Promise((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = err; i.src = url; });
      const f = Math.min(1, 1200 / img.naturalWidth);
      const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(img.naturalWidth * f)); cv.height = Math.max(1, Math.round(img.naturalHeight * f));
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      S.companyBanner = cv.toDataURL('image/jpeg', 0.82).split(',')[1];
      save(); render(); toast('Banner atualizado');
    } catch (e) { toast('Não foi possível usar essa imagem'); }
  });
}
function pickLogo() {
  pickFile('image/*', async (file) => {
    try {
      const url = URL.createObjectURL(file);
      const img = await new Promise((ok, err) => { const i = new Image(); i.onload = () => ok(i); i.onerror = err; i.src = url; });
      const f = Math.min(1, 512 / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(img.naturalWidth * f)); cv.height = Math.max(1, Math.round(img.naturalHeight * f));
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      S.companyLogo = cv.toDataURL('image/png').split(',')[1];
      save(); render(); toast('Logo atualizado');
    } catch (e) { toast('Não foi possível usar essa imagem'); }
  });
}

// ======================================================= EXCEL
const typeNames = { MOEDA: 'Valor (R$)', NUMERO: 'Quantidade', PERCENTUAL: 'Percentual (%)' };
function parseType(s) {
  const t = String(s ?? '').toLowerCase().trim(); if (!t) return null;
  if (t.startsWith('val') || t.includes('r$') || t.startsWith('moe') || t.startsWith('din')) return 'MOEDA';
  if (t.startsWith('qtd') || t.startsWith('quant') || t.startsWith('núm') || t.startsWith('num')) return 'NUMERO';
  if (t.startsWith('perc') || t.includes('%')) return 'NUMERO';
  return null;
}
function parseMonth(v) {
  if (v == null) return null;
  const ok = (y, m) => (y > 1900 && m >= 1 && m <= 12 ? { y, m } : null);
  if (typeof v === 'number') { if (v < 20000 || v > 80000) return null; const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1 }; }
  const s = String(v).trim().toLowerCase(); let r;
  if ((r = s.match(/^(\d{4})[-/.](\d{1,2})$/))) return ok(+r[1], +r[2]);
  if ((r = s.match(/^(\d{1,2})[-/.](\d{4})$/))) return ok(+r[2], +r[1]);
  if ((r = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) return ok(+r[3], +r[2]);
  if ((r = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return ok(+r[1], +r[2]);
  const ab = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  if ((r = s.match(/^([a-zç]+)\.?[\s/\-de]*(\d{4})$/))) { const i = ab.findIndex((a) => r[1].startsWith(a)); if (i >= 0) return ok(+r[2], i + 1); }
  return null;
}
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}
async function shareOrDownload(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  download(blob, name);
}
function exportExcel() {
  const rows = [EDIT ? ['Mês', 'Indicador', 'Tipo', 'Meta', 'Vendedor (e-mail)', 'Nome do vendedor'] : ['Mês', 'Indicador', 'Tipo', 'Meta']];
  const keys = Object.keys(S.months).filter((k) => Object.keys(S.months[k].goals).length).sort();
  for (const k of keys) for (const ind of S.indicators) { const g = S.months[k].goals[ind.id]; if (g != null) rows.push([k, ind.name, typeNames[ind.type], g]); }
  if (!keys.length) for (const ind of S.indicators) rows.push([ymKey(nowYm()), ind.name, typeNames[ind.type], null]);
  if (EDIT && EDIT.sellers.length) {
    // metas por vendedor: meses com meta + mês atual; em branco = usa a meta padrão (linha sem vendedor)
    const sk = [...new Set([...keys, ...Object.keys(EDIT.sellerGoals || {}), ymKey(nowYm())])].sort();
    for (const k of sk) for (const sl of EDIT.sellers) for (const ind of S.indicators) {
      const g = EDIT.sellerGoals?.[k]?.[sl.email]?.[ind.id];
      rows.push([k, ind.name, typeNames[ind.type], g ?? null, sl.email, sl.name || '']);
    }
  }
  const inds = [['Indicador', 'Tipo'], ...S.indicators.map((i) => [i.name, typeNames[i.type]])];
  const comm = [['Indicador', 'Tipo', 'Nível', 'A partir de (% da meta)', 'Ganho', 'Forma do ganho']];
  for (const ind of S.indicators) {
    const lv = [...(ind.levels || [])].sort((a, b) => a.pct - b.pct);
    if (!lv.length) comm.push([ind.name, typeNames[ind.type], 1, null, null, null]);
    lv.forEach((l, i) => comm.push([ind.name, typeNames[ind.type], i + 1, l.pct, l.value, Comm.unitLabels(ind.type)[Math.max(0, Math.min(2, l.unit | 0))]]));
  }
  const help = [['Como usar'], ['Na aba Metas, uma linha por mês e indicador.'], ...(EDIT ? [['Vendedor (e-mail): vazio = meta padrão da empresa. Com e-mail = meta só daquele vendedor (meta vazia = ele usa a padrão).']] : []), ['Mês: AAAA-MM (ex.: 2026-12) ou MM/AAAA (ex.: 12/2026).'], ['Tipo: Valor (R$) ou Quantidade.'], ['Indicador com nome novo é criado ao importar. Linhas com meta vazia são ignoradas.'], [''],
    ['Aba Comissão: uma linha por nível de cada indicador.'], ['A partir de (% da meta): só o número. Ex.: 100 = ao bater 100% da meta.'], ['Ganho: o valor que você ganha naquele nível.'],
    ['Forma do ganho: R$ fixo, %, % das vendas (indicador em R$) ou R$ por unidade (indicador de quantidade).'], ['Ao importar, os níveis de cada indicador que aparece na aba Comissão são trocados pelos da planilha. Deixe o % vazio para tirar a comissão.']];
  const t = today();
  shareOrDownload(XLSX.write([['Metas', rows], ['Comissão', comm], ['Indicadores', inds], ['Ajuda', help]], [12, 32, 18, 16, 14, 18]), `metas-${t.y}-${pad2(t.m)}-${pad2(t.d)}.xlsx`);
}
function parseUnitCell(v) {
  const t = String(v ?? '').toLowerCase().trim();
  if (t.includes('fix')) return 0;
  if (t.includes('venda') || t.includes('unidade') || t.includes('realiz') || t.includes('por un')) return 2;
  if (t.includes('%') || t.startsWith('perc')) return 1;
  return 0;
}
async function importCommSheet(buf) {
  const has = await XLSX.sheetNames(buf);
  const name = has.find((n) => ['comissão', 'comissao'].includes(n.toLowerCase()));
  if (!name) return { n: 0, created: 0, skipped: [] };
  const rows = await XLSX.read(buf, name);
  const header = (rows[0] || []).map((x) => String(x ?? '').toLowerCase().trim());
  const find = (...k) => header.findIndex((h) => k.some((x) => h.startsWith(x)));
  const pick = (i, d) => (i >= 0 ? i : d);
  const cI = pick(find('indicador'), 0), cT = find('tipo'), cP = pick(find('a partir', '%', 'percent'), 3), cV = pick(find('ganho', 'valor'), 4), cU = pick(find('forma', 'unidade'), 5);
  const num = (v) => (typeof v === 'number' ? v : v == null || String(v).trim() === '' ? null : parseNumber(String(v).replace('%', '').trim()));
  const map = new Map(); const skipped = []; let created = 0;
  rows.slice(1).forEach((r, i) => {
    const nm = String((r || [])[cI] ?? '').trim(); if (!nm) return;
    let ind = S.indicators.find((x) => x.name.trim().toLowerCase() === nm.toLowerCase());
    if (!ind) { ind = { id: newId() + 100 + created, name: nm, type: (cT >= 0 && parseType(r[cT])) || 'MOEDA', levels: [] }; S.indicators.push(ind); created++; }
    if (!map.has(ind)) map.set(ind, []);
    let pct = num(r[cP]); if (pct == null) return;
    if (typeof r[cP] === 'number' && pct > 0 && pct <= 3) pct *= 100; // célula em % no Excel (1 = 100%)
    const v = num(r[cV]); if (v == null) { skipped.push(`Comissão, linha ${i + 2}: sem ganho`); return; }
    map.get(ind).push({ pct, value: v, unit: parseUnitCell(r[cU]) });
  });
  map.forEach((l, ind) => { ind.levels = l.sort((a, b) => a.pct - b.pct); });
  return { n: map.size, created, skipped };
}
function importExcel() {
  pickFile('.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', async (file) => {
    const backup = JSON.stringify(S);
    try {
      const rows = await XLSX.read(await file.arrayBuffer(), 'Metas');
      if (!rows.length) throw new Error('Planilha vazia');
      const header = (rows[0] || []).map((x) => String(x ?? '').toLowerCase().trim());
      const find = (...k) => header.findIndex((h) => k.some((x) => h.startsWith(x)));
      const hasHeader = header.some((x) => x.startsWith('mês') || x.startsWith('mes') || x.startsWith('indicador') || x.startsWith('meta'));
      const cM = find('mês', 'mes') >= 0 ? find('mês', 'mes') : 0, cI = find('indicador', 'nome') >= 0 ? find('indicador', 'nome') : 1;
      const cT = find('tipo') >= 0 ? find('tipo') : (hasHeader ? -1 : 2), cG = find('meta', 'valor') >= 0 ? find('meta', 'valor') : 3;
      const cS = hasHeader ? find('vendedor', 'e-mail', 'email') : -1; let sgoals = 0;
      let goals = 0, created = 0; const skipped = [], months = new Set();
      rows.slice(hasHeader ? 1 : 0).forEach((r, i) => {
        const line = i + (hasHeader ? 2 : 1);
        if (!r || r.every((x) => x == null || String(x).trim() === '')) return;
        const mym = parseMonth(r[cM]); const name = String(r[cI] ?? '').trim();
        const gc = r[cG]; const goal = typeof gc === 'number' ? gc : gc == null ? null : parseNumber(gc);
        if (!mym) { skipped.push(`linha ${line}: mês inválido`); return; }
        if (!name) { skipped.push(`linha ${line}: sem indicador`); return; }
        if (goal == null) return;
        const type = cT >= 0 ? parseType(r[cT]) : null;
        let ind = S.indicators.find((x) => x.name.trim().toLowerCase() === name.toLowerCase());
        if (!ind) { ind = { id: newId() + created, name, type: type || 'MOEDA' }; S.indicators.push(ind); created++; } else if (type) ind.type = type;
        const sv = cS >= 0 ? String(r[cS] ?? '').trim().toLowerCase() : '';
        if (sv) {
          const sl = EDIT && EDIT.sellers.find((x) => x.email.toLowerCase() === sv || (x.name || '').trim().toLowerCase() === sv);
          if (!EDIT) { skipped.push(`linha ${line}: meta de vendedor (importe pelo Painel Master)`); return; }
          if (!sl) { skipped.push(`linha ${line}: vendedor ${sv} não cadastrado na empresa`); return; }
          ((EDIT.sellerGoals[ymKey(mym)] ||= {})[sl.email] ||= {})[ind.id] = goal; months.add(ymKey(mym)); sgoals++; return;
        }
        month(mym).goals[ind.id] = goal; months.add(ymKey(mym)); goals++;
      });
      const cm = await importCommSheet(await file.arrayBuffer()); created += cm.created; skipped.push(...cm.skipped);
      save(); render();
      let msg = `${goals} metas importadas`;
      if (sgoals) msg += ` e ${sgoals} metas por vendedor`;
      if (months.size) msg += ' (' + [...months].sort().map((k) => monthName(parseYm(k))).join(', ') + ')';
      if (created) msg += `.<br>${created} indicador(es) novo(s) criado(s)`;
      if (cm.n) msg += `.<br>Comissão atualizada em ${cm.n} indicador(es)`;
      if (skipped.length) msg += '.<br><br>Linhas ignoradas:<br>' + skipped.slice(0, 10).map(esc).join('<br>');
      modal('Importação concluída', `<p>${msg}</p>`, [['OK', '', null]]);
    } catch (e) {
      S = normalize(JSON.parse(backup)); save(); render();
      modal('Não foi possível importar', `<p>Confira se o arquivo é .xlsx com as colunas Mês, Indicador, Tipo e Meta.</p><p class="sub">Detalhe: ${esc(e.message)}</p>`, [['OK', '', null]]);
    }
  });
}

// ======================================================= HISTÓRICO
function historico() {
  const entries = Object.entries(S.months).filter(([, v]) => hasAnyData(v)).map(([k, v]) => [parseYm(k), v]);
  if (!entries.length) return '<div class="card"><h3>Ainda não há histórico.</h3><p class="sub">Os meses aparecem aqui assim que você cadastrar metas ou lançar o realizado.</p></div>';
  const withAvg = entries.map(([mym, md]) => {
    const rs = S.indicators.map((i) => [i, result(i, md, mym)]); const g = rs.filter((x) => x[1].goal > 0);
    return [mym, md, rs, g.length ? g.reduce((a, x) => a + x[1].pct, 0) / g.length : 0];
  });
  const o = S.historyOrder;
  withAvg.sort(o === 1 ? (a, b) => ymCmp(a[0], b[0]) : o === 2 ? (a, b) => b[3] - a[3] : o === 3 ? (a, b) => a[3] - b[3] : (a, b) => ymCmp(b[0], a[0]));
  let h = `<div class="row" style="margin-bottom:6px"><span class="muted">Meses:</span><button class="btn o" data-a="horder">${HIST_ORDERS[o]} ▾</button></div>` + sortSelector();
  for (const [mym, , rs, avg] of withAvg) {
    const g = rs.filter((x) => x[1].goal > 0).map((x) => x[1].pct), cnt = [g.filter((p) => p >= 100).length, g.filter((p) => p >= 95 && p < 100).length, g.filter((p) => p >= 90 && p < 95).length, g.filter((p) => p < 90).length];
    const FX = [['100%', '#22C55E'], ['95%', '#A3E635'], ['90%', '#FBBF24'], ['< 90%', '#F87171']];
    h += `<div class="card"><div class="top"><span class="n">${monthName(mym)}</span><span class="sub" style="margin:0">${g.length} metas</span>${hComm(rs)}<span class="csum">${FX.map(([l, c], i) => `<i style="--fc:${c}" title="${l}">${cnt[i]}</i>`).join('')}</span></div>
      <div class="hfx">${FX.map(([l, c], i) => `<div style="--fc:${c}"><b>${cnt[i]}</b><span>${l}</span></div>`).join('')}</div><div style="height:6px"></div>`;
    h += '<div class="tblwrap"><table class="mt"><tr><th>Indicador</th><th>Meta</th><th>Real</th><th>%</th></tr>';
    for (const [ind, r] of sorted(rs, S.sortMode))
      h += `<tr><td class="nm"><div class="icn">${iconHtml(ind, 'sm', true)}<span>${indName(ind)}</span></div></td><td>${r.goal > 0 ? fmtShort(r.goal, ind.type) : '—'}</td><td><b>${fmtShort(r.done, ind.type)}</b></td><td>${r.goal > 0 ? lamp(fPct.format(r.pct) + '%', bandColor(r.pct)) : '—'}</td></tr>`;
    h += '</table></div>';
    h += `<div class="btns" style="margin-top:12px"><button class="btn o" data-a="hpainel" data-v="${ymKey(mym)}">Ver no painel</button><button class="btn o" data-a="hdias" data-v="${ymKey(mym)}">Dia a dia</button></div></div>`;
  }
  return h;
}
function dayHistory(k) {
  const mym = parseYm(k), md = S.months[k]; const days = Object.keys(md.actuals).map(Number).sort((a, b) => a - b);
  let b = days.length ? '' : '<p class="muted">Nenhum lançamento neste mês.</p>';
  for (const d of days) {
    b += `<div class="b" style="padding-top:10px">${dayLabel(mym, d)}</div>`;
    for (const ind of S.indicators) { const v = md.actuals[d]?.[ind.id]; if (v == null) continue; b += dayLine(ind, v, dayTarget(ind, md, d, mym)); }
  }
  b += '<p class="sub" style="margin-top:10px">✓ = bateu a meta dia daquele dia. Meta dia = o que faltava ÷ dias úteis restantes até a data-alvo.</p>';
  modal(`Dia a dia · ${monthName(mym)}`, b, [['Fechar', '', null]]);
}

// ======================================================= CORES
function cores() {
  const p = S.palette;
  if (LOCKED()) return contaCard() + masterCard() + `<div class="card"><h3>Tamanho da fonte</h3><p class="sub">Também dá para ajustar pelos botões A− e A+ no topo de qualquer tela.</p><div class="stepper"><button class="btn o" data-a="font" data-v="-1">A−</button><b>${Math.round(S.fontScale * 100)}%</b><button class="btn o" data-a="font" data-v="1">A+</button></div></div>` + `<div class="footer">Minhas Metas · versão web ${APP_VERSION}</div>`;
  let h = (EDIT ? '' : contaCard() + masterCard()) + `<div class="card"><h3>Empresa</h3><p class="sub">O logo e o nome aparecem no topo do app.</p><div class="row" style="gap:12px;margin-top:8px">` +
    (S.companyLogo ? `<img data-a="logo" src="data:image/png;base64,${S.companyLogo}" alt="Logo" style="height:64px;max-width:180px;object-fit:contain;background:#fff;border-radius:10px;padding:4px;border:1px solid var(--line);cursor:pointer">`
      : '<div data-a="logo" style="width:64px;height:64px;border:1.5px solid var(--text2);border-radius:10px;display:flex;align-items:center;justify-content:center;color:var(--text2);font-weight:700;font-size:.85em;cursor:pointer">LOGO</div>') +
    `<div style="display:flex;flex-direction:column;gap:6px"><button class="btn o" data-a="logo">${S.companyLogo ? 'Trocar logo' : 'Escolher logo'}</button>${S.companyLogo ? '<button class="btn r" data-a="logorm">Remover logo</button>' : ''}</div></div>
    <div class="row" style="margin-top:12px"><span style="flex:1">Posição do logo</span><span class="seg">${[['left', 'Esquerda'], ['center', 'Centro'], ['right', 'Direita']].map(([k, l]) => `<button data-a="logopos" data-v="${k}" class="${S.logoPos === k ? 'on' : ''}">${l}</button>`).join('')}</span></div>
    <div class="row" style="margin-top:8px"><span style="flex:1">Tamanho do logo</span><button class="btn o" data-a="logosize" data-v="-12">−</button><b style="min-width:52px;text-align:center">${S.logoSize}px</b><button class="btn o" data-a="logosize" data-v="12">+</button></div>
    <label class="f" style="margin-top:12px">Ícones do menu de baixo</label><div class="seg" style="flex-wrap:wrap">${NAV_STYLES.map(([k, l]) => `<button data-a="navstyle" data-v="${k}" class="${String(S.navStyle || '4') === k ? 'on' : ''}">${k} · ${l}</button>`).join('')}</div>
    <label class="f" style="margin-top:12px">Intensidade do pulso</label><div class="row"><input type="range" id="pulse" min="0" max="10" step="1" value="${S.pulse ?? 6}" style="flex:1;accent-color:var(--primary)"><b id="pulsev" style="min-width:96px;text-align:right">${PULSE_NAMES[S.pulse ?? 6]}</b></div><p class="sub" style="margin:2px 0 0">Vale para o mês no topo e para as metas abaixo de 100% no Painel.</p>
    <label class="f" style="margin-top:12px">Fonte do app</label><p class="sub">Vale para todas as telas desta empresa.</p>
    <div class="fontgrid">${FONTS.map((f) => `<button data-a="fontfam" data-v="${f}" class="${S.fontFamily === f ? 'on' : ''}" style="font-family:'${f}',sans-serif"><b>${f}</b><small>${FONT_INFO[f][0]}</small><span>Metas 12.570 · 81,4%</span></button>`).join('')}</div>
    <label class="f" style="margin-top:12px">Banner do topo</label><p class="sub">Imagem larga que aparece no fundo do topo do app (ex.: 1200 × 400).</p>
    ${S.companyBanner ? `<img src="data:image/jpeg;base64,${S.companyBanner}" alt="Banner" style="width:100%;max-height:120px;object-fit:cover;border-radius:10px;border:1px solid var(--line)">` : ''}
    <div class="btns"><button class="btn o" data-a="banner">${S.companyBanner ? 'Trocar banner' : 'Escolher banner'}</button>${S.companyBanner ? '<button class="btn r" data-a="bannerrm">Remover banner</button>' : ''}</div>
    <label class="f">Nome da empresa</label><input class="txt" id="compname" value="${esc(S.companyName)}" placeholder="Ex.: Minha Empresa Ltda">
    <div class="row" style="margin-top:10px"><span style="flex:1">Tamanho do nome</span><button class="btn o" data-a="compsize" data-v="-2">−</button><b style="min-width:40px;text-align:center">${S.companySize}</b><button class="btn o" data-a="compsize" data-v="2">+</button></div></div>`;
  h += '<div class="card"><h3>Cores do % da meta</h3><p class="sub">Cada faixa vale a partir do % indicado até a próxima faixa. Toque na bolinha para trocar a cor.</p><div id="bands">';
  [...S.bands].sort((a, b) => a.min - b.min).forEach((b) => {
    const i = S.bands.indexOf(b);
    h += `<div class="band"><label class="swatch" style="background:${toCss(b.color)};position:relative;overflow:hidden"><input type="color" data-band-color="${i}" value="${toCss(b.color).toLowerCase()}" style="opacity:0;position:absolute;inset:0;width:100%;height:100%;border:0"></label>
      <span class="muted">a partir de</span><input class="num" inputmode="decimal" data-band-min="${i}" value="${esc(fmtIn(b.min))}"><span style="flex:1">%</span>
      ${S.bands.length > 1 ? `<button class="link r" data-a="bdel" data-v="${i}" style="font-size:1.2em">✕</button>` : ''}</div>`;
  });
  h += '</div><p class="sub" style="margin-top:8px">Prévia</p><div class="preview" id="preview"></div>';
  h += '<div class="btns" style="margin-top:10px"><button class="btn" data-a="badd">+ Adicionar faixa</button><button class="btn g" data-a="breset">Restaurar padrão</button></div><p class="sub" style="margin-top:6px">As faixas são salvas enquanto você digita e reordenadas quando você volta a esta tela.</p></div>';
  h += `<div class="card"><h3>Tamanho da fonte</h3><p class="sub">Também dá para ajustar pelos botões A− e A+ no topo de qualquer tela.</p><div class="stepper"><button class="btn o" data-a="font" data-v="-1">A−</button><span class="val" style="font-size:1.4em;min-width:80px">${Math.round(S.fontScale * 100)}%</span><button class="btn o" data-a="font" data-v="1">A+</button><button class="btn g" data-a="font" data-v="0">Normal</button></div></div>`;
  if (!EDIT) h += `<div class="card"><h3>Backup dos dados</h3><p class="sub">Os dados ficam só neste aparelho. Exporte para guardar uma cópia ou passar para outro aparelho. O backup é o mesmo do app Android: dá para levar os dados de um para o outro.</p>
    <div class="btns"><button class="btn" data-a="bkout">Exportar</button><button class="btn o" data-a="bkcopy">Copiar texto</button><button class="btn o" data-a="bkin">Importar</button></div></div>`;
  return h + '<div class="footer">Minhas Metas · versão web 1.4</div>';
}
function paintPreview() {
  const el = $('#preview'); if (!el) return;
  el.innerHTML = [30, 60, 75, 85, 95, 100, 120].map((x) => pill(x + '%', bandColor(x))).join('');
}
afterRender[4] = () => {
  const pr = $('#pulse'); if (pr) { pr.addEventListener('input', () => { const n = +pr.value; applyPulse(n); $('#pulsev').textContent = PULSE_NAMES[n]; }); pr.addEventListener('change', () => { S.pulse = +pr.value; save(); }); }
  if (EDIT || !LOCKED()) FONTS.forEach(loadFont);
  paintPreview();
  const cn = $('#compname');
  if (isMaster() && !EDIT) masterCompanies();
  if (!cn) return;
  cn.addEventListener('input', () => { S.companyName = cn.value.trim(); save(); const t = $('#hdr .t'); if (t) t.textContent = S.companyName || 'Minhas Metas'; });
  $('#compcolor')?.addEventListener('change', (e) => { S.companyColor = fromCss(e.target.value); save(); render(); });
  document.querySelectorAll('[data-band-min]').forEach((inp) => inp.addEventListener('input', () => { const v = parseNumber(inp.value); if (v == null) return; S.bands[+inp.dataset.bandMin].min = v; save(); paintPreview(); }));
  document.querySelectorAll('[data-band-color]').forEach((inp) => inp.addEventListener('input', () => {
    S.bands[+inp.dataset.bandColor].color = fromCss(inp.value); inp.parentElement.style.background = inp.value; save(); paintPreview();
  }));
  document.querySelectorAll('[data-pal]').forEach((inp) => {
    inp.addEventListener('input', () => { S.palette[inp.dataset.pal] = fromCss(inp.value); save(); applyTheme(); inp.parentElement.style.background = inp.value; });
    inp.addEventListener('change', () => render());
  });
};

// ======================================================= backup
function backupText() { return JSON.stringify({ ...S, icons: S.icons }); }
function importBackupText(text) {
  const o = JSON.parse(text);
  if (!o.indicators) throw new Error('não é um backup do app');
  S = normalize(o); save(); render();
}
function backupDialog() {
  modal('Importar backup', `<p class="sub">Escolha o arquivo de backup (.json) ou cole o texto exportado. Isso substitui todos os dados atuais.</p>
    <div class="btns"><button class="btn o" data-x="file">Escolher arquivo</button></div><textarea id="bktext" rows="6" style="width:100%;margin-top:10px;font-size:16px;background:transparent;color:var(--text);border:1px solid var(--line);border-radius:8px" placeholder="…ou cole aqui o texto do backup"></textarea>`,
  [['Cancelar', 'o', null], ['Importar', '', (sh) => {
    try { importBackupText($('#bktext', sh).value.trim()); toast('Backup importado'); } catch (e) { toast('Texto inválido: backup não importado'); return false; }
  }]]);
  $('.overlay [data-x=file]').addEventListener('click', () => pickFile('.json,application/json,text/plain', async (f) => {
    try { importBackupText(await f.text()); closeModal(); toast('Backup importado'); } catch (e) { toast('Arquivo inválido: backup não importado'); }
  }));
}

// ======================================================= modal / toast
function modal(title, body, actions) {
  closeModal();
  const ov = document.createElement('div'); ov.className = 'overlay';
  ov.innerHTML = `<div class="sheet" role="dialog"><h2>${esc(title)}</h2>${body}<div class="actions"></div></div>`;
  const sh = ov.firstChild; const act = sh.querySelector('.actions');
  for (const [label, cls, fn] of actions) {
    const b = document.createElement('button'); b.className = 'btn ' + cls; b.textContent = label;
    b.onclick = () => { if (fn && fn(sh) === false) return; closeModal(); };
    act.appendChild(b);
  }
  // Só fecha se o clique começar e terminar no fundo (selecionar texto e soltar fora da caixa não fecha)
  let downOnBg = false;
  ov.addEventListener('pointerdown', (e) => { downOnBg = e.target === ov; });
  ov.addEventListener('click', (e) => { if (e.target === ov && downOnBg && !ov.dataset.lock) closeModal(); downOnBg = false; });
  document.body.appendChild(ov);
  return sh;
}
function closeModal() { document.querySelectorAll('.overlay').forEach((o) => o.remove()); }
function choose(title, options, selected, cb) {
  const sh = modal(title, options.map((o, i) => `<div class="opt ${i === selected ? 'sel' : ''}" data-i="${i}">${i === selected ? '◉' : '○'}&nbsp; ${esc(o)}</div>`).join(''), [['Cancelar', 'o', null]]);
  sh.addEventListener('click', (e) => { const t = e.target.closest('[data-i]'); if (t) { closeModal(); cb(+t.dataset.i); } });
}
let toastT;
function toast(s) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = document.createElement('div'); t.className = 'toast'; t.textContent = s; document.body.appendChild(t);
  clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 2500);
}

// ======================================================= ações (delegação de cliques)
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]'); if (!el || el.closest('.overlay')) return;
  const a = el.dataset.a, v = el.dataset.v; const m = () => month(ym);
  const setX = (x) => { const mm = m(); mm.daysBefore = Math.min(Math.max(x, 0), Math.max(0, mm.workDays.length - 1)); S.defaultDaysBefore = mm.daysBefore; save(); render(); };
  switch (a) {
    case 'tab': tab = +v; render(); $('#main').scrollTop = 0; break;
    case 'collapse': {
      const card = el.closest('.card'); const k = card.dataset.key; const on = !card.classList.contains('collapsed');
      card.classList.toggle('collapsed', on); S.collapsed = S.collapsed.filter((x) => x !== k); if (on) S.collapsed.push(k); save(); break;
    }
    case 'collall': {
      const on = v === '1';
      document.querySelectorAll('#content .card[data-key]').forEach((card) => { card.classList.toggle('collapsed', on); const k = card.dataset.key; S.collapsed = S.collapsed.filter((x) => x !== k); if (on) S.collapsed.push(k); });
      save(); break;
    }
    case 'prev': ym = addMonths(ym, -1); render(); break;
    case 'next': ym = addMonths(ym, 1); render(); break;
    case 'now': ym = nowYm(); render(); break;
    case 'theme': LIGHT = !LIGHT; try { localStorage.setItem(TEMA_KEY, LIGHT ? 'claro' : 'escuro'); } catch (e) {} render(); break;
    case 'font': {
      const ns = +v === 0 ? 1 : Math.min(1.8, Math.max(0.8, Math.round((S.fontScale + 0.1 * +v) * 10) / 10));
      S.fontScale = ns; save(); render(); toast(`Fonte: ${Math.round(ns * 100)}%`); break;
    }
    case 'x': setX(m().daysBefore + +v); break;
    case 'xset': setX(+v); break;
    case 'sort': choose('Ordenar indicadores', SORTS.map((s) => s[1]), SORTS.findIndex((s) => s[0] === S.sortMode), (i) => { S.sortMode = SORTS[i][0]; delete S.cardOrder[tab]; save(); render(); }); break;
    case 'horder': choose('Ordenar meses', HIST_ORDERS, S.historyOrder, (i) => { S.historyOrder = i; save(); render(); }); break;
    case 'alldays': showAllDays = !showAllDays; render(); break;
    case 'day': dayDialog(+v); break;
    case 'inddays': openInd.has(v) ? openInd.delete(v) : openInd.add(v); { const st = $('#main').scrollTop; render(); $('#main').scrollTop = st; } break;
    case 'dayt': { const d = +v; if (openDays.has(d)) openDays.delete(d); else openDays.add(d); render(); break; }
    case 'dayclear': modal('Limpar dia', `<p>Apagar tudo o que foi lançado em <b>${esc(dayLabel(ym, +v))}</b>?</p>`, [['Cancelar', 'o', null], ['Limpar', 'r', () => { delete month(ym).actuals[+v]; save(); render(); }]]); break;
    case 'copysg': case 'copysgall': {
      const pk = ymKey(addMonths(ym, -1)), k = ymKey(ym), pg = EDIT.sellerGoals[pk] || {}, who = a === 'copysg' ? EDIT.sgSel : null;
      const msg = who ? `<p>As metas de <b>${esc(monthName(ym))}</b> deste vendedor vão ficar iguais às de <b>${esc(monthName(addMonths(ym, -1)))}</b>.</p>` : `<p>As metas de <b>${esc(monthName(ym))}</b> de todos os vendedores (e a meta padrão) vão ficar iguais às de <b>${esc(monthName(addMonths(ym, -1)))}</b>.</p><p class="sub">O que já estiver preenchido em ${esc(monthName(ym))} será substituído.</p>`;
      modal('Repetir metas do mês anterior', msg, [['Cancelar', 'o', null], ['Repetir', '', () => {
        if (who) { if (pg[who]) (EDIT.sellerGoals[k] ||= {})[who] = { ...pg[who] }; }
        else {
          EDIT.sellerGoals[k] = Object.fromEntries(Object.entries(pg).map(([e, g]) => [e, { ...g }]));
          const prev = S.months[pk]; if (prev && Object.keys(prev.goals).length) m().goals = { ...prev.goals };
        }
        save(); saveCompanySoon(); render(); toast('Metas repetidas');
      }]]);
      break;
    }
    case 'copygoals': { const prev = S.months[ymKey(addMonths(ym, -1))]; m().goals = { ...prev.goals }; save(); render(); toast('Metas copiadas'); break; }
    case 'wd': {
      const mm = m(); const d = +v; const s = new Set(mm.workDays); s.has(d) ? s.delete(d) : s.add(d);
      mm.workDays = [...s].sort((x, y) => x - y); if (mm.daysBefore > Math.max(0, s.size - 1)) mm.daysBefore = Math.max(0, s.size - 1);
      save(); el.classList.toggle('on', s.has(d)); $('#wdcount').textContent = `${s.size} dias úteis selecionados`; break;
    }
    case 'wdsuggest': m().workDays = Calc.suggestedWorkDays(ym); save(); render(); break;
    case 'wdclear': m().workDays = []; m().daysBefore = 0; save(); render(); break;
    case 'up': { const i = +v; if (i > 0) { S.indicators.splice(i - 1, 0, S.indicators.splice(i, 1)[0]); save(); render(); } break; }
    case 'down': { const i = +v; if (i < S.indicators.length - 1) { S.indicators.splice(i + 1, 0, S.indicators.splice(i, 1)[0]); save(); render(); } break; }
    case 'edit': indicatorDialog(S.indicators.find((x) => x.id === v)); break;
    case 'commall': commissionAllDialog(); break;
    case 'add': indicatorDialog(null); break;
    case 'icon': pickIcon(v); break;
    case 'logo': pickLogo(); break;
    case 'dash': dashDialog(); break;
    case 'ordreset': delete S.cardOrder[tab]; save(); render(); break;
    case 'compcolor0': S.companyColor = 0; save(); render(); break;
    case 'compsize': S.companySize = Math.min(36, Math.max(10, S.companySize + +v)); save(); render(); break;
    case 'logorm': S.companyLogo = null; save(); render(); break;
    case 'banner': pickBanner(); break;
    case 'navstyle': S.navStyle = v; save(); render(); break;
    case 'fontfam': S.fontFamily = v; save(); render(); break;
    case 'bannerrm': S.companyBanner = null; save(); render(); break;
    case 'logopos': S.logoPos = v; save(); render(); break;
    case 'logosize': S.logoSize = Math.min(180, Math.max(48, S.logoSize + +v)); save(); render(); break;
    case 'del': {
      const ind = S.indicators.find((x) => x.id === v);
      modal(`Excluir "${ind.name}"?`, '<p>As metas e lançamentos deste indicador em todos os meses também serão apagados.</p>', [['Cancelar', 'o', null], ['Excluir', 'r', () => {
        S.indicators = S.indicators.filter((x) => x.id !== v); delete S.icons[v];
        for (const mo of Object.values(S.months)) { delete mo.goals[v]; for (const d of Object.values(mo.actuals)) delete d[v]; }
        save(); render();
      }]]);
      break;
    }
    case 'xlsout': exportExcel(); break;
    case 'xlsin': importExcel(); break;
    case 'hpainel': ym = parseYm(v); tab = 0; render(); break;
    case 'hdias': dayHistory(v); break;
    case 'bdel': S.bands.splice(+v, 1); save(); render(); break;
    case 'badd': { const top = Math.max(0, ...S.bands.map((b) => b.min)); S.bands.push({ min: top + 10, color: 0xFF1E88E5 | 0 }); save(); render(); break; }
    case 'breset': modal('Restaurar faixas?', '<p>Volta para: vermelho 0%, amarelo 70%, verde-claro 90%, verde 100%.</p>', [['Cancelar', 'o', null], ['Restaurar', '', () => { S.bands = defaultBands(); save(); render(); }]]); break;
    case 'preset': S.palette = { ...PRESETS[+v][1] }; save(); render(); break;
    case 'bkout': { const t = today(); shareOrDownload(new Blob([backupText()], { type: 'application/json' }), `backup-minhas-metas-${t.y}-${pad2(t.m)}-${pad2(t.d)}.json`); break; }
    case 'bkcopy': navigator.clipboard?.writeText(backupText()).then(() => toast('Backup copiado. Cole no app Android em Config > Importar.'), () => toast('Não foi possível copiar')); break;
    case 'bkin': backupDialog(); break;
  }
});

// ======================================================= conta e nuvem (Firebase via REST)
const FB = { key: 'AIzaSyDj5YNx9Kyct-FzWYbz2zaex1OO-NhWhCM', project: 'minhas-metas-42eaa' };
const CKEY = 'minhas-metas-conta';
let pushT, syncStatus = '', onLogin = false;
class CloudError extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const Cloud = {
  get() { try { return JSON.parse(localStorage.getItem(CKEY)) || {}; } catch (e) { return {}; } },
  set(p) { const c = { ...Cloud.get(), ...p }; localStorage.setItem(CKEY, JSON.stringify(c)); return c; },
  clear() { localStorage.removeItem(CKEY); },
  // Vendedor entra sem senha (escolhe empresa e nome): guest. Só o administrador usa e-mail e senha.
  loggedIn() { const c = Cloud.get(); return !!((c.uid && c.refresh) || (c.guest && c.cid && c.email)); },
  isGuest() { const c = Cloud.get(); return !!(c.guest && !c.refresh); },
  async http(method, url, body, token, form) {
    const h = {};
    if (token) h.Authorization = 'Bearer ' + token;
    if (body) h['Content-Type'] = 'application/json';
    if (form) h['Content-Type'] = 'application/x-www-form-urlencoded';
    let r;
    try { r = await fetch(url, { method, headers: h, body: body ? JSON.stringify(body) : form }); }
    catch (e) { throw new CloudError('NETWORK', 'Sem conexão com a internet'); }
    const t = await r.text();
    const j = t ? JSON.parse(t) : {};
    if (!r.ok) {
      const msg = j.error?.message || ('HTTP ' + r.status);
      const first = msg.split(' ')[0].split(':')[0];
      throw new CloudError(r.status === 404 ? 'NOT_FOUND' : /^[A-Z_]+$/.test(first) ? first : (j.error?.status || 'HTTP_' + r.status), msg);
    }
    return j;
  },
  keep(r, email) {
    Cloud.set({ email, uid: r.localId, token: r.idToken, refresh: r.refreshToken, expires: Date.now() + (Number(r.expiresIn || 3600) - 120) * 1000, offline: false });
  },
  async signUp(email, password) { Cloud.keep(await Cloud.http('POST', `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${FB.key}`, { email, password, returnSecureToken: true }), email); },
  async signIn(email, password) { Cloud.keep(await Cloud.http('POST', `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FB.key}`, { email, password, returnSecureToken: true }), email); },
  async reset(email) { await Cloud.http('POST', `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${FB.key}`, { requestType: 'PASSWORD_RESET', email }); },
  async token() {
    const c = Cloud.get();
    // Sem login de administrador (vendedor que escolheu empresa e nome): acesso aberto pelas regras do Firestore
    if (!c.refresh) return null;
    if (c.token && Date.now() < c.expires) return c.token;
    const r = await Cloud.http('POST', `https://securetoken.googleapis.com/v1/token?key=${FB.key}`, null, null, 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(c.refresh));
    Cloud.set({ token: r.id_token, refresh: r.refresh_token, expires: Date.now() + (Number(r.expires_in || 3600) - 120) * 1000 });
    return r.id_token;
  },
  base() { return `https://firestore.googleapis.com/v1/projects/${FB.project}/databases/(default)/documents/users/${Cloud.get().uid}`; },
  async remoteUpdatedAt() {
    try { const d = await Cloud.http('GET', Cloud.base() + '?mask.fieldPaths=updatedAt', null, await Cloud.token()); return Number(d.fields?.updatedAt?.integerValue || 0); }
    catch (e) { if (e.code === 'NOT_FOUND') return null; throw e; }
  },
  async pull() {
    const tk = await Cloud.token();
    let doc;
    try { doc = await Cloud.http('GET', Cloud.base(), null, tk); } catch (e) { if (e.code === 'NOT_FOUND') return null; throw e; }
    const data = doc.fields?.data?.stringValue; if (!data) return null;
    const o = JSON.parse(data); o.icons = {}; o.companyLogo = null;
    const hashes = {};
    let pageToken = '';
    do {
      const r = await Cloud.http('GET', Cloud.base() + '/images?pageSize=300' + (pageToken ? '&pageToken=' + pageToken : ''), null, tk);
      for (const d of r.documents || []) {
        const name = d.name.split('/').pop(), b64 = d.fields?.b64?.stringValue; if (!b64) continue;
        hashes[name] = await sha(b64);
        if (name === 'logo') o.companyLogo = b64; else if (name === 'banner') o.companyBanner = b64; else if (name.startsWith('icon_')) o.icons[name.slice(5)] = b64;
      }
      pageToken = r.nextPageToken || '';
    } while (pageToken);
    Cloud.set({ imgHashes: hashes });
    return { updatedAt: Number(doc.fields?.updatedAt?.integerValue || 0), data: o };
  },
  async push(state) {
    if (true) { // todas as contas, inclusive a do gestor, gravam só o próprio realizado na empresa
      if (accMode() !== 'seller') return;
      const stamp = await Company.saveSeller(Cloud.get().cid, myEmail(), sellerData(state));
      Cloud.set({ lastSynced: stamp, lastSyncTime: stamp, dirty: false }); return;
    }
    const tk = await Cloud.token();
    const images = {};
    for (const [id, b] of Object.entries(state.icons || {})) if (b) images['icon_' + id] = b.replace(/^data:[^,]*,/, '');
    if (state.companyLogo) images.logo = state.companyLogo;
    if (state.companyBanner) images.banner = state.companyBanner;
    const old = Cloud.get().imgHashes || {}, now = {};
    for (const [name, b64] of Object.entries(images)) {
      const h = await sha(b64);
      if (old[name] !== h) await Cloud.http('PATCH', Cloud.base() + '/images/' + name, { fields: { b64: { stringValue: b64 } } }, tk);
      now[name] = h;
    }
    for (const name of Object.keys(old)) if (!images[name]) { try { await Cloud.http('DELETE', Cloud.base() + '/images/' + name, null, tk); } catch (e) {} }
    Cloud.set({ imgHashes: now });
    const data = { ...state }; delete data.icons; delete data.companyLogo;
    const stamp = Date.now();
    await Cloud.http('PATCH', Cloud.base(), { fields: { data: { stringValue: JSON.stringify(data) }, updatedAt: { integerValue: String(stamp) } } }, tk);
    Cloud.set({ lastSynced: stamp, lastSyncTime: stamp, dirty: false });
  },
};
async function sha(s) { const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
function friendly(e) {
  return ({
    NETWORK: 'Sem conexão com a internet. Tente de novo.', EMAIL_EXISTS: 'Já existe uma conta com esse e-mail. Use Entrar.',
    EMAIL_NOT_FOUND: 'E-mail ou senha incorretos.', INVALID_LOGIN_CREDENTIALS: 'E-mail ou senha incorretos.', INVALID_PASSWORD: 'E-mail ou senha incorretos.',
    INVALID_EMAIL: 'E-mail inválido.', WEAK_PASSWORD: 'A senha precisa ter pelo menos 6 caracteres.', MISSING_PASSWORD: 'Digite a senha.',
    USER_DISABLED: 'Esta conta foi desativada.', TOO_MANY_ATTEMPTS_TRY_LATER: 'Muitas tentativas. Espere alguns minutos.',
    NO_SESSION: 'Sua sessão expirou. Entre de novo.', TOKEN_EXPIRED: 'Sua sessão expirou. Entre de novo.', INVALID_REFRESH_TOKEN: 'Sua sessão expirou. Entre de novo.',
    PERMISSION_DENIED: 'Sem permissão para acessar os dados da conta.',
  })[e.code] || ('Erro: ' + e.message);
}
function syncedText() {
  const t = Cloud.get().lastSyncTime; if (!t) return 'Ainda não sincronizado';
  const d = new Date(t), n = new Date(), same = d.toDateString() === n.toDateString();
  return 'Sincronizado ' + (same ? 'às ' : `em ${pad2(d.getDate())}/${pad2(d.getMonth() + 1)} `) + `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
let manualSync = false;
function setSync(s) { syncStatus = s; const el = $('#syncst'); if (el) el.textContent = s; if (manualSync && !/…$/.test(s)) { manualSync = false; document.querySelectorAll('[data-a=syncnow]').forEach((b) => b.classList.remove('spin1')); toast(s); } }
async function pushNow() {
  if (!Cloud.loggedIn() || EDIT) return null;
  if (accMode() !== 'seller') return null;
  clearTimeout(pushT);
  setSync('Enviando…');
  try { await Cloud.push(S); setSync(syncedText()); return null; }
  catch (e) { setSync('Não sincronizado: ' + friendly(e)); return e; }
}
function applyRemote(r) {
  S = normalize(r.data);
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {}
  Cloud.set({ lastSynced: r.updatedAt, lastSyncTime: Date.now(), dirty: false });
}
async function syncFromCloud(force) {
  if (!Cloud.loggedIn() || EDIT) return;
  checkUpdate();
  setSync('Verificando…');
  try {
    if (true) {
      if (Cloud.get().dirty && accMode() === 'seller') { const er = await pushNow(); if (er) return; }
      const mode = await resolveMode();
      if (mode === 'waiting') { if (!onLogin) waitingScreen(); return; }
      const r = await pullSeller();
      if (!r) { waitingScreen(); return; }
      if (!Cloud.get().dirty) { applyRemote(r); if (onLogin) leaveLogin(); else if (!document.querySelector('.overlay')) render(); }
      setSync(syncedText()); return;
    }
    const remote = await Cloud.remoteUpdatedAt();
    const c = Cloud.get();
    if (c.dirty || remote == null) { await pushNow(); return; }
    if (remote > (c.lastSynced || 0) || force) {
      const r = await Cloud.pull();
      if (r && !Cloud.get().dirty) { applyRemote(r); if (!onLogin && !document.querySelector('.overlay')) render(); }
    } else Cloud.set({ lastSyncTime: Date.now() });
    setSync(syncedText());
  } catch (e) {
    if (['NO_SESSION', 'INVALID_REFRESH_TOKEN', 'TOKEN_EXPIRED', 'USER_NOT_FOUND', 'USER_DISABLED'].includes(e.code)) { Cloud.clear(); toast('Sua sessão expirou. Entre de novo.'); loginScreen(); }
    else setSync('Não sincronizado: ' + friendly(e));
  }
}
function contaCard() {
  const c = Cloud.get();
  if (Cloud.isGuest()) {
    return `<div class="card"><h3>Conta</h3><p>Você entrou como <b>${esc(c.name || c.email)}</b></p><p class="sub" id="syncst">${esc(syncStatus || syncedText())}</p>
      <p class="sub">Suas vendas são salvas automaticamente. Em outro aparelho, é só escolher a empresa e o seu nome.</p>
      <div class="btns"><button class="btn" data-a="syncnow">Sincronizar agora</button><button class="btn o" data-a="logout">Sair</button></div></div>`;
  }
  if (Cloud.loggedIn()) {
    return `<div class="card"><h3>Conta</h3><p>Conectado como <b>${esc(c.email)}</b></p><p class="sub" id="syncst">${esc(syncStatus || syncedText())}</p>
      <p class="sub">Seus dados são salvos na conta automaticamente. Entre com o mesmo e-mail e senha em outro iPhone, celular ou tablet para ver tudo.</p>
      <div class="btns"><button class="btn" data-a="syncnow">Sincronizar agora</button><button class="btn o" data-a="logout">Sair</button></div></div>`;
  }
  return `<div class="card"><h3>Conta</h3><p class="sub">Você está usando sem conta: os dados ficam só neste aparelho. Crie uma conta (ou entre) para acessar em qualquer aparelho.</p>
    <div class="btns"><button class="btn" data-a="gologin">Entrar ou criar conta</button></div></div>`;
}
function adminLoginScreen() {
  onLogin = true; closeModal();
  applyTheme();
  document.body.classList.add('login');
  const logo = S.companyLogo ? `<img src="data:image/png;base64,${S.companyLogo}" alt="" style="height:72px;max-width:220px;object-fit:contain;display:block;margin:24px auto 8px">` : '<div style="height:40px"></div>';
  $('#content').innerHTML = `<div class="loginbox"><div class="hero"><div class="logo"><img src="icon-192.png" alt=""></div><h1>Minhas Metas</h1>
    <p>Área do administrador: entre com e-mail e senha.</p></div>
    <form class="card" id="lform" onsubmit="return false">
      <label class="f">E-mail</label><input class="txt" id="lemail" type="email" autocomplete="username" inputmode="email" autocapitalize="off" value="${esc(Cloud.get().email || '')}" placeholder="seu@email.com">
      <label class="f">Senha</label><input class="txt" id="lpass" type="password" autocomplete="current-password" placeholder="mínimo 6 caracteres">
      <p class="sub" id="lmsg" style="min-height:1.2em;margin:8px 0"></p>
      <button class="btn" style="width:100%" data-a="login" data-v="0">Entrar</button>
      <button class="btn o" style="width:100%;margin-top:8px" data-a="login" data-v="1">Criar conta</button>
      <button class="link" style="width:100%;margin-top:12px;font-weight:700" data-a="forgot">Esqueci minha senha</button>
    </form>
    <button class="link" style="width:100%;margin-top:4px" data-a="entryretry">← Voltar para a escolha de empresa</button>
</div>`;
}
// Tela inicial: escolher a empresa e depois o vendedor (sem senha)
async function loginScreen() {
  onLogin = true; closeModal();
  S = freshState(); applyTheme();
  document.body.classList.add('login');
  $('#content').innerHTML = `<div class="loginbox"><div class="hero"><div class="logo"><img src="icon-192.png" alt=""></div><h1>Minhas Metas</h1>
    <p>Escolha a sua empresa e o seu nome para ver suas metas.</p></div>
    <div class="card" id="entry"><div class="spin"></div><p class="sub" style="text-align:center">Carregando empresas…</p></div>
    <button class="link" style="width:100%;margin-top:8px;font-weight:700" data-a="adminlogin">Sou o administrador</button></div>`;
  let dir;
  try { dir = await Company.directory(); } catch (e) { $('#entry').innerHTML = `<p class="sub" style="color:#D32F2F">${esc(friendly(e))}</p><button class="btn o" style="width:100%" data-a="entryretry">Tentar de novo</button>`; return; }
  // cor de cada empresa = cor principal cadastrada no Painel Master
  if (!onLogin || !$('#entry')) return;
  $('#entry').innerHTML = `<h3>Empresa</h3>` + (dir.length ? dir.map((c) => `<button class="btn" style="width:100%;margin-top:8px" data-a="entrycomp" data-v="${esc(c.cid)}">${esc(c.name)}</button>`).join('') : '<p class="sub">Nenhuma empresa cadastrada ainda.</p>');
}
async function entryCompany(cid) {
  const box = $('#entry'); if (!box) return;
  box.innerHTML = '<div class="spin"></div><p class="sub" style="text-align:center">Carregando vendedores…</p>';
  try {
    const c = await Company.get(cid);
    const sellers = (c.raw.sellers || []).filter((x) => x.email).sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email, 'pt-BR'));
    box.innerHTML = `<h3>${esc(c.raw.companyName || 'Empresa')}</h3><p class="sub">Toque no seu nome.</p>` +
      (sellers.length ? sellers.map((x) => `<button class="btn o" style="width:100%;margin-top:8px" data-a="entryseller" data-v="${esc(x.email)}" data-c="${esc(cid)}" data-n="${esc(x.name || '')}">${esc(x.name || x.email)}</button>`).join('') : '<p class="sub">Nenhum vendedor cadastrado nesta empresa ainda.</p>') +
      '<button class="link" style="width:100%;margin-top:12px" data-a="entryretry">← Outra empresa</button>';
  } catch (e) { box.innerHTML = `<p class="sub" style="color:#D32F2F">${esc(friendly(e))}</p><button class="btn o" style="width:100%" data-a="entryretry">Voltar</button>`; }
}
async function entrySeller(cid, email, name) {
  Cloud.clear(); Cloud.set({ guest: true, email, cid, name, mode: 'seller', offline: false });
  showLoader('Carregando suas metas…');
  try {
    const r = await pullSeller();
    if (!r) { hideLoader(); Cloud.clear(); toast('Esse vendedor não está mais nesta empresa'); loginScreen(); return; }
    hideLoader(); applyRemote(r); leaveLogin(); toast(`Bem-vindo${name ? ', ' + name.split(' ')[0] : ''}!`);
  } catch (e) { hideLoader(); Cloud.clear(); toast('Não foi possível entrar: ' + friendly(e)); loginScreen(); }
}
// Animação de carregamento (tela cheia)
function showLoader(text) {
  let el = $('#loader'); if (!el) { el = document.createElement('div'); el.id = 'loader'; document.body.appendChild(el); }
  el.innerHTML = `<div class="ldbox"><div class="ldring"><img src="icon-192.png" alt=""></div><div class="ldtxt">${esc(text || 'Carregando…')}</div></div>`;
  el.classList.add('on');
}
function hideLoader() { const el = $('#loader'); if (el) el.classList.remove('on'); }
function lmsg(t, err) { const m = $('#lmsg'); if (m) { m.textContent = t || ''; m.style.color = err ? '#D32F2F' : 'var(--text2)'; } }
function lbusy(b) { document.querySelectorAll('#lform button').forEach((x) => { x.disabled = b; x.style.opacity = b ? 0.5 : 1; }); }
function leaveLogin() { onLogin = false; document.body.classList.remove('login'); tab = 0; render(); }
async function doLogin(create) {
  const email = $('#lemail').value.trim(), pass = $('#lpass').value;
  if (!email.includes('@')) return lmsg('Digite um e-mail válido.', true);
  if (pass.length < 6) return lmsg('A senha precisa ter pelo menos 6 caracteres.', true);
  document.activeElement?.blur();
  lbusy(true); lmsg(create ? 'Criando conta…' : 'Entrando…');
  try { create ? await Cloud.signUp(email, pass) : await Cloud.signIn(email, pass); }
  catch (e) { lbusy(false); return lmsg(friendly(e), true); }
  if (true) {
    try {
      const mode = await resolveMode();
      if (mode === 'waiting') { lbusy(false); waitingScreen(); return; }
      const r = await pullSeller(); if (!r) { lbusy(false); waitingScreen(); return; }
      applyRemote(r); leaveLogin(); toast('Bem-vindo! Dados da sua empresa carregados.');
    } catch (e) { lbusy(false); lmsg(friendly(e), true); }
    return;
  }
  let remote;
  try { remote = await Cloud.pull(); }
  catch (e) { leaveLogin(); toast('Entrou, mas não foi possível baixar os dados agora.'); return; }
  if (!remote) { Cloud.set({ dirty: true }); leaveLogin(); await pushNow(); toast('Conta pronta! Seus dados deste aparelho foram salvos na conta.'); return; }
  const hasLocal = Object.values(S.months).some(hasAnyData);
  if (!hasLocal) { applyRemote(remote); leaveLogin(); toast('Dados da conta carregados'); return; }
  modal('Esta conta já tem dados', `<p>Este aparelho também tem metas e lançamentos. O que você quer fazer?</p><p class="sub">• Usar os da conta: o que está neste aparelho é substituído.<br>• Usar os deste aparelho: os dados da conta são substituídos.</p>`,
    [['Usar os deste aparelho', 'o', () => { Cloud.set({ dirty: true }); setTimeout(() => { leaveLogin(); pushNow(); }); }],
     ['Usar os da conta', '', () => { applyRemote(remote); setTimeout(leaveLogin); }]]);
  document.querySelector('.overlay').dataset.lock = '1';
}
async function doForgot() {
  const email = $('#lemail').value.trim();
  if (!email.includes('@')) return lmsg('Digite seu e-mail acima e toque de novo em "Esqueci minha senha".', true);
  lbusy(true); lmsg('Enviando e-mail…');
  try { await Cloud.reset(email); lmsg(`Enviamos um e-mail para ${email} com um link para criar uma nova senha. Confira também o spam.`); }
  catch (e) { lmsg(friendly(e), true); }
  lbusy(false);
}
function doLogout() {
  modal('Sair da conta', Cloud.isGuest() ? '<p>Suas vendas continuam guardadas. Para ver de novo, é só escolher a empresa e o seu nome.</p>' : '<p>Seus dados continuam guardados na conta, e saem deste aparelho. Para ver de novo, é só entrar com o mesmo e-mail e senha.</p>', [['Cancelar', 'o', null], ['Sair', '', () => {
    const finish = () => { const c0 = Cloud.get(); Cloud.clear(); if (!c0.guest) Cloud.set({ email: c0.email }); localStorage.removeItem(KEY); S = freshState(); tab = 0; loginScreen(); };
    if (!Cloud.get().dirty) { finish(); return; }
    toast('Enviando últimas alterações…');
    pushNow().then((err) => {
      if (!err) return finish();
      modal('Não foi possível enviar', `<p>As últimas alterações deste aparelho ainda não foram para a conta (${esc(friendly(err))}).</p><p>Se sair agora, elas serão perdidas.</p>`, [['Cancelar', 'o', null], ['Sair mesmo assim', 'r', finish]]);
    });
  }]]);
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a;
  if (a === 'login') doLogin(el.dataset.v === '1');
  else if (a === 'forgot') doForgot();
  else if (a === 'offline') { Cloud.set({ offline: true }); leaveLogin(); }
  else if (a === 'gologin') { Cloud.set({ offline: false }); loginScreen(); }
  else if (a === 'logout') doLogout();
  else if (a === 'adminlogin') adminLoginScreen();
  else if (a === 'entryretry') loginScreen();
  else if (a === 'entrycomp') entryCompany(el.dataset.v);
  else if (a === 'entryseller') entrySeller(el.dataset.c, el.dataset.v, el.dataset.n);
  else if (a === 'syncnow') { manualSync = true; document.querySelectorAll('[data-a=syncnow]').forEach((b) => b.classList.add('spin1')); setTimeout(() => { if (manualSync) setSync(syncStatus && !/…$/.test(syncStatus) ? syncStatus : "Sincronizado"); }, 5000); checkUpdate(); Cloud.get().dirty ? pushNow() : syncFromCloud(true); }
});
document.addEventListener('visibilitychange', () => {
  if (!Cloud.loggedIn()) return;
  if (document.visibilityState === 'hidden') { if (EDIT?.dirty) pushCompany(); else if (Cloud.get().dirty) pushNow(); }
  else syncFromCloud();
});

// ======================================================= aviso de nova versão
const APP_VERSION = '1.57';
async function checkUpdate() {
  try {
    const r = await fetch('versao.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return;
    const v = await r.json();
    $('#upd').hidden = !(v.web && v.web !== APP_VERSION);
  } catch (e) {}
}
document.addEventListener('click', async (e) => {
  if (!e.target.closest('#upd')) return;
  $('#upd').textContent = 'Atualizando…';
  try { const reg = await navigator.serviceWorker?.getRegistration(); await reg?.update(); } catch (er) {}
  try { const ks = await caches.keys(); await Promise.all(ks.map((k) => caches.delete(k))); } catch (er) {}
  location.replace(location.pathname + '?v=' + Date.now());
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
checkUpdate();

// ======================================================= gestor (Master), empresas e vendedores
// Firestore:
//   companies/{cid}            { name, members: [e-mails dos vendedores], data: JSON da empresa, updatedAt }
//   companies/{cid}/images/{logo|icon_ID}  { b64 }
//   companies/{cid}/sellers/{email}        { data: JSON {months:{ym:{actuals}}, preferências}, updatedAt }
// Só o Master edita a empresa. O vendedor lê a empresa dele e grava só o próprio realizado.
const MASTER_EMAILS = ['thiagoawsjc@gmail.com'];
const IA_KEY = 'minhas-metas-ia-chave';
const IA_ENABLED = false; // leitura de imagens por IA: desligada (1.16) — Thiago manda as fotos no chat e o Claude lança
const myEmail = () => (Cloud.get().email || '').trim().toLowerCase();
const isMaster = () => Cloud.loggedIn() && !Cloud.isGuest() && MASTER_EMAILS.includes(myEmail());
// Desde a 1.14 o gestor também fica sem empresa (sem metas nem resultados) até se cadastrar como vendedor de uma empresa
const accMode = () => { const m = Cloud.get().mode || 'waiting'; return m === 'personal' ? 'waiting' : m; };
const LOCKED = () => !EDIT && Cloud.loggedIn() && accMode() === 'seller';
let EDIT = null, SELF = null, editT = null, editStatus = '';
const SELLER_PREFS = ['fontScale', 'sortMode', 'historyOrder', 'collapsed', 'cardOrder', 'dashHidden'];
const docsRoot = () => `https://firestore.googleapis.com/v1/projects/${FB.project}/databases/(default)/documents`;
const fsStr = (d, k) => d?.fields?.[k]?.stringValue;
const fsInt = (d, k) => Number(d?.fields?.[k]?.integerValue || 0);
const fsArr = (d, k) => (d?.fields?.[k]?.arrayValue?.values || []).map((v) => v.stringValue).filter(Boolean);
const encId = (s) => encodeURIComponent(s);

const Company = {
  url: (cid, sub = '') => `${docsRoot()}/companies/${encId(cid)}${sub}`,
  async find(email) {
    const tk = await Cloud.token();
    const r = await Cloud.http('POST', `${docsRoot()}:runQuery`, { structuredQuery: { from: [{ collectionId: 'companies' }], where: { fieldFilter: { field: { fieldPath: 'members' }, op: 'ARRAY_CONTAINS', value: { stringValue: email } } }, limit: 1 } }, tk);
    const d = (r || []).find((x) => x.document)?.document;
    return d ? d.name.split('/').pop() : null;
  },
  async list() {
    const tk = await Cloud.token(); const out = []; let pt = '';
    do {
      const r = await Cloud.http('GET', `${docsRoot()}/companies?pageSize=300&mask.fieldPaths=name&mask.fieldPaths=members` + (pt ? '&pageToken=' + pt : ''), null, tk);
      for (const d of r.documents || []) out.push({ cid: d.name.split('/').pop(), name: fsStr(d, 'name') || '(sem nome)', members: fsArr(d, 'members') });
      pt = r.nextPageToken || '';
    } while (pt);
    return out.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  },
  async logo(cid) {
    try { const tk = await Cloud.token(); const d = await Cloud.http('GET', Company.url(cid, '/images/logo'), null, tk); return fsStr(d, 'b64') || null; } catch (e) { return null; }
  },
  async images(cid) {
    const tk = await Cloud.token(); const res = { icons: {}, logo: null, hashes: {} }; let pt = '';
    do {
      const r = await Cloud.http('GET', Company.url(cid, '/images?pageSize=300') + (pt ? '&pageToken=' + pt : ''), null, tk);
      for (const d of r.documents || []) {
        const name = d.name.split('/').pop(), b64 = fsStr(d, 'b64'); if (!b64) continue;
        res.hashes[name] = await sha(b64);
        if (name === 'logo') res.logo = b64; else if (name === 'banner') res.banner = b64; else if (name.startsWith('icon_')) res.icons[name.slice(5)] = b64;
      }
      pt = r.nextPageToken || '';
    } while (pt);
    return res;
  },
  async get(cid) {
    const tk = await Cloud.token();
    const d = await Cloud.http('GET', Company.url(cid), null, tk);
    return { raw: JSON.parse(fsStr(d, 'data') || '{}'), updatedAt: fsInt(d, 'updatedAt'), members: fsArr(d, 'members') };
  },
  async save(cid, raw, images, oldHashes) {
    const tk = await Cloud.token();
    const members = [...new Set((raw.sellers || []).map((s) => s.email.trim().toLowerCase()).filter((e) => e.includes('@')))];
    const now = { ...(oldHashes || {}) };
    if (images) for (const [name, b64] of Object.entries(images)) {
      const h = await sha(b64); now[name] = h;
      if (oldHashes[name] !== h) await Cloud.http('PATCH', Company.url(cid, '/images/' + name), { fields: { b64: { stringValue: b64 } } }, tk);
    }
    if (images) for (const name of Object.keys(oldHashes)) if (!images[name]) { delete now[name]; try { await Cloud.http('DELETE', Company.url(cid, '/images/' + name), null, tk); } catch (e) {} }
    await Cloud.http('PATCH', Company.url(cid), { fields: {
      name: { stringValue: raw.companyName || '' }, members: { arrayValue: { values: members.map((m) => ({ stringValue: m })) } },
      data: { stringValue: JSON.stringify(raw) }, updatedAt: { integerValue: String(Date.now()) } } }, tk);
    await Cloud.http('PATCH', `${docsRoot()}/directory/${encId(cid)}`, { fields: { name: { stringValue: raw.companyName || '' } } }, tk);
    return now;
  },
  async remove(cid) {
    const tk = await Cloud.token();
    for (const sub of ['/images', '/sellers']) {
      try { const r = await Cloud.http('GET', Company.url(cid, sub + '?pageSize=300&mask.fieldPaths=updatedAt'), null, tk); for (const d of r.documents || []) await Cloud.http('DELETE', `https://firestore.googleapis.com/v1/${d.name}`, null, tk); } catch (e) {}
    }
    await Cloud.http('DELETE', Company.url(cid), null, tk);
    try { await Cloud.http('DELETE', `${docsRoot()}/directory/${encId(cid)}`, null, tk); } catch (e) {}
  },
  // Lista pública (para quem se cadastra escolher a empresa): só id e nome
  async directory() {
    const tk = await Cloud.token(); const r = await Cloud.http('GET', `${docsRoot()}/directory?pageSize=300`, null, tk);
    return (r.documents || []).map((d) => ({ cid: d.name.split('/').pop(), name: fsStr(d, 'name') || '' })).filter((c) => c.name).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  },
  // Pedidos de acesso: requests/{email} { cid, company, name, email, at }
  async myRequest() {
    const tk = await Cloud.token();
    try { const d = await Cloud.http('GET', `${docsRoot()}/requests/${encId(myEmail())}`, null, tk); return { cid: fsStr(d, 'cid'), company: fsStr(d, 'company'), name: fsStr(d, 'name') }; }
    catch (e) { if (e.code === 'NOT_FOUND') return null; throw e; }
  },
  async sendRequest(cid, company, name) {
    const tk = await Cloud.token();
    await Cloud.http('PATCH', `${docsRoot()}/requests/${encId(myEmail())}`, { fields: { cid: { stringValue: cid }, company: { stringValue: company }, name: { stringValue: name }, email: { stringValue: myEmail() }, at: { integerValue: String(Date.now()) } } }, tk);
  },
  async requests() {
    const tk = await Cloud.token(); const r = await Cloud.http('GET', `${docsRoot()}/requests?pageSize=300`, null, tk);
    return (r.documents || []).map((d) => ({ email: fsStr(d, 'email') || decodeURIComponent(d.name.split('/').pop()), cid: fsStr(d, 'cid'), company: fsStr(d, 'company'), name: fsStr(d, 'name') || '', at: fsInt(d, 'at') })).sort((a, b) => a.at - b.at);
  },
  async dropRequest(email) { const tk = await Cloud.token(); await Cloud.http('DELETE', `${docsRoot()}/requests/${encId(email)}`, null, tk); },
  async approve(rq) {
    const c = await Company.get(rq.cid);
    const raw = c.raw; raw.sellers = raw.sellers || [];
    if (!raw.sellers.some((x) => x.email === rq.email)) raw.sellers.push({ email: rq.email, name: rq.name });
    await Company.save(rq.cid, raw, null, null);
    await Company.dropRequest(rq.email);
  },
  async getSeller(cid, email) {
    const tk = await Cloud.token();
    try { const d = await Cloud.http('GET', Company.url(cid, '/sellers/' + encId(email)), null, tk); return { data: JSON.parse(fsStr(d, 'data') || '{}'), updatedAt: fsInt(d, 'updatedAt') }; }
    catch (e) { if (e.code === 'NOT_FOUND') return { data: {}, updatedAt: 0 }; throw e; }
  },
  async saveSeller(cid, email, data) {
    const tk = await Cloud.token(); const stamp = Date.now();
    await Cloud.http('PATCH', Company.url(cid, '/sellers/' + encId(email)), { fields: { data: { stringValue: JSON.stringify(data) }, updatedAt: { integerValue: String(stamp) } } }, tk);
    return stamp;
  },
};

// Dados de uma empresa nova
function freshCompany(name) {
  const s = freshState(); delete s.icons; delete s.companyLogo; delete s.companyBanner;
  return { ...s, companyName: name, sellers: [], sellerGoals: {} };
}
// Junta a empresa (config + metas) com o realizado do vendedor = estado que o app do vendedor usa
function sellerState(raw, imgs, seller, email) {
  const s = normalize({ ...raw, icons: imgs.icons, companyLogo: imgs.logo, companyBanner: imgs.banner });
  const sd = seller.data || {};
  for (const k of SELLER_PREFS) if (sd[k] != null) s[k] = sd[k];
  const keys = new Set([...Object.keys(s.months), ...Object.keys(sd.months || {}), ...Object.keys(raw.sellerGoals || {})]);
  for (const k of keys) {
    const [y, mo] = k.split('-').map(Number);
    const m = s.months[k] || (s.months[k] = { workDays: Calc.suggestedWorkDays({ y, m: mo }), daysBefore: s.defaultDaysBefore, goals: {}, actuals: {} });
    m.goals = { ...m.goals, ...(raw.sellerGoals?.[k]?.[email] || {}) };
    m.actuals = JSON.parse(JSON.stringify(sd.months?.[k]?.actuals || {}));
  }
  return s;
}
function sellerData(state) {
  const out = { months: {} };
  for (const k of SELLER_PREFS) out[k] = state[k];
  for (const [k, m] of Object.entries(state.months)) if (Object.keys(m.actuals || {}).length) out.months[k] = { actuals: m.actuals };
  return out;
}
// Descobre o modo da conta: personal (Master), seller (vendedor de uma empresa) ou waiting (sem empresa)
async function resolveMode() {
  const cid = await Company.find(myEmail());
  Cloud.set({ mode: cid ? 'seller' : 'waiting', cid });
  return cid ? 'seller' : 'waiting';
}
async function pullSeller() {
  const cid = Cloud.get().cid, email = myEmail();
  const [c, imgs, seller] = await Promise.all([Company.get(cid), Company.images(cid), Company.getSeller(cid, email)]);
  if (!c.members.includes(email)) { Cloud.set({ mode: 'waiting', cid: null }); return null; }
  return { updatedAt: Math.max(c.updatedAt, seller.updatedAt), data: sellerState(c.raw, imgs, seller, email) };
}
function waitingScreen() {
  if (Cloud.isGuest()) { Cloud.clear(); toast('Seu nome não está mais nesta empresa. Escolha de novo.'); loginScreen(); return; }
  onLogin = true; closeModal();
  S = freshState(); applyTheme();
  document.body.classList.add('login');
  if (isMaster()) {
    // Gestor sem empresa: nada de metas nem resultados, só o Painel Master
    $('#content').innerHTML = `<div class="loginbox" style="max-width:640px"><div style="height:40px"></div><h1 style="text-align:center;color:var(--primary);margin:6px 0">Minhas Metas</h1>
      <div class="card"><h3>👑 Sem empresa vinculada</h3><p>Você entrou como <b>${esc(myEmail())}</b>, o gestor do app. Esta conta ainda não está em nenhuma empresa, por isso não aparecem metas nem resultados.</p>
      <p class="sub">Para usar o app como vendedor, abra uma empresa abaixo e adicione o seu e-mail em Vendedores. Depois toque em "Verificar de novo".</p><p class="sub" id="lmsg" style="min-height:1.2em"></p>
      <button class="btn o" style="width:100%;margin-top:8px" data-a="waitcheck">Verificar de novo</button><button class="btn g" style="width:100%;margin-top:8px" data-a="waitout">Sair</button></div>${masterCard()}</div>`;
    masterCompanies();
    return;
  }
  $('#content').innerHTML = `<div class="loginbox"><div style="height:40px"></div><h1 style="text-align:center;color:var(--primary);margin:6px 0">Minhas Metas</h1>
    <div class="card"><h3>Escolha a sua empresa</h3><p>Você entrou como <b>${esc(myEmail())}</b>. Para usar o app, peça acesso à empresa em que você trabalha.</p>
    <div id="wbody"><p class="sub">Carregando empresas…</p></div><p class="sub" id="lmsg" style="min-height:1.2em"></p>
    <button class="btn o" style="width:100%;margin-top:8px" data-a="waitcheck">Verificar de novo</button><button class="btn g" style="width:100%;margin-top:8px" data-a="waitout">Sair</button></div></div>`;
  paintWaiting();
}
async function paintWaiting(change) {
  const box = $('#wbody'); if (!box) return;
  try {
    const [rq, dir] = await Promise.all([Company.myRequest(), Company.directory()]);
    if (rq && !change) {
      box.innerHTML = `<div class="goalbox" style="margin:8px 0"><div class="b">⏳ Pedido enviado</div><p style="margin:4px 0">Empresa: <b>${esc(rq.company)}</b></p><p class="sub" style="margin:0">Aguarde o gestor aprovar. Depois toque em "Verificar de novo".</p></div>
        <button class="link" data-a="wchange">Escolher outra empresa</button>`;
      return;
    }
    if (!dir.length) { box.innerHTML = '<p class="sub">Nenhuma empresa disponível ainda. Fale com o gestor do app.</p>'; return; }
    box.innerHTML = `<label class="f">Seu nome</label><input class="txt" id="wname" value="${esc(rq?.name || '')}" placeholder="Como o gestor te conhece">
      <label class="f">Empresa</label><select class="txt" id="wcomp"><option value="">— escolha —</option>${dir.map((c) => `<option value="${esc(c.cid)}" ${rq?.cid === c.cid ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
      <button class="btn" style="width:100%;margin-top:12px" data-a="wsend">Pedir acesso</button>`;
  } catch (e) { box.innerHTML = `<p class="sub" style="color:#D32F2F">${esc(friendly(e))}</p>`; }
}
async function sendWaitRequest() {
  const name = $('#wname').value.trim(), sel = $('#wcomp');
  if (!name) { lmsg('Digite o seu nome.', true); $('#wname').focus(); return; }
  if (!sel.value) { lmsg('Escolha a empresa.', true); return; }
  lmsg('Enviando pedido…');
  try { await Company.sendRequest(sel.value, sel.options[sel.selectedIndex].text, name); lmsg(''); paintWaiting(); }
  catch (e) { lmsg(friendly(e), true); }
}
async function waitCheck() {
  lmsg('Verificando…');
  try {
    const mode = await resolveMode();
    if (mode === 'waiting') return lmsg(isMaster() ? 'Seu e-mail ainda não está em nenhuma empresa.' : 'Ainda não cadastrado. Fale com o gestor.', true);
    const r = mode === 'seller' ? await pullSeller() : await Cloud.pull();
    if (r) applyRemote(r);
    leaveLogin(); toast(mode === 'seller' ? 'Acesso liberado!' : 'Bem-vindo!');
  } catch (e) { lmsg(friendly(e), true); }
}

// ---------------------------------------------------------------- Master: editar uma empresa
async function masterRequests() {
  const box = $('#mreq'); if (!box) return;
  try {
    const list = await Company.requests();
    MREQ = list;
    box.innerHTML = list.length ? `<div class="goalbox" style="margin:6px 0 12px"><div class="b">🔔 Pedidos de acesso (${list.length})</div>` + list.map((r, i) => `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="b">${esc(r.name || r.email)}</div><div class="sub" style="margin:0">${esc(r.email)} · quer entrar em <b>${esc(r.company)}</b></div>
      <div class="btns" style="margin-top:6px"><button class="btn" data-a="rqok" data-v="${i}">Aprovar</button><button class="btn r" data-a="rqno" data-v="${i}">Recusar</button></div></div>`).join('') + '</div>' : '';
  } catch (e) { box.innerHTML = `<p class="sub" style="color:#D32F2F">Pedidos: ${esc(friendly(e))}</p>`; }
}
let MREQ = []; const MLOGO = {};
async function masterCompanies() {
  masterRequests();
  const box = $('#mlist'); if (!box) return;
  box.innerHTML = '<p class="sub">Carregando empresas…</p>';
  try {
    const list = await Company.list();
    box.innerHTML = list.length ? list.map((c) => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--line);gap:12px"><div class="mlogo" data-logo="${esc(c.cid)}">${esc((c.name || '?').trim().charAt(0).toUpperCase())}</div><div style="flex:1;min-width:0"><div class="b">${esc(c.name)}</div><div class="sub" style="margin:0">${c.members.length} vendedor(es)</div></div><button class="btn" data-a="medit" data-v="${esc(c.cid)}">Abrir</button></div>`).join('')
      : '<p class="sub">Nenhuma empresa cadastrada ainda.</p>';
    list.forEach(async (c) => { const b = MLOGO[c.cid] ?? (MLOGO[c.cid] = await Company.logo(c.cid)); const el = box.querySelector(`[data-logo="${c.cid}"]`); if (b && el) el.innerHTML = `<img src="data:image/png;base64,${b}" alt="">`; });
  } catch (e) { box.innerHTML = `<p class="sub" style="color:#D32F2F">Não foi possível carregar: ${esc(friendly(e))}</p>`; }
}
function masterCard() {
  if (!isMaster() || EDIT) return '';
  return `<div class="card"><h3>👑 Painel Master</h3><p class="sub">Só você vê este quadro. Cadastre empresas e, em cada uma, os vendedores, indicadores, metas, comissões, logotipo e cores. Os vendedores só lançam e acompanham.</p>
    <div id="mreq"></div><div id="mlist"></div><div class="btns" style="margin-top:10px"><button class="btn" data-a="mnew">+ Nova empresa</button></div></div>`;
}
async function openCompany(cid) {
  showLoader('Abrindo empresa…');
  try {
    const [c, imgs] = await Promise.all([Company.get(cid), Company.images(cid)]);
    SELF = S;
    S = normalize({ ...c.raw, icons: imgs.icons, companyLogo: imgs.logo, companyBanner: imgs.banner });
    EDIT = { cid, sellers: (c.raw.sellers || []).map((x) => ({ email: x.email, name: x.name || '' })), sellerGoals: c.raw.sellerGoals || {}, hashes: imgs.hashes, read: null };
    onLogin = false; document.body.classList.remove('login');
    editStatus = 'Tudo salvo'; tab = 5; render(); $('#main').scrollTop = 0; hideLoader();
  } catch (e) { hideLoader(); toast('Não foi possível abrir: ' + friendly(e)); }
}
function companyRaw() {
  const raw = JSON.parse(JSON.stringify(S)); delete raw.icons; delete raw.companyLogo; delete raw.companyBanner;
  raw.sellers = EDIT.sellers; raw.sellerGoals = EDIT.sellerGoals; return raw;
}
function setEditStatus(t) { editStatus = t; const el = $('#estatus'); if (el) el.textContent = t; }
async function pushCompany() {
  if (!EDIT) return null;
  clearTimeout(editT); setEditStatus('Salvando…');
  const images = {}; for (const [id, b] of Object.entries(S.icons || {})) if (b) images['icon_' + id] = b.replace(/^data:[^,]*,/, '');
  if (S.companyLogo) images.logo = S.companyLogo;
  if (S.companyBanner) images.banner = S.companyBanner;
  try { EDIT.hashes = await Company.save(EDIT.cid, companyRaw(), images, EDIT.hashes); EDIT.dirty = false; setEditStatus('Tudo salvo'); return null; }
  catch (e) { setEditStatus('Não salvou: ' + friendly(e)); return e; }
}
function saveCompanySoon() { if (!EDIT) return; EDIT.dirty = true; setEditStatus('Alterações pendentes…'); clearTimeout(editT); editT = setTimeout(pushCompany, 1500); }
async function closeCompany() {
  if (EDIT.dirty) { const err = await pushCompany(); if (err) { modal('Não foi possível salvar', `<p>${esc(friendly(err))}</p>`, [['Tentar de novo', '', () => { closeCompany(); }], ['Sair sem salvar', 'r', () => { EDIT.dirty = false; closeCompany(); }]]); return; } }
  S = SELF; SELF = null; EDIT = null; masterBack();
}
// Volta do modo de edição: o gestor pode ter entrado ou saído de uma empresa como vendedor
async function masterBack(msg) {
  tab = 4;
  try {
    if (Cloud.get().dirty && accMode() === 'seller') await pushNow();
    const mode = await resolveMode();
    const r = mode === 'seller' ? await pullSeller() : null;
    if (!r) { waitingScreen(); if (msg) toast(msg); return; }
    applyRemote(r);
  } catch (e) { toast('Não foi possível verificar a empresa: ' + friendly(e)); }
  if (accMode() !== 'seller') { waitingScreen(); return; }
  onLogin = false; document.body.classList.remove('login'); render(); $('#main').scrollTop = 0; setSync(syncedText());
  if (msg) toast(msg);
}
function newCompany() {
  const sh = modal('Nova empresa', '<label class="f">Nome da empresa</label><input class="txt" id="ncname" placeholder="Ex.: Loja Centro">', [['Cancelar', 'o', null], ['Criar', '', (sh) => {
    const n = $('#ncname', sh).value.trim(); if (!n) { $('#ncname', sh).focus(); return false; }
    const cid = 'c' + Date.now().toString(36);
    Company.save(cid, freshCompany(n), {}, {}).then(() => openCompany(cid)).catch((e) => toast('Não foi possível criar: ' + friendly(e)));
  }]]);
  setTimeout(() => $('#ncname', sh)?.focus(), 50);
}

// Aba "Empresa" (só no modo de edição do Master)
function empresaTab() {
  const k = ymKey(ym), m = month(ym);
  let h = `<div class="card" style="border:2px solid var(--primary)"><h3>🏢 ${esc(S.companyName || 'Empresa')}</h3><p class="sub" id="estatus" style="margin:0 0 8px">${esc(editStatus)}</p>
    <p class="sub">Você está editando esta empresa. As abas Metas e Config agora mudam a empresa (indicadores, comissões, metas padrão, logo e cores) e valem para todos os vendedores dela.</p>
    <div class="btns"><button class="btn" data-a="mclose">← Voltar ao Painel Master</button><button class="btn r" data-a="mdel">Excluir empresa</button></div></div>`;
  h += `<div class="card"><h3>Vendedores</h3><p class="sub">Quem entrar no app com um destes e-mails vê esta empresa e só pode lançar vendas.</p>`;
  if (EDIT.sellers.length) h += '<p class="sub">Toque no nome ou no e-mail para corrigir. Salva sozinho.</p>';
  h += EDIT.sellers.map((s, i) => `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--line);gap:8px;align-items:flex-start"><div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px">
    <input class="txt" data-sn="${i}" value="${esc(s.name || '')}" placeholder="Nome" style="font-weight:700;margin:0"><input class="txt" data-se="${i}" type="email" inputmode="email" autocapitalize="off" value="${esc(s.email)}" placeholder="email@exemplo.com" style="margin:0"></div>
    <button class="link r" data-a="srm" data-v="${i}" style="font-size:1.2em;padding-top:10px">✕</button></div>`).join('') || '<p class="sub">Nenhum vendedor ainda.</p>';
  h += `<label class="f" style="margin-top:10px">Nome</label><input class="txt" id="sname" placeholder="Ex.: Ana"><label class="f">E-mail (opcional)</label><input class="txt" id="semail" type="email" inputmode="email" autocapitalize="off" placeholder="em branco = código automático">
    <div class="btns" style="margin-top:8px"><button class="btn" data-a="sadd">+ Adicionar vendedor</button></div></div>`;
  h += `<div class="card"><h3>Dados e meta do vendedor em ${monthName(ym)}</h3><p class="sub">Escolha o vendedor para ajustar o nome e a meta dele em cada indicador. Em branco, ele usa a meta padrão (em cinza).</p>`;
  if (!EDIT.sellers.length || !S.indicators.length) h += '<p class="sub">Cadastre vendedores e indicadores primeiro.</p>';
  else {
    h += sellerPicker();
    const idx = EDIT.sellers.findIndex((x) => x.email === EDIT.sgSel), s = EDIT.sellers[idx];
    if (s) {
      h += `<label class="f">Nome</label><input class="txt" id="sgname" data-i="${idx}" value="${esc(s.name || '')}" placeholder="Nome do vendedor"><p class="sub" style="margin:4px 0 8px">E-mail: ${esc(s.email)}</p>`;
      for (const ind of S.indicators) h += `<div class="row" style="gap:8px;padding:3px 0"><span style="flex:1;min-width:0">${indName(ind)}</span>${sellerGoalInput(s.email, ind, m, 'max-width:150px')}</div>`;
    } else {
      for (const ind of S.indicators) h += `<div class="row" style="gap:8px;padding:3px 0"><span style="flex:1;min-width:0">${indName(ind)}</span><input class="num" inputmode="decimal" style="max-width:150px" data-goal="${ind.id}" value="${esc(fmtIn(m.goals[ind.id]))}" placeholder="0"></div>`;
    }
  }
  h += '</div>';
  if (IA_ENABLED) h += iaCard();
  return h + '<div class="footer">Painel Master · Minhas Metas</div>';
}
afterRender[5] = () => {
  wireSellerGoals();
  const m = month(ym);
  document.querySelectorAll('input[data-goal]').forEach((inp) => inp.addEventListener('input', () => {
    const v = parseNumber(inp.value); if (v == null) delete m.goals[inp.dataset.goal]; else m.goals[inp.dataset.goal] = v; save();
  }));
  const nm = $('#sgname'); if (nm) nm.addEventListener('input', () => { EDIT.sellers[+nm.dataset.i].name = nm.value.trim(); saveCompanySoon(); });
  document.querySelectorAll('[data-sn]').forEach((inp) => inp.addEventListener('input', () => { EDIT.sellers[+inp.dataset.sn].name = inp.value.trim(); saveCompanySoon(); }));
  document.querySelectorAll('[data-se]').forEach((inp) => inp.addEventListener('change', () => changeSellerEmail(+inp.dataset.se, inp)));
  const kk = $('#iakey'); if (kk) kk.addEventListener('change', () => { try { localStorage.setItem(IA_KEY, kk.value.trim()); } catch (e) {} toast('Chave guardada neste navegador'); });
};
// Caixa para escolher o vendedor (abas Empresa e Metas do Painel Master). '' = meta padrão
function sellerPicker() {
  if (!EDIT) return '';
  if (EDIT.sgSel && !EDIT.sellers.some((x) => x.email === EDIT.sgSel)) EDIT.sgSel = '';
  const k = ymKey(ym);
  return `<label class="f">Vendedor</label><select class="txt" id="sgsel" style="width:100%;padding:10px;font-size:1em;margin-bottom:8px"><option value="">Meta padrão (todos os vendedores)</option>${EDIT.sellers.map((x) => {
    const n = Object.keys(EDIT.sellerGoals[k]?.[x.email] || {}).length;
    return `<option value="${esc(x.email)}" ${x.email === EDIT.sgSel ? 'selected' : ''}>${esc(x.name || x.email)}${x.name ? ' · ' + esc(x.email) : ''}${n ? ` (${n} meta${n > 1 ? 's' : ''} própria${n > 1 ? 's' : ''})` : ''}</option>`;
  }).join('')}</select>`;
}
function sellerGoalInput(email, ind, m, style) {
  const v = EDIT.sellerGoals[ymKey(ym)]?.[email]?.[ind.id], def = m.goals[ind.id];
  return `<input class="num" inputmode="decimal" style="${style}" data-sg="${esc(email)}" data-ind="${ind.id}" value="${esc(fmtIn(v))}" placeholder="${esc(def != null ? fmtIn(def) : '—')}">`;
}
function wireSellerGoals() {
  const sel = $('#sgsel'); if (sel) sel.addEventListener('change', () => { EDIT.sgSel = sel.value; render(); });
  document.querySelectorAll('[data-sg]').forEach((inp) => inp.addEventListener('input', () => {
    const k = ymKey(ym), e = inp.dataset.sg, id = inp.dataset.ind, v = parseNumber(inp.value);
    const g = ((EDIT.sellerGoals[k] ||= {})[e] ||= {});
    if (v == null) delete g[id]; else g[id] = v;
    if (!Object.keys(g).length) delete EDIT.sellerGoals[k][e];
    saveCompanySoon();
  }));
}
// Troca o e-mail de um vendedor: leva junto as metas próprias e o realizado dele
async function changeSellerEmail(i, inp) {
  const s = EDIT.sellers[i], old = s.email, email = inp.value.trim().toLowerCase();
  if (email === old) return;
  if (!email.includes('@') || email.includes('/') || email.includes(' ')) { toast('Digite um e-mail válido'); inp.value = old; return; }
  if (EDIT.sellers.some((x, j) => j !== i && x.email === email)) { toast('Esse e-mail já está na lista'); inp.value = old; return; }
  inp.disabled = true; toast('Trocando o e-mail…');
  try {
    const sd = await Company.getSeller(EDIT.cid, old);
    if (sd.updatedAt) await Company.saveSeller(EDIT.cid, email, sd.data);
    for (const k of Object.keys(EDIT.sellerGoals)) { const g = EDIT.sellerGoals[k]; if (g[old]) { g[email] = g[old]; delete g[old]; } }
    s.email = email; if (EDIT.sgSel === old) EDIT.sgSel = email;
    const err = await pushCompany(); if (err) throw err;
    if (sd.updatedAt) { try { await Cloud.http('DELETE', Company.url(EDIT.cid, '/sellers/' + encId(old)), null, await Cloud.token()); } catch (e) {} }
    Company.dropRequest(email).catch(() => {});
    toast('E-mail trocado'); render();
  } catch (e) { toast('Não foi possível trocar: ' + (e.code ? friendly(e) : e.message)); inp.value = old; inp.disabled = false; }
}
// Vendedor sem e-mail: gera um código a partir do nome e da empresa (ex.: ana.silva@marba). Ele entra escolhendo o nome.
function sellerCode(name) {
  const sl = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean);
  const w = sl(name), co = sl(S.companyName || 'empresa').join('') || 'empresa';
  const base = w.length > 1 ? `${w[0]}.${w[w.length - 1]}` : (w[0] || 'vendedor');
  let id = `${base}@${co}`, k = 2;
  while (EDIT.sellers.some((s) => s.email === id)) id = `${base}${k++}@${co}`;
  return id;
}
function addSeller() {
  const name = $('#sname').value.trim(); let email = $('#semail').value.trim().toLowerCase();
  if (!email) { if (!name) { toast('Digite o nome do vendedor'); $('#sname').focus(); return; } email = sellerCode(name); }
  if (!email.includes('@') || email.includes('/') || email.includes(' ')) { toast('Digite um e-mail válido'); $('#semail').focus(); return; }
  if (EDIT.sellers.some((s) => s.email === email)) { toast('Esse e-mail já está na lista'); return; }
  EDIT.sellers.push({ email, name }); saveCompanySoon(); render();
  Company.dropRequest(email).catch(() => {});
}

// ---------------------------------------------------------------- leitura de imagem por IA (API da Claude)
function iaCard() {
  let key = ''; try { key = localStorage.getItem(IA_KEY) || ''; } catch (e) {}
  let h = `<div class="card"><h3>📷 Ler imagem de metas com IA</h3><p class="sub">Envie a foto ou print da planilha com vendedor, indicador, meta e realizado. A IA lê, você confere e só depois os dados entram em ${monthName(ym)}.</p>
    <label class="f">Chave da API da Claude</label><input class="txt" id="iakey" type="password" autocomplete="off" value="${esc(key)}" placeholder="sk-ant-...">
    <p class="sub">A chave fica guardada só neste navegador. Crie em console.anthropic.com (precisa de crédito; cada imagem custa centavos).</p>
    <div class="btns"><button class="btn" data-a="iapick">Escolher imagem</button></div>`;
  const rd = EDIT.read;
  if (rd?.busy) h += '<p class="sub" style="margin-top:10px">⏳ Lendo a imagem…</p>';
  if (rd?.error) h += `<p class="sub" style="margin-top:10px;color:#D32F2F">${esc(rd.error)}</p>`;
  if (rd?.rows) {
    const sOpt = (sel) => '<option value="">— ignorar —</option>' + EDIT.sellers.map((s) => `<option value="${esc(s.email)}" ${s.email === sel ? 'selected' : ''}>${esc(s.name || s.email)}</option>`).join('');
    const iOpt = (sel) => '<option value="">— ignorar —</option>' + S.indicators.map((i) => `<option value="${i.id}" ${i.id === sel ? 'selected' : ''}>${esc(i.name)}</option>`).join('');
    h += `<p class="b" style="margin-top:12px">Confira antes de lançar (${rd.rows.length} linha(s))</p>`;
    rd.rows.forEach((r, i) => {
      h += `<div style="padding:8px 0;border-bottom:1px solid var(--line)"><div class="sub" style="margin:0">Na imagem: ${esc(r.vendedor)} · ${esc(r.indicador)}</div>
        <div class="row" style="gap:6px;margin-top:4px"><select class="txt" data-ir="${i}" data-k="email" style="flex:1;min-width:0">${sOpt(r.email)}</select><select class="txt" data-ir="${i}" data-k="ind" style="flex:1;min-width:0">${iOpt(r.ind)}</select></div>
        <div class="row" style="gap:6px;margin-top:4px"><span class="sub" style="margin:0">Meta</span><input class="num" inputmode="decimal" data-ir="${i}" data-k="meta" value="${esc(fmtIn(r.meta))}" style="flex:1;min-width:0"><span class="sub" style="margin:0">Realizado</span><input class="num" inputmode="decimal" data-ir="${i}" data-k="realizado" value="${esc(fmtIn(r.realizado))}" style="flex:1;min-width:0"></div></div>`;
    });
    h += `<div class="btns" style="margin-top:10px"><button class="btn" data-a="iaapply">Lançar em ${monthName(ym)}</button><button class="btn o" data-a="iaclear">Descartar</button></div>`;
  }
  return h + '</div>';
}
function imageToJpeg(file, maxSide = 2000) {
  return new Promise((ok, err) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const f = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * f); cv.height = Math.round(img.naturalHeight * f);
      const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url); ok(cv.toDataURL('image/jpeg', 0.9).split(',')[1]);
    };
    img.onerror = () => { URL.revokeObjectURL(url); err(new Error('Imagem inválida')); };
    img.src = url;
  });
}
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9@.]+/g, ' ').trim();
function bestMatch(text, list, keys) {
  const t = norm(text); if (!t) return null;
  let best = null, score = 0;
  for (const it of list) for (const k of keys) {
    const v = norm(it[k]); if (!v) continue;
    let sc = v === t ? 3 : (v.includes(t) || t.includes(v)) ? 2 : (v.split(' ')[0] === t.split(' ')[0] ? 1 : 0);
    if (sc > score) { score = sc; best = it; }
  }
  return best;
}
async function iaRead(file) {
  const key = ($('#iakey')?.value || '').trim();
  if (!key) { toast('Cole a chave da API da Claude primeiro'); $('#iakey')?.focus(); return; }
  try { localStorage.setItem(IA_KEY, key); } catch (e) {}
  EDIT.read = { busy: true }; render();
  try {
    const b64 = await imageToJpeg(file);
    const nullableNumber = { anyOf: [{ type: 'number' }, { type: 'null' }] };
    const schema = { type: 'object', additionalProperties: false, required: ['linhas'], properties: { linhas: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['vendedor', 'indicador', 'meta', 'realizado'],
      properties: { vendedor: { type: 'string' }, indicador: { type: 'string' }, meta: nullableNumber, realizado: nullableNumber } } } } };
    const prompt = `A imagem mostra metas de vendas. Extraia uma linha para cada combinação de vendedor e indicador, com a meta e o realizado.
Use os números como valores puros (ex.: "R$ 1.234,56" vira 1234.56; "85%" vira 85). Se não houver meta ou realizado para a linha, use null.
Vendedores cadastrados (use o nome mais parecido quando reconhecer): ${EDIT.sellers.map((s) => s.name || s.email).join(', ') || 'nenhum'}.
Indicadores cadastrados (use o nome mais parecido quando reconhecer): ${S.indicators.map((i) => i.name).join(', ') || 'nenhum'}.`;
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true', 'anthropic-beta': 'server-side-fallback-2026-07-01' },
      body: JSON.stringify({ model: 'claude-opus-5-5', max_tokens: 16000, fallbacks: 'default', output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
        messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b64 } }, { type: 'text', text: prompt }] }] }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const t = j.error?.type || '';
      throw new Error(r.status === 401 ? 'Chave da API inválida.' : t === 'billing_error' || /credit/i.test(j.error?.message || '') ? 'A conta da API está sem crédito.' : r.status === 429 ? 'Muitas leituras seguidas. Espere um pouco e tente de novo.' : 'A IA não conseguiu ler: ' + (j.error?.message || 'HTTP ' + r.status));
    }
    if (j.stop_reason === 'refusal') throw new Error('A IA recusou ler esta imagem.');
    const text = (j.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
    const rows = (JSON.parse(text).linhas || []).map((x) => ({ ...x, email: bestMatch(x.vendedor, EDIT.sellers, ['name', 'email'])?.email || '', ind: bestMatch(x.indicador, S.indicators, ['name'])?.id || '' }));
    EDIT.read = rows.length ? { rows } : { error: 'Não encontrei metas nesta imagem.' };
  } catch (e) { EDIT.read = { error: e.message === 'Failed to fetch' ? 'Sem conexão com a API da Claude.' : e.message }; }
  render();
}
async function iaApply() {
  const rows = (EDIT.read?.rows || []).filter((r) => r.email && r.ind);
  if (!rows.length) { toast('Escolha o vendedor e o indicador de pelo menos uma linha'); return; }
  const k = ymKey(ym), now = nowYm();
  const day = ymCmp(ym, now) === 0 ? today().d : ymCmp(ym, now) < 0 ? new Date(ym.y, ym.m, 0).getDate() : 1;
  toast('Lançando…');
  try {
    for (const r of rows) if (r.meta != null) ((EDIT.sellerGoals[k] ||= {})[r.email] ||= {})[r.ind] = r.meta;
    const bySeller = {};
    for (const r of rows) if (r.realizado != null) (bySeller[r.email] ||= []).push(r);
    for (const [email, list] of Object.entries(bySeller)) {
      const sd = (await Company.getSeller(EDIT.cid, email)).data;
      const mm = ((sd.months ||= {})[k] ||= {}); const act = (mm.actuals ||= {});
      for (const r of list) {
        let sum = 0; for (const dm of Object.values(act)) sum += Number(dm[r.ind] || 0);
        const diff = r.realizado - sum;
        if (Math.abs(diff) > 1e-9) { const d = (act[day] ||= {}); d[r.ind] = Math.round(((d[r.ind] || 0) + diff) * 100) / 100; }
      }
      await Company.saveSeller(EDIT.cid, email, sd);
    }
    const err = await pushCompany(); if (err) throw err;
    EDIT.read = null; render(); toast(`Pronto! ${rows.length} linha(s) lançadas em ${monthName(ym)}`);
  } catch (e) { toast('Erro ao lançar: ' + (e.code ? friendly(e) : e.message)); }
}
document.addEventListener('change', (e) => {
  const t = e.target.closest('[data-ir]'); if (!t || !EDIT?.read?.rows) return;
  const r = EDIT.read.rows[+t.dataset.ir], k = t.dataset.k;
  r[k] = (k === 'meta' || k === 'realizado') ? parseNumber(t.value) : t.value;
});
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a, v = el.dataset.v;
  if (a === 'waitcheck') waitCheck();
  else if (a === 'wsend') sendWaitRequest();
  else if (a === 'wchange') paintWaiting(true);
  else if (a === 'rqok') { const r = MREQ[+v]; toast('Aprovando…'); Company.approve(r).then(() => { toast(`${r.name || r.email} agora é vendedor(a) de ${r.company}`); masterCompanies(); }).catch((er) => toast('Erro: ' + friendly(er))); }
  else if (a === 'rqno') { const r = MREQ[+v]; modal('Recusar pedido', `<p>Recusar o pedido de ${esc(r.name || r.email)} para ${esc(r.company)}?</p>`, [['Cancelar', 'o', null], ['Recusar', 'r', () => { Company.dropRequest(r.email).then(masterCompanies).catch((er) => toast('Erro: ' + friendly(er))); }]]); }
  else if (a === 'waitout') { const email = Cloud.get().email; Cloud.clear(); Cloud.set({ email }); localStorage.removeItem(KEY); S = freshState(); loginScreen(); }
  else if (a === 'mnew') newCompany();
  else if (a === 'medit') openCompany(v);
  else if (a === 'mclose') closeCompany();
  else if (a === 'mdel') modal('Excluir empresa', `<p>Excluir <b>${esc(S.companyName)}</b>? Os vendedores perdem o acesso e o realizado deles nesta empresa é apagado. Não dá para desfazer.</p>`, [['Cancelar', 'o', null], ['Excluir', 'r', () => {
    const cid = EDIT.cid; EDIT.dirty = false; Company.remove(cid).then(() => { S = SELF; SELF = null; EDIT = null; masterBack('Empresa excluída'); }).catch((er) => toast('Erro: ' + friendly(er)));
  }]]);
  else if (a === 'sadd') addSeller();
  else if (a === 'srm') { const s = EDIT.sellers[+v]; modal('Remover vendedor', `<p>Remover ${esc(s.name || s.email)}? Ele perde o acesso a esta empresa.</p>`, [['Cancelar', 'o', null], ['Remover', 'r', () => { EDIT.sellers.splice(+v, 1); saveCompanySoon(); render(); }]]); }
  else if (a === 'iapick') pickFile('image/*', iaRead);
  else if (a === 'iaapply') iaApply();
  else if (a === 'iaclear') { EDIT.read = null; render(); }
});

// ======================================================= início
load();
const NAV0 = readNav();
if (!Cloud.loggedIn()) loginScreen();
else if (accMode() === 'waiting') { waitingScreen(); waitCheck(); }
else {
  // ao atualizar a página (puxar para baixo), volta para a mesma tela, mês e posição
  if (NAV0) { try { ym = parseYm(NAV0.ym); } catch (e) {} tab = +NAV0.tab || 0; }
  if (NAV0?.cid && isMaster()) {
    openCompany(NAV0.cid).then(() => { if (EDIT) { if (visibleTabs().includes(+NAV0.tab)) tab = +NAV0.tab; render(); $('#main').scrollTop = NAV0.sc || 0; } });
  } else { render(); if (NAV0) requestAnimationFrame(() => { $('#main').scrollTop = NAV0.sc || 0; }); syncFromCloud(); }
}
let navScT; document.getElementById('main')?.addEventListener('scroll', () => { clearTimeout(navScT); navScT = setTimeout(() => { if (!onLogin) saveNav(); }, 300); }, { passive: true });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
