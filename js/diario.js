// Telas da conta: entrar, registrar queda, minhas ondas, galera e perfil.
import * as Conta from './conta.js';
import * as Q from './quedas.js';
import * as C from './calculos.js';
import * as R from './relatos.js';
import { PRAIAS } from './praias.js';
import { CONTATO } from './config.js';
import { abrirPopup } from './graficos.js';

export const ROTAS = ['galera', 'registrar', 'ondas', 'perfil'];
const NIVEIS = { iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado' };
const ICONES = {
  praias: '<path d="M2 17q5-5 10 0t10 0M2 21q5-5 10 0t10 0M5 12a7 7 0 0 1 14 0"/>',
  galera: '<circle cx="8" cy="8" r="3.5"/><circle cx="17" cy="9" r="2.8"/><path d="M2 20q0-7 6-7t6 7M15 14q6-1 7 6"/>',
  registrar: '<path d="M12 4v16M4 12h16"/>',
  ondas: '<path d="M4 5h16v15H4zM4 10h16M8 3v4M16 3v4"/>',
  perfil: '<circle cx="12" cy="8" r="4"/><path d="M4 21q0-8 8-8t8 8"/>',
};
const br = (n) => n.toFixed(1).replace('.', ',');
const nomePraia = (id) => PRAIAS.find((p) => p.id === id)?.nome ?? id;
const lema = (t) => `<p class="lema">${t}</p>`;
const abas = (itens, ativa) => `<nav class="dias">${itens.map(([id, n]) => `<button data-aba="${id}" class="${id === ativa ? 'ativo' : ''}">${n}</button>`).join('')}</nav>`;
const iconeOnda = (h) => `<svg viewBox="0 0 40 26" aria-hidden="true"><path d="M3 22q8 0 14-${h}q7-3 9 3q-5-1-5 ${h / 2}q2 ${h / 4} 16 ${h / 4}"/></svg>`;
const escolhas = (campo, itens, ativa) => `<div class="escolhas" role="group">${itens.map(([v, t]) => `<button type="button" data-campo="${campo}" data-valor="${v}" aria-pressed="${v === ativa}" class="${v === ativa ? 'ativo' : ''}">${t}</button>`).join('')}</div>`;

let ctx; // { tela, topo, horas(praia, dia) }, entregue pelo app.js
export const iniciar = (c) => { ctx = c; };

let eu = null; // { id, nome, nivel }
// lembra quem entrou, para o diario abrir sem internet
const lembrar = (p) => { eu = p; if (p) localStorage.setItem('conta-eu', JSON.stringify(p)); else { localStorage.removeItem('conta-eu'); lista = null; mesPerfil = null; } };
const lembrado = () => { try { return JSON.parse(localStorage.getItem('conta-eu')); } catch { return null; } };
let lista = null;
let mes = null;
let diaMarcado = null;
let periodo = 'tudo'; // abre com todos os totais: mes e ano zeram na virada
let mesPerfil = null; // mes escolhido na aba Por mês
let queda = null; // o que esta sendo registrado
let ultimaPraia = PRAIAS[0].id;
export const lembrarPraia = (id) => { ultimaPraia = id; };
const hoje = () => Q.localDe(Date.now()).slice(0, 10);

export function barra(ativa) {
  const itens = [['praias', 'Praias'], ['galera', 'Galera'], ['registrar', 'Registrar'], ['ondas', 'Diário'], ['perfil', 'Perfil']];
  return itens.map(([id, n]) => `<a href="#/${id === 'praias' ? '' : id}" ${id === ativa ? 'aria-current="page"' : ''} class="${id === ativa ? 'ativo ' : ''}${id === 'registrar' ? 'mais' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[id]}</svg>${n}</a>`).join('');
}

function avisar(alvo, texto) {
  let p = alvo.querySelector('.aviso');
  if (!p) { p = document.createElement('p'); p.className = 'aviso'; p.setAttribute('role', 'alert'); alvo.append(p); }
  p.textContent = texto;
}

const explicar = (erro) => {
  console.error(erro);
  if (erro.codigo === '42501') return 'Este e-mail do Google ainda não tem convite para o teste.';
  return erro.codigo ? 'Não deu certo. Tente de novo daqui a pouco.' : 'Sem conexão agora. Tente de novo quando tiver sinal.';
};

// roda a acao com o botao travado, para nao enviar duas vezes
async function comBotao(botao, alvo, acao) {
  botao.disabled = true;
  try { await acao(); } catch (erro) { avisar(alvo, explicar(erro)); } finally { botao.disabled = false; }
}

export async function desenhar(rota) {
  const endereco = location.hash;
  const ainda = () => location.hash === endereco;
  if (!eu) ctx.tela.innerHTML = ctx.topo('<header><h1>Seu diário</h1></header>' + lema('Só um instante…'));
  try {
    const pessoa = await Conta.usuario().catch((erro) => {
      eu ??= lembrado();
      if (!eu) throw erro;
      return eu;
    });
    if (!pessoa) { lembrar(null); const aviso = await Conta.avisoEntrada(); if (ainda()) telaEntrar(aviso); return; }
    if (eu?.id !== pessoa.id) {
      const p = await Conta.perfil();
      lista = null;
      if (!p) { if (ainda()) telaCriarPerfil(pessoa); return; }
      lembrar({ id: pessoa.id, ...p });
    }
    if (!ainda()) return;
    if (rota === 'registrar') return telaRegistrar();
    if (rota === 'galera') return telaGalera();
    if (!lista || lista.some((q) => q.pendente)) {
      const antes = lista;
      lista = await Conta.quedas(eu.id).catch((erro) => { if (antes) return antes; throw erro; });
      if (!ainda()) return;
    }
    if (rota === 'ondas') telaOndas(); else telaPerfil();
  } catch (erro) {
    if (!ainda()) return;
    ctx.tela.innerHTML = `${ctx.topo('<header><h1>Seu diário</h1></header>' + lema('Mar sem sinal'))}<section><p>${explicar(erro)}</p><button class="botao">Tentar de novo</button></section>`;
    ctx.tela.querySelector('.botao').onclick = () => desenhar(rota);
  }
}

// ---------- entrar ----------
const ACEITES = `<label><input type="checkbox" required> Tenho 18 anos ou mais</label>
  <label><input type="checkbox" required> Li e aceito a <a href="#/privacidade">política de privacidade</a></label>`;

function telaEntrar(aviso) {
  ctx.tela.innerHTML = `${ctx.topo('<header><h1>Seu diário</h1></header>' + lema('Guarde cada queda sua'))}
    <section><h2>O que você ganha</h2><ul class="onde"><li>Um calendário com os dias que você surfou</li><li>Suas horas na água e seus picos preferidos</li></ul></section>
    <section><form>${ACEITES}<button class="google">Entrar com Google</button>
      <small>Nesta fase, só entra quem recebeu convite. A previsão continua aberta, sem conta.</small></form></section>`;
  const form = ctx.tela.querySelector('form');
  if (aviso) avisar(form, aviso);
  form.onsubmit = (e) => {
    e.preventDefault();
    comBotao(form.querySelector('button'), form, async () => {
      sessionStorage.setItem('aceite', '1');
      await Conta.entrar();
    });
  };
}

const camposPerfil = (nome, nivel) => `<label>Como a galera te chama
    <input class="campo" name="nome" required minlength="2" maxlength="40" autocomplete="nickname" value="${Q.seguro(nome)}"></label>
  <label>Seu nível <select class="campo" name="nivel">${Object.entries(NIVEIS).map(([v, n]) => `<option value="${v}" ${v === nivel ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;

const lerPerfil = (form) => ({ nome: form.nome.value.trim(), nivel: form.nivel.value });

function telaCriarPerfil(pessoa) {
  const primeiro = (pessoa.user_metadata?.full_name ?? '').split(' ')[0];
  ctx.tela.innerHTML = `${ctx.topo('<header><h1>Chega mais</h1></header>' + lema('Falta só isto'))}
    <section><form>${camposPerfil(primeiro, localStorage.getItem('nivel'))}${sessionStorage.getItem('aceite') ? '' : ACEITES}
      <button class="botao">Começar</button></form><p><button class="link" data-sair>Usar outra conta do Google</button></p></section>`;
  const form = ctx.tela.querySelector('form');
  form.onsubmit = (e) => {
    e.preventDefault();
    comBotao(form.querySelector('.botao'), form, async () => {
      await Conta.criarPerfil(lerPerfil(form));
      sessionStorage.removeItem('aceite');
      desenhar(location.hash.slice(2));
    });
  };
  ctx.tela.querySelector('[data-sair]').onclick = async () => { await Conta.sair(); desenhar('perfil'); };
}

// ---------- registrar ----------
const lerEntrada = () => { try { return JSON.parse(localStorage.getItem('entrada')); } catch { return null; } };

const novaQueda = () => ({ praia: ultimaPraia, dia: hoje(), hora: null, minutos: 60, como: null, ondas: null, tamanho_visto: null, comentario: '' });

// sem hora escolhida, a queda acabou de terminar
function horaDaQueda() {
  if (queda.hora) return queda.hora;
  const inicio = Q.localDe(Date.now() - queda.minutos * 6e4);
  return inicio.slice(0, 10) === queda.dia ? inicio.slice(11) : '00:00';
}

const previsaoDaQueda = () => ctx.horas(queda.praia, queda.dia)?.find((h) => h.hora === horaDaQueda().slice(0, 2)) ?? null;

function textoPrevisao(h) {
  const mare = h.mare == null ? '' : `, maré ${h.tendencia || br(h.mare) + ' m'}`;
  return `${C.nomeAltura(h.tamanho)} (${br(h.tamanho)} m), vento ${h.tipo} de ${Math.round(h.vento)} km/h${mare}.`;
}

// tambem chamada quando a previsao chega com o formulario aberto
export function atualizarPrevisao() {
  const secao = ctx?.tela.querySelector('.auto');
  if (!secao || !queda) return;
  const h = previsaoDaQueda();
  if (!h) queda.tamanho_visto = null;
  secao.innerHTML = h
    ? `<h2>O app já preencheu</h2><p>${textoPrevisao(h)}</p><h3>O tamanho estava assim?</h3>${escolhas('tamanho_visto', [['menor', 'Menor'], ['igual', 'Igual'], ['maior', 'Maior']], queda.tamanho_visto)}`
    : '<h2>Previsão da hora</h2><p>O app só tem a previsão de hoje em diante. A queda é salva sem ela.</p>';
}

function telaRegistrar() {
  const cabeca = ctx.topo('<header><h1>Minha queda</h1></header>' + lema('Conta como foi o surf'));
  const entrada = lerEntrada();
  if (entrada) {
    ctx.tela.innerHTML = `${cabeca}<section class="centro"><h2>Você está na água</h2><p>${nomePraia(entrada.praia)}, desde ${Q.localDe(entrada.t).slice(11)}. Bom surf!</p>
      <button class="botao" data-sai>Saí da água</button><p><button class="link" data-cancela>Cancelar</button></p></section>`;
    ctx.tela.querySelector('[data-sai]').onclick = () => {
      const [dia, hora] = Q.localDe(entrada.t).split(' ');
      const minutos = Math.min(720, Math.max(5, Math.round((Date.now() - entrada.t) / 3e5) * 5));
      queda = { ...novaQueda(), praia: entrada.praia, dia, hora, minutos };
      localStorage.removeItem('entrada');
      telaRegistrar();
    };
    ctx.tela.querySelector('[data-cancela]').onclick = () => { localStorage.removeItem('entrada'); queda = null; telaRegistrar(); };
    return;
  }
  queda ??= novaQueda();
  ctx.tela.innerHTML = `${cabeca}<form>
    <section><h2>Onde foi?</h2><select class="campo" name="praia" aria-label="Praia">${PRAIAS.map((p) => `<option value="${p.id}" ${p.id === queda.praia ? 'selected' : ''}>${p.nome}</option>`).join('')}</select>
      <p class="centro"><button type="button" class="link" data-entrei>Estou entrando na água agora</button></p></section>
    <section><h2>Tempo na água</h2><div class="contador"><button type="button" data-minutos="-15" aria-label="Menos 15 minutos">−</button><b id="tempo"></b><button type="button" data-minutos="15" aria-label="Mais 15 minutos">+</button></div>
      <div class="quando"><label>Dia <input class="campo" type="date" name="dia" required max="${hoje()}" value="${queda.dia}"></label>
      <label>Entrei às <input class="campo" type="time" name="hora" required></label></div></section>
    <section><h2>Como foi?</h2>${escolhas('como', [['ruim', iconeOnda(5) + 'Ruim'], ['ok', iconeOnda(10) + 'Ok'], ['bom', iconeOnda(15) + 'Bom'], ['epico', iconeOnda(20) + 'Épico']], queda.como)}</section>
    <section><h2>Ondas que pegou</h2><div class="contador"><button type="button" data-ondas="-1" aria-label="Menos uma onda">−</button><b id="ondas"></b><button type="button" data-ondas="1" aria-label="Mais uma onda">+</button></div><small class="centro">Opcional</small></section>
    <section class="auto"></section>
    <section><h2>Comentário</h2><textarea class="campo" name="comentario" rows="2" maxlength="280" placeholder="Conta como foi (opcional)" aria-label="Comentário">${Q.seguro(queda.comentario)}</textarea></section>
    <div class="fim"><button class="botao">Salvar queda</button><small class="centro">Só você vê o que registra aqui.</small></div></form>`;
  const form = ctx.tela.querySelector('form');
  const mostrar = () => {
    form.querySelector('#tempo').textContent = Q.duracao(queda.minutos);
    form.querySelector('#ondas').textContent = queda.ondas ?? '–';
    form.hora.value = horaDaQueda();
    atualizarPrevisao();
  };
  mostrar();
  form.onchange = (e) => {
    const { name, value } = e.target;
    if (!name || !value && name !== 'comentario') return;
    queda[name] = value;
    if (name !== 'comentario') mostrar();
  };
  form.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.campo) {
      const { campo, valor } = b.dataset;
      queda[campo] = queda[campo] === valor ? null : valor;
      b.parentElement.querySelectorAll('button').forEach((x) => {
        const sim = x.dataset.valor === queda[campo];
        x.classList.toggle('ativo', sim);
        x.setAttribute('aria-pressed', sim);
      });
    } else if (b.dataset.minutos) {
      queda.minutos = Math.min(720, Math.max(15, queda.minutos + Number(b.dataset.minutos)));
      mostrar();
    } else if (b.dataset.ondas) {
      queda.ondas = Math.min(200, Math.max(0, (queda.ondas ?? 0) + Number(b.dataset.ondas)));
      mostrar();
    } else if ('entrei' in b.dataset) {
      localStorage.setItem('entrada', JSON.stringify({ praia: queda.praia, t: Date.now() }));
      telaRegistrar();
    }
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    const fim = form.querySelector('.fim');
    if (!queda.como) return avisar(fim, 'Falta dizer como foi o surf.');
    const hora = horaDaQueda();
    const inicio = Q.instante(queda.dia, hora);
    if (inicio > Date.now()) return avisar(fim, 'Esse horário ainda não chegou. Confira o dia e a hora.');
    const h = previsaoDaQueda();
    const registro = {
      praia: queda.praia, inicio: inicio.toISOString(), minutos: queda.minutos, como: queda.como, ondas: queda.ondas,
      tamanho_visto: h ? queda.tamanho_visto : null,
      comentario: form.comentario.value.trim() || null,
      previsao: h && { tamanho: Number(h.tamanho.toFixed(2)), altura: h.altura, periodo: h.periodo, swellDe: h.swellDe, vento: h.vento, ventoDe: h.ventoDe, tipo: h.tipo, mare: h.mare == null ? null : Number(h.mare.toFixed(2)), tendencia: h.tendencia },
    };
    comBotao(form.querySelector('.fim .botao'), fim, async () => {
      const salva = await Conta.guardarQueda(registro, eu.id);
      if (h && registro.tamanho_visto) calibrar(h, registro.tamanho_visto);
      queda = null; diaMarcado = null;
      lista = lista && [salva, ...lista].sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio));
      mes = Q.localDe(registro.inicio).slice(0, 7);
      location.hash = '#/ondas';
      if (salva.pendente) abrirPopup('Queda guardada', '<p>Você está sem sinal. A queda ficou no celular e vai para o seu diário quando você abrir o app com internet.</p>');
    });
  };
}

