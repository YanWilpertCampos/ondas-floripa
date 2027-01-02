// "Fotos de hoje": a pessoa fotografa o mar e os outros veem com o horario.
import { RELATOS_URL, aparelho } from './relatos.js';
import { temRosto } from './rosto.js';

const guardadas = new Map(); // praia -> { quando, fotos }

// O seletor fica fora da tela do app, para nao sumir se ela for redesenhada
// enquanto a camera esta aberta.
const seletor = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true });
seletor.setAttribute('capture', 'environment');
document.body.appendChild(seletor);

let praiaAtual = null;
let situacao = '';

const secaoDe = (id) => document.querySelector(`.fotos[data-praia="${id}"]`);

export const blocoFotos = (p) => (RELATOS_URL ? `<section class="fotos" data-praia="${p.id}"></section>` : '');

function desenhar(id) {
  const secao = secaoDe(id);
  if (!secao) return;
  const dados = guardadas.get(id);
  const lista = !dados
    ? '<p class="acesso">Carregando…</p>'
    : dados.fotos.length === 0
      ? '<p class="acesso">Ninguém mandou foto hoje.</p>'
      : dados.fotos.map((f) => `<figure>
          <img src="data:image/jpeg;base64,${f.imagem}" alt="Mar enviado às ${f.hora}">
          <figcaption>Enviada às ${f.hora} <button class="denunciar" data-id="${f.id}">Denunciar</button></figcaption></figure>`).join('');
  secao.innerHTML = `<h2>Fotos de hoje</h2>${lista}
    <button class="botao" data-foto>Tirar foto do mar</button>
    <p class="acesso">${praiaAtual === id ? situacao : ''}</p>
    <small>Fotografe o mar, sem pessoas por perto. Foto com rosto é bloqueada. Ela aparece para todos até o fim do dia.</small>`;
  secao.querySelector('[data-foto]').onclick = () => {
    praiaAtual = id;
    seletor.value = '';
    seletor.click();
  };
  secao.querySelectorAll('.denunciar').forEach((b) => { b.onclick = () => denunciar(id, b.dataset.id); });
}

export async function mostrarFotos(p) {
  if (!RELATOS_URL) return;
  desenhar(p.id);
  const dados = guardadas.get(p.id);
  if (dados && Date.now() - dados.quando < 120000) return;
  try {
    const r = await fetch(`${RELATOS_URL}?acao=fotos&praia=${p.id}`, { signal: AbortSignal.timeout(20000) });
    const { fotos } = await r.json();
    if (!Array.isArray(fotos)) throw new Error('resposta sem fotos');
    // o conteudo vem de outras pessoas: so passa o que tiver o formato esperado
    const validas = fotos.filter((f) => /^[A-Za-z0-9+/=]+$/.test(f.imagem) && /^\d{2}:\d{2}$/.test(f.hora) && /^[a-z0-9-]+$/i.test(f.id));
    guardadas.set(p.id, { quando: Date.now(), fotos: validas });
    desenhar(p.id);
  } catch {
    const secao = secaoDe(p.id);
    if (secao && !dados) secao.querySelector('.acesso').textContent = 'Não consegui carregar as fotos.';
  }
}

// reduz a foto; regravar a imagem tambem apaga a localizacao guardada no arquivo
export async function reduzir(arquivo, maior = 1280) {
  const imagem = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  const escala = Math.min(1, maior / Math.max(imagem.width, imagem.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(imagem.width * escala);
  canvas.height = Math.round(imagem.height * escala);
  canvas.getContext('2d').drawImage(imagem, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function avisar(id, texto) {
  situacao = texto;
  desenhar(id);
}

seletor.onchange = async () => {
  const id = praiaAtual;
  const arquivo = seletor.files[0];
  if (!arquivo || !id) return;
  try {
    avisar(id, 'Verificando a foto…');
    const canvas = await reduzir(arquivo);
    if (await temRosto(canvas)) {
      avisar(id, 'Foto bloqueada: parece ter um rosto. Tire outra, só do mar.');
      return;
    }
    avisar(id, 'Enviando…');
    const imagem = canvas.toDataURL('image/jpeg', 0.7).split(',')[1];
    await fetch(RELATOS_URL, { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ acao: 'foto', praia: id, aparelho: aparelho(), imagem }) });
    guardadas.delete(id);
    avisar(id, 'Foto enviada.');
    await mostrarFotos({ id });
  } catch (erro) {
    console.error(erro);
    avisar(id, 'Não consegui verificar ou enviar a foto. Confira a internet e tente de novo.');
  }
};

async function denunciar(praia, id) {
  if (!confirm('Esconder esta foto para todos?')) return;
  try {
    await fetch(RELATOS_URL, { method: 'POST', mode: 'no-cors', body: new URLSearchParams({ acao: 'denunciar', id }) });
    const dados = guardadas.get(praia);
    if (dados) dados.fotos = dados.fotos.filter((f) => f.id !== id);
    desenhar(praia);
  } catch {
    alert('Sem conexão. Tente de novo.');
  }
}
