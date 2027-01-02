// Telas da conta: entrar, registrar queda, minhas ondas, galera e perfil.
import * as Conta from './conta.js';
import * as Q from './quedas.js';
import * as C from './calculos.js';
import * as R from './relatos.js';
import { PRAIAS } from './praias.js';
import { CONTATO } from './config.js';
import { abrirPopup, perguntar } from './graficos.js';
import { escolher, preparar, mostrarImagens, guardar, adiantar, manterSo, esquecerTudo } from './album.js';
import { criarZip } from './zip.js';
import { enquadrar } from './enquadrar.js';
import * as G from './galera.js';
import { medalhao } from './medalhoes.js';

export const ROTAS = ['galera', 'registrar', 'ondas', 'perfil', 'rever'];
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

const CADEADO = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
const GENTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M3 20q0-7 6-7t6 7M16 5a3 3 0 0 1 0 6M17 14q4 1 4 6"/></svg>';
const QUEM = { eu: `<span class="quem">${CADEADO}Só eu</span>`, galera: `<span class="quem">${GENTE}Galera</span>` };
// temFoto: so pede a concordancia quando ha foto para mostrar
const blocoQuem = (quem, temFoto, autorizada) => `${escolhas('quem_ve', Object.entries(QUEM), quem)}
  ${quem === 'galera' ? `<small>A galera vai ver seu nome, sua foto de perfil, a praia, o dia, os números, a foto e o comentário. Nunca a sua localização.</small>
    ${temFoto ? `<label><input type="checkbox" name="foto_autorizada" ${autorizada ? 'checked' : ''}> Quem aparece na foto é maior de 18 e concordou</label>` : ''}`
    : '<small>Toda queda começa em "Só eu". Você pode mudar depois.</small>'}`;

const REVISAO = {
  aberta: '<div class="revisao"><b>Em revisão</b><small>Alguém denunciou esta queda. Ela saiu da Galera até ser revista por quem cuida do app.</small></div>',
  retirada: `<div class="revisao"><b>Retirada da Galera</b><small>Ela continua no seu diário, mas não pode ser mostrada de novo. Se achar que foi engano, escreva para ${Q.seguro(CONTATO)}.</small></div>`,
};

// em revisao so enquanto marcada para a galera; voltando para "Só eu", e uma queda comum
const revisaoDe = (q) => (q.revisao === 'aberta' && q.quem_ve !== 'galera' ? null : q.revisao);

let eu = null; // { id, nome, nivel, foto }
// lembra quem entrou, para o diario abrir sem internet
const lembrar = (p) => { eu = p; if (p) localStorage.setItem('conta-eu', JSON.stringify(p)); else { localStorage.removeItem('conta-eu'); lista = null; mesPerfil = null; esquecerTudo(); } };
const lembrado = () => { try { return JSON.parse(localStorage.getItem('conta-eu')); } catch { return null; } };
let lista = null;
// tira do celular as copias de fotos que nao existem mais na conta
const arrumarFotos = () => { if (eu && lista) manterSo([eu.foto, ...lista.map((q) => q.foto)]); };
const enviarFoto = async (pronta) => { const foto = await Conta.enviarFoto(eu.id, pronta); guardar(foto, pronta); return foto; };
let mes = null;
let diaMarcado = null;
let periodo = 'tudo'; // abre com todos os totais: mes e ano zeram na virada
let mesPerfil = null; // mes escolhido na aba Por mês
let queda = null; // o que esta sendo registrado
let ultimaPraia = PRAIAS[0].id;
export const lembrarPraia = (id) => { ultimaPraia = id; };
const hoje = () => Q.localDe(Date.now()).slice(0, 10);