// o "estava assim?" vale como um voto na planilha: um por praia e por dia, sem nada da conta
function calibrar(h, visto) {
  const chave = `votou-${queda.praia}`;
  if (!R.RELATOS_URL || queda.dia !== hoje() || localStorage.getItem(chave) === hoje()) return;
  const praia = PRAIAS.find((p) => p.id === queda.praia);
  R.guardarRelato({ praia: praia.id, dia: queda.dia, hora: h.t.slice(11, 16), estimativa: h.tamanho.toFixed(2), resposta: visto === 'igual' ? 'sim' : visto, base: String(praia.fator) });
  localStorage.setItem(chave, hoje());
}

// ---------- minhas ondas ----------
function linhaQueda(q) {
  const d = Q.localDe(q.inicio);
  const partes = [Q.duracao(q.minutos)];
  if (q.ondas != null) partes.push(Q.plural(q.ondas, 'onda', 'ondas'));
  if (q.previsao) partes.push(C.nomeAltura(q.previsao.tamanho));
  return `<button class="queda" data-queda="${q.id}"><span class="pessoa ${q.como}">${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}</span>
    <span><span class="nome">${nomePraia(q.praia)}</span><small>${partes.join(' · ')}</small><small>${Q.COMO[q.como]}${q.pendente ? ' · Esperando sinal' : ''}</small></span></button>`;
}

