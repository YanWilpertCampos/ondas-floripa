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

// Durante o gesto a foto passa um pouco do limite, com resistencia, e volta ao soltar
export function esticar(livre, foto, moldura) {
  const l = limitar(livre, foto, moldura);
  const puxar = (v, limite) => limite + (v - limite) * 0.35;
  return { ...l, x: puxar(livre.x, l.x), y: puxar(livre.y, l.y), escala: l.escala * (livre.escala / l.escala) ** 0.35 };
}

// Posicao nova a partir de como tudo estava quando os dedos encostaram.
// Dedos em relacao ao centro da moldura: { x, y, vao }; vao 0 = um dedo so.
export function seguir(inicio, antes, agora) {
  const escala = inicio.escala * (antes.vao && agora.vao ? agora.vao / antes.vao : 1);
  // o ponto da foto que estava sob os dedos continua sob eles
  return { x: inicio.x + antes.x / inicio.escala - agora.x / escala, y: inicio.y + antes.y / inicio.escala - agora.y / escala, escala };
}

// foto: canvas. Devolve o recorte, ou null se a pessoa desistir.
export function enquadrar(foto) {
  return new Promise((responder, errado) => {
    const d = document.createElement('dialog');
    d.className = 'enquadrar';
    d.innerHTML = `<div class="folha"><div class="folha-topo"><h2>Ajuste a foto</h2><button data-nao aria-label="Fechar">✕</button></div>
      <p class="centro">Arraste a foto com um dedo. Para mudar o tamanho, use dois dedos ou os botões.</p>
      <div class="palco"><div class="moldura"></div></div>
      <div class="zoom"><button data-passo="-1" aria-label="Diminuir a foto">−</button>
        <div class="trilho" role="slider" tabindex="0" aria-label="Tamanho da foto" aria-valuemin="0" aria-valuemax="100"><i></i></div>
        <button data-passo="1" aria-label="Aumentar a foto">+</button></div>
      <div class="botoes"><button class="botao claro" data-nao>Cancelar</button><button class="botao" data-sim>Usar assim</button></div></div>`;
    const palco = d.querySelector('.palco');
    const trilho = d.querySelector('.trilho');
    const m = d.querySelector('.moldura');
    foto.className = 'solta';
    palco.prepend(foto);
    document.body.append(d);
    d.showModal();

    const moldura = () => ({ largura: m.clientWidth, altura: m.clientHeight });
    let v;
    const mostrar = (novo, suave = false) => {
      v = novo;
      foto.classList.toggle('suave', suave);
      // so transform: a foto nao e redesenhada a cada movimento
      foto.style.transform = `translate(${palco.clientWidth / 2 - v.x * v.escala}px, ${palco.clientHeight / 2 - v.y * v.escala}px) scale(${v.escala})`;
      const { escala, menor, maior } = limitar(v, foto, moldura());
      const parte = (Math.log(escala / menor) / Math.log(maior / menor)) * 100;
      trilho.style.setProperty('--parte', parte);
      trilho.setAttribute('aria-valuenow', Math.round(parte));
    };
    const assentar = (novo = v, suave = true) => mostrar(limitar(novo, foto, moldura()), suave);
    // comeca preenchendo a moldura, pelo meio
    const inicial = moldura();
    assentar({ x: foto.width / 2, y: foto.height / 2, escala: Math.max(inicial.largura / foto.width, inicial.altura / foto.height) }, false);

    // ---------- gestos na foto ----------
    let inicio = null; // { v, dedos }
    const resumo = (pontos) => {
      const [a, b = a] = pontos;
      const c = palco.getBoundingClientRect();
      return { x: (a.clientX + b.clientX) / 2 - c.left - c.width / 2, y: (a.clientY + b.clientY) / 2 - c.top - c.height / 2, vao: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) };
    };
    // recomeca a conta sempre que um dedo entra ou sai: nada pula
    const encostar = (pontos) => { inicio = pontos.length ? { v, dedos: resumo(pontos) } : null; if (!inicio) assentar(); };
    const mover = (pontos) => { if (inicio) mostrar(esticar(seguir(inicio.v, inicio.dedos, resumo(pontos)), foto, moldura())); };

    // ---------- barra ----------
    const naBarra = (x) => {
      const c = trilho.getBoundingClientRect();
      const parte = Math.min(1, Math.max(0, (x - c.left - 17) / (c.width - 34)));
      const { menor, maior } = limitar(v, foto, moldura());
      assentar({ ...v, escala: menor * (maior / menor) ** parte }, false);
    };
    const passo = (sentido) => assentar({ ...v, escala: v.escala * 1.2 ** sentido });
    trilho.onkeydown = (e) => {
      const sentido = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
      if (sentido) { e.preventDefault(); passo(sentido); }
    };

    // Dedos: a lista vem pronta do celular a cada evento, entao nenhum dedo fica "preso" se o gesto for interrompido.
    // O segundo dedo vale mesmo fora da foto.
    let alvo = null; // 'foto' ou 'barra'
    const dedos = (e) => [...e.touches].filter((t) => d.contains(t.target) && !t.target.closest?.('button, .trilho')).slice(0, 2);
    const aoTocar = (e) => {
      if (e.type === 'touchstart' && e.touches.length === 1) alvo = trilho.contains(e.target) ? 'barra' : palco.contains(e.target) ? 'foto' : null;
      else if (e.type === 'touchstart' && !alvo && palco.contains(e.target)) alvo = 'foto';
      const noBotao = e.target.closest?.('button');
      if (e.cancelable && !noBotao && (alvo || e.touches.length > 1)) e.preventDefault(); // a pagina nao rola nem aproxima
      if (alvo === 'barra') { if (e.type !== 'touchend' && e.type !== 'touchcancel') naBarra(e.touches[0].clientX); } else if (alvo === 'foto') {
        if (e.type === 'touchmove') mover(dedos(e)); else encostar(dedos(e));
      }
      if (!e.touches.length) alvo = null;
    };
    for (const tipo of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) d.addEventListener(tipo, aoTocar, { passive: false });
    // o iPhone tenta aproximar a pagina inteira com dois dedos
    for (const tipo of ['gesturestart', 'gesturechange']) d.addEventListener(tipo, (e) => e.preventDefault(), { passive: false });

    // mouse, no computador
    const comMouse = (area, comecar, andar, soltar) => {
      area.onpointerdown = (e) => { if (e.pointerType === 'touch' || e.button) return; area.setPointerCapture(e.pointerId); comecar(e); };
      area.onpointermove = (e) => { if (e.pointerType !== 'touch' && e.buttons & 1) andar(e); };
      area.onpointerup = area.onpointercancel = (e) => { if (e.pointerType !== 'touch') soltar(); };
    };
    comMouse(palco, (e) => encostar([e]), (e) => mover([e]), () => encostar([]));
    comMouse(trilho, (e) => naBarra(e.clientX), (e) => naBarra(e.clientX), () => {});
    palco.onwheel = (e) => {
      e.preventDefault();
      const aqui = { ...resumo([e]), vao: 1 };
      assentar(seguir(v, aqui, { ...aqui, vao: Math.exp(-e.deltaY / 500) }), false);
    };

    const aoVirar = () => assentar(v, false); // celular virado de lado
    let usar = false;
    let acabou = false;
    const fechar = () => {
      if (acabou) return;
      acabou = true;
      const janela = moldura(); // medir antes de fechar
      const final = limitar(v, foto, janela);
      removeEventListener('hashchange', fechar);
      removeEventListener('resize', aoVirar);
      if (d.open) d.close();
      d.remove();
      if (usar) recortar(foto, final, janela).then(responder, errado); else responder(null);
    };
    d.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.passo) return passo(Number(b.dataset.passo));
      usar = 'sim' in b.dataset;
      fechar();
    };
    d.oncancel = (e) => { e.preventDefault(); fechar(); }; // tecla Esc
    addEventListener('hashchange', fechar);
    addEventListener('resize', aoVirar);
  });
}
