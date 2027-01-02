// Visao em grafico (hora a hora) e pop-ups.
import * as C from './calculos.js';

const br = (n, casas = 1) => n.toFixed(casas).replace('.', ',');
const L = 360;          // largura do desenho
const ESQ = 50;         // espaco dos rotulos
const TOPO = 16;
const ALT = 130;        // altura da area das barras
const BASE = TOPO + ALT;

// barra com o topo arredondado, apoiada na linha de base
function barra(x, largura, altura, classe) {
  const h = Math.max(2, altura);
  const r = Math.min(4, h, largura / 2);
  return `<path class="${classe}" d="M${x},${BASE}v${-(h - r)}q0,${-r} ${r},${-r}h${largura - 2 * r}q${r},0 ${r},${r}v${h - r}z"/>`;
}

function base(horas, linhas, marcas, descricao, abaixo) {
  const passo = (L - ESQ) / horas.length;
  const grade = linhas.map(([y, rotulo]) => `<line x1="${ESQ}" x2="${L}" y1="${y}" y2="${y}"/><text x="${ESQ - 4}" y="${y + 3}" text-anchor="end">${rotulo}</text>`).join('');
  const colunas = horas.map((h, i) => {
    const x = ESQ + i * passo;
    return `<g class="coluna${h.agora ? ' agora' : ''}" data-hora="${i}" tabindex="0" role="button" aria-label="${descricao(h)}">
      <rect class="toque" x="${x}" y="0" width="${passo}" height="${BASE + 34}"/>
      ${marcas(h, x + 1, passo - 2)}
      ${i % 3 === 0 ? `<text x="${x + passo / 2}" y="${BASE + 12}" text-anchor="middle">${h.hora}h</text>` : ''}
      ${abaixo ? abaixo(h, x + passo / 2) : ''}
    </g>`;
  }).join('');
  return `<svg class="grafico" viewBox="0 0 ${L} ${BASE + (abaixo ? 34 : 16)}">${grade}<line class="eixo-x" x1="${ESQ}" x2="${L}" y1="${BASE}" y2="${BASE}"/>${colunas}</svg>`;
}

export function graficoTamanho(horas) {
  const topo = Math.max(1.4, Math.max(...horas.map((h) => h.tamanho)) * 1.15);
  const y = (m) => BASE - (m / topo) * ALT;
  const linhas = [[0.4, 'joelho'], [0.8, 'cintura'], [1.2, 'peito'], [1.6, 'cabeça'], [2.4, '2,4 m']]
    .filter(([m]) => m <= topo).map(([m, nome]) => [y(m), nome]);
  const maior = horas.reduce((a, h, i) => (h.tamanho > horas[a].tamanho ? i : a), 0);
  return base(horas, linhas,
    (h, x, w) => barra(x, w, (h.tamanho / topo) * ALT, 'onda')
      + (h === horas[maior] ? `<text class="valor" x="${x + w / 2}" y="${y(h.tamanho) - 4}" text-anchor="middle">${br(h.tamanho)} m</text>` : ''),
    (h) => `${h.hora} horas, ${C.nomeTamanho(h.tamanho)}, ${br(h.tamanho)} metros`);
}

export function graficoVento(horas) {
  const topo = Math.max(30, Math.ceil(Math.max(...horas.map((h) => h.vento)) / 10) * 10);
  const y = (v) => BASE - (v / topo) * ALT;
  const linhas = [];
  for (let v = 10; v <= topo; v += 10) linhas.push([y(v), `${v} km/h`]);
  return base(horas, linhas,
    (h, x, w) => barra(x, w, (h.vento / topo) * ALT, h.tipo),
    (h) => `${h.hora} horas, vento ${h.tipo}, ${Math.round(h.vento)} quilômetros por hora, de ${C.cardeal(h.ventoDe)}`,
    // seta apontando para onde o vento vai, e a inicial do tipo (para nao depender so da cor)
    (h, cx) => `<path class="seta" transform="translate(${cx} ${BASE + 20}) rotate(${h.ventoDe + 180})" d="M0,-5L3.5,4L0,2L-3.5,4z"/>
      <text x="${cx}" y="${BASE + 33}" text-anchor="middle">${h.tipo[0].toUpperCase()}</text>`);
}

const EXPLICACOES = {
  vento: ['Terral, maral e cruzado', `<p><span class="bolinha terral"></span><b>Terral</b>: sopra da terra para o mar. Deixa a onda lisa e em pé.</p>
    <p><span class="bolinha cruzado"></span><b>Cruzado</b>: sopra de lado. Mexe um pouco a onda.</p>
    <p><span class="bolinha maral"></span><b>Maral</b>: sopra do mar para a terra. Deixa o mar bagunçado.</p>
    <p>Vento fraco (menos de 8 km/h) quase não atrapalha.</p>`],
  tamanho: ['Tamanho na praia', `<p>É a nossa estimativa da onda quebrando, comparada ao corpo de quem está de pé na prancha: joelho, cintura, peito, cabeça.</p>
    <p>É diferente da ondulação em mar aberto e ainda está sendo calibrada com os relatos.</p>`],
  energia: ['Energia e período', `<p><b>Período</b> é o tempo entre uma onda e outra. Quanto maior, mais força.</p>
    <p><b>Energia</b> junta altura e período: fraca, média ou forte.</p>`],
};

export function abrirPopup(titulo, corpo) {
  let d = document.querySelector('#popup');
  if (!d) {
    d = document.createElement('dialog');
    d.id = 'popup';
    d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-fechar]')) d.close(); });
    document.body.append(d);
  }
  d.innerHTML = `<div class="folha"><div class="folha-topo"><h2>${titulo}</h2><button data-fechar aria-label="Fechar">✕</button></div>${corpo}</div>`;
  d.showModal();
}

// pergunta de Sim ou Não por cima da tela; fechar de outro jeito devolve null
export function perguntar(texto, nota = '') {
  return new Promise((responder) => {
    const d = document.createElement('dialog');
    d.className = 'pergunta';
    d.setAttribute('aria-label', texto);
    d.innerHTML = '<p></p><small hidden></small><div class="botoes"><button class="botao claro" data-nao autofocus>Não</button><button class="botao" data-sim>Sim</button></div>';
    d.querySelector('p').textContent = texto;
    if (nota) Object.assign(d.querySelector('small'), { textContent: nota, hidden: false });
    let resposta = null;
    // nao espera o evento close, que o navegador pode atrasar
    const fechar = () => { if (d.open) d.close(); removeEventListener('hashchange', fechar); d.remove(); responder(resposta); };
    d.onclick = (e) => { const b = e.target.closest('button'); if (b) resposta = 'sim' in b.dataset; if (e.target === d || b) fechar(); };
    d.onclose = fechar; // tecla Esc
    addEventListener('hashchange', fechar);
    document.body.append(d);
    d.showModal();
  });
}

export const abrirExplicacao = (qual) => abrirPopup(...EXPLICACOES[qual]);

export function abrirHora(h, classeNota) {
  abrirPopup(`${h.hora}h`, `
    <div class="popup-destaque"><span class="nota ${classeNota}" style="--n:${h.nota}">${br(h.nota)}</span>
      <div><strong>${C.nomeAltura(h.tamanho)} · ${br(h.tamanho)} m</strong><span>${h.motivo}</span></div></div>
    <dl class="detalhes">
      <div><dt>Vento</dt><dd><span class="bolinha ${h.tipo}"></span>${h.tipo}, ${Math.round(h.vento)} km/h de ${C.cardeal(h.ventoDe)}<small>rajadas de ${Math.round(h.rajada)} km/h</small></dd></div>
      <div><dt>Mar aberto</dt><dd>${br(h.altura)} m de ${C.cardeal(h.swellDe)}<small>período de ${Math.round(h.periodo)} s</small></dd></div>
      <div><dt>Energia</dt><dd>${C.nomeEnergia(C.energia(h.altura, h.periodo))}<small>${br(C.energia(h.altura, h.periodo))} kW/m</small></dd></div>
      ${h.mare == null ? '' : `<div><dt>Maré</dt><dd>${br(h.mare, 2)} m<small>${h.tendencia}</small></dd></div>`}
    </dl>`);
}