function telaOndas() {
  const meses = Q.ultimosMeses(hoje());
  if (mes && !meses.includes(mes)) meses.unshift(mes);
  mes ??= meses.at(-1);
  const doMes = lista.filter((q) => Q.localDe(q.inicio).startsWith(mes));
  const surfados = new Set(doMes.map((q) => Number(Q.localDe(q.inicio).slice(8, 10))));
  const mostradas = diaMarcado ? doMes.filter((q) => Number(Q.localDe(q.inicio).slice(8, 10)) === diaMarcado) : doMes;
  const nomeMes = Q.MESES[Number(mes.slice(5)) - 1];
  ctx.tela.innerHTML = `${ctx.topo('<header><h1>Minhas ondas</h1></header>' + abas(meses.map((m) => [m, Q.MESES[Number(m.slice(5)) - 1]]), mes))}
    <section><div class="mes">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d) => `<i>${d}</i>`).join('')}${Q.calendario(mes).map((d) => {
      if (!d) return '<span></span>';
      const classe = `${d === diaMarcado ? 'marcado ' : ''}${mes === hoje().slice(0, 7) && d === Number(hoje().slice(8)) ? 'hoje' : ''}`;
      return surfados.has(d) ? `<button class="surf ${classe}" data-marca="${d}" aria-label="Dia ${d}, surfou">${d}</button>` : `<span class="${classe}">${d}</span>`;
    }).join('')}</div>
    <small>${doMes.length ? `${Q.plural(doMes.length, 'queda', 'quedas')} em ${nomeMes.toLowerCase()}. ${diaMarcado ? 'Toque de novo no dia para ver todas.' : 'Toque num dia para ver a queda.'}` : `Nenhuma queda em ${nomeMes.toLowerCase()}.`}</small></section>
    ${mostradas.map((q) => `<section>${linhaQueda(q)}</section>`).join('') || (lista.length ? '' : '<section class="centro"><p>Sua primeira queda vai aparecer aqui.</p><a class="botao" href="#/registrar">Registrar queda</a></section>')}`;
  ctx.tela.querySelectorAll('[data-aba]').forEach((b) => { b.onclick = () => { mes = b.dataset.aba; diaMarcado = null; telaOndas(); }; });
  ctx.tela.querySelectorAll('[data-marca]').forEach((b) => { b.onclick = () => { const d = Number(b.dataset.marca); diaMarcado = diaMarcado === d ? null : d; telaOndas(); }; });
  ctx.tela.querySelectorAll('[data-queda]').forEach((b) => { b.onclick = () => detalhar(lista.find((q) => q.id === b.dataset.queda)); });
}