export function barra(ativa) {
  if (ativa === 'rever') ativa = 'perfil';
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

// so aparece para os outros quem ja respondeu se quer mostrar as quedas antigas
const abrirGalera = () => G.garantirAbertura(eu, (mostrar) => { lembrar({ ...eu, galera_em: new Date().toISOString() }); if (!mostrar) lista = null; });
const ajudas = () => ({ ctx, hoje, nomePraia, avisar, comBotao });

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
    let busca = null;
    if (eu?.id !== pessoa.id) {
      // perfil e quedas ao mesmo tempo, para a tela abrir antes
      if (rota === 'ondas' || rota === 'perfil') { busca = Conta.quedas(pessoa.id); busca.catch(() => {}); }
      const p = await Conta.perfil();
      lista = null;
      if (!p) { if (ainda()) telaCriarPerfil(pessoa); return; }
      lembrar({ id: pessoa.id, ...p });
      adiantar(eu.foto);
    }
    if (!ainda()) return;
    if (rota === 'registrar') return telaRegistrar();
    if (rota === 'galera') {
      // a tela aparece por tras da pergunta
      const tela = G.telaGalera(ajudas(), ainda);
      tela.catch(() => {});
      if (!eu.galera_em && await abrirGalera()) {
        await tela.catch(() => {});
        return ainda() ? await G.telaGalera(ajudas(), ainda) : undefined;
      }
      return await tela;
    }
    if (rota === 'rever') return await G.telaRever(ajudas(), ainda);
    const mostrar = () => { if (rota === 'ondas') { telaOndas(); contarRecorde(); } else telaPerfil(); };
    // com queda na fila ou na galera, o servidor pode ter novidade (enviada, denunciada): mostra o que ja tem e confere
    if (lista && !lista.some((q) => q.pendente || q.quem_ve === 'galera')) return mostrar();
    const antes = lista;
    const retrato = JSON.stringify(antes);
    if (antes) mostrar();
    const nova = await (busca ?? Conta.quedas(eu.id)).catch((erro) => { if (antes) return antes; throw erro; });
    // se a pessoa mudou algo enquanto isso, vale o que ela fez
    if (antes && (lista !== antes || JSON.stringify(lista) !== retrato || JSON.stringify(nova) === retrato)) return;
    lista = nova;
    arrumarFotos();
    if (ainda()) mostrar();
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

const novaQueda = () => ({ praia: ultimaPraia, dia: hoje(), hora: null, minutos: 60, como: null, ondas: null, tamanho_visto: null, comentario: '', foto: null, quem_ve: 'eu', foto_autorizada: false });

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
    <section class="da-foto"></section>
    <section class="de-quem"></section>
    <section><h2>Comentário</h2><textarea class="campo" name="comentario" rows="2" maxlength="280" placeholder="Conta como foi (opcional)" aria-label="Comentário">${Q.seguro(queda.comentario)}</textarea></section>
    <div class="fim"><button class="botao">Salvar queda</button></div></form>`;
  const form = ctx.tela.querySelector('form');
  const mostrar = () => {
    form.querySelector('#tempo').textContent = Q.duracao(queda.minutos);
    form.querySelector('#ondas').textContent = queda.ondas ?? '–';
    form.hora.value = horaDaQueda();
    atualizarPrevisao();
  };
  const mostrarFoto = () => {
    form.querySelector('.da-foto').innerHTML = `<h2>Foto</h2>${queda.foto
      ? `<img class="foto" src="${queda.foto.url}" alt="Sua foto"><p class="acoes"><button type="button" class="link" data-por-foto>Trocar</button><button type="button" class="link" data-sem-foto>Apagar foto</button></p>`
      : '<button type="button" class="botao" data-por-foto>Colocar foto</button><small class="centro" style="margin-top:12px">Opcional</small>'}`;
    form.querySelector('.de-quem').innerHTML = `<h2>Quem vê?</h2>${blocoQuem(queda.quem_ve, queda.foto, queda.foto_autorizada)}`;
  };
  let preparando = null; // salvar espera a foto escolhida ficar pronta
  const porFoto = (arquivo) => {
    const secao = form.querySelector('.da-foto');
    const desta = queda;
    preparando = comBotao(secao.querySelector('[data-por-foto]'), secao, async () => {
      avisar(secao, 'Preparando a foto…');
      const foto = await preparar(arquivo).catch((erro) => { console.error(erro); return null; });
      if (!foto) return avisar(secao, 'Não consegui abrir essa foto. Tente outra.');
      if (!desta || queda !== desta) return;
      queda.foto = { ...foto, url: URL.createObjectURL(foto.grande) };
      queda.foto_autorizada = false;
      mostrarFoto();
    });
  };
  mostrar();
  mostrarFoto();
  form.onchange = (e) => {
    const { name, value } = e.target;
    if (name === 'foto_autorizada') { queda.foto_autorizada = e.target.checked; return; }
    if (!name || !value && name !== 'comentario') return;
    queda[name] = value;
    if (name !== 'comentario') mostrar();
  };
  form.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('porFoto' in b.dataset) return escolher(porFoto);
    if ('semFoto' in b.dataset) { queda.foto = null; queda.foto_autorizada = false; return mostrarFoto(); }
    if (b.dataset.campo === 'quem_ve') { queda.quem_ve = b.dataset.valor; return mostrarFoto(); }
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
  form.onsubmit = async (e) => {
    e.preventDefault();
    const fim = form.querySelector('.fim');
    if (preparando) { await preparando; preparando = null; if (!queda || !form.isConnected) return; }
    if (!queda.como) return avisar(fim, 'Falta dizer como foi o surf.');
    const hora = horaDaQueda();
    const inicio = Q.instante(queda.dia, hora);
    if (inicio > Date.now()) return avisar(fim, 'Esse horário ainda não chegou. Confira o dia e a hora.');
    if (queda.foto && queda.quem_ve === 'galera' && !queda.foto_autorizada) return avisar(fim, 'Para mostrar a foto à galera, confirme que quem aparece nela concordou.');
    // sem sinal, a pergunta fica para quando a pessoa abrir a Galera
    if (queda.quem_ve === 'galera' && !eu.galera_em) {
      const salvar = form.querySelector('.fim .botao');
      salvar.disabled = true;
      await abrirGalera().catch(console.error);
      salvar.disabled = false;
    }
    if (!queda || !form.isConnected) return;
    const h = previsaoDaQueda();
    const registro = {
      praia: queda.praia, inicio: inicio.toISOString(), minutos: queda.minutos, como: queda.como, ondas: queda.ondas,
      tamanho_visto: h ? queda.tamanho_visto : null,
      comentario: form.comentario.value.trim() || null,
      foto: null, quem_ve: queda.quem_ve, foto_autorizada: Boolean(queda.foto && queda.quem_ve === 'galera'),
      previsao: h && { tamanho: Number(h.tamanho.toFixed(2)), altura: h.altura, periodo: h.periodo, swellDe: h.swellDe, vento: h.vento, ventoDe: h.ventoDe, tipo: h.tipo, mare: h.mare == null ? null : Number(h.mare.toFixed(2)), tendencia: h.tendencia },
    };
    comBotao(form.querySelector('.fim .botao'), fim, async () => {
      let semFoto = false;
      if (queda.foto) {
        avisar(fim, 'Enviando a foto…');
        // sem sinal, a queda vai sem a foto, que pode ser colocada depois
        try { registro.foto = await enviarFoto(queda.foto); } catch (erro) { console.error(erro); semFoto = true; registro.foto_autorizada = false; }
      }
      const salva = await Conta.guardarQueda(registro, eu.id).catch(async (erro) => { await Conta.apagarFoto(eu.id, registro.foto); throw erro; });
      // ficou na fila do celular: a queda vai sozinha quando houver sinal, e a foto continua no servidor
      if (h && registro.tamanho_visto) calibrar(h, registro.tamanho_visto);
      queda = null; diaMarcado = null; recemSalva = salva.id;
      lista = lista && [salva, ...lista].sort((a, b) => Date.parse(b.inicio) - Date.parse(a.inicio));
      mes = Q.localDe(registro.inicio).slice(0, 7);
      // trocar de tela fecha o aviso aberto: por isso ele so abre depois da troca
      const contar = (texto) => {
        const abrir = () => {
          const popup = document.querySelector('#popup');
          // o aviso de recorde pode ter aberto antes: ficam os dois
          if (popup?.open) popup.querySelector('.folha-topo').insertAdjacentHTML('afterend', texto); else abrirPopup('Queda guardada', texto);
        };
        if (location.hash === '#/ondas') abrir(); else addEventListener('hashchange', abrir, { once: true });
      };
      if (salva.pendente) contar(`<p>Você está sem sinal. A queda ficou no celular e vai para o seu diário quando você abrir o app com internet.${semFoto ? ' A foto não foi: abra a queda no diário e coloque depois.' : ''}</p>`);
      else if (semFoto) contar('<p>A queda foi salva, mas a foto não foi enviada. Abra a queda no diário e tente colocar de novo.</p>');
      location.hash = '#/ondas';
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

// ---------- recordes ----------
let recemSalva = null; // a queda que acabou de ser guardada, para conferir se bateu recorde
const diaMes = (dia) => `${Number(dia.slice(8, 10))}/${Number(dia.slice(5, 7))}${dia.slice(0, 4) === hoje().slice(0, 4) ? '' : `/${dia.slice(2, 4)}`}`;
const semanasDe = (n) => Q.plural(n, 'semana', 'semanas');
const ondeFoi = (q) => `${nomePraia(q.praia)} · ${diaMes(Q.localDe(q.inicio).slice(0, 10))}`;
const TEXTOS = {
  longa: { nome: 'Queda mais longa', seu: 'Sua queda mais longa', valor: (r) => Q.duracao(r.valor), onde: (r) => ondeFoi(r.queda) },
  ondas: { nome: 'Mais ondas', seu: 'Mais ondas numa queda', valor: (r) => r.valor, onde: (r) => ondeFoi(r.queda) },
  mar: { nome: 'Maior mar', seu: 'Seu maior mar', valor: (r) => C.nomeAltura(r.valor), onde: (r) => `${ondeFoi(r.queda)} · ${br(r.valor)} m pela previsão` },
  mes: { nome: 'Mês com mais quedas', seu: 'Seu mês com mais quedas', valor: (r) => r.valor, onde: (r) => nomeDoMes(r.mes) },
  sequencia: { nome: 'Maior sequência', seu: 'Sua maior sequência', valor: (r) => semanasDe(r.valor), onde: (r) => (r.ate >= hoje() ? `Desde ${diaMes(r.de)}` : `De ${diaMes(r.de)} a ${diaMes(r.ate)}`) },
  picos: { nome: 'Mais picos num mês', seu: 'Mais picos num mês', valor: (r) => r.valor, onde: (r) => nomeDoMes(r.mes) },
};

const blocoRecordes = (todos) => `<section><h2>Seus recordes</h2>${todos.map((r) => { const t = TEXTOS[r.id]; return `<button class="recorde" data-recorde="${r.id}">${medalhao(r.id)}<span class="meio"><span class="nome">${t.nome}</span><small>${t.onde(r)}</small></span><b>${t.valor(r)}</b></button>`; }).join('')}<small>Só você vê. Toque num recorde para ver de onde ele veio.</small></section>`;

function abrirRecorde(r) {
  if (r.queda) return detalhar(r.queda);
  mes = r.mes ?? (r.ate < hoje() ? r.ate : hoje()).slice(0, 7);
  diaMarcado = null;
  location.hash = '#/ondas';
}

function contarRecorde() {
  const id = recemSalva;
  recemSalva = null;
  const batidos = id ? Q.recordesBatidos(lista, id, hoje()) : [];
  if (!batidos.length) return;
  const um = batidos.length === 1;
  const linhas = batidos.map(({ novo, antes }) => {
    const t = TEXTOS[novo.id];
    const texto = `<span class="feito">${t.seu}: ${t.valor(novo)}</span><small>Antes: ${t.valor(antes)} · ${t.onde(antes)}</small>`;
    return um ? `<div class="centro">${medalhao(novo.id, 'grande')}${texto}</div>` : `<div class="linha novo-recorde">${medalhao(novo.id)}<div>${texto}</div></div>`;
  }).join('');
  const popup = document.querySelector('#popup');
  // ja ha um aviso aberto (sem sinal, por exemplo): o recorde entra junto
  if (popup?.open) popup.querySelector('.folha').insertAdjacentHTML('beforeend', `<h3>${um ? 'Novo recorde!' : 'Novos recordes!'}</h3>${linhas}`);
  else abrirPopup(um ? 'Novo recorde!' : 'Novos recordes!', `${linhas}<button class="botao" data-fechar style="margin-top:20px">Boa!</button>`);
}

// semanas seguidas surfando, no alto do diario. Sem cobranca quando a sequencia acaba
function blocoSequencia() {
  if (!lista.length) return '';
  const { atual, maior, ultimas } = Q.sequencia(lista, hoje());
  const titulo = atual > 1 ? `${semanasDe(atual)} seguidas surfando` : 'Suas últimas semanas';
  const nota = atual > 1 && atual === maior.semanas ? 'É a sua maior sequência até agora.' : maior.semanas > 1 ? `Sua maior sequência: ${semanasDe(maior.semanas)}.` : '';
  return `<section><span class="feito">${titulo}</span><div class="semanas">${ultimas.map((s) => `<div class="${s.surfou ? 'sim' : ''}"><span>${s.surfou ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 14q5-6 10 0t10 0"/></svg>' : ''}</span><i aria-label="Semana de ${diaMes(s.dia)}: ${s.surfou ? 'surfou' : 'sem queda'}">${Number(s.dia.slice(8))}/${Number(s.dia.slice(5, 7))}</i></div>`).join('')}</div><small>${nota} Uma queda na semana já conta.</small></section>`;
}

// ---------- minhas ondas ----------
function linhaQueda(q) {
  const d = Q.localDe(q.inicio);
  const partes = [Q.duracao(q.minutos)];
  if (q.ondas != null) partes.push(Q.plural(q.ondas, 'onda', 'ondas'));
  if (q.previsao) partes.push(C.nomeAltura(q.previsao.tamanho));
  return `<button class="queda" data-queda="${q.id}"><span class="pessoa ${q.como}">${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}</span>
    <span class="meio"><span class="nome">${nomePraia(q.praia)}</span><small>${partes.join(' · ')}</small><small>${Q.COMO[q.como]} · ${q.pendente ? 'Esperando sinal' : revisaoDe(q) === 'aberta' ? 'Em revisão' : QUEM[q.quem_ve ?? 'eu']}</small></span>${q.foto ? `<img class="mini-foto" data-foto="${q.foto}" data-mini alt="">` : ''}</button>`;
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
    ${blocoSequencia()}<section><div class="mes">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d) => `<i>${d}</i>`).join('')}${Q.calendario(mes).map((d) => {
      if (!d) return '<span></span>';
      const classe = `${d === diaMarcado ? 'marcado ' : ''}${mes === hoje().slice(0, 7) && d === Number(hoje().slice(8)) ? 'hoje' : ''}`;
      return surfados.has(d) ? `<button class="surf ${classe}" data-marca="${d}" aria-label="Dia ${d}, surfou">${d}</button>` : `<span class="${classe}">${d}</span>`;
    }).join('')}</div>
    <small>${doMes.length ? `${Q.plural(doMes.length, 'queda', 'quedas')} em ${nomeMes.toLowerCase()}. ${diaMarcado ? 'Toque de novo no dia para ver todas.' : 'Toque num dia para ver a queda.'}` : `Nenhuma queda em ${nomeMes.toLowerCase()}.`}</small></section>
    ${mostradas.map((q) => `<section>${linhaQueda(q)}</section>`).join('') || (lista.length ? '' : '<section class="centro"><p>Sua primeira queda vai aparecer aqui.</p><a class="botao" href="#/registrar">Registrar queda</a></section>')}`;
  ctx.tela.querySelectorAll('[data-aba]').forEach((b) => { b.onclick = () => { mes = b.dataset.aba; diaMarcado = null; telaOndas(); }; });
  ctx.tela.querySelectorAll('[data-marca]').forEach((b) => { b.onclick = () => { const d = Number(b.dataset.marca); diaMarcado = diaMarcado === d ? null : d; telaOndas(); }; });
  ctx.tela.querySelectorAll('[data-queda]').forEach((b) => { b.onclick = () => detalhar(lista.find((q) => q.id === b.dataset.queda)); });
  mostrarImagens(ctx.tela);
}

