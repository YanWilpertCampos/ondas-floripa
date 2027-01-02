// Fotos da queda e do perfil: escolher, reduzir e mostrar.
import { reduzir } from './fotos.js';
import { enderecos } from './conta.js';

// fica fora da tela do app, para nao sumir se ela for redesenhada com a galeria do celular aberta
const seletor = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true });
document.body.append(seletor);
let aoEscolher = null;
seletor.onchange = () => { const arquivo = seletor.files[0]; if (arquivo) aoEscolher?.(arquivo); };

export function escolher(acao) {
  aoEscolher = acao;
  seletor.value = '';
  seletor.click();
}

const emJpeg = (canvas, qualidade) => new Promise((certo, errado) => {
  canvas.toBlob((b) => (b ? certo(b) : errado(new Error('foto nao convertida'))), 'image/jpeg', qualidade);
});

// Regravar a imagem apaga a localizacao guardada no arquivo. O servidor aceita ate 1 MB.
// recortar (opcional): a pessoa escolhe o pedaço que vira miniatura. Devolve null se ela desistir.
export async function preparar(arquivo, recortar) {
  const canvas = await reduzir(arquivo);
  let grande = await emJpeg(canvas, 0.75);
  if (grande.size > 1e6) grande = await emJpeg(canvas, 0.45);
  const mini = recortar ? await recortar(canvas) : await emJpeg(await reduzir(canvas, 360), 0.7);
  return mini && { grande, mini };
}

// ---------- copia no celular ----------
// As miniaturas ficam guardadas no aparelho, para aparecer na hora. Saem quando a foto e apagada ou a pessoa sai da conta.
const GUARDA = 'fotos-guardadas';
const memoria = new Map(); // nome do arquivo -> endereco local
let vez = 0; // muda ao sair da conta: o que ainda estava baixando nao e guardado
const chave = (nome) => new URL(`foto-guardada/${nome}`, document.baseURI).href;
const miniDe = (foto) => `${foto}-mini.jpg`;

function guardarArquivo(nome, blob) {
  if (!memoria.has(nome)) memoria.set(nome, URL.createObjectURL(blob));
  if (nome.endsWith('-mini.jpg')) caches.open(GUARDA).then((c) => c.put(chave(nome), new Response(blob))).catch(console.error);
  return memoria.get(nome);
}

export function guardar(foto, { grande, mini }) {
  guardarArquivo(`${foto}.jpg`, grande);
  guardarArquivo(miniDe(foto), mini);
}

async function doCelular(nome) {
  if (memoria.has(nome)) return memoria.get(nome);
  const agora = vez;
  try {
    const r = await (await caches.open(GUARDA)).match(chave(nome));
    const blob = r && await r.blob();
    if (!blob || agora !== vez) return null;
    if (!memoria.has(nome)) memoria.set(nome, URL.createObjectURL(blob));
    return memoria.get(nome);
  } catch { return null; }
}

// fica so com as fotos que ainda existem na conta
export async function manterSo(fotos) {
  const ficam = new Set(fotos.filter(Boolean).flatMap((f) => [`${f}.jpg`, miniDe(f)]));
  for (const [nome, url] of memoria) if (!ficam.has(nome)) { URL.revokeObjectURL(url); memoria.delete(nome); }
  try {
    const c = await caches.open(GUARDA);
    const chaves = new Set([...ficam].map(chave));
    for (const r of await c.keys()) if (!chaves.has(r.url)) await c.delete(r);
  } catch (erro) { console.error(erro); }
}

export function esquecerTudo() {
  vez += 1;
  for (const url of memoria.values()) URL.revokeObjectURL(url);
  memoria.clear();
  caches.delete(GUARDA).catch(console.error);
}

const baixando = new Map();
// miniaturas: do celular, ou baixa e guarda. Devolve nome -> endereco
async function miniaturas(nomes) {
  const achadas = new Map(await Promise.all(nomes.map(async (n) => [n, await doCelular(n)])));
  const faltam = [...achadas].filter(([n, url]) => !url && !baixando.has(n)).map(([n]) => n);
  if (faltam.length) {
    const agora = vez;
    const pedido = enderecos(faltam);
    for (const n of faltam) {
      baixando.set(n, pedido.then(async (links) => {
        if (!links.get(n)) return null;
        const r = await fetch(links.get(n));
        if (!r.ok || agora !== vez) return null;
        return guardarArquivo(n, await r.blob());
      }).catch((erro) => { console.error(erro); return null; }).finally(() => baixando.delete(n)));
    }
  }
  // cada uma aparece assim que chega
  return new Map([...achadas].map(([n, url]) => [n, url ?? baixando.get(n) ?? doCelular(n)]));
}

// comeca a buscar antes de a tela ficar pronta
export const adiantar = (foto) => { if (foto) miniaturas([miniDe(foto)]).catch(console.error); };

// preenche <img data-foto="..."> (com data-mini: so a miniatura)
export async function mostrarImagens(raiz) {
  const todas = [...raiz.querySelectorAll('img[data-foto]:not([src])')];
  const por = (i, url) => { i.onerror = () => i.classList.add('sem-foto'); if (url) i.src = url; else i.classList.add('sem-foto'); };
  const nome = (i) => ('mini' in i.dataset ? miniDe(i.dataset.foto) : `${i.dataset.foto}.jpg`);
  // o que ja esta na memoria entra na hora, sem piscar
  const imagens = todas.filter((i) => { const url = memoria.get(nome(i)); if (url) por(i, url); return !url; });
  if (!imagens.length) return;
  const minis = imagens.filter((i) => 'mini' in i.dataset);
  const grandes = imagens.filter((i) => !('mini' in i.dataset));
  await Promise.all([
    miniaturas([...new Set(minis.map(nome))]).then((urls) => Promise.all(minis.map(async (i) => por(i, await urls.get(nome(i)))))),
    ...grandes.map(async (i) => {
      // a miniatura segura o lugar ate a grande chegar
      const mini = await doCelular(miniDe(i.dataset.foto));
      if (mini) i.src = mini;
      try {
        const link = (await enderecos([nome(i)])).get(nome(i));
        if (!mini) return por(i, link);
        const grande = new Image();
        grande.onload = () => { i.src = link; };
        if (link) grande.src = link;
      } catch (erro) { console.error(erro); if (!mini) por(i, null); }
    }),
  ]);
}

// Fotos dos outros: endereco curto (5 minutos) e nada guardado no celular.
export async function mostrarDaGalera(raizes) {
  const imagens = raizes.flatMap((r) => [...r.querySelectorAll('img[data-alheia]:not([src])')]);
  if (!imagens.length) return;
  const sem = (i) => { const p = i.closest('[data-iniciais]'); if (p) { p.classList.remove('com-foto'); p.textContent = p.dataset.iniciais; } else i.remove(); };
  try {
    const links = await enderecos(imagens.map((i) => i.dataset.alheia), 300);
    for (const i of imagens) {
      const link = links.get(i.dataset.alheia);
      i.onerror = () => sem(i);
      if (link) i.src = link; else sem(i);
    }
  } catch (erro) { console.error(erro); imagens.forEach(sem); }
}
