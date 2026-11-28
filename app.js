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
  s.indicators = (o.indicators || []).map((i) => ({ id: String(i.id), name: String(i.name), type: TYPES[i.type] ? i.type : 'NUMERO', commMode: [0, 1, 2, 3].includes(Number(i.commMode)) ? Number(i.commMode) : (i.commPct ? 1 : 0), commPct: Number(i.commMode) === 1 || (i.commMode == null && !!i.commPct),
    levels: (i.levels || []).map((l) => ({ pct: Number(l.pct) || 0, value: Number(l.value) || 0 })).sort((a, b) => a.pct - b.pct) }));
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
  s.companyName = o.companyName || '';
  s.companyLogo = o.companyLogo || null;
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
const TABS = [['▦', 'Painel'], ['✎', 'Lançar venda'], ['◎', 'Metas'], ['☰', 'Histórico'], ['⚙', 'Config']];
const result = (ind, m, mym = ym) => Calc.compute(mym, m.workDays, m.daysBefore, m.goals[ind.id] ?? 0, actualsFor(m, ind.id), today());
const bandColor = (pct) => toCss(Calc.bandFor(pct, S.bands)?.color ?? S.palette.primary);
const iconSrc = (id) => S.icons[id] ? (S.icons[id].startsWith('data:') ? S.icons[id] : 'data:image/png;base64,' + S.icons[id]) : null;
function iconHtml(ind, cls, placeholder) {
  const src = iconSrc(ind.id);
  if (src) return `<img class="ico ${cls}" src="${src}" alt="">`;
  if (placeholder) return `<div class="ico ${cls} ph">${esc(ind.name.trim().slice(0, 1).toUpperCase())}</div>`;
  return '';
}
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
function applyTheme() {
  const p = S.palette, r = document.documentElement.style;
  r.setProperty('--primary', toCss(p.primary)); r.setProperty('--on-primary', contrastOn(p.primary));
  r.setProperty('--bg', toCss(p.background)); r.setProperty('--card', toCss(p.card));
  r.setProperty('--text', toCss(p.text)); r.setProperty('--text2', toCss(p.textSecondary));
  const dark = lum(p.background) < 128;
  r.setProperty('--line', dark ? 'rgba(255,255,255,.13)' : 'rgba(0,0,0,.08)');
  r.setProperty('--track', dark ? 'rgba(255,255,255,.2)' : 'rgba(0,0,0,.1)');
  r.setProperty('--fs', S.fontScale);
  document.querySelector('meta[name=theme-color]').content = toCss(p.primary);
}

function render() {
  applyTheme();
  const isNow = ymCmp(ym, nowYm()) === 0;
  const logo = S.companyLogo ? `<img src="data:image/png;base64,${S.companyLogo}" alt="" style="height:calc(30px*min(var(--fs),1.4));max-width:120px;object-fit:contain;background:#fff;border-radius:6px;padding:2px">` : '';
  const title = S.companyName.trim() || 'Minhas Metas';
  $('#hdr').innerHTML = `<div class="toprow">${logo}<div style="flex:1;min-width:0"><div class="t" style="font-weight:700;font-size:calc(${S.companySize}px*var(--fs));line-height:1.2;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;${S.companyColor ? 'color:' + toCss(S.companyColor) : ''}">${esc(title)}</div>${Cloud.loggedIn() ? `<div style="font-size:calc(12px*var(--fs));opacity:.9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">👤 ${esc(Cloud.get().email)}</div>` : ''}</div><button class="fbtn" data-a="font" data-v="-1">A−</button><button class="fbtn" data-a="font" data-v="1">A+</button>${Cloud.loggedIn() ? '<button class="fbtn" data-a="logout" style="background:var(--on-primary);color:var(--primary)">Sair</button>' : ''}</div>` +
    (tab !== 4 ? `<div class="month"><button data-a="prev" aria-label="Mês anterior">‹</button><div class="name" data-a="now">${monthName(ym)}</div><button data-a="next" aria-label="Próximo mês">›</button></div>` +
      (isNow ? '' : '<div class="hint">Toque no mês para voltar ao mês atual</div>') : '');
  $('#nav').innerHTML = TABS.map(([i, l], k) => `<button class="${k === tab ? 'sel' : ''}" data-a="tab" data-v="${k}"><span class="i">${i}</span>${l}</button>`).join('');
  const c = $('#content');
  c.innerHTML = [painel, lancar, metas, historico, cores][tab]();
  setupCollapse(c);
  afterRender[tab]?.();
}
const afterRender = {};

// Recolher / expandir cada quadro
function cardKey(card) { const f = card.firstElementChild; const t = f && (f.matches('h3,.n,.b') ? f : f.querySelector('h3,.n,.b')) || f; return tab + ':' + ((t?.textContent) || '').replace(/\s+/g, ' ').trim().slice(0, 40) + (tab === 1 ? '/' + ym.m : ''); }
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

