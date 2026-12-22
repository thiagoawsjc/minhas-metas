import { html } from './html.js';
import { ageText, formatCpf, formatWhatsapp, maskCpf, today } from './validate.js';

export const RELATIONS = ['Mãe', 'Pai', 'Avó', 'Avô', 'Tia', 'Tio', 'Irmã', 'Irmão', 'Responsável legal', 'Outro'];
const time = (d) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(new Date(d));

const pic = (kind, row, cls = 'pic') => row.has_photo
  ? html`<img class="${cls}" src="/foto/${kind}/${row.id}" alt="Foto de ${row.name}">`
  : html`<div class="${cls}" aria-hidden="true">${row.name[0]}</div>`;
const error = (text) => text && html`<p class="msg err" role="alert">${text}</p>`;
const logo = (s) => html`<a class="logo" href="/">${s.has_logo ? html`<img src="/marca/logo?v=${s.version}" alt="${s.church_name}">` : s.church_name}</a>`;

export function layout({ settings: s, user, title, body, login, bare, scripts = [] }) {
  return `<!doctype html>${html`<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} | ${s.church_name}</title><link rel="stylesheet" href="/app.css"><link rel="stylesheet" href="/marca/fundo.css?v=${s.version}">
${scripts.map((src) => html`<script src="${src}" defer></script>`)}</head><body class="${login ? 'login' : ''}">
${!bare && html`<header class="banner"><div class="top">${logo(s)}${user?.self && html`<a class="me" href="/meus-dados">${pic('pessoa', user.self, 'pic s')}Oi, ${user.self.name.split(' ')[0]}</a>`}</div></header>`}
${body}</body></html>`}`;
}

export const loginPage = ({ manual, googleClientId, baseUrl, next, message, email }) => html`<main>
<h1>Que bom ter sua família aqui</h1><p class="soft">${manual ? 'Peça um código e a equipe da igreja informa os números para você.' : 'Enviamos um código para confirmar seu e-mail.'}</p>${error(message)}
<form method="post" action="/entrar"><input type="hidden" name="next" value="${next}">
<label>Seu e-mail<input type="email" name="email" value="${email}" autocomplete="email" placeholder="nome@gmail.com" required></label>
<button>${manual ? 'Pedir código' : 'Receber código'}</button></form>
${googleClientId && html`<div id="g_id_onload" data-client_id="${googleClientId}" data-ux_mode="redirect" data-login_uri="${baseUrl}/auth/google" data-auto_prompt="false"></div>
<div class="g_id_signin" data-type="standard" data-size="large" data-text="signin_with" data-shape="pill" data-locale="pt-BR"></div>`}</main>`;

export const adminKeyPage = ({ message }) => html`<main><h1>Administração</h1><p class="soft">Entre com seu e-mail e a chave ADMIN_KEY da hospedagem.</p>${error(message)}
<form method="post" action="/entrar/chave"><label>E-mail<input type="email" name="email" required></label><label>Chave<input type="password" name="key" autocomplete="current-password" required></label><button>Entrar</button></form><a href="/entrar">Voltar</a></main>`;

export const codePage = ({ manual, action, target, hidden, message, back }) => html`<main><h1>Digite o código</h1>
<p class="soft">${manual ? `Peça os 6 números à equipe da igreja e diga o e-mail ${target}.` : `Enviamos 6 números para ${target}.`} O código vale por 10 minutos.</p>${error(message)}
<form method="post" action="${action}">${Object.entries(hidden).map(([k, v]) => html`<input type="hidden" name="${k}" value="${v}">`)}
<label>Código<input class="code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required autofocus></label>
<button>Confirmar</button></form><a href="${back}">Voltar</a></main>`;

const photoField = (row, text) => html`<label>${text}<small>${row?.has_photo ? 'Envie outra só se quiser trocar.' : 'JPG ou PNG, até 8 MB.'}</small><input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label>`;