function detalhar(q) {
  const d = Q.localDe(q.inicio);
  const p = q.previsao;
  const bloco = (nome, valor, extra = '') => `<div><dt>${nome}</dt><dd>${valor}<small>${extra}</small></dd></div>`;
  const rota = location.hash;
  const redesenhar = () => { if (location.hash === rota) { if (rota === '#/perfil') telaPerfil(); else telaOndas(); } };
  abrirPopup(nomePraia(q.praia), `<p>${d.slice(8, 10)}/${d.slice(5, 7)}, entrou às ${d.slice(11)}</p>
    ${REVISAO[revisaoDe(q)] ?? ''}
    ${q.pendente ? `<p class="aviso">Esperando sinal. ${q.foto ? 'A foto aparece' : 'A foto pode ser colocada'} depois que a queda for enviada.</p>` : `<div class="da-foto">${q.foto
      ? `<img class="foto" data-foto="${q.foto}" alt="Foto da queda"><p class="acoes"><button class="link" data-por-foto>Trocar</button><button class="link" data-sem-foto>Apagar foto</button></p>`
      : '<button class="botao" data-por-foto>Colocar foto</button>'}</div>`}
    <dl class="detalhes">${bloco('Como foi', Q.COMO[q.como])}${bloco('Na água', Q.duracao(q.minutos))}${q.ondas == null ? '' : bloco('Ondas', q.ondas)}
    ${p ? bloco('Tamanho previsto', `${br(p.tamanho)} m`, q.tamanho_visto ? `Você viu: ${q.tamanho_visto}` : '') + bloco('Vento', `${p.tipo}, ${Math.round(p.vento)} km/h`) : ''}${p?.mare != null ? bloco('Maré', `${br(p.mare)} m`, p.tendencia) : ''}</dl>
    ${q.comentario ? `<p class="comentario">${Q.seguro(q.comentario)}</p>` : ''}${q.pendente || revisaoDe(q) ? '' : `<h3>Quem vê?</h3><div class="de-quem">${blocoQuem(q.quem_ve, q.foto, q.foto_autorizada)}</div>`}<p><button class="link" data-apagar>Apagar esta queda</button></p>`);
  const popup = document.querySelector('#popup');
  if (!q.pendente) ligarDetalhe(q, popup, redesenhar);
  const b = popup.querySelector('[data-apagar]');
  b.onclick = async () => {
    if (!await perguntar('Tem certeza que deseja apagar esta queda?')) return;
    comBotao(b, popup.querySelector('.folha'), async () => {
      await Conta.apagarQueda(q);
      lista = lista.filter((x) => x.id !== q.id);
      arrumarFotos();
      diaMarcado = null;
      popup.close();
      redesenhar();
    });
  };
}