function detalhar(q) {
  const d = Q.localDe(q.inicio);
  const p = q.previsao;
  const bloco = (nome, valor, extra = '') => `<div><dt>${nome}</dt><dd>${valor}<small>${extra}</small></dd></div>`;
  abrirPopup(nomePraia(q.praia), `<p>${d.slice(8, 10)}/${d.slice(5, 7)}, entrou às ${d.slice(11)}</p>
    <dl class="detalhes">${bloco('Como foi', Q.COMO[q.como])}${bloco('Na água', Q.duracao(q.minutos))}${q.ondas == null ? '' : bloco('Ondas', q.ondas)}
    ${p ? bloco('Tamanho previsto', `${br(p.tamanho)} m`, q.tamanho_visto ? `Você viu: ${q.tamanho_visto}` : '') + bloco('Vento', `${p.tipo}, ${Math.round(p.vento)} km/h`) : ''}${p?.mare != null ? bloco('Maré', `${br(p.mare)} m`, p.tendencia) : ''}</dl>
    ${q.comentario ? `<p class="comentario">${Q.seguro(q.comentario)}</p>` : ''}<p><button class="link" data-apagar>Apagar esta queda</button></p>`);
  const popup = document.querySelector('#popup');
  const b = popup.querySelector('[data-apagar]');
  b.onclick = () => {
    if (!b.dataset.certeza) { b.dataset.certeza = '1'; b.textContent = 'Toque de novo para apagar de vez'; return; }
    comBotao(b, popup.querySelector('.folha'), async () => {
      await Conta.apagarQueda(q);
      lista = lista.filter((x) => x.id !== q.id);
      diaMarcado = null;
      popup.close();
      telaOndas();
    });
  };
}

