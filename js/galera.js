// Aba Galera: quedas que as pessoas escolheram mostrar, shaka, denuncia e revisao.
// O servidor decide o que cada um ve; aqui so desenhamos o que chega.
import * as Conta from './conta.js';
import * as Q from './quedas.js';
import * as C from './calculos.js';
import { abrirPopup, perguntar } from './graficos.js';
import { mostrarDaGalera } from './album.js';

const MOTIVOS = { autorizacao: 'Aparece alguém que não autorizou', ofensivo: 'É ofensivo ou perigoso', outro: 'Outro motivo' };
const DIA = 864e5;

// '2027-01-02' -> hoje, ontem ou 2/1
export function nomeDoDia(dia, hoje) {
  const dias = Math.round((Date.parse(hoje) - Date.parse(dia)) / DIA);
  if (dias === 0) return 'hoje';
  if (dias === 1) return 'ontem';
  const [a, m, d] = dia.split('-').map(Number);
  return `${d}/${m}${a === Number(hoje.slice(0, 4)) ? '' : `/${a}`}`;
}

// pergunta uma vez so, antes de a pessoa aparecer para os outros. Devolve false se ela fechou sem responder
export async function garantirAbertura(eu, lembrar) {
  if (eu.galera_em) return true;
  await Conta.enviarPendentes(eu.id);
  const marcadas = await Conta.contarMarcadas();
  let mostrar = true;
  if (marcadas) {
    mostrar = await perguntar(`A Galera abriu! Quer mostrar ${marcadas === 1 ? 'a queda' : `as ${marcadas} quedas`} que você já tinha marcado?`, `Se escolher Não, ${marcadas === 1 ? 'ela volta' : 'elas voltam'} para "Só eu".`);
    if (mostrar === null) return false;
  }
  await Conta.abrirGalera(mostrar);
  lembrar(mostrar);
  return true;
}

// ajudas: { ctx, hoje, nomePraia, avisar, comBotao, explicar }
const pessoa = (q, a) => `<div class="linha autor"><span class="pessoa ${q.foto_perfil ? 'com-foto' : ''}" data-iniciais="${Q.seguro(q.nome.slice(0, 2).toUpperCase())}">${q.foto_perfil ? `<img data-alheia="${Q.seguro(q.foto_perfil)}-mini.jpg" alt="">` : Q.seguro(q.nome.slice(0, 2).toUpperCase())}</span>
  <div><span class="nome">${q.minha ? 'Você' : Q.seguro(q.nome)}</span><small>${Q.seguro(a.nomePraia(q.praia))} · ${nomeDoDia(q.dia, a.hoje())}</small></div></div>`;
const corpo = (q) => `${q.foto ? `<img class="foto" data-alheia="${Q.seguro(q.foto)}.jpg" alt="Foto da queda">` : ''}${q.comentario ? `<p class="fala">${Q.seguro(q.comentario)}</p>` : ''}`;
const textoShaka = (n) => `<span aria-hidden="true">🤙</span>${n || 'Shaka'}`;

function cartao(q, a) {
  const partes = [`<b>${Q.COMO[q.como] ?? ''}</b>`, Q.duracao(q.minutos)];
  if (q.ondas != null) partes.push(Q.plural(q.ondas, 'onda', 'ondas'));
  if (typeof q.tamanho === 'number') partes.push(C.nomeAltura(q.tamanho));
  const pe = q.minha
    ? `<span class="shaka">${textoShaka(q.shakas)}</span>${q.shakas ? '<button class="link" data-quem-deu>Ver quem deu</button>' : ''}`
    : `<button class="shaka ${q.dei ? 'dei' : ''}" data-shaka aria-pressed="${q.dei}" aria-label="Dar shaka. ${Q.plural(q.shakas, 'shaka', 'shakas')}">${textoShaka(q.shakas)}</button><button class="link" data-denunciar>Denunciar</button>`;
  return `<section data-post="${q.id}">${pessoa(q, a)}${corpo(q)}<p class="nums">${partes.join(' · ')}</p><div class="pe">${pe}</div></section>`;
}