// foto e "quem ve" da queda aberta
function ligarDetalhe(q, popup, redesenhar) {
  const daFoto = popup.querySelector('.da-foto');
  const deQuem = popup.querySelector('.de-quem');
  mostrarImagens(daFoto);
  const mudar = async (m) => { await Conta.mudarQueda(q.id, m); for (const x of [q, lista?.find((l) => l.id === q.id)]) if (x) Object.assign(x, m); arrumarFotos(); redesenhar(); };
  const reabrir = (aviso) => { if (!popup.open || !daFoto.isConnected) return; detalhar(q); const onde = popup.querySelector('.de-quem'); if (aviso && onde) avisar(onde, aviso); };
  const porFoto = (arquivo) => comBotao(daFoto.querySelector('[data-por-foto]'), daFoto, async () => {
    avisar(daFoto, 'Enviando a foto…');
    const pronta = await preparar(arquivo).catch((erro) => { console.error(erro); return null; });
    if (!pronta) return avisar(daFoto, 'Não consegui abrir essa foto. Tente outra.');
    const antiga = q.foto;
    const eraGalera = q.quem_ve === 'galera';
    const nova = await enviarFoto(pronta);
    // foto nova volta para "Só eu", porque a concordancia era da foto anterior
    try { await mudar({ foto: nova, quem_ve: 'eu', foto_autorizada: false }); } catch (erro) { await Conta.apagarFoto(eu.id, nova); throw erro; }
    await Conta.apagarFoto(eu.id, antiga);
    reabrir(eraGalera ? 'Com a foto nova, a queda voltou para "Só eu". Escolha de novo se quiser mostrar.' : '');
  });
  daFoto.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('porFoto' in b.dataset) return escolher(porFoto);
    if (!await perguntar('Tem certeza que deseja apagar a foto?')) return;
    comBotao(b, daFoto, async () => {
      const antiga = q.foto;
      await mudar({ foto: null, foto_autorizada: false });
      await Conta.apagarFoto(eu.id, antiga);
      reabrir();
    });
  };
  if (!deQuem) return; // em revisao ou retirada: nao da para mudar
  const mostrarQuem = (quem) => { deQuem.innerHTML = blocoQuem(quem, q.foto, q.foto_autorizada); };
  deQuem.onclick = (e) => {
    const b = e.target.closest('[data-valor]');
    if (!b) return;
    const quem = b.dataset.valor;
    // com foto, so vai para a galera depois da confirmacao
    if (quem === 'galera' && q.foto && !q.foto_autorizada) { mostrarQuem('galera'); return avisar(deQuem, 'Marque a confirmação acima para valer.'); }
    comBotao(b, deQuem, async () => { if (quem === 'galera' && !await abrirGalera()) return; await mudar({ quem_ve: quem, foto_autorizada: quem === 'galera' && Boolean(q.foto) }); mostrarQuem(quem); });
  };
  deQuem.onchange = (e) => {
    const c = e.target;
    comBotao(c, deQuem, async () => { if (c.checked && !await abrirGalera()) { c.checked = false; return; } await mudar({ quem_ve: c.checked ? 'galera' : 'eu', foto_autorizada: c.checked }); mostrarQuem(q.quem_ve); });
  };
}