export const personPage = ({ person: p = {}, self, message, action, id }) => html`<main>
<div><h1>${self ? 'Seus dados' : id ? 'Editar responsável' : 'Novo responsável'}</h1><p class="soft">${self ? 'Você também poderá retirar seus filhos.' : 'Mãe, pai, avós ou outra pessoa de confiança.'}</p></div>${error(message)}
<form method="post" action="${action}" enctype="multipart/form-data">
<label>Nome completo<input name="name" value="${p.name}" maxlength="120" required></label>
<label>Parentesco com a criança<select name="relation" required><option value="">Escolha</option>${RELATIONS.map((r) => html`<option ${p.relation === r ? html`selected` : ''}>${r}</option>`)}</select></label>
<div class="two"><label>WhatsApp com DDD<input name="whatsapp" type="tel" value="${p.whatsapp}" placeholder="(11) 91234-5678" required></label>
<label>CPF<input name="cpf" inputmode="numeric" value="${p.cpf}" placeholder="000.000.000-00" required></label></div>
${photoField(p, 'Foto do rosto')}
${!self && html`<label class="check"><input type="checkbox" name="can_pickup" value="1" ${p.can_pickup === false ? '' : html`checked`}><span>Pode retirar meus filhos</span></label>`}
<button>Salvar</button></form>
${id && !self && html`<form method="post" action="/responsaveis/${id}/excluir" data-confirm="Excluir este responsável?"><button class="link bad">Excluir responsável</button></form>`}
${self && id && html`<div class="row wrap"><form method="post" action="/sair"><button class="link">Sair</button></form><form method="post" action="/conta/excluir" data-confirm="Excluir sua conta, seus filhos e todas as fotos? Não dá para desfazer."><button class="link bad">Excluir minha conta</button></form></div>`}</main>`;

export const childPage = ({ child: c = {}, message, action, id }) => html`<main><h1>${id ? 'Editar criança' : 'Cadastrar criança'}</h1>${error(message)}
<form method="post" action="${action}" enctype="multipart/form-data">
<label>Nome completo<input name="name" value="${c.name}" maxlength="120" required></label>
<label>Data de nascimento<small>A idade é calculada sozinha.</small><input type="date" name="birth" value="${c.birth}" max="${today()}" required></label>
<div class="two"><label>CPF<input name="cpf" inputmode="numeric" value="${c.cpf}" placeholder="000.000.000-00" required></label>
<label>RG (se tiver)<input name="rg" value="${c.rg}" maxlength="20"></label></div>
<label>Restrição alimentar<small>Exemplo: alergia a leite. Deixe em branco se não tiver.</small><input name="food" value="${c.food}" maxlength="200"></label>
${photoField(c, 'Foto da criança')}
${!id && html`<label class="check"><input type="checkbox" name="consent" value="1" required><span>Sou responsável por esta criança e autorizo a igreja a usar estes dados e a foto somente para identificação, cuidado e retirada. Posso excluir tudo quando quiser.</span></label>`}
<button>Salvar</button></form>
${id && html`<form method="post" action="/filhos/${id}/excluir" data-confirm="Excluir o cadastro desta criança?"><button class="link bad">Excluir criança</button></form>`}</main>`;