function painel() {
  const m = month(ym);
  let h = '';
  if (!S.indicators.length) return h + '<div class="card"><h3>Nenhum indicador cadastrado.</h3><p class="sub">Cadastre seus indicadores na aba Metas.</p><button class="btn" data-a="tab" data-v="2">Ir para Metas</button></div>';
  h += '<div class="btns" style="margin:0 0 10px"><button class="btn" style="width:100%" data-a="dash">📤 Compartilhar dashboard</button></div>';
  h += sortSelector();
  const list = sorted(S.indicators.map((i) => [i, result(i, m)]), S.sortMode);
  const comms = list.map(([ind, r]) => Comm.compute(ind.levels || [], ind.commMode || 0, r.goal, r.done)).filter(Boolean);
  if (comms.length) {
    const sum = (l, k) => l.reduce((a, c) => a + c[k], 0), money = comms.filter((c) => !c.isPct), pcts = comms.filter((c) => c.isPct);
    h += `<div class="card"><h3>Minha comissão em ${monthName(ym)}</h3>`;
    if (money.length) { const now = sum(money, 'current'), max = sum(money, 'max');
      h += (pcts.length ? '<p class="sub b" style="margin:4px 0">Em reais</p>' : '') + row('Ganhando agora', fMoney.format(now), { b: 1, c: bandColor(1000) }) + row('Ganho máximo possível', fMoney.format(max)) +
        (max - now > 0.005 ? row('Ainda dá para ganhar', fMoney.format(max - now), { b: 1, c: toCss(S.palette.primary) }) : ''); }
    if (pcts.length) { const now = sum(pcts, 'current'), max = sum(pcts, 'max');
      h += (money.length ? '<p class="sub b" style="margin:10px 0 4px">Em % de comissão</p>' : '') + row('% de comissão agora', Comm.fmt(now, 2), { b: 1, c: bandColor(1000) }) + row('% máximo possível', Comm.fmt(max, 2)) +
        (max - now > 0.005 ? row('Ainda dá para somar', Comm.fmt(max - now, 2), { b: 1, c: toCss(S.palette.primary) }) : ''); }
    h += '</div>';
  }
  for (const [ind, r] of list) h += indicatorCard(ind, r, m);
  return h;
}

// ======================================================= dashboard (imagem)
function dailyText(ind, r, m) {
  if (r.goal <= 0) return '—';
  if (r.missing <= 0) return 'Meta batida ✓';
  if (r.dailyNeeded != null) return fmtVal(r.dailyNeeded, ind.type);
  const e = Calc.compute(ym, m.workDays, 0, r.goal, actualsFor(m, ind.id), today());
  return e.dailyNeeded != null ? fmtVal(e.dailyNeeded, ind.type) : '—';
}
const loadImg = (src) => new Promise((res) => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
async function drawDashboard(land) {
  const m = month(ym), pal = S.palette;
  const list = sorted(S.indicators.map((i) => [i, result(i, m)]), S.sortMode);
  const items = await Promise.all(list.map(async ([ind, r]) => ({ ind, r, icon: await loadImg(iconSrc(ind.id)), daily: dailyText(ind, r, m), comm: Comm.compute(ind.levels || [], ind.commMode || 0, r.goal, r.done) })));
  const logo = await loadImg(S.companyLogo ? 'data:image/png;base64,' + S.companyLogo : null);
  const W = land ? 1920 : 1080, pad = 40, gap = 22, cols = land ? 2 : 1;
  const withGoal = items.filter((i) => i.r.goal > 0), comms = items.map((i) => i.comm).filter(Boolean);
  const avg = withGoal.length ? withGoal.reduce((a, i) => a + i.r.pct, 0) / withGoal.length : 0;
  const tiles = [['% médio das metas', fmtPct(avg), bandColor(avg)], ['Metas batidas', `${withGoal.filter((i) => i.r.missing <= 0).length} de ${withGoal.length}`, toCss(pal.text)]];
  const cMoney = comms.filter((c) => !c.isPct), cPct = comms.filter((c) => c.isPct), csum = (l, k) => l.reduce((a, c) => a + c[k], 0);
  if (cMoney.length) tiles.push(['Comissão agora', fMoney.format(csum(cMoney, 'current')), bandColor(1000)], ['Comissão máxima', fMoney.format(csum(cMoney, 'max')), toCss(pal.text)]);
  if (cPct.length) tiles.push(['% de comissão agora', Comm.fmt(csum(cPct, 'current'), 2), bandColor(1000)], ['% de comissão máximo', Comm.fmt(csum(cPct, 'max'), 2), toCss(pal.text)]);
  const tCols = land ? Math.min(tiles.length, 4) : 2, tRows = Math.ceil(tiles.length / tCols), headH = 190, tileH = 134, cardH = 300 + (comms.length ? 94 : 0), rows = Math.ceil(items.length / cols);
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
  const email = Cloud.loggedIn() ? Cloud.get().email : null;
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
    text(it.ind.name, ix + 82, cy + 70, 32, tx1, true, 'left', right - pw - 20 - (ix + 82));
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
      if (it.comm) { text('💰 Comissão agora: ' + Comm.fmt(it.comm.current, it.comm.mode), ix + 18, ly + 25, 24, tx1, true, 'left', (right - ix) * 0.62); text('máx. ' + Comm.fmt(it.comm.max, it.comm.mode), right - 18, ly + 25, 24, t2, false, 'right'); }
      else text('Sem comissão cadastrada', ix + 18, ly + 25, 22, t2);
    }
  });
  y += rows * cardH + Math.max(0, rows - 1) * gap + 30;
  text('Gerado pelo app Minhas Metas', W / 2, y + 24, 20, t2, false, 'center');
  return new Promise((res) => cv.toBlob(res, 'image/png'));
}
function dashDialog() {
  choose('Formato da imagem', ['Retrato (em pé, bom para celular e status)', 'Paisagem (deitada, bom para computador e TV)'], -1, async (i) => {
    toast('Gerando imagem…');
    try {
      const blob = await drawDashboard(i === 1), name = `dashboard-${ymKey(ym)}-${i === 1 ? 'paisagem' : 'retrato'}.png`;
      const url = URL.createObjectURL(blob);
      modal('Dashboard pronto', `<img src="${url}" alt="Dashboard" style="width:100%;border-radius:10px;border:1px solid var(--line)"><p class="sub">Toque em Compartilhar para mandar no WhatsApp, e-mail etc. (ou segure a imagem para salvar).</p>`,
        [['Fechar', 'o', null], ['Compartilhar', '', () => { shareOrDownload(blob, name); }]]);
    } catch (e) { toast('Não foi possível gerar a imagem'); }
  });
}