// ---------- perfil ----------
const rosto = (classe) => (eu.foto ? `<span class="pessoa ${classe} com-foto"><img data-foto="${eu.foto}" data-mini alt=""></span>` : `<span class="pessoa ${classe}">${Q.seguro(eu.nome.slice(0, 2).toUpperCase())}</span>`);
let quantasFotos = 12;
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
  const quedas = Q.doPeriodo(lista, escolhendo ? mesPerfil : periodo, hoje());
  const r = Q.resumo(quedas);
  const comFoto = quedas.filter((q) => q.foto);
  const vazio = escolhendo ? `Nenhuma queda em ${nomeDoMes(mesPerfil).toLowerCase()}.` : `Nenhuma queda ${periodo === 'mes' ? 'neste mês' : 'neste ano'} ainda. Toque em Tudo para ver as anteriores.`;
  const favorito = Q.resumo(lista).picos[0];
  const todos = periodo === 'tudo' ? Q.recordes(lista, hoje()) : []; // os recordes sao de sempre
  ctx.tela.innerHTML = `${ctx.topo('<header><h1>Meu perfil</h1></header>' + abas([['mes', 'Este mês'], ['ano', 'Este ano'], ['tudo', 'Tudo'], ['escolher', 'Por mês']], periodo))}
    <section><div class="linha"><button class="sem-borda" data-rosto aria-label="Sua foto de perfil">${rosto('grande')}</button><div><span class="nome">${Q.seguro(eu.nome)}</span><small>${NIVEIS[eu.nivel]}</small>${favorito ? `<small>Pico favorito: ${nomePraia(favorito[0])}</small>` : ''}</div></div>
      ${escolhendo ? `<p class="periodo">${nomeDoMes(mesPerfil)}</p>` : ''}<div class="numeros"><div><b>${r.quedas}</b><small>${r.quedas === 1 ? 'Queda' : 'Quedas'}</small></div><div><b>${Q.duracao(r.minutos)}</b><small>Na água</small></div><div><b>${r.ondas}</b><small>${r.ondas === 1 ? 'Onda' : 'Ondas'}</small></div><div><b>${r.picos.length}</b><small>${r.picos.length === 1 ? 'Pico' : 'Picos'}</small></div></div>${lista.length && !r.quedas ? `<small class="centro">${vazio}</small>` : ''}</section>
    ${escolhendo ? blocoMeses() : ''}
    ${todos.length ? blocoRecordes(todos) : ''}
    ${r.picos.length ? `<section><h2>Onde você mais surfou</h2>${r.picos.slice(0, 6).map(([p, n]) => `<div class="pico"><span>${nomePraia(p)}</span><u style="width:${(n / r.picos[0][1]) * 100}%"></u><b>${n}</b></div>`).join('')}</section>` : ''}
    ${comFoto.length ? `<section><h2>Suas fotos</h2><div class="album">${comFoto.slice(0, quantasFotos).map((q) => `<button data-queda="${q.id}" aria-label="${nomePraia(q.praia)}"><img data-foto="${q.foto}" data-mini alt=""><span>${q.quem_ve === 'galera' ? GENTE : CADEADO}</span></button>`).join('')}</div>
      ${comFoto.length > quantasFotos ? '<p class="centro"><button class="link" data-mais>Ver mais fotos</button></p>' : ''}<small>O cadeado marca as que só você vê. Toque na foto para abrir a queda.</small></section>` : ''}
    <section><h2>Sua conta</h2><ul class="conta"><li><button class="link" data-acao="editar">Editar perfil</button></li><li><button class="link" data-acao="baixar">Baixar meus dados</button></li><li><a href="#/privacidade">Política de privacidade</a></li><li><button class="link" data-acao="sair">Sair da conta</button></li><li><button class="link" data-acao="apagar">Apagar minha conta e tudo que é meu</button></li></ul></section>`;
  ctx.tela.querySelectorAll('[data-aba]').forEach((b) => { b.onclick = () => { periodo = b.dataset.aba; telaPerfil(); }; });
  ctx.tela.querySelectorAll('[data-queda]').forEach((b) => { b.onclick = () => detalhar(lista.find((q) => q.id === b.dataset.queda)); });
  ctx.tela.querySelectorAll('[data-recorde]').forEach((b) => { b.onclick = () => abrirRecorde(todos.find((r) => r.id === b.dataset.recorde)); });
  ctx.tela.querySelector('[data-rosto]').onclick = fotoDoPerfil;
  const mais = ctx.tela.querySelector('[data-mais]');
  if (mais) mais.onclick = () => { quantasFotos += 24; telaPerfil(); };
  mostrarImagens(ctx.tela);
  avisarRevisao();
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

