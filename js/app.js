import { PRAIAS } from './praias.js';
import { carregarPrevisao } from './dados.js';
import { MARE } from '../dados/mare-2027.js';
import * as C from './calculos.js';
import * as R from './relatos.js';
import { blocoFotos, mostrarFotos } from './fotos.js';
import * as G from './graficos.js';
import * as Conta from './conta.js';
import * as D from './diario.js';

const tela = document.querySelector('#tela');
const NIVEIS = { iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado' };
const PERGUNTAS = [
  ['Há quanto tempo você surfa?', ['Menos de 1 ano', '1 a 4 anos', '5 anos ou mais']],
  ['Você passa a arrebentação sem ajuda?', ['Ainda não', 'Em mar pequeno ou médio', 'Em qualquer mar']],
  ['Você anda na parede da onda?', ['Ainda vou reto, na espuma', 'Para um lado melhor que o outro', 'Para os dois lados']],
  ['Qual o maior mar em que você fica à vontade?', ['Até a cintura', 'Até a cabeça', 'Acima da cabeça']],
  ['Que prancha você mais usa?', ['Softboard ou funboard', 'Longboard ou fish', 'Pranchinha']],
];

let previsao = null;
let dia = 0;
let horasDaTela = []; // horas da praia aberta, para graficos e pop-ups

// iniciante comeca no grafico; depois vale a escolha de cada um
const visao = () => localStorage.getItem('visao') ?? (ler() === 'iniciante' ? 'grafico' : 'tabela');

// ondas atras do nome, no topo de cada tela
const topo = (conteudo) => `<div class="topo">${conteudo}<div class="mar" aria-hidden="true">
  <svg viewBox="0 0 1200 60" preserveAspectRatio="none"><path class="o1" d="M0 26q75-26 150 0t150 0t150 0t150 0t150 0t150 0t150 0t150 0V60H0z"/></svg>
  <svg viewBox="0 0 1200 60" preserveAspectRatio="none"><path class="o2" d="M0 40q100-22 200 0t200 0t200 0t200 0t200 0t200 0V60H0z"/></svg></div></div>`;

// surfista em pe na prancha, com a onda na altura estimada (1,7 m = altura da cabeca)
function boneco(metros) {
  const nivel = 74 - Math.min(1.15, metros / 1.7) * 60;
  return `<svg class="boneco" viewBox="0 0 60 82" aria-hidden="true">
    <g fill="none" stroke="#17384a" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="30" cy="17" r="7" fill="#17384a" stroke="none"/><path d="M30 26v24M30 31l-13 9M30 31l13 7M30 50l-10 13l1 11M30 50l11 12l-1 12"/></g>
    <path d="M0 ${nivel}q7.500-5 15 0t15 0t15 0t15 0V82H0z" fill="#17a2ad" opacity=".5"/>
    <path d="M6 76q24 7 48 0q-24-5-48 0z" fill="#d95d39"/></svg>`;
}

// praia com o ajuste aplicado; so muda quando a tela e redesenhada, para os numeros dela baterem entre si
let ajustes = R.ajustesSalvos();
const comAjuste = (p) => ({ ...p, fator: C.fatorFinal(p, ajustes) });

const ler = () => localStorage.getItem('nivel');
const br = (n, casas = 1) => n.toFixed(casas).replace('.', ',');
const classeNota = (n) => (n >= 7 ? 'boa' : n >= 4.5 ? 'media' : 'ruim');
const dias = () => [...new Set(previsao.praias[PRAIAS[0].id].horas.map((h) => h.t.slice(0, 10)))];
const somaDias = (data, n) => new Date(Date.parse(`${data}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

function rotuloDia(data, i) {
  if (i === 0) return 'Hoje';
  return new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric' }).replace('.', '');
}

// Melhor hora com luz do dia. No dia de hoje, ignora as horas que ja passaram.
function melhorHora(praia, data) {
  const { horas, sol } = previsao.praias[praia.id];
  const [nascer, por] = sol[data] ?? ['06:00', '18:00'];
  const agora = new Date().toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).replace(' ', 'T').slice(0, 13);
  let melhor = null;
  for (const h of horas) {
    const hora = h.t.slice(11);
    if (!h.t.startsWith(data) || hora < nascer || hora > por || h.t.slice(0, 13) < agora) continue;
    const a = C.avaliar(h, comAjuste(praia), ler());
    if (!melhor || a.nota > melhor.a.nota) melhor = { h, a };
  }
  return melhor;
}

function abas() {
  return `<nav class="dias">${dias().map((d, i) => `<button data-dia="${i}" class="${i === dia ? 'ativo' : ''}">${rotuloDia(d, i)}</button>`).join('')}</nav>`;
}

function horaAtualizacao() {
  const quando = new Date(previsao.atualizado);
  const hoje = quando.toDateString() === new Date().toDateString();
  return quando.toLocaleString('pt-BR', hoje ? { hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}

function avisoAntigo() {
  if (!previsao.antiga) return `<p class="acesso">Atualizado: ${horaAtualizacao()}</p>`;
  return `<p class="aviso">Sem conexão. Previsão salva: ${horaAtualizacao()}.</p>`;
}

function telaRanking() {
  const data = dias()[dia];
  const lista = PRAIAS.map((p) => ({ p, m: melhorHora(p, data) }))
    .filter((x) => x.m)
    .sort((a, b) => b.m.a.nota - a.m.a.nota);
  const cartoes = lista.map(({ p, m }) => `
    <a class="cartao" href="#/praia/${p.id}">
      <span class="nota ${classeNota(m.a.nota)}" style="--n:${m.a.nota}">${br(m.a.nota)}</span>
      <span class="info">
        <strong>${p.nome}</strong>
        <span>${C.nomeAltura(m.a.tamanho)} (${br(m.a.tamanho)} m) · melhor às ${m.h.t.slice(11, 13)}h</span>
        <small>${m.a.motivo}</small>
      </span>
    </a>`).join('');
  tela.innerHTML = `
    ${topo(`<header><h1>Onde surfar</h1><a href="#/nivel" class="chip">${NIVEIS[ler()]}</a></header>${abas()}`)}${avisoAntigo()}
    ${cartoes || '<p class="aviso">Não há mais horas com luz hoje. Veja amanhã.</p>'}
    <p class="rodape">Tamanho na praia é uma estimativa ainda não calibrada. <a href="#/sobre">Sobre e fontes</a></p>`;
}

function blocoMare(data) {
  const eventos = MARE[data];
  if (!eventos) return '<section><h2>Maré</h2><p>A tábua carregada começa em 1/1/2027.</p></section>';
  const vespera = MARE[somaDias(data, -1)] ?? [];
  const seguinte = MARE[somaDias(data, 1)] ?? [];
  const alturas = [];
  for (let m = 0; m < 1440; m += 30) {
    const hhmm = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const a = C.mareEm(eventos, hhmm, vespera, seguinte);
    if (a != null) alturas.push([m, a]);
  }
  const pontos = alturas.map(([m, a]) => `${(m / 1440) * 320},${80 - ((a + 0.4) / 2) * 75}`).join(' ');
  const itens = eventos.map(([h, a]) => `<li><b>${h}</b> ${br(a, 2)} m</li>`).join('');
  return `<section><h2>Maré</h2>
    <svg viewBox="0 0 320 84" role="img" aria-label="Curva da maré no dia"><polyline points="${pontos}" /></svg>
    <div class="eixo"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>24h</span></div>
    <ul class="mare">${itens}</ul>
    <small>Marinha do Brasil (CHM), Porto de Florianópolis. O vento pode mudar o nível real.</small></section>`;
}

function telaPraia(id) {
  const p = PRAIAS.find((x) => x.id === id);
  if (!p) return telaRanking();
  D.lembrarPraia(id);
  const data = dias()[dia];
  const m = melhorHora(p, data);
  const { horas, sol } = previsao.praias[p.id];
  horasDaTela = horasDoDia(p, data);
  const inicio = Number(sol[data]?.[0].slice(0, 2) ?? 6);
  const fim = Number(sol[data]?.[1].slice(0, 2) ?? 18) + 1;
  const comLuz = horasDaTela.filter((h) => Number(h.hora) >= inicio && Number(h.hora) <= fim);
  const indice = (h) => horasDaTela.indexOf(h);
  const linhas = horasDaTela
    .filter((h) => Number(h.hora) % 3 === 0)
    .map((h) => {
      const a = h;
      return `<tr data-linha="${indice(h)}" tabindex="0"><th>${h.hora}h</th><td><span class="nota mini ${classeNota(a.nota)}">${br(a.nota)}</span></td>
        <td>${br(a.tamanho)} m</td>
        <td>${br(h.altura)} m<small>${Math.round(h.periodo)} s ${C.cardeal(h.swellDe)}</small></td>
        <td>${Math.round(h.vento)} km/h ${C.cardeal(h.ventoDe)}<small>${a.tipo} · raj. ${Math.round(h.rajada)}</small></td>
        <td>${C.nomeEnergia(C.energia(h.altura, h.periodo))}<small>${br(C.energia(h.altura, h.periodo))} kW/m</small></td></tr>`;
    }).join('');
  const destaque = m ? `<section class="destaque">
      <span class="nota ${classeNota(m.a.nota)}" style="--n:${m.a.nota}">${br(m.a.nota)}</span>
      <div><strong>${C.nomeAltura(m.a.tamanho)} · ${br(m.a.tamanho)} m</strong>
      <span>Melhor às ${m.h.t.slice(11, 13)}h: ${m.a.motivo}</span></div>${boneco(m.a.tamanho)}</section>` : '';
  const [lat, lon] = p.destino;
  tela.innerHTML = `
    ${topo(`<header><a href="#/" class="voltar">‹ Praias</a><h1>${p.nome}</h1></header>${abas()}`)}${avisoAntigo()}${destaque}
    <div class="placa"><p>Bora pra praia?</p><div class="botoes">
      <a class="botao" target="_blank" rel="noopener" href="https://waze.com/ul?ll=${lat},${lon}&navigate=yes">Ir de Waze</a>
      <a class="botao" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}">Ir de Maps</a>
    </div></div>
    ${p.acesso ? `<p class="acesso">${p.acesso}</p>` : ''}
    ${p.onde ? `<section><h2>Onde costuma quebrar</h2><ul class="onde">${p.onde.map((o) => `<li>${o}</li>`).join('')}</ul>
      <small>Os bancos de areia mudam: confira o mar antes de entrar.</small></section>` : ''}
    ${blocoFotos(p)}
    <section class="previsao"><h2>Ondas e vento</h2>
      <div class="alternar" role="group" aria-label="Como ver a previsão">
        <button data-visao="grafico" class="${visao() === 'grafico' ? 'ativo' : ''}">Gráfico</button>
        <button data-visao="tabela" class="${visao() === 'tabela' ? 'ativo' : ''}">Tabela</button>
      </div>
      <div data-mostra="grafico" ${visao() === 'grafico' ? '' : 'hidden'}>
        <h3>Tamanho na praia <button class="ajuda" data-ajuda="tamanho" aria-label="O que é o tamanho na praia">?</button></h3>
        ${G.graficoTamanho(comLuz.map((h) => h))}
        <h3>Vento <button class="ajuda" data-ajuda="vento" aria-label="O que é terral, maral e cruzado">?</button></h3>
        <p class="legenda"><span class="bolinha terral"></span>Terral (T) <span class="bolinha cruzado"></span>Cruzado (C) <span class="bolinha maral"></span>Maral (M)</p>
        ${G.graficoVento(comLuz)}
        <small>Toque numa hora para ver os detalhes. A seta mostra para onde o vento vai.</small>
      </div>
      <div data-mostra="tabela" ${visao() === 'tabela' ? '' : 'hidden'}>
      <p class="legenda"><button class="link" data-ajuda="vento">Terral, maral?</button> <button class="link" data-ajuda="energia">Energia e período?</button></p>
      <div class="rolagem"><table><thead><tr><th></th><th>Nota</th><th>Na praia</th><th>Mar aberto</th><th>Vento</th><th>Energia</th></tr></thead>
      <tbody>${linhas}</tbody></table></div></div>
      <small>Sol: ${sol[data]?.[0]} às ${sol[data]?.[1]}. Período ${horas.some((h) => h.pico) ? 'de pico (ECMWF)' : 'médio'}.</small>
    </section>
    ${blocoMare(data)}
    ${blocoRelato(p)}`;
  ligarPrevisao(comLuz);
  ligarRelato(p);
  mostrarFotos(p);
}

function horasDoDia(p, data) {
  const eventos = MARE[data];
  const vespera = MARE[somaDias(data, -1)] ?? [];
  const seguinte = MARE[somaDias(data, 1)] ?? [];
  const agora = agoraSP().replace(' ', 'T').slice(0, 13);
  const mare = (hhmm) => (eventos ? C.mareEm(eventos, hhmm, vespera, seguinte) : null);
  return previsao.praias[p.id].horas.filter((h) => h.t.startsWith(data)).map((h) => {
    const altura = mare(h.t.slice(11, 16));
    const depois = mare(`${h.t.slice(11, 13)}:30`);
    return {
      ...h,
      ...C.avaliar(h, comAjuste(p), ler()),
      hora: h.t.slice(11, 13),
      agora: h.t.slice(0, 13) === agora,
      mare: altura,
      tendencia: altura == null || depois == null ? '' : depois > altura ? 'enchendo' : 'secando',
    };
  });
}

function ligarPrevisao(comLuz) {
  const secao = document.querySelector('.previsao');
  const detalhar = (h) => G.abrirHora(h, classeNota(h.nota));
  const tocar = (e) => {
    const troca = e.target.closest('[data-visao]');
    if (troca) {
      localStorage.setItem('visao', troca.dataset.visao);
      secao.querySelectorAll('[data-visao]').forEach((b) => b.classList.toggle('ativo', b === troca));
      secao.querySelectorAll('[data-mostra]').forEach((v) => { v.hidden = v.dataset.mostra !== troca.dataset.visao; });
      return;
    }
    const ajuda = e.target.closest('[data-ajuda]');
    if (ajuda) return G.abrirExplicacao(ajuda.dataset.ajuda);
    const coluna = e.target.closest('[data-hora]');
    if (coluna) return detalhar(comLuz[coluna.dataset.hora]);
    const linha = e.target.closest('[data-linha]');
    if (linha) detalhar(horasDaTela[linha.dataset.linha]);
  };
  secao.onclick = tocar;
  secao.onkeydown = (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-hora], [data-linha]')) { e.preventDefault(); tocar(e); }
  };
}

const agoraSP = (atraso = 0) => new Date(Date.now() - atraso).toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' });

// Quem responde acabou de sair da agua: vale a previsao de 1 hora antes.
function previsaoSurfada(p) {
  const antes = agoraSP(36e5).replace(' ', 'T').slice(0, 13);
  return previsao.praias[p.id].horas.findLast((h) => h.t.slice(0, 13) <= antes);
}

function blocoRelato(p) {
  if (!R.RELATOS_URL || !previsaoSurfada(p)) return '';
  if (localStorage.getItem(`votou-${p.id}`) === agoraSP().slice(0, 10)) {
    return '<section class="relato"><p>Resposta registrada. Valeu!</p></section>';
  }
  const h = previsaoSurfada(p);
  const a = C.avaliar(h, comAjuste(p), ler());
  return `<section class="relato">
    <h2>Surfou aqui? A previsão acertou o tamanho?</h2>
    <p class="acesso">Às ${h.t.slice(11, 13)}h o app estimava onda ${C.nomeAltura(a.tamanho).toLowerCase()} (${br(a.tamanho)} m).</p>
    <div class="botoes" id="passo1"><button class="botao" data-voto="sim">Sim</button><button class="botao" data-voto="nao">Não</button></div>
    <div class="botoes" id="passo2" hidden><button class="botao" data-voto="menor">Estava menor</button><button class="botao" data-voto="maior">Estava maior</button></div>
    <small>Enviamos praia, dia, hora, sua resposta e um código aleatório do celular. Sem nome.</small></section>`;
}

function ligarRelato(p) {
  const secao = document.querySelector('.relato');
  secao?.querySelectorAll('[data-voto]').forEach((botao) => {
    botao.onclick = () => {
      const voto = botao.dataset.voto;
      if (voto === 'nao') {
        secao.querySelector('#passo1').hidden = true;
        secao.querySelector('#passo2').hidden = false;
        return;
      }
      const h = previsaoSurfada(p);
      R.guardarRelato({
        praia: p.id,
        dia: h.t.slice(0, 10),
        hora: h.t.slice(11, 16),
        estimativa: C.avaliar(h, comAjuste(p), ler()).tamanho.toFixed(2),
        resposta: voto,
        base: String(p.fator),
      });
      localStorage.setItem(`votou-${p.id}`, agoraSP().slice(0, 10));
      secao.innerHTML = '<p>Resposta registrada. Valeu!</p>';
    };
  });
}

function telaNivel() {
  tela.innerHTML = `${topo('<header><h1>Seu nível de surf</h1></header>')}
    <form id="quiz">${PERGUNTAS.map(([pergunta, opcoes], i) => `<fieldset><legend>${pergunta}</legend>
      ${opcoes.map((o, v) => `<label><input type="radio" name="p${i}" value="${v}" required> ${o}</label>`).join('')}</fieldset>`).join('')}
    <button class="botao">Ver onde surfar</button>
    <small>A resposta fica só no seu celular.</small></form>`;
  document.querySelector('#quiz').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    localStorage.setItem('nivel', C.nivelPorRespostas(PERGUNTAS.map((_, i) => Number(f.get(`p${i}`)))));
    location.hash = '#/';
    desenhar();
  };
}

function telaSobre() {
  tela.innerHTML = `${topo('<header><a href="#/" class="voltar">‹ Praias</a><h1>Sobre</h1></header>')}
    <section><h2>Nosso Pico</h2><p>Versão de teste, sem fins comerciais. A previsão não substitui olhar o mar: avalie correnteza, costões e o seu limite antes de entrar.</p>
    <p>Fontes: <a href="https://open-meteo.com/">Open-Meteo</a> (modelos Météo-France e ECMWF), licença CC BY 4.0; Marinha do Brasil (CHM) para as marés; © colaboradores do OpenStreetMap para os pontos no mapa.</p>
    <p>O tamanho na praia e o vento de cada praia ainda estão sendo validados.</p></section>`;
}

D.iniciar({ tela, topo, horas: (id, data) => (previsao ? horasDoDia(PRAIAS.find((p) => p.id === id), data) : null) });

const rotaConta = () => (Conta.ATIVA && D.ROTAS.find((r) => location.hash === `#/${r}`)) || null;
// telas com respostas em andamento nao podem ser redesenhadas quando a previsao chega
const naoRedesenhar = () => !ler() || location.hash === '#/nivel' || rotaConta() || location.hash === '#/privacidade';

function mostrarBarra() {
  if (!Conta.ATIVA) return;
  let barra = document.querySelector('.barra');
  if (!barra) {
    barra = document.createElement('nav');
    barra.className = 'barra';
    barra.setAttribute('aria-label', 'Partes do app');
    document.body.append(barra);
    document.body.classList.add('com-barra');
  }
  barra.hidden = !ler() || location.hash === '#/nivel';
  barra.innerHTML = D.barra(rotaConta() ?? (location.hash === '#/privacidade' ? 'perfil' : 'praias'));
}

function desenhar() {
  ajustes = R.ajustesSalvos();
  mostrarBarra();
  if (Conta.ATIVA && location.hash === '#/privacidade') return D.telaPrivacidade();
  if (!ler() || location.hash === '#/nivel') return telaNivel();
  if (location.hash === '#/sobre') return telaSobre();
  if (rotaConta()) return D.desenhar(rotaConta());
  if (!previsao) { tela.innerHTML = '<p class="aviso">Lendo o mar…</p>'; return; }
  const praia = location.hash.match(/^#\/praia\/(\w+)/);
  return praia ? telaPraia(praia[1]) : telaRanking();
}

tela.addEventListener('click', (e) => {
  const b = e.target.closest('[data-dia]');
  if (b) { dia = Number(b.dataset.dia); desenhar(); }
});
addEventListener('hashchange', () => { document.querySelector('#popup')?.close(); desenhar(); scrollTo(0, 0); });

async function atualizar() {
  try {
    R.enviarFila();
    const buscaAjustes = R.buscarAjustes(); // a planilha e lenta: a previsao nao espera por ela
    previsao = await carregarPrevisao();
    dia = Math.min(dia, dias().length - 1);
    // nao redesenha o questionario, para nao apagar as respostas
    if (!naoRedesenhar()) desenhar();
    else D.atualizarPrevisao();
    await buscaAjustes;
    // so a lista se atualiza sozinha; a praia aberta pega o ajuste na proxima vez
    const naLista = !naoRedesenhar() && !/^#\/(praia|sobre)/.test(location.hash);
    if (naLista && JSON.stringify(ajustes) !== JSON.stringify(R.ajustesSalvos())) desenhar();
  } catch (erro) {
    console.error(erro);
    if (!naoRedesenhar()) tela.innerHTML = '<p class="aviso">Não consegui buscar a previsão. Verifique a internet e abra de novo.</p>';
  }
}

async function voltarDoGoogle() {
  await Conta.usuario().catch(console.error);
  history.replaceState(null, '', `${location.pathname}#/ondas`);
  desenhar();
}

desenhar();
atualizar();
if (Conta.ATIVA && Conta.voltandoDoGoogle()) voltarDoGoogle();
addEventListener('online', R.enviarFila);
// atualiza se a previsao tiver mais de 1 hora: ao voltar para o app e com ele aberto na tela
function atualizarSeVelha() {
  if (!document.hidden && previsao && Date.now() - Date.parse(previsao.atualizado) > 36e5) atualizar();
}
document.addEventListener('visibilitychange', atualizarSeVelha);
setInterval(atualizarSeVelha, 5 * 60 * 1000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