export const homePage = ({ user, children, people, whatsappEnabled, isStaff, notice }) => {
  const pickers = people.filter((p) => p.can_pickup);
  return html`<main>${notice && html`<p class="msg" role="status">${notice}</p>`}
${isStaff && html`<a class="btn dark" href="/equipe">Abrir área da equipe</a>`}
${whatsappEnabled && !user.self.whatsapp_verified_at && html`<form method="post" action="/whatsapp"><p class="msg warn">Falta confirmar seu WhatsApp ${formatWhatsapp(user.self.whatsapp)}.</p><button class="alt">Receber código no WhatsApp</button></form>`}
<h1>Seus filhos</h1>
${children.map((c) => html`<section class="card"><div class="row">${pic('crianca', c)}<div class="grow"><h2>${c.name}</h2><p class="soft">${ageText(c.birth)}, ${c.room ? `Sala ${c.room}` : 'sala a definir pela equipe'}</p></div><a href="/filhos/${c.id}">Editar</a></div>
<form method="post" action="/filhos/${c.id}/qr"><label>Quem vai retirar hoje?<select name="person">${pickers.map((p) => html`<option value="${p.id}">${p.name}, ${p.relation.toLowerCase()}</option>`)}</select></label><button>Gerar QR Code de retirada</button></form></section>`)}
<a class="btn ${children.length ? 'alt' : ''}" href="/filhos/novo">${children.length ? 'Cadastrar outra criança' : 'Cadastrar criança'}</a>
<h2>Mãe e responsáveis</h2>
${!people.some((p) => p.relation === 'Mãe') && html`<p class="msg warn">Falta cadastrar a mãe.</p>`}
<ul>${people.map((p) => html`<li class="row">${pic('pessoa', p)}<div class="grow"><h3>${p.name}</h3><p class="soft">${p.relation}, ${p.can_pickup ? 'pode retirar' : 'não pode retirar'}</p></div><a href="${p.is_self ? '/meus-dados' : `/responsaveis/${p.id}`}">Editar</a></li>`)}</ul>
<a class="btn alt" href="/responsaveis/novo">Adicionar responsável</a></main>`;
};

export const passPage = ({ pass: p }) => html`<main class="raised"><section class="card"><div class="row">${pic('crianca', { id: p.child_id, name: p.child, has_photo: p.has_photo })}<div><h1>${p.child}</h1><p class="soft">${ageText(p.birth)}, ${p.room ? `Sala ${p.room}` : 'sala a definir'}</p></div></div>
${p.active ? html`<img class="qr" src="/passe/${p.id}/qr.png" alt="QR Code de retirada"><p class="center">Quem retira: <strong>${p.person}, ${p.relation.toLowerCase()}</strong><br>Vale só hoje e uma única vez.</p>`
    : html`<p class="msg warn">${p.used_at ? 'Este QR Code já foi usado.' : 'Este QR Code venceu. Gere outro.'}</p>`}</section>
${p.active && html`<button id="enviar" type="button" data-img="/passe/${p.id}/qr.png" data-text="QR Code para retirar ${p.child}. Vale só hoje.">Enviar para quem vai retirar</button>`}
<a class="btn alt" href="/">Voltar</a></main>`;

const foodNote = (food) => food && html`<p class="msg warn">Restrição alimentar: ${food}</p>`;
const staffNav = (admin) => html`<nav><a href="/equipe">Ler QR Code</a><a href="/equipe/criancas">Crianças e salas</a>${admin && html`<a href="/equipe/ajustes">Ajustes da igreja</a>`}<a href="/">Meu cadastro</a></nav>`;

export const scanPage = ({ waiting, admin, pickups, notice }) => html`<main>${staffNav(admin)}${notice && html`<p class="msg" role="status">${notice}</p>`}<h1>Retirada</h1>
<button id="abrir" type="button">Ler QR Code</button><video id="camera" playsinline muted hidden></video><p id="aviso" class="soft" role="status"></p>
${waiting && html`<h2>Códigos de acesso pedidos</h2><p class="msg warn">Informe o código só pessoalmente, a quem você conhece. Confira se o e-mail é da pessoa.</p>${waiting.length ? html`<ul>${waiting.map((w) => html`<li>${w.email}<br><strong>${w.code}</strong></li>`)}</ul>` : html`<p class="soft">Ninguém está esperando código.</p>`}`}
<h2>Retiradas de hoje</h2>${pickups.length ? html`<ul>${pickups.map((p) => html`<li><strong>${time(p.at)} ${p.child}</strong><br><span class="soft">com ${p.person_name}, ${p.relation.toLowerCase()}</span></li>`)}</ul>` : html`<p class="soft">Nenhuma retirada ainda.</p>`}</main>`;