// para quem revisa: quantas denuncias esperam
async function avisarRevisao() {
  const secao = ctx.tela.querySelector('section');
  const n = await Conta.quantasRever().catch(() => null);
  if (n && secao?.isConnected) secao.insertAdjacentHTML('beforebegin', `<section class="revisar"><div class="revisao"><b>${Q.plural(n, 'queda denunciada', 'quedas denunciadas')}</b><small>Só você vê este aviso.</small></div><a class="botao" href="#/rever">Rever agora</a></section>`);
}

function fotoDoPerfil() {
  abrirPopup('Sua foto', `<div class="centro">${rosto('enorme')}</div><button class="botao" data-por-foto>${eu.foto ? 'Trocar foto' : 'Colocar foto'}</button>
    ${eu.foto ? '<p class="acoes"><button class="link" data-enquadrar>Ajustar foto</button><button class="link" data-sem-foto>Usar só as iniciais</button></p>' : ''}<small class="centro" style="margin-top:14px">A galera vai ver esta foto só nas quedas que você mostrar.</small>`);
  const popup = document.querySelector('#popup');
  const folha = popup.querySelector('.folha');
  mostrarImagens(folha);
  const trocar = async (nova) => {
    const antiga = eu.foto;
    try { await Conta.mudarPerfil(eu.id, { foto: nova }); } catch (erro) { await Conta.apagarFoto(eu.id, nova); throw erro; }
    lembrar({ ...eu, foto: nova });
    if (location.hash === '#/perfil') telaPerfil();
    if (popup.open && folha.isConnected) fotoDoPerfil();
    arrumarFotos();
    await Conta.apagarFoto(eu.id, antiga);
  };
  const por = folha.querySelector('[data-por-foto]');
  const usar = async (arquivo) => {
    avisar(folha, 'Abrindo a foto…');
    let pronta;
    try { pronta = await preparar(arquivo, enquadrar); } catch (erro) { console.error(erro); return avisar(folha, 'Não consegui abrir essa foto. Tente outra.'); }
    if (!pronta) return folha.querySelector('.aviso')?.remove(); // desistiu
    avisar(folha, 'Enviando a foto…');
    // ja mostra a foto escolhida enquanto envia; se falhar, volta a anterior
    const moldura = folha.querySelector('.pessoa');
    const previa = document.createElement('span');
    previa.className = 'pessoa enorme com-foto';
    previa.append(Object.assign(new Image(), { src: URL.createObjectURL(pronta.mini), alt: '' }));
    moldura.replaceWith(previa);
    try { await trocar(await enviarFoto(pronta)); } catch (erro) { previa.replaceWith(moldura); throw erro; }
  };
  por.onclick = () => escolher((arquivo) => comBotao(por, folha, () => usar(arquivo)));
  // a foto inteira fica guardada; da para mudar o enquadramento sem escolher de novo
  const ajustar = folha.querySelector('[data-enquadrar]');
  if (ajustar) ajustar.onclick = () => comBotao(ajustar, folha, async () => { avisar(folha, 'Abrindo a foto…'); await usar(new Blob([await Conta.baixarFoto(eu.foto)], { type: 'image/jpeg' })); });
  const sem = folha.querySelector('[data-sem-foto]');
  if (sem) sem.onclick = async () => { if (await perguntar('Tem certeza que deseja apagar a foto do perfil?')) comBotao(sem, folha, () => trocar(null)); };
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

// junta os dados e as fotos num arquivo so; salvar fica num segundo toque, porque o iPhone exige
async function baixar() {
  const secao = ctx.tela.querySelector('.conta').parentElement;
  avisar(secao, 'Preparando o arquivo…');
  const arquivos = [{ nome: 'minhas-ondas.json', bytes: new TextEncoder().encode(JSON.stringify({ ...await Conta.meusDados(), quedas: lista }, null, 2)) }];
  if (eu.foto) arquivos.push({ nome: 'fotos/perfil.jpg', bytes: await Conta.baixarFoto(eu.foto) });
  const comFoto = lista.filter((q) => q.foto);
  for (const [i, q] of comFoto.entries()) {
    avisar(secao, `Baixando as fotos: ${i + 1} de ${comFoto.length}…`);
    arquivos.push({ nome: `fotos/${Q.localDe(q.inicio).slice(0, 10)}-${q.praia}-${q.id.slice(0, 6)}.jpg`, bytes: await Conta.baixarFoto(q.foto) });
  }
  const arquivo = new File([criarZip(arquivos)], 'minhas-ondas.zip', { type: 'application/zip' });
  secao.querySelector('.aviso').remove();
  abrirPopup('Seus dados', `<p>Arquivo pronto, com seus dados e ${Q.plural(arquivos.length - 1, 'foto', 'fotos')}.</p><button class="botao">Salvar arquivo</button>`);
  const folha = document.querySelector('#popup .folha');
  const b = folha.querySelector('.botao');
  b.onclick = async () => {
    if (navigator.canShare?.({ files: [arquivo] }) && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ files: [arquivo] }); } catch (erro) { if (erro.name !== 'AbortError') { console.error(erro); avisar(folha, 'Não deu para salvar. Tente de novo.'); } }
      return;
    }
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(arquivo), download: arquivo.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
}

function apagar() {
  abrirPopup('Apagar tudo?', '<p>Sua conta, seu perfil, suas quedas, suas fotos, seus shakas e seu convite serão apagados de vez, na hora. Não dá para desfazer, e para voltar você vai precisar de um novo convite.</p><button class="botao">Apagar tudo</button>');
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
    <section><h2>O que guardamos</h2><p>O Nosso Pico guarda seu e-mail (na conta e na lista de convites), nome e foto da conta Google, o apelido e o nível que você escolhe, a confirmação de que tem 18 anos ou mais e o que você registra: praia, dia, horário, tempo na água, ondas, avaliação, comentário e as fotos que você colocar. Não pegamos a sua localização, e o app retira a localização gravada na foto antes de enviar.</p>
      <h2>Suas fotos</h2><p>Ficam numa área fechada, que só abre com a sua conta. As miniaturas também ficam guardadas no seu celular, para abrir mais rápido, e são apagadas quando você sai da conta pelo app. Coloque fotos suas ou de quem concordou. Apagar a foto, a queda ou a conta apaga também os arquivos.</p>
      <h2>Galera</h2><p>Toda queda começa em "Só eu" e só você vê. Se você escolher "Galera", as pessoas convidadas que têm conta veem seu apelido, o recorte da sua foto de perfil, a praia, o dia, os números, a foto e o comentário. Nunca veem o horário, o e-mail ou a sua localização. Você pode voltar para "Só eu" quando quiser.</p>
      <p>Guardamos os shakas que você dá; só quem publicou vê quem deu. Guardamos também as denúncias que você faz. Quem publicou não fica sabendo quem denunciou, e quem revisa o app vê a queda denunciada. Se você apagar a conta, a denúncia pode continuar sem ligação com você, até a queda ser apagada.</p>
      <h2>Para quê</h2><p>Para você entrar na sua conta e acompanhar o seu surf. Não vendemos dados e não mostramos anúncios. Quem administra o teste tem acesso técnico ao banco de dados e às fotos, para manter e dar suporte.</p>
      <h2>Ajuste da previsão</h2><p>Quando você diz se o tamanho estava menor, igual ou maior, enviamos essa resposta com a praia, o dia, a hora e um código aleatório do celular. Ela vai separada da sua conta, sem o seu nome, e continua valendo se você apagar a conta.</p>
      <h2>Onde fica</h2><p>No Supabase, que guarda a conta e o diário. O Google participa da entrada na conta e guarda a planilha de ajustes. Esses serviços podem tratar dados fora do Brasil.</p>
      <h2>Por quanto tempo</h2><p>Até você apagar. No perfil, você pode baixar ou apagar tudo na hora. Cópias de segurança dos serviços podem levar um tempo para sumir.</p>
      <h2>Seus direitos</h2><p>Para perguntar, corrigir ou pedir a exclusão dos seus dados, escreva para <a href="mailto:${Q.seguro(CONTATO)}">${Q.seguro(CONTATO)}</a>.</p></section>`;
}