export async function telaGalera(a, ainda) {
  const { ctx, avisar, comBotao } = a;
  const cabeca = ctx.topo('<header><h1>Galera</h1></header><p class="lema">Quem caiu na água</p>');
  const posts = new Map();
  ctx.tela.innerHTML = `${cabeca}<section class="centro"><small>Carregando…</small></section>`;
  let lista = await Conta.galera();
  if (!ainda()) return;
  if (!lista.length) {
    ctx.tela.innerHTML = `${cabeca}<section class="centro"><p>Ninguém mostrou uma queda ainda. Que tal ser a primeira pessoa?</p><a class="botao" href="#/registrar">Registrar queda</a></section>
      <section><small>Aqui aparecem as quedas que cada um escolheu mostrar. As suas continuam em "Só eu" até você mudar.</small></section>`;
    return;
  }
  ctx.tela.innerHTML = `${cabeca}<div class="posts"></div><p class="centro" data-pe></p>`;
  const caixa = ctx.tela.querySelector('.posts');
  const pe = ctx.tela.querySelector('[data-pe]');
  const juntar = (novos) => {
    for (const q of novos) posts.set(q.id, q);
    const t = document.createElement('template');
    t.innerHTML = novos.map((q) => cartao(q, a)).join('');
    const nos = [...t.content.children];
    caixa.append(...nos);
    mostrarDaGalera(nos);
    pe.innerHTML = novos.length === 20 ? '<button class="link">Ver mais quedas</button>' : '';
  };
  juntar(lista);
  pe.onclick = (e) => {
    const b = e.target.closest('button');
    if (b) comBotao(b, pe, async () => { lista = await Conta.galera(lista.at(-1).id); if (caixa.isConnected) juntar(lista.filter((q) => !posts.has(q.id))); });
  };
  caixa.onclick = (e) => {
    const b = e.target.closest('button');
    const secao = b?.closest('[data-post]');
    const q = secao && posts.get(secao.dataset.post);
    if (!q) return;
    if ('shaka' in b.dataset) {
      const dar = !q.dei;
      const pintar = (dei, n) => { b.classList.toggle('dei', dei); b.setAttribute('aria-pressed', dei); b.setAttribute('aria-label', `Dar shaka. ${Q.plural(n, 'shaka', 'shakas')}`); b.innerHTML = textoShaka(n); };
      pintar(dar, q.shakas + (dar ? 1 : -1)); // responde na hora; se falhar, volta
      comBotao(b, secao, async () => {
        try { q.shakas = await Conta.darShaka(q.id, dar); q.dei = dar; secao.querySelector('.aviso')?.remove(); } finally { pintar(q.dei, q.shakas); }
      });
    } else if ('quemDeu' in b.dataset) {
      comBotao(b, secao, async () => { const nomes = await Conta.quemDeuShaka(q.id); abrirPopup('Quem deu shaka', `<ul class="onde">${nomes.map((n) => `<li>${Q.seguro(n)}</li>`).join('')}</ul>`); });
    } else if ('denunciar' in b.dataset) denunciar(q, secao, a);
  };
}

function denunciar(q, secao, { avisar, comBotao }) {
  abrirPopup('Denunciar', `<p>O que aconteceu? Um toque já esconde a queda de todo mundo, até ser revista.</p>
    <div class="motivos">${Object.entries(MOTIVOS).map(([v, n]) => `<button data-motivo="${v}">${n}</button>`).join('')}</div><small class="centro">Quem publicou não fica sabendo quem denunciou.</small>`);
  const popup = document.querySelector('#popup');
  const motivos = popup.querySelector('.motivos');
  motivos.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    comBotao(b, popup.querySelector('.folha'), async () => {
      motivos.inert = true;
      try { await Conta.denunciar(q.id, b.dataset.motivo); } finally { motivos.inert = false; }
      popup.close();
      secao.className = 'centro';
      secao.innerHTML = '<p style="margin:0 0 4px"><b>Queda escondida</b></p><small>Obrigado por avisar. Ela saiu da Galera até a revisão.</small>';
    });
  };
}

// ---------- revisao: so para quem esta na lista de moderadores ----------
export async function telaRever(a, ainda) {
  const { ctx, comBotao } = a;
  const cabeca = ctx.topo('<header><a href="#/perfil" class="voltar">‹ Perfil</a><h1>Para rever</h1></header>');
  const lista = await Conta.paraRever();
  if (!ainda()) return;
  const vazio = '<section class="centro"><p>Nenhuma queda para rever.</p></section>';
  ctx.tela.innerHTML = cabeca + (lista.map((q) => `<section data-post="${q.id}"><div class="revisao"><b>${[...new Set(q.motivos ?? [])].map((m) => MOTIVOS[m] ?? '').join('. ')}</b>${q.denunciada_em ? `<small>Denunciada ${nomeDoDia(Q.localDe(q.denunciada_em).slice(0, 10), a.hoje())}, às ${Q.localDe(q.denunciada_em).slice(11)}</small>` : ''}</div>
    ${pessoa(q, a)}${corpo(q)}<div class="botoes decidir"><button class="botao claro" data-tirar>Tirar da Galera</button><button class="botao" data-liberar>Liberar</button></div>
    <small>Tirar da Galera não apaga: a queda volta para "Só eu" de quem publicou e não pode ser mostrada de novo.</small></section>`).join('') || vazio);
  mostrarDaGalera([ctx.tela]);
  ctx.tela.querySelectorAll('[data-post]').forEach((s) => {
    s.querySelector('.decidir').onclick = async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const liberar = 'liberar' in b.dataset;
      if (!liberar && !await perguntar('Tem certeza que deseja tirar esta queda da Galera?')) return;
      comBotao(b, s, async () => { await Conta.rever(s.dataset.post, liberar); s.remove(); if (!ctx.tela.querySelector('[data-post]')) ctx.tela.insertAdjacentHTML('beforeend', vazio); });
    };
  });
}