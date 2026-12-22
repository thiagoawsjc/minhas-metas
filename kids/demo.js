// Versão de demonstração: as mesmas telas do app, com os dados guardados só neste navegador.
import { html } from './html.js';
import * as v from './views.js';
import { cleanEmail, cleanText, digits, parseWhatsapp, today, validBirth, validCpf } from './validate.js';

const KEY = 'app-kids-demo-1';
const root = document.getElementById('app');
const empty = () => ({ user: null, people: [], children: [], rooms: [], passes: [], pickups: [], staff: [], settings: { church_name: 'Ministério infantil', version: 1 } });
let db = empty();
try { db = JSON.parse(localStorage.getItem(KEY)) || db; } catch { /* sem armazenamento: vale enquanto a página estiver aberta */ }
let login = null;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* idem */ } };
const id = () => Math.random().toString(36).slice(2, 12);
const find = (list, key) => list.find((x) => x.id === key);
class Invalid extends Error {}

const self = () => db.people.find((p) => p.is_self);
const room = (c) => find(db.rooms, c.room_id)?.name;
const withPhoto = (x) => ({ ...x, has_photo: Boolean(x.photo) });
const settings = () => ({ ...db.settings, has_logo: Boolean(db.settings.logo), has_banner: Boolean(db.settings.banner) });

function show(title, body, extra = {}) {
  const me = db.user && self();
  const page = new DOMParser().parseFromString(v.layout({ settings: settings(), user: me ? { self: withPhoto(me) } : null, title, body, ...extra }), 'text/html');
  for (const img of page.querySelectorAll('img')) {
    const [, area, kind, key] = img.getAttribute('src').split(/[/?]/);
    img.src = area === 'marca' ? db.settings.logo : area === 'passe' ? qr(kind) : find(kind === 'crianca' ? db.children : db.people, key).photo;
  }
  const banner = page.querySelector('.banner');
  if (banner) banner.style.backgroundImage = `url("${db.settings.banner || 'cena.svg'}")`;
  document.body.className = page.body.className;
  root.replaceChildren(...page.body.children);
  scrollTo(0, 0);
}
function qr(passId) {
  const code = window.qrcode(0, 'M');
  code.addData(`APPKIDS-DEMO:${passId}`);
  code.make();
  return code.createDataURL(8, 24);
}
const note = (text) => html`<p class="msg">${text}</p>`;

async function photo(file, width = 500, height = width) {
  if (!file?.size) return null;
  let bitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Invalid('Não conseguimos abrir a imagem. Envie uma foto JPG ou PNG.'); }
  const crop = width === height;
  const scale = (crop ? Math.max : Math.min)(width / bitmap.width, height / bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = crop ? width : bitmap.width * scale;
  canvas.height = crop ? height : bitmap.height * scale;
  const [w, h] = [bitmap.width * scale, bitmap.height * scale];
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  return canvas.toDataURL('image/jpeg', 0.82);
}

const showLogin = (message, email) => {
  show('Entrar', html`${v.loginPage({ message, email })}`, { login: true });
  const main = root.querySelector('main');
  main.insertAdjacentHTML('beforeend', String(html`<form method="post" action="/exemplo"><button class="alt">Entrar com uma família de exemplo</button></form>`));
};
const showCode = (message) => {
  show('Código', v.codePage({ action: login.action, target: login.target, hidden: {}, back: '/', message }), { login: true });
  root.querySelector('form').insertAdjacentHTML('beforebegin', String(note(`Na demonstração nada é enviado. Seu código é ${login.code}.`)));
};
const ask = (action, target) => { login = { action, target, code: String(Math.floor(Math.random() * 1e6)).padStart(6, '0') }; showCode(); };

const personForm = (p, key, message) => show('Responsável', v.personPage({ person: p, self: key === 'eu', id: key === 'novo' || !p?.id ? undefined : key, message, action: key === 'eu' ? '/meus-dados' : `/responsaveis/${key}` }));
const childForm = (c, key, message) => show('Criança', v.childPage({ child: c, id: key === 'novo' ? undefined : key, message, action: `/filhos/${key}` }));
const editable = (p) => p && withPhoto({ ...p, cpf: v.fields.cpf(p.cpf), whatsapp: p.whatsapp && v.fields.whatsapp(p.whatsapp) });

const passInfo = (x) => {
  const c = find(db.children, x.child_id); const p = find(db.people, x.person_id);
  if (!c || !p) return null;
  return { ...x, child: c.name, birth: c.birth, food: c.food, room: room(c), child_photo: Boolean(c.photo), person_photo: Boolean(p.photo), person: p.name, relation: p.relation, cpf: p.cpf, can_pickup: p.can_pickup, in_time: x.day === today() };
};
const todays = (childId) => db.pickups.filter((k) => k.day === today() && (!childId || k.child_id === childId));