// ======================================================= comissão
const Comm = {
  // modo: 0 = R$ fixo por nível; 1 = % sobre o realizado; 2 = % de comissão por níveis; 3 = % de comissão proporcional
  fmt: (v, mode) => mode >= 2 ? fmtIn(v) + '%' : fMoney.format(v),
  gainAt: (l, done, mode) => mode === 1 ? done * l.value / 100 : l.value,
  proportional(sorted, pct) {
    if (pct <= 0) return 0; let px = 0, pv = 0;
    for (const l of sorted) { if (pct < l.pct) return l.pct - px <= 0 ? l.value : pv + (l.value - pv) * (pct - px) / (l.pct - px); px = l.pct; pv = l.value; }
    return pv;
  },
  compute(levels, pctMode, goal, done) {
    if (!levels.length || goal <= 0) return null;
    const sorted = [...levels].sort((a, b) => a.pct - b.pct), pct = done / goal * 100;
    const level = [...sorted].reverse().find((l) => pct >= l.pct) || null, next = sorted.find((l) => l.pct > pct) || null;
    const current = pctMode === 3 ? Comm.proportional(sorted, pct) : level ? Comm.gainAt(level, done, pctMode) : 0, top = sorted[sorted.length - 1];
    return { current, level, next, top, nextGain: next ? Comm.gainAt(next, goal * next.pct / 100, pctMode) : 0,
      missingForNext: next ? Math.max(0, goal * next.pct / 100 - done) : 0, max: Math.max(Comm.gainAt(top, goal * top.pct / 100, pctMode), current), mode: pctMode, isPct: pctMode >= 2 };
  },
};
const levelText = (l, mode) => `${fmtIn(l.pct)}% da meta → ` + (mode === 1 ? `${fmtIn(l.value)}% do realizado` : mode >= 2 ? `${fmtIn(l.value)}% de comissão` : fMoney.format(l.value));
function commissionBox(ind, r) {
  const c = Comm.compute(ind.levels || [], ind.commMode || 0, r.goal, r.done); if (!c) return '';
  const ok = bandColor(1000), t2 = toCss(S.palette.textSecondary);
  let h = `<div class="goalbox" style="background:${ok}1A"><div class="b">💰 Comissão</div>` + row('Ganhando agora', Comm.fmt(c.current, c.mode), { b: 1, c: c.current > 0 ? ok : t2 }) +
    `<p class="sub" style="margin:0">${c.level ? 'Nível atingido: ' + esc(levelText(c.level, c.mode)) : `Ainda não chegou no 1º nível (${fmtIn(Math.min(...ind.levels.map((l) => l.pct)))}% da meta)`}</p>`;
  if (c.next) h += row(`Próximo nível (${fmtIn(c.next.pct)}%)`, Comm.fmt(c.nextGain, c.mode), { b: 1, c: toCss(S.palette.primary) }) + `<p class="sub" style="margin:0">Faltam ${fmtVal(c.missingForNext, ind.type)} para chegar lá</p>`;
  h += row(`Ganho máximo (${fmtIn(c.top.pct)}%)`, Comm.fmt(c.max, c.mode));
  for (const l of [...ind.levels].sort((a, b) => a.pct - b.pct)) { const ok2 = r.pct >= l.pct; h += `<div style="font-size:.85em;color:${ok2 ? ok : t2};${ok2 ? 'font-weight:700' : ''}">${ok2 ? '✓' : '○'} ${esc(levelText(l, c.mode))}</div>`; }
  return h + '</div>';
}

function sortSelector() {
  return `<div class="row" style="margin-bottom:10px"><span class="muted">Ordenar:</span><button class="btn o" data-a="sort">${SORTS.find((s) => s[0] === S.sortMode)[1]} ▾</button></div>`;
}

function indicatorCard(ind, r, m) {
  const col = bandColor(r.pct);
  let h = `<div class="card"><div class="top">${iconHtml(ind, '', false)}<span class="n">${esc(ind.name)}</span>${r.goal > 0 ? pill(fmtPct(r.pct), col) : pill('sem meta', toCss(S.palette.textSecondary))}</div>
  <div style="height:8px"></div>${bar(r.pct, col)}<div style="height:8px"></div>`;
  if (r.goal <= 0) return h + '<p class="sub">Defina a meta deste mês na aba Metas.</p>' + row('Realizado', fmtVal(r.done, ind.type)) + '</div>';
  h += row('Meta do mês', fmtVal(r.goal, ind.type)) + row('Realizado', fmtVal(r.done, ind.type), { b: 1, c: col });
  h += r.missing > 0 ? row('Falta', fmtVal(r.missing, ind.type)) : row('Acima da meta', fmtVal(-r.missing, ind.type), { b: 1, c: bandColor(1000) });
  h += commissionBox(ind, r);
  h += '<div class="goalbox">';
  if (r.missing <= 0) h += `<div class="b" style="font-size:1.2em;color:${bandColor(1000)}">Meta batida! ✓</div>`;
  else if (r.dailyNeeded == null) {
    h += '<div class="b" style="color:#D32F2F">Prazo da meta antecipada encerrado</div>';
    const e = Calc.compute(ym, m.workDays, 0, r.goal, actualsFor(m, ind.id), today());
    if (e.dailyNeeded != null && e.remainingDays > 0) h += `<p class="sub" style="margin:4px 0 0">Para bater até o último dia útil do mês:</p><div class="big">${fmtVal(e.dailyNeeded, ind.type)}</div><p class="sub">pelos próximos ${e.remainingDays} ${e.remainingDays === 1 ? 'dia útil' : 'dias úteis'}</p>`;
    else h += `<p class="sub">Ainda faltam ${fmtVal(r.missing, ind.type)}.</p>`;
  } else h += `<p class="sub" style="margin:0">Meta dia para bater em ${r.goalDays} dias úteis</p><div class="big">${fmtVal(r.dailyNeeded, ind.type)}</div><p class="sub" style="margin:0">pelos próximos ${r.remainingDays} ${r.remainingDays === 1 ? 'dia útil' : 'dias úteis'}</p>`;
  h += '</div>' + row('Meta dia original', fmtVal(r.dailyOriginal, ind.type));
  if (r.dailyAverage > 0) {
    const pp = r.projection / r.goal * 100;
    h += row('Média diária realizada', fmtVal(r.dailyAverage, ind.type)) + row('Projeção no fim do mês', `${fmtVal(r.projection, ind.type)} (${fmtPct(pp)})`, { c: bandColor(pp) });
  }
  return h + '</div>';
}

// ======================================================= LANÇAR
function dayLine(ind, v, target) {
  let h = `<div style="padding:6px 0 2px"><div class="top">${iconHtml(ind, 'sm', false)}<span class="n" style="font-size:.95em">${esc(ind.name)}</span>`;
  if (v != null && target != null) {
    const hit = target <= 0 || v >= target; const pct = target > 0 ? v / target * 100 : 100; const col = bandColor(pct);
    h += pill((hit ? '✓ ' : '✗ ') + (target > 0 ? fmtPct(pct) : 'meta batida'), col) + '</div>';
    h += `<div class="sub" style="margin:2px 0 3px">Lançado: <b style="color:${col}">${fmtVal(v, ind.type)}</b> &nbsp;·&nbsp; Meta dia: <b style="color:var(--text)">${fmtVal(target, ind.type)}</b></div>` + bar(pct, col, 'xs');
  } else if (v != null) h += `<span class="b">${fmtVal(v, ind.type)}</span></div><div class="sub">Sem meta definida neste mês</div>`;
  else h += `<span class="b" style="color:var(--primary);font-size:.87em">Meta dia: ${target != null ? fmtVal(target, ind.type) : '—'}</span></div>`;
  return h + '</div>';
}

function lancar() {
  const m = month(ym);
  if (!S.indicators.length) return '<div class="card"><p>Cadastre indicadores na aba Metas para lançar o realizado.</p><button class="btn" data-a="tab" data-v="2">Ir para Metas</button></div>';
  let h = `<div class="row" style="margin-bottom:10px"><span class="l">Toque num dia para lançar o realizado.</span><button class="btn o" data-a="alldays">${showAllDays ? 'Só dias úteis' : 'Todos os dias'}</button></div>`;
  const work = new Set(m.workDays); const t = today(); const isCur = ymCmp(ym, t) === 0;
  const days = []; for (let d = 1; d <= daysIn(ym); d++) if (showAllDays || work.has(d) || (m.actuals[d] && Object.keys(m.actuals[d]).length)) days.push(d);
  if (!days.length) h += '<p class="muted">Nenhum dia útil marcado. Ajuste na aba Metas.</p>';
  for (const d of days) {
    const isToday = isCur && d === t.d; const isWork = work.has(d); const vals = m.actuals[d] || {}; const has = Object.keys(vals).length > 0;
    h += `<div class="card day ${isToday ? 'today' : ''}" data-a="day" data-v="${d}" style="padding:10px 14px"><div class="top"><span class="b" style="font-size:1.07em;${isWork ? '' : 'color:var(--text2)'}">${dayLabel(ym, d)}</span>${isToday ? pill('hoje', toCss(S.palette.primary)) : ''}${isWork ? '' : '<span class="sub" style="margin:0">não útil</span>'}<span style="flex:1"></span><span class="b" style="color:var(--primary);font-size:.87em">${has ? 'editar' : '+ lançar'}</span></div>`;
    if (has || isToday) for (const ind of S.indicators) {
      const v = vals[ind.id]; if (v == null && !isToday) continue;
      h += dayLine(ind, v, Calc.dailyTargetOn(ym, m.workDays, m.daysBefore, m.goals[ind.id] ?? 0, actualsFor(m, ind.id), d));
    }
    h += '</div>';
  }
  return h;
}

function dayDialog(d) {
  const m = month(ym); const cur = m.actuals[d] || {};
  const body = S.indicators.map((ind) => `<label class="f">${esc(ind.name)} · ${TYPES[ind.type]}</label><input class="num" inputmode="decimal" data-id="${ind.id}" value="${esc(fmtIn(cur[ind.id]))}" placeholder="0">`).join('') +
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
  let h = indicadoresCard(m);
  h += `<div class="card"><h3>Importar/Exportar metas</h3><p class="sub">Exporte as metas de todos os meses para uma planilha .xlsx, edite no Excel e importe de volta. Colunas: Mês (AAAA-MM), Indicador, Tipo, Meta. Indicador com nome novo é criado na importação. A planilha é a mesma do app Android.</p>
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
  let h = `<div class="card"><h3>Indicadores e metas de ${monthName(ym)}</h3><p class="sub">Digite a meta do mês embaixo de cada indicador (salva sozinha). Toque no ícone para escolher uma imagem. Use ▲▼ para mudar a ordem.</p>`;
  S.indicators.forEach((ind, i) => {
    h += `<div class="row" style="padding:10px 0 2px"><span data-a="icon" data-v="${ind.id}" style="cursor:pointer">${iconHtml(ind, 'lg', true)}</span><div style="flex:1"><div class="b">${esc(ind.name)}</div><div class="sub" style="margin:0">${TYPES[ind.type]}</div></div>
      <button class="link" data-a="up" data-v="${i}" ${i ? '' : 'disabled style="opacity:.3"'}>▲</button><button class="link" data-a="down" data-v="${i}" ${i < S.indicators.length - 1 ? '' : 'disabled style="opacity:.3"'}>▼</button>
      <button class="link" data-a="edit" data-v="${ind.id}">Editar</button><button class="link r" data-a="del" data-v="${ind.id}">Excluir</button></div>
      <div class="row" style="padding:0 0 8px 52px;gap:8px"><span class="sub" style="margin:0;white-space:nowrap">Meta do mês:</span><input class="num" inputmode="decimal" data-goal="${ind.id}" value="${esc(fmtIn(m.goals[ind.id]))}" placeholder="0" style="flex:1"></div>`;
  });
  if (!S.indicators.length) h += '<p class="muted">Nenhum indicador ainda. Toque em + Adicionar indicador.</p>';
  const prev = S.months[ymKey(addMonths(ym, -1))];
  return h + '<div class="btns"><button class="btn" data-a="add">+ Adicionar indicador</button>' + (prev && Object.keys(prev.goals).length ? '<button class="btn o" data-a="copygoals">Copiar metas do mês anterior</button>' : '') + '</div></div>';
}
afterRender[2] = () => {
  const m = month(ym);
  document.querySelectorAll('input[data-goal]').forEach((inp) => inp.addEventListener('input', () => {
    const v = parseNumber(inp.value); if (v == null) delete m.goals[inp.dataset.goal]; else m.goals[inp.dataset.goal] = v; save();
  }));
};

function indicatorDialog(existing) {
  let type = existing?.type ?? 'MOEDA';
  let mode = existing?.commMode || 0;
  const lv = (existing?.levels || []).map((l) => ({ ...l }));
  const body = `<label class="f">Nome do indicador</label><input class="txt" id="indname" value="${esc(existing?.name ?? '')}" placeholder="Ex.: Faturamento, Clientes novos, Ticket médio">
    <label class="f" style="margin-top:14px">Tipo de valor</label><div id="types"></div>
    <label class="f" style="margin-top:14px">Meta de ${monthName(ym)}</label><input class="num" inputmode="decimal" id="indgoal" value="${esc(fmtIn(existing ? month(ym).goals[existing.id] : null))}" placeholder="0">
    <h3 style="margin-top:18px">Comissão</h3><p class="sub">Quanto você ganha ao atingir cada % da meta. Ex.: 90% da meta → R$ 300; 100% → R$ 500. Ou, em % de comissão: 100% da meta → 20%. Deixe sem níveis se este indicador não paga comissão.</p>
    <div id="cmode"></div><div id="clevels"></div><button class="btn o" data-x="addlv" style="margin-top:6px">+ Adicionar nível</button>` +
    (existing ? `<label class="f" style="margin-top:14px">Ícone</label><div class="row">${iconHtml(existing, 'lg', true)}<button class="btn o" data-x="pick">${iconSrc(existing.id) ? 'Trocar imagem' : 'Escolher imagem'}</button>${iconSrc(existing.id) ? '<button class="btn r" data-x="rm">Remover</button>' : ''}</div>` : '');
  const sh = modal(existing ? 'Editar indicador' : 'Novo indicador', body, [
    ['Cancelar', 'o', null],
    ['Salvar', '', (sh) => {
      const n = $('#indname', sh).value.trim();
      if (!n) { $('#indname', sh).placeholder = 'Informe um nome'; $('#indname', sh).focus(); return false; }
      let ind = existing; if (ind) { ind.name = n; ind.type = type; } else { ind = { id: newId(), name: n, type }; S.indicators.push(ind); }
      ind.commMode = mode; ind.commPct = mode === 1; ind.levels = lv.filter((l) => l.pct > 0).sort((a, b) => a.pct - b.pct);
      const gv = parseNumber($('#indgoal', sh).value); const gm = month(ym); if (gv == null) delete gm.goals[ind.id]; else gm.goals[ind.id] = gv;
      save(); render();
    }],
  ]);
  const lvBox = $('#clevels', sh), modeBox = $('#cmode', sh);
  const paintLv = () => {
    lvBox.innerHTML = lv.map((l, i) => `<div class="row" style="gap:6px;padding:4px 0"><span class="sub" style="margin:0">A partir de</span><input class="num" inputmode="decimal" data-lp="${i}" value="${esc(fmtIn(l.pct))}" style="flex:1;min-width:0"><span class="sub" style="margin:0">% →${mode ? '' : ' R$'}</span><input class="num" inputmode="decimal" data-lv="${i}" value="${esc(fmtIn(l.value))}" style="flex:1.4;min-width:0">${mode ? '<span class="sub" style="margin:0">%</span>' : ''}<button class="link r" data-x="rmlv" data-i="${i}" style="font-size:1.2em">✕</button></div>`).join('');
  };
  const paintMode = () => { modeBox.innerHTML = [[0, 'Valor fixo em R$ por nível'], [1, '% sobre o valor realizado'], [2, '% de comissão por níveis (soma com os outros indicadores)'], [3, '% de comissão proporcional (vai subindo aos poucos até o nível)']].map(([v, l]) => `<div class="opt ${v === mode ? 'sel' : ''}" data-m="${v}">${v === mode ? '◉' : '○'}&nbsp; ${l}</div>`).join(''); };
  paintMode(); paintLv();
  modeBox.addEventListener('click', (e) => { const t = e.target.closest('[data-m]'); if (t) { mode = +t.dataset.m; paintMode(); paintLv(); } });
  lvBox.addEventListener('input', (e) => { const t = e.target; const v = parseNumber(t.value); if (t.dataset.lp != null && v != null) lv[+t.dataset.lp].pct = v; if (t.dataset.lv != null) lv[+t.dataset.lv].value = v ?? 0; });
  lvBox.addEventListener('click', (e) => { const t = e.target.closest('[data-x=rmlv]'); if (t) { lv.splice(+t.dataset.i, 1); paintLv(); } });
  sh.querySelector('[data-x=addlv]').addEventListener('click', () => { const last = lv.reduce((a, l) => (!a || l.pct > a.pct ? l : a), null); lv.push({ pct: last ? last.pct + 10 : (mode >= 2 ? 100 : 90), value: last ? last.value : 0 }); paintLv(); });
  const paint = () => { $('#types', sh).innerHTML = Object.entries(TYPES).filter(([k]) => k !== 'PERCENTUAL').map(([k, l]) => `<div class="opt ${k === type ? 'sel' : ''}" data-t="${k}">${k === type ? '◉' : '○'}&nbsp; ${l}</div>`).join(''); };
  paint();
  $('#types', sh).addEventListener('click', (e) => { const t = e.target.closest('[data-t]'); if (t) { type = t.dataset.t; paint(); } });
  sh.querySelector('[data-x=pick]')?.addEventListener('click', () => { closeModal(); pickIcon(existing.id); });
  sh.querySelector('[data-x=rm]')?.addEventListener('click', () => { delete S.icons[existing.id]; save(); closeModal(); render(); });
  if (!existing) setTimeout(() => $('#indname', sh).focus(), 50);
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
  const rows = [['Mês', 'Indicador', 'Tipo', 'Meta']];
  const keys = Object.keys(S.months).filter((k) => Object.keys(S.months[k].goals).length).sort();
  for (const k of keys) for (const ind of S.indicators) { const g = S.months[k].goals[ind.id]; if (g != null) rows.push([k, ind.name, typeNames[ind.type], g]); }
  if (!keys.length) for (const ind of S.indicators) rows.push([ymKey(nowYm()), ind.name, typeNames[ind.type], null]);
  const inds = [['Indicador', 'Tipo'], ...S.indicators.map((i) => [i.name, typeNames[i.type]])];
  const help = [['Como usar'], ['Na aba Metas, uma linha por mês e indicador.'], ['Mês: AAAA-MM (ex.: 2026-12) ou MM/AAAA (ex.: 12/2026).'], ['Tipo: Valor (R$) ou Quantidade.'], ['Indicador com nome novo é criado ao importar. Linhas com meta vazia são ignoradas.']];
  const t = today();
  shareOrDownload(XLSX.write([['Metas', rows], ['Indicadores', inds], ['Ajuda', help]], [12, 32, 18, 16]), `metas-${t.y}-${pad2(t.m)}-${pad2(t.d)}.xlsx`);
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
        month(mym).goals[ind.id] = goal; months.add(ymKey(mym)); goals++;
      });
      save(); render();
      let msg = `${goals} metas importadas`;
      if (months.size) msg += ' (' + [...months].sort().map((k) => monthName(parseYm(k))).join(', ') + ')';
      if (created) msg += `.<br>${created} indicador(es) novo(s) criado(s)`;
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
    h += `<div class="card"><div class="top"><span class="n">${monthName(mym)}</span><span class="sub" style="margin:0">média</span>${pill(fmtPct(avg), bandColor(avg))}</div><div style="height:6px"></div>`;
    for (const [ind, r] of sorted(rs, S.sortMode)) {
      const col = bandColor(r.pct);
      h += `<div class="top" style="padding:4px 0 2px">${iconHtml(ind, 'md', false)}<span style="flex:1">${esc(ind.name)}</span><span class="b" style="color:${r.goal > 0 ? col : 'var(--text2)'}">${r.goal > 0 ? fmtPct(r.pct) : 'sem meta'}</span></div>
        <div class="sub" style="margin:0 0 3px">${fmtVal(r.done, ind.type)} de ${fmtVal(r.goal, ind.type)}</div>${bar(r.pct, col, 's')}`;
    }
    h += `<div class="btns" style="margin-top:12px"><button class="btn o" data-a="hpainel" data-v="${ymKey(mym)}">Ver no painel</button><button class="btn o" data-a="hdias" data-v="${ymKey(mym)}">Dia a dia</button></div></div>`;
  }
  return h;
}
function dayHistory(k) {
  const mym = parseYm(k), md = S.months[k]; const days = Object.keys(md.actuals).map(Number).sort((a, b) => a - b);
  let b = days.length ? '' : '<p class="muted">Nenhum lançamento neste mês.</p>';
  for (const d of days) {
    b += `<div class="b" style="padding-top:10px">${dayLabel(mym, d)}</div>`;
    for (const ind of S.indicators) { const v = md.actuals[d]?.[ind.id]; if (v == null) continue; b += dayLine(ind, v, Calc.dailyTargetOn(mym, md.workDays, md.daysBefore, md.goals[ind.id] ?? 0, actualsFor(md, ind.id), d)); }
  }
  b += '<p class="sub" style="margin-top:10px">✓ = bateu a meta dia daquele dia. Meta dia = o que faltava ÷ dias úteis restantes até a data-alvo.</p>';
  modal(`Dia a dia · ${monthName(mym)}`, b, [['Fechar', '', null]]);
}

// ======================================================= CORES
function cores() {
  const p = S.palette;
  let h = contaCard() + `<div class="card"><h3>Empresa</h3><p class="sub">O logo e o nome aparecem no topo do app.</p><div class="row" style="gap:12px;margin-top:8px">` +
    (S.companyLogo ? `<img data-a="logo" src="data:image/png;base64,${S.companyLogo}" alt="Logo" style="height:64px;max-width:180px;object-fit:contain;background:#fff;border-radius:10px;padding:4px;border:1px solid var(--line);cursor:pointer">`
      : '<div data-a="logo" style="width:64px;height:64px;border:1.5px solid var(--text2);border-radius:10px;display:flex;align-items:center;justify-content:center;color:var(--text2);font-weight:700;font-size:.85em;cursor:pointer">LOGO</div>') +
    `<div style="display:flex;flex-direction:column;gap:6px"><button class="btn o" data-a="logo">${S.companyLogo ? 'Trocar logo' : 'Escolher logo'}</button>${S.companyLogo ? '<button class="btn r" data-a="logorm">Remover logo</button>' : ''}</div></div>
    <label class="f">Nome da empresa</label><input class="txt" id="compname" value="${esc(S.companyName)}" placeholder="Ex.: Minha Empresa Ltda">
    <div class="row" style="margin-top:12px"><span style="flex:1">Cor do nome</span><label class="swatch" style="background:${toCss(S.companyColor || fromCss(contrastOn(p.primary)))};position:relative;overflow:hidden"><input type="color" id="compcolor" value="${toCss(S.companyColor || fromCss(contrastOn(p.primary))).toLowerCase()}" style="opacity:0;position:absolute;inset:0;width:100%;height:100%;border:0"></label>${S.companyColor ? '<button class="btn o" data-a="compcolor0" style="margin-left:8px">Automática</button>' : ''}</div>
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
  h += '<div class="card"><h3>Paleta do app</h3><p class="sub">Escolha um tema pronto ou ajuste cada cor.</p><div class="presets">' +
    PRESETS.map(([n, pp], i) => `<div data-a="preset" data-v="${i}"><span class="swatch" style="background:${toCss(pp.primary)};width:40px;height:40px;display:block"></span>${n}</div>`).join('') + '</div>';
  for (const [k, l] of [['primary', 'Cor principal'], ['background', 'Fundo'], ['card', 'Cartões'], ['text', 'Texto'], ['textSecondary', 'Texto secundário']])
    h += `<label class="row" style="padding:6px 0;cursor:pointer"><span style="flex:1">${l}</span><span class="sub" style="margin:0">${toCss(p[k])}</span><span class="swatch" style="background:${toCss(p[k])};width:32px;height:32px;position:relative;overflow:hidden"><input type="color" data-pal="${k}" value="${toCss(p[k]).toLowerCase()}" style="opacity:0;position:absolute;inset:0;width:100%;height:100%;border:0"></span></label>`;
  h += '</div>';
  h += `<div class="card"><h3>Tamanho da fonte</h3><p class="sub">Também dá para ajustar pelos botões A− e A+ no topo de qualquer tela.</p><div class="stepper"><button class="btn o" data-a="font" data-v="-1">A−</button><span class="val" style="font-size:1.4em;min-width:80px">${Math.round(S.fontScale * 100)}%</span><button class="btn o" data-a="font" data-v="1">A+</button><button class="btn g" data-a="font" data-v="0">Normal</button></div></div>`;
  h += `<div class="card"><h3>Backup dos dados</h3><p class="sub">Os dados ficam só neste aparelho. Exporte para guardar uma cópia ou passar para outro aparelho. O backup é o mesmo do app Android: dá para levar os dados de um para o outro.</p>
    <div class="btns"><button class="btn" data-a="bkout">Exportar</button><button class="btn o" data-a="bkcopy">Copiar texto</button><button class="btn o" data-a="bkin">Importar</button></div></div>`;
  return h + '<div class="footer">Minhas Metas · versão web 1.4</div>';
}
function paintPreview() {
  const el = $('#preview'); if (!el) return;
  el.innerHTML = [30, 60, 75, 85, 95, 100, 120].map((x) => pill(x + '%', bandColor(x))).join('');
}
afterRender[4] = () => {
  paintPreview();
  const cn = $('#compname');
  cn.addEventListener('input', () => { S.companyName = cn.value.trim(); save(); const t = $('#hdr .t'); if (t) t.textContent = S.companyName || 'Minhas Metas'; });
  $('#compcolor').addEventListener('change', (e) => { S.companyColor = fromCss(e.target.value); save(); render(); });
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
  ov.addEventListener('click', (e) => { if (e.target === ov) closeModal(); });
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
    case 'add': indicatorDialog(null); break;
    case 'icon': pickIcon(v); break;
    case 'logo': pickLogo(); break;
    case 'dash': dashDialog(); break;
    case 'ordreset': delete S.cardOrder[tab]; save(); render(); break;
    case 'compcolor0': S.companyColor = 0; save(); render(); break;
    case 'compsize': S.companySize = Math.min(36, Math.max(10, S.companySize + +v)); save(); render(); break;
    case 'logorm': S.companyLogo = null; save(); render(); break;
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
  loggedIn() { const c = Cloud.get(); return !!(c.uid && c.refresh); },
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
    if (c.token && Date.now() < c.expires) return c.token;
    if (!c.refresh) throw new CloudError('NO_SESSION', 'Faça login novamente');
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
        if (name === 'logo') o.companyLogo = b64; else if (name.startsWith('icon_')) o.icons[name.slice(5)] = b64;
      }
      pageToken = r.nextPageToken || '';
    } while (pageToken);
    Cloud.set({ imgHashes: hashes });
    return { updatedAt: Number(doc.fields?.updatedAt?.integerValue || 0), data: o };
  },
  async push(state) {
    const tk = await Cloud.token();
    const images = {};
    for (const [id, b] of Object.entries(state.icons || {})) if (b) images['icon_' + id] = b.replace(/^data:[^,]*,/, '');
    if (state.companyLogo) images.logo = state.companyLogo;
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
function setSync(s) { syncStatus = s; const el = $('#syncst'); if (el) el.textContent = s; }
async function pushNow() {
  if (!Cloud.loggedIn()) return null;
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
  if (!Cloud.loggedIn()) return;
  checkUpdate();
  setSync('Verificando…');
  try {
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
  if (Cloud.loggedIn()) {
    return `<div class="card"><h3>Conta</h3><p>Conectado como <b>${esc(c.email)}</b></p><p class="sub" id="syncst">${esc(syncStatus || syncedText())}</p>
      <p class="sub">Seus dados são salvos na conta automaticamente. Entre com o mesmo e-mail e senha em outro iPhone, celular ou tablet para ver tudo.</p>
      <div class="btns"><button class="btn" data-a="syncnow">Sincronizar agora</button><button class="btn o" data-a="logout">Sair</button></div></div>`;
  }
  return `<div class="card"><h3>Conta</h3><p class="sub">Você está usando sem conta: os dados ficam só neste aparelho. Crie uma conta (ou entre) para acessar em qualquer aparelho.</p>
    <div class="btns"><button class="btn" data-a="gologin">Entrar ou criar conta</button></div></div>`;
}
function loginScreen() {
  onLogin = true; closeModal();
  applyTheme();
  document.body.classList.add('login');
  const logo = S.companyLogo ? `<img src="data:image/png;base64,${S.companyLogo}" alt="" style="height:72px;max-width:220px;object-fit:contain;display:block;margin:24px auto 8px">` : '<div style="height:40px"></div>';
  $('#content').innerHTML = `<div class="loginbox">${logo}<h1 style="text-align:center;color:var(--primary);margin:6px 0">${esc(S.companyName.trim() || 'Minhas Metas')}</h1>
    <p class="sub" style="text-align:center">Entre com sua conta para ver suas metas e lançamentos em qualquer aparelho.</p>
    <form class="card" id="lform" onsubmit="return false">
      <label class="f">E-mail</label><input class="txt" id="lemail" type="email" autocomplete="username" inputmode="email" autocapitalize="off" value="${esc(Cloud.get().email || '')}" placeholder="seu@email.com">
      <label class="f">Senha</label><input class="txt" id="lpass" type="password" autocomplete="current-password" placeholder="mínimo 6 caracteres">
      <p class="sub" id="lmsg" style="min-height:1.2em;margin:8px 0"></p>
      <button class="btn" style="width:100%" data-a="login" data-v="0">Entrar</button>
      <button class="btn o" style="width:100%;margin-top:8px" data-a="login" data-v="1">Criar conta</button>
      <button class="link" style="width:100%;margin-top:12px;font-weight:700" data-a="forgot">Esqueci minha senha</button>
    </form>
    <button class="link" style="width:100%;margin-top:6px;text-decoration:underline;color:var(--text2)" data-a="offline">Usar sem conta (dados só neste aparelho)</button></div>`;
}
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
  let remote;
  try { remote = await Cloud.pull(); }
  catch (e) { leaveLogin(); toast('Entrou, mas não foi possível baixar os dados agora.'); return; }
  if (!remote) { Cloud.set({ dirty: true }); leaveLogin(); await pushNow(); toast('Conta pronta! Seus dados deste aparelho foram salvos na conta.'); return; }
  const hasLocal = Object.values(S.months).some(hasAnyData);
  if (!hasLocal) { applyRemote(remote); leaveLogin(); toast('Dados da conta carregados'); return; }
  modal('Esta conta já tem dados', `<p>Este aparelho também tem metas e lançamentos. O que você quer fazer?</p><p class="sub">• Usar os da conta: o que está neste aparelho é substituído.<br>• Usar os deste aparelho: os dados da conta são substituídos.</p>`,
    [['Usar os deste aparelho', 'o', () => { Cloud.set({ dirty: true }); setTimeout(() => { leaveLogin(); pushNow(); }); }],
     ['Usar os da conta', '', () => { applyRemote(remote); setTimeout(leaveLogin); }]]);
  document.querySelector('.overlay').onclick = null;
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
  modal('Sair da conta', '<p>Seus dados continuam guardados na conta, e saem deste aparelho. Para ver de novo, é só entrar com o mesmo e-mail e senha.</p>', [['Cancelar', 'o', null], ['Sair', '', () => {
    const finish = () => { const email = Cloud.get().email; Cloud.clear(); Cloud.set({ email }); localStorage.removeItem(KEY); S = freshState(); tab = 0; loginScreen(); };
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
  else if (a === 'syncnow') { checkUpdate(); Cloud.get().dirty ? pushNow() : syncFromCloud(true); }
});
document.addEventListener('visibilitychange', () => {
  if (!Cloud.loggedIn()) return;
  if (document.visibilityState === 'hidden') { if (Cloud.get().dirty) pushNow(); }
  else syncFromCloud();
});

// ======================================================= aviso de nova versão
const APP_VERSION = '1.10';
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
  location.reload();
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
checkUpdate();

// ======================================================= início
load();
if (!Cloud.loggedIn() && !Cloud.get().offline) loginScreen();
else { render(); syncFromCloud(); }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