export const resultPage = ({ pass: p, problem, last }) => problem
  ? html`<div class="status no" role="alert">Não liberar</div><main><h1>${problem}</h1><p>Peça ao responsável para abrir o app e gerar um novo QR Code.</p><a class="btn" href="/equipe">Ler outro QR Code</a></main>`
  : html`<div class="status">Retirada autorizada</div>${pic('crianca', { id: p.child_id, name: p.child, has_photo: p.child_photo }, 'hero')}<main><h1>${p.child}</h1>
${last && html`<p class="msg err" role="alert">Atenção: esta criança já foi retirada hoje às ${time(last.at)} por ${last.person_name}.</p>`}
<div class="facts"><div>Sala<strong>${p.room || 'A definir'}</strong></div><div>Idade<strong>${ageText(p.birth)}</strong></div></div>${foodNote(p.food)}
<div class="row">${pic('pessoa', { id: p.person_id, name: p.person, has_photo: p.person_photo })}<div>Quem vai retirar<h3>${p.person}, ${p.relation.toLowerCase()}</h3><span class="soft">CPF ${maskCpf(p.cpf)}</span></div></div>
${!p.person_photo && html`<p class="msg warn">Sem foto deste responsável. Confira um documento.</p>`}
<form method="post" action="/equipe/confirmar/${p.id}"><button class="dark">Confirmar retirada</button></form><a href="/equipe">Cancelar</a></main>`;

export const childrenPage = ({ admin, children, rooms }) => html`<main>${staffNav(admin)}<h1>Crianças e salas</h1>
<form method="post" action="/equipe/salas"><label>Nova sala<input name="name" maxlength="40" required></label><button class="alt">Adicionar sala</button></form>
${children.map((c) => html`<section class="card"><div class="row">${pic('crianca', c)}<div><h3>${c.name}</h3><p class="soft">${ageText(c.birth)}</p></div></div>${foodNote(c.food)}
<form method="post" action="/equipe/criancas/${c.id}/sala"><label>Sala<select name="room"><option value="">A definir</option>${rooms.map((r) => html`<option value="${r.id}" ${r.id === c.room_id ? html`selected` : ''}>${r.name}</option>`)}</select></label><button class="alt">Salvar sala</button></form></section>`)}
${!children.length && html`<p class="soft">Nenhuma criança cadastrada ainda.</p>`}</main>`;

export const settingsPage = ({ settings: s, staff, message, notice }) => html`<main>${staffNav(true)}<h1>Ajustes da igreja</h1>${error(message)}${notice && html`<p class="msg" role="status">${notice}</p>`}
<form method="post" action="/equipe/ajustes" enctype="multipart/form-data"><label>Nome que aparece no app<input name="church_name" value="${s.church_name}" maxlength="60" required></label>
<label>Logotipo<small>PNG ou JPG, até 8 MB.</small><input type="file" name="logo" accept="image/jpeg,image/png,image/webp"></label>
<label>Banner de fundo<small>Imagem deitada. Sem banner, aparece o desenho da igrejinha.</small><input type="file" name="banner" accept="image/jpeg,image/png,image/webp"></label>
${s.has_banner && html`<label class="check"><input type="checkbox" name="remove_banner" value="1"><span>Voltar para o desenho da igrejinha</span></label>`}<button>Salvar</button></form>
<h2>Equipe</h2><p class="soft">Estas pessoas podem ler o QR Code e ver as crianças. Elas entram com o próprio e-mail.</p>
<ul>${staff.map((m) => html`<li><form method="post" action="/equipe/membros/excluir"><input type="hidden" name="email" value="${m.email}"><div class="row wrap"><span class="grow">${m.email}</span><button class="link bad">Remover</button></div></form></li>`)}</ul>
<form method="post" action="/equipe/membros"><label>E-mail da pessoa<input type="email" name="email" required></label><button class="alt">Adicionar à equipe</button></form></main>`;

export const messagePage = ({ title, text }) => html`<main><h1>${title}</h1><p>${text}</p><a class="btn" href="/">Voltar ao início</a></main>`;
export const fields = { cpf: formatCpf, whatsapp: formatWhatsapp };
