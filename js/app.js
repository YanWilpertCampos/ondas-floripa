import { PRAIAS } from './praias.js';
import { carregarPrevisao } from './dados.js';
import { MARE } from '../dados/mare-2027.js';
import * as C from './calculos.js';
import * as R from './relatos.js';
import { blocoFotos, mostrarFotos } from './fotos.js';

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

// praia com o ajuste atual aplicado
const comAjuste = (p) => ({ ...p, fator: C.fatorFinal(p, R.ajustesSalvos()) });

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
      <span class="nota ${classeNota(m.a.nota)}">${br(m.a.nota)}</span>
      <span class="info">
        <strong>${p.nome}</strong>
        <span>${C.nomeTamanho(m.a.tamanho)} (${br(m.a.tamanho)} m) · melhor às ${m.h.t.slice(11, 13)}h</span>
        <small>${m.a.motivo}</small>
      </span>
    </a>`).join('');
  tela.innerHTML = `
    <header><h1>Onde surfar</h1><a href="#/nivel" class="chip">${NIVEIS[ler()]}</a></header>
    ${abas()}${avisoAntigo()}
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
  const data = dias()[dia];
  const m = melhorHora(p, data);
  const { horas, sol } = previsao.praias[p.id];
  const linhas = horas
    .filter((h) => h.t.startsWith(data) && Number(h.t.slice(11, 13)) % 3 === 0)
    .map((h) => {
      const a = C.avaliar(h, comAjuste(p), ler());
      return `<tr><th>${h.t.slice(11, 13)}h</th><td><span class="nota mini ${classeNota(a.nota)}">${br(a.nota)}</span></td>
        <td>${br(a.tamanho)} m</td>
        <td>${br(h.altura)} m<small>${Math.round(h.periodo)} s ${C.cardeal(h.swellDe)}</small></td>
        <td>${Math.round(h.vento)} km/h ${C.cardeal(h.ventoDe)}<small>${a.tipo} · raj. ${Math.round(h.rajada)}</small></td>
        <td>${C.nomeEnergia(C.energia(h.altura, h.periodo))}<small>${br(C.energia(h.altura, h.periodo))} kW/m</small></td></tr>`;
    }).join('');
  const destaque = m ? `<section class="destaque">
      <span class="nota ${classeNota(m.a.nota)}">${br(m.a.nota)}</span>
      <div><strong>${C.nomeTamanho(m.a.tamanho)} · ${br(m.a.tamanho)} m</strong>
      <span>Melhor às ${m.h.t.slice(11, 13)}h: ${m.a.motivo}</span></div></section>` : '';
  const [lat, lon] = p.destino;
  tela.innerHTML = `
    <header><a href="#/" class="voltar">‹ Praias</a><h1>${p.nome}</h1></header>
    ${abas()}${avisoAntigo()}${destaque}
    <div class="botoes">
      <a class="botao" target="_blank" rel="noopener" href="https://waze.com/ul?ll=${lat},${lon}&navigate=yes">Ir de Waze</a>
      <a class="botao" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}">Ir de Maps</a>
    </div>
    ${p.acesso ? `<p class="acesso">${p.acesso}</p>` : ''}
    ${p.onde ? `<section><h2>Onde costuma quebrar</h2><ul class="onde">${p.onde.map((o) => `<li>${o}</li>`).join('')}</ul>
      <small>Os bancos de areia mudam: confira o mar antes de entrar.</small></section>` : ''}
    ${blocoFotos(p)}
    <section><h2>Ondas e vento</h2>
      <div class="rolagem"><table><thead><tr><th></th><th>Nota</th><th>Na praia</th><th>Mar aberto</th><th>Vento</th><th>Energia</th></tr></thead>
      <tbody>${linhas}</tbody></table></div>
      <small>Sol: ${sol[data]?.[0]} às ${sol[data]?.[1]}. Período ${horas.some((h) => h.pico) ? 'de pico (ECMWF)' : 'médio'}.</small>
    </section>
    ${blocoMare(data)}
    ${blocoRelato(p)}`;
  ligarRelato(p);
  mostrarFotos(p);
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
    <p class="acesso">Às ${h.t.slice(11, 13)}h o app estimava ${C.nomeTamanho(a.tamanho)} (${br(a.tamanho)} m).</p>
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
  tela.innerHTML = `<header><h1>Seu nível de surf</h1></header>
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
  tela.innerHTML = `<header><a href="#/" class="voltar">‹ Praias</a><h1>Sobre</h1></header>
    <section><p>Versão de teste, sem fins comerciais. A previsão não substitui olhar o mar: avalie correnteza, costões e o seu limite antes de entrar.</p>
    <p>Fontes: <a href="https://open-meteo.com/">Open-Meteo</a> (modelos Météo-France e ECMWF), licença CC BY 4.0; Marinha do Brasil (CHM) para as marés; © colaboradores do OpenStreetMap para os pontos no mapa.</p>
    <p>O tamanho na praia e o vento de cada praia ainda estão sendo validados.</p></section>`;
}

function desenhar() {
  if (!ler() || location.hash === '#/nivel') return telaNivel();
  if (location.hash === '#/sobre') return telaSobre();
  if (!previsao) { tela.innerHTML = '<p class="aviso">Lendo o mar…</p>'; return; }
  const praia = location.hash.match(/^#\/praia\/(\w+)/);
  return praia ? telaPraia(praia[1]) : telaRanking();
}

tela.addEventListener('click', (e) => {
  const b = e.target.closest('[data-dia]');
  if (b) { dia = Number(b.dataset.dia); desenhar(); }
});
addEventListener('hashchange', () => { desenhar(); scrollTo(0, 0); });

async function atualizar() {
  try {
    R.enviarFila();
    [previsao] = await Promise.all([carregarPrevisao(), R.buscarAjustes()]);
    dia = Math.min(dia, dias().length - 1);
    // nao redesenha o questionario, para nao apagar as respostas
    if (ler() && location.hash !== '#/nivel') desenhar();
  } catch (erro) {
    console.error(erro);
    tela.innerHTML = '<p class="aviso">Não consegui buscar a previsão. Verifique a internet e abra de novo.</p>';
  }
}

desenhar();
atualizar();
addEventListener('online', R.enviarFila);
// atualiza se a previsao tiver mais de 1 hora: ao voltar para o app e com ele aberto na tela
function atualizarSeVelha() {
  if (!document.hidden && previsao && Date.now() - Date.parse(previsao.atualizado) > 36e5) atualizar();
}
document.addEventListener('visibilitychange', atualizarSeVelha);
setInterval(atualizarSeVelha, 5 * 60 * 1000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