const pages = {
  home() {
    if (!db.user) return showLogin();
    if (!self()) return personForm(undefined, 'eu');
    show('Início', v.homePage({ user: { self: self() }, children: db.children.map((c) => ({ ...withPhoto(c), room: room(c) })), people: db.people.map(withPhoto), whatsappEnabled: true, isStaff: true }));
  },
  staff(notice) {
    show('Equipe', v.scanPage({ admin: true, notice, pickups: todays().map((k) => ({ ...k, child: find(db.children, k.child_id)?.name })).filter((k) => k.child).reverse() }));
    const waiting = db.passes.map(passInfo).filter((p) => p && !p.used_at && p.in_time);
    root.querySelector('#abrir').outerHTML = String(html`<p class="soft">Aqui a equipe aponta a câmera para o QR Code. Na demonstração, toque em um QR Code gerado hoje para simular a leitura.</p>
      ${waiting.map((p) => html`<a class="btn" href="/equipe/ler/${p.id}">Ler QR Code de ${p.child}, com ${p.person}</a>`)}
      ${!waiting.length && html`<a class="btn" href="/">Gerar um QR Code primeiro</a>`}`);
  },
  scan(key) {
    const x = find(db.passes, key); const p = x && passInfo(x);
    const problem = !p ? 'QR Code inválido ou cancelado' : p.used_at ? 'QR Code já usado' : !p.in_time ? 'QR Code vencido' : !p.can_pickup ? 'Pessoa sem autorização para retirar' : null;
    show('Conferir retirada', v.resultPage({ pass: p, problem, last: p && todays(p.child_id).at(-1) }), { bare: true });
  },
  pass(key) {
    const p = passInfo(find(db.passes, key));
    show('Retirada', v.passPage({ pass: { ...p, has_photo: p.child_photo, active: p.in_time && !p.used_at && p.can_pickup } }));
    const share = root.querySelector('#enviar');
    if (share) share.outerHTML = String(html`<a class="btn" href="/equipe">Ver como a equipe lê</a>`);
  },
  rooms() { show('Crianças', v.childrenPage({ admin: true, children: db.children.map(withPhoto), rooms: db.rooms })); },
  settings(message, notice) { show('Ajustes', v.settingsPage({ settings: settings(), staff: db.staff, message, notice })); },
};

function go(path) {
  const [, a, b, c] = path.split('/');
  if (!db.user || a === '' || a === 'entrar') return pages.home();
  if (a === 'meus-dados') return personForm(editable(self()), 'eu');
  if (a === 'responsaveis') return personForm(editable(find(db.people, b)), b);
  if (a === 'filhos') return childForm(editable(find(db.children, b)), b);
  if (a === 'equipe') return b === 'ler' ? pages.scan(c) : b === 'criancas' ? pages.rooms() : b === 'ajustes' ? pages.settings() : pages.staff();
  return pages.home();
}

async function savePerson(f, key) {
  const me = key === 'eu';
  const p = { name: cleanText(f.name), relation: f.relation, whatsapp: parseWhatsapp(f.whatsapp), cpf: digits(f.cpf), can_pickup: me || f.can_pickup === '1' };
  try {
    if (p.name.length < 3) throw new Invalid('Digite o nome completo.');
    if (!p.whatsapp) throw new Invalid('Confira o WhatsApp: use o DDD e os 9 números do celular.');
    if (!validCpf(p.cpf)) throw new Invalid('Este CPF não é válido. Confira os números.');
    const old = me ? self() : find(db.people, key);
    p.photo = (await photo(f.photo)) || old?.photo;
    if (old) Object.assign(old, p, old.whatsapp !== p.whatsapp && { whatsapp_verified_at: null });
    else db.people.push({ id: id(), is_self: me, ...p });
    save(); pages.home();
  } catch (e) {
    if (!(e instanceof Invalid)) throw e;
    personForm({ ...f, id: me ? self()?.id : key, can_pickup: f.can_pickup === '1' }, key, e.message);
  }
}
async function saveChild(f, key) {
  const c = { name: cleanText(f.name), birth: f.birth, cpf: digits(f.cpf), rg: cleanText(f.rg, 20), food: cleanText(f.food, 200) };
  try {
    if (c.name.length < 3) throw new Invalid('Digite o nome completo da criança.');
    if (!validBirth(c.birth)) throw new Invalid('Confira a data de nascimento. O cadastro é para menores de 18 anos.');
    if (!validCpf(c.cpf)) throw new Invalid('Este CPF não é válido. Confira os números.');
    if (db.children.some((x) => x.cpf === c.cpf && x.id !== key)) throw new Invalid('Já existe uma criança com este CPF no seu cadastro.');
    const old = find(db.children, key);
    c.photo = (await photo(f.photo)) || old?.photo;
    if (old) Object.assign(old, c); else db.children.push({ id: id(), ...c });
    save(); pages.home();
  } catch (e) {
    if (!(e instanceof Invalid)) throw e;
    childForm(f, key, e.message);
  }
}
function example() {
  const [sala, mae, avo, filha] = [id(), id(), id(), id()];
  db = { ...empty(), user: 'marina@exemplo.com', rooms: [{ id: sala, name: 'Girassol' }],
    people: [
      { id: mae, is_self: true, name: 'Marina Souza', relation: 'Mãe', whatsapp: '5511955512345', whatsapp_verified_at: 1, cpf: '11144477735', can_pickup: true, photo: 'mom.jpg' },
      { id: avo, name: 'Antônio Souza', relation: 'Avô', whatsapp: '5511955554321', cpf: '52998224725', can_pickup: true, photo: 'vo.jpg' }],
    children: [{ id: filha, name: 'Helena Souza', birth: '2021-03-10', cpf: '52998224725', rg: '', food: 'Alergia a leite', photo: 'kid.jpg', room_id: sala }] };
  save(); pages.home();
}

async function submit(path, f) {
  const [, a, b, c] = path.split('/');
  if (a === 'exemplo') return example();
  if (path === '/entrar') { const email = cleanEmail(f.email); return email ? ask('/entrar/codigo', email) : showLogin('Confira o e-mail digitado.', f.email); }
  if (path === '/whatsapp') return ask('/whatsapp/codigo', v.fields.whatsapp(self().whatsapp));
  if (b === 'codigo') {
    if (!login || digits(f.code) !== login.code) return showCode('Código errado ou vencido.');
    if (a === 'entrar') db.user = login.target; else self().whatsapp_verified_at = Date.now();
  } else if (a === 'meus-dados') return savePerson(f, 'eu');
  else if (a === 'sair') db.user = null;
  else if (a === 'conta') db = empty();
  else if (a === 'responsaveis') { if (c !== 'excluir') return savePerson(f, b); db.people = db.people.filter((p) => p.id !== b); }
  else if (a === 'filhos' && c === 'qr') {
    db.passes = db.passes.filter((x) => x.used_at || x.child_id !== b || x.person_id !== f.person);
    const pass = { id: id(), child_id: b, person_id: f.person, day: today() };
    db.passes.push(pass); save();
    return pages.pass(pass.id);
  } else if (a === 'filhos') { if (c !== 'excluir') return saveChild(f, b); db.children = db.children.filter((x) => x.id !== b); }
  else if (b === 'confirmar') {
    const x = find(db.passes, c); const p = x && passInfo(x);
    if (!p || p.used_at || !p.in_time || !p.can_pickup) return pages.scan(c);
    x.used_at = Date.now();
    db.pickups.push({ child_id: x.child_id, person_name: p.person, relation: p.relation, at: Date.now(), day: today() }); save();
    return pages.staff('Retirada confirmada.');
  } else if (b === 'salas') {
    const name = cleanText(f.name, 40).replace(/^sala\s+/i, '');
    if (name && !db.rooms.some((r) => r.name === name)) db.rooms.push({ id: id(), name });
    save(); return pages.rooms();
  } else if (b === 'criancas') { find(db.children, c).room_id = f.room; save(); return pages.rooms(); }
  else if (b === 'membros') {
    const email = cleanEmail(f.email);
    db.staff = db.staff.filter((m) => m.email !== email);
    if (email && c !== 'excluir') db.staff.push({ email });
    save(); return pages.settings();
  } else if (b === 'ajustes') {
    try {
      const s = db.settings;
      const [logo, banner] = [await photo(f.logo, 300, 299), await photo(f.banner, 1200, 700)];
      Object.assign(s, { church_name: cleanText(f.church_name, 60) || s.church_name, logo: logo || s.logo, banner: banner || (f.remove_banner ? null : s.banner) });
    } catch (e) { if (!(e instanceof Invalid)) throw e; return pages.settings(e.message); }
    save(); return pages.settings(null, 'Ajustes salvos.');
  }
  save(); pages.home();
}

root.addEventListener('click', (e) => {
  const link = e.target.closest('a[href^="/"]');
  if (link) { e.preventDefault(); go(link.getAttribute('href')); }
});
root.addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.target;
  if (form.dataset.confirm) {
    form.querySelector('button').textContent = 'Toque de novo para confirmar';
    delete form.dataset.confirm;
    return;
  }
  submit(form.getAttribute('action'), Object.fromEntries(new FormData(form)));
});
document.getElementById('limpar').addEventListener('click', () => { db = empty(); save(); pages.home(); });
pages.home();