// ---------- galera (etapa D) ----------
function telaGalera() {
  ctx.tela.innerHTML = `${ctx.topo('<header><h1>Galera</h1></header>' + lema('Vem aí'))}
    <section><p>Em breve, as quedas que a galera quiser mostrar vão aparecer aqui. Por enquanto, tudo o que você registra é só seu.</p></section>`;
}

// ---------- perfil ----------
const nomeDoMes = (m) => `${Q.MESES[Number(m.slice(5)) - 1]} de ${m.slice(0, 4)}`;

function blocoMeses() {
  const ano = Number(mesPerfil.slice(0, 4));
  const atual = hoje().slice(0, 7);
  const primeiro = Math.min(Number(atual.slice(0, 4)), ...lista.map((q) => Number(Q.localDe(q.inicio).slice(0, 4))));
  const meses = Q.porMes(lista, ano);
  const melhor = Q.melhorMes(meses);
  const maior = melhor?.quedas ?? 1;
  return `<section><h2>Mês a mês</h2><div class="ano"><button data-ano="-1" aria-label="Ano anterior" ${ano <= primeiro ? 'disabled' : ''}>‹</button><b>${ano}</b><button data-ano="1" aria-label="Próximo ano" ${ano >= Number(atual.slice(0, 4)) ? 'disabled' : ''}>›</button></div>
    <div class="meses">${meses.map((m, i) => `<button data-mes="${m.id}" class="${m.id === mesPerfil ? 'ativo' : ''}" aria-pressed="${m.id === mesPerfil}" aria-label="${nomeDoMes(m.id)}, ${Q.plural(m.quedas, 'queda', 'quedas')}" ${m.id > atual ? 'disabled' : ''}><span>${m.quedas || ''}</span><u style="height:${(m.quedas / maior) * 84}px"></u><i>${Q.MESES[i][0]}</i></button>`).join('')}</div>
    <p class="centro">${melhor ? `Você mais surfou em <b>${Q.MESES[Number(melhor.id.slice(5)) - 1].toLowerCase()}</b>: ${Q.plural(melhor.quedas, 'queda', 'quedas')}, ${Q.duracao(melhor.minutos)} na água.` : `Nenhuma queda em ${ano}.`}</p>
    <small class="centro">Toque num mês para ver os totais dele.</small></section>`;
}

function telaPerfil() {
  const escolhendo = periodo === 'escolher';
  // comeca no mes da ultima queda
  mesPerfil ??= Q.localDe(lista[0]?.inicio ?? Date.now()).slice(0, 7);
  const r = Q.resumo(Q.doPeriodo(lista, escolhendo ? mesPerfil : periodo, hoje()));
  const vazio = escolhendo ? `Nenhuma queda em ${nomeDoMes(mesPerfil).toLowerCase()}.` : `Nenhuma queda ${periodo === 'mes' ? 'neste mês' : 'neste ano'} ainda. Toque em Tudo para ver as anteriores.`;
  const favorito = Q.resumo(lista).picos[0];
  ctx.tela.innerHTML = `${ctx.topo('<header><h1>Meu perfil</h1></header>' + abas([['mes', 'Este mês'], ['ano', 'Este ano'], ['tudo', 'Tudo'], ['escolher', 'Por mês']], periodo))}
    <section><div class="linha"><span class="pessoa grande">${Q.seguro(eu.nome.slice(0, 2).toUpperCase())}</span><div><span class="nome">${Q.seguro(eu.nome)}</span><small>${NIVEIS[eu.nivel]}</small>${favorito ? `<small>Pico favorito: ${nomePraia(favorito[0])}</small>` : ''}</div></div>
      ${escolhendo ? `<p class="periodo">${nomeDoMes(mesPerfil)}</p>` : ''}<div class="numeros"><div><b>${r.quedas}</b><small>${r.quedas === 1 ? 'Queda' : 'Quedas'}</small></div><div><b>${Q.duracao(r.minutos)}</b><small>Na água</small></div><div><b>${r.ondas}</b><small>${r.ondas === 1 ? 'Onda' : 'Ondas'}</small></div><div><b>${r.picos.length}</b><small>${r.picos.length === 1 ? 'Pico' : 'Picos'}</small></div></div>${lista.length && !r.quedas ? `<small class="centro">${vazio}</small>` : ''}</section>
    ${escolhendo ? blocoMeses() : ''}
    ${r.picos.length ? `<section><h2>Onde você mais surfou</h2>${r.picos.slice(0, 6).map(([p, n]) => `<div class="pico"><span>${nomePraia(p)}</span><u style="width:${(n / r.picos[0][1]) * 100}%"></u><b>${n}</b></div>`).join('')}</section>` : ''}
    <section><h2>Sua conta</h2><ul class="conta"><li><button class="link" data-acao="editar">Editar perfil</button></li><li><button class="link" data-acao="baixar">Baixar meus dados</button></li><li><a href="#/privacidade">Política de privacidade</a></li><li><button class="link" data-acao="sair">Sair da conta</button></li><li><button class="link" data-acao="apagar">Apagar minha conta e tudo que é meu</button></li></ul></section>`;
  ctx.tela.querySelectorAll('[data-aba]').forEach((b) => { b.onclick = () => { periodo = b.dataset.aba; telaPerfil(); }; });
  ctx.tela.querySelectorAll('[data-mes]').forEach((b) => { b.onclick = () => { mesPerfil = b.dataset.mes; telaPerfil(); }; });
  ctx.tela.querySelectorAll('[data-ano]').forEach((b) => {
    b.onclick = () => {
      const ano = Number(mesPerfil.slice(0, 4)) + Number(b.dataset.ano);
      // no ano novo, abre no mes em que a pessoa mais surfou
      mesPerfil = Q.melhorMes(Q.porMes(lista, ano))?.id ?? `${ano}-01`;
      telaPerfil();
    };
  });
  const acoes = { editar, baixar, apagar, sair: async () => { await Conta.sair(); lembrar(null); queda = null; desenhar('perfil'); } };
  const secao = ctx.tela.querySelector('.conta').parentElement;
  ctx.tela.querySelectorAll('[data-acao]').forEach((b) => { b.onclick = () => comBotao(b, secao, async () => acoes[b.dataset.acao]()); });
}

