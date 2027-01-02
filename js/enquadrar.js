// Tela para a pessoa escolher o pedaço da foto que aparece no perfil.
const SAIDA = { largura: 504, altura: 480 }; // mesma proporcao da moldura na tela
const FUNDO = '#8fd3e3';

// Conta pura: mantem a foto dentro da moldura. x e y sao o ponto da foto que fica no centro.
export function limitar({ x, y, escala }, foto, moldura) {
  const menor = Math.min(moldura.largura / foto.width, moldura.altura / foto.height); // a foto inteira cabe
  const maior = Math.max(moldura.largura / foto.width, moldura.altura / foto.height) * 5;
  const e = Math.min(maior, Math.max(menor, escala));
  const eixo = (v, tamanho, janela) => {
    const meia = janela / e / 2;
    return meia * 2 >= tamanho ? tamanho / 2 : Math.min(tamanho - meia, Math.max(meia, v));
  };
  return { x: eixo(x, foto.width, moldura.largura), y: eixo(y, foto.height, moldura.altura), escala: e, menor, maior };
}

function recortar(foto, { x, y, escala }, moldura) {
  const c = Object.assign(document.createElement('canvas'), { width: SAIDA.largura, height: SAIDA.altura });
  const k = SAIDA.largura / moldura.largura;
  const g = c.getContext('2d');
  g.fillStyle = FUNDO;
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high';
  g.drawImage(foto, (moldura.largura / 2 - x * escala) * k, (moldura.altura / 2 - y * escala) * k, foto.width * escala * k, foto.height * escala * k);
  return new Promise((certo, errado) => { c.toBlob((b) => (b ? certo(b) : errado(new Error('recorte falhou'))), 'image/jpeg', 0.82); });
}

// foto: canvas. Devolve o recorte, ou null se a pessoa desistir.
export function enquadrar(foto) {
  return new Promise((responder, errado) => {
    const d = document.createElement('dialog');
    d.className = 'enquadrar';
    d.innerHTML = `<div class="folha"><div class="folha-topo"><h2>Ajuste a foto</h2><button data-nao aria-label="Fechar">✕</button></div>
      <p class="centro">Arraste para posicionar. Use dois dedos ou a barra para aproximar.</p>
      <div class="palco"><div class="moldura"></div></div>
      <label class="zoom"><span aria-hidden="true">−</span><input type="range" min="0" max="100" step="0.5" aria-label="Aproximar a foto"><span aria-hidden="true">+</span></label>
      <div class="botoes"><button class="botao claro" data-nao>Cancelar</button><button class="botao" data-sim>Usar assim</button></div></div>`;
    const palco = d.querySelector('.palco');
    const barra = d.querySelector('input');
    foto.className = 'solta';
    palco.prepend(foto);
    document.body.append(d);
    d.showModal();

    const m = d.querySelector('.moldura');
    const moldura = { largura: m.clientWidth, altura: m.clientHeight };
    let v;
    const mostrar = (novo) => {
      v = limitar(novo, foto, moldura);
      foto.style.width = `${foto.width * v.escala}px`;
      foto.style.height = `${foto.height * v.escala}px`;
      foto.style.transform = `translate(${palco.clientWidth / 2 - v.x * v.escala}px, ${palco.clientHeight / 2 - v.y * v.escala}px)`;
      barra.value = (Math.log(v.escala / v.menor) / Math.log(v.maior / v.menor)) * 100;
    };
    // comeca preenchendo a moldura, pelo meio
    mostrar({ x: foto.width / 2, y: foto.height / 2, escala: Math.max(moldura.largura / foto.width, moldura.altura / foto.height) });
    barra.oninput = () => mostrar({ ...v, escala: v.menor * (v.maior / v.menor) ** (barra.value / 100) });

    const dedos = new Map();
    const resumo = () => {
      const [a, b = a] = [...dedos.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, vao: Math.hypot(a.x - b.x, a.y - b.y) };
    };
    palco.onpointerdown = (e) => {
      if (dedos.size === 2) return;
      palco.setPointerCapture(e.pointerId);
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    };
    palco.onpointermove = (e) => {
      if (!dedos.has(e.pointerId)) return;
      const antes = resumo();
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const agora = resumo();
      const r = palco.getBoundingClientRect();
      const escala = Math.min(v.maior, Math.max(v.menor, v.escala * (antes.vao && agora.vao ? agora.vao / antes.vao : 1)));
      // o ponto da foto que estava sob os dedos continua sob eles
      const px = v.x + (antes.x - r.left - r.width / 2) / v.escala;
      const py = v.y + (antes.y - r.top - r.height / 2) / v.escala;
      mostrar({ x: px - (agora.x - r.left - r.width / 2) / escala, y: py - (agora.y - r.top - r.height / 2) / escala, escala });
    };
    palco.onpointerup = palco.onpointercancel = (e) => dedos.delete(e.pointerId);
    palco.onwheel = (e) => { e.preventDefault(); mostrar({ ...v, escala: v.escala * Math.exp(-e.deltaY / 500) }); };

    let usar = false;
    const fechar = () => d.close();
    d.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      usar = 'sim' in b.dataset;
      d.close();
    };
    d.onclose = () => {
      removeEventListener('hashchange', fechar);
      d.remove();
      if (usar) recortar(foto, v, moldura).then(responder, errado); else responder(null);
    };
    addEventListener('hashchange', fechar);
  });
}