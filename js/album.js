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
export async function preparar(arquivo) {
  const canvas = await reduzir(arquivo);
  let grande = await emJpeg(canvas, 0.75);
  if (grande.size > 1e6) grande = await emJpeg(canvas, 0.45);
  return { grande, mini: await emJpeg(await reduzir(arquivo, 360), 0.7) };
}

// troca <img data-foto="..."> pelo endereco temporario de cada foto
export async function mostrarImagens(raiz) {
  const imagens = [...raiz.querySelectorAll('img[data-foto]:not([src])')];
  if (!imagens.length) return;
  const nome = (i) => `${i.dataset.foto}${'mini' in i.dataset ? '-mini' : ''}.jpg`;
  try {
    const links = await enderecos(imagens.map(nome));
    for (const i of imagens) {
      const link = links.get(nome(i));
      i.onerror = () => i.classList.add('sem-foto');
      if (link) i.src = link; else i.classList.add('sem-foto');
    }
  } catch (erro) {
    console.error(erro);
    imagens.forEach((i) => i.classList.add('sem-foto'));
  }
}