function editar() {
  abrirPopup('Editar perfil', `<form>${camposPerfil(eu.nome, eu.nivel)}<button class="botao">Salvar</button></form>`);
  const popup = document.querySelector('#popup');
  const form = popup.querySelector('form');
  form.onsubmit = (e) => {
    e.preventDefault();
    comBotao(form.querySelector('.botao'), form, async () => {
      const novo = lerPerfil(form);
      await Conta.mudarPerfil(eu.id, novo);
      lembrar({ ...eu, ...novo });
      popup.close();
      telaPerfil();
    });
  };
}

async function baixar() {
  const dados = JSON.stringify({ ...await Conta.meusDados(), quedas: lista }, null, 2);
  const arquivo = new File([dados], 'minhas-ondas.json', { type: 'application/json' });
  if (navigator.canShare?.({ files: [arquivo] }) && matchMedia('(pointer: coarse)').matches) {
    return navigator.share({ files: [arquivo] }).catch((e) => { if (e.name !== 'AbortError') throw e; });
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(arquivo), download: arquivo.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

function apagar() {
  abrirPopup('Apagar tudo?', '<p>Sua conta, seu perfil, suas quedas e seu convite serão apagados de vez, na hora. Não dá para desfazer, e para voltar você vai precisar de um novo convite.</p><button class="botao">Apagar tudo</button>');
  const popup = document.querySelector('#popup');
  const b = popup.querySelector('.botao');
  b.onclick = () => comBotao(b, popup.querySelector('.folha'), async () => {
    await Conta.apagarConta(eu.id);
    lembrar(null); queda = null;
    popup.close();
    desenhar('perfil');
  });
}

// ---------- privacidade ----------
export function telaPrivacidade() {
  ctx.tela.innerHTML = `${ctx.topo('<header><a href="#/perfil" class="voltar">‹ Voltar</a><h1>Privacidade</h1></header>')}
    <section><h2>O que guardamos</h2><p>O Nosso Pico guarda seu e-mail (na conta e na lista de convites), nome e foto da conta Google, o apelido e o nível que você escolhe, a confirmação de que tem 18 anos ou mais e o que você registra: praia, dia, horário, tempo na água, ondas, avaliação e comentário. Não pegamos a sua localização.</p>
      <h2>Para quê</h2><p>Para você entrar na sua conta e acompanhar o seu surf. Não vendemos dados e não mostramos anúncios. Só você vê as suas quedas no app; quem administra o teste tem acesso técnico ao banco de dados, para manter e dar suporte.</p>
      <h2>Ajuste da previsão</h2><p>Quando você diz se o tamanho estava menor, igual ou maior, enviamos essa resposta com a praia, o dia, a hora e um código aleatório do celular. Ela vai separada da sua conta, sem o seu nome, e continua valendo se você apagar a conta.</p>
      <h2>Onde fica</h2><p>No Supabase, que guarda a conta e o diário. O Google participa da entrada na conta e guarda a planilha de ajustes. Esses serviços podem tratar dados fora do Brasil.</p>
      <h2>Por quanto tempo</h2><p>Até você apagar. No perfil, você pode baixar ou apagar tudo na hora. Cópias de segurança dos serviços podem levar um tempo para sumir.</p>
      <h2>Seus direitos</h2><p>Para perguntar, corrigir ou pedir a exclusão dos seus dados, escreva para <a href="mailto:${Q.seguro(CONTATO)}">${Q.seguro(CONTATO)}</a>.</p></section>`;
}
