// Junta arquivos num .zip simples, sem compactar (foto ja vem compactada).
const TABELA = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = TABELA[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// numeros em ordem de bytes do zip: [valor, tamanho]
function campos(lista) {
  const saida = new DataView(new ArrayBuffer(lista.reduce((s, [, t]) => s + t, 0)));
  let p = 0;
  for (const [v, t] of lista) { if (t === 2) saida.setUint16(p, v, true); else saida.setUint32(p, v, true); p += t; }
  return new Uint8Array(saida.buffer);
}

// arquivos: [{ nome, bytes }]
export function criarZip(arquivos) {
  const partes = [];
  const indice = [];
  let posicao = 0;
  let tamanhoIndice = 0;
  for (const { nome, bytes } of arquivos) {
    const n = new TextEncoder().encode(nome);
    // versao 20, nomes em UTF-8, sem compactar, data fixa de 01/01/2027
    const comum = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x5e21, 2], [crc32(bytes), 4], [bytes.length, 4], [bytes.length, 4], [n.length, 2], [0, 2]];
    const cabeca = campos([[0x04034b50, 4], ...comum]);
    partes.push(cabeca, n, bytes);
    const entrada = campos([[0x02014b50, 4], [20, 2], ...comum, [0, 2], [0, 2], [0, 2], [0, 4], [posicao, 4]]);
    indice.push(entrada, n);
    posicao += cabeca.length + n.length + bytes.length;
    tamanhoIndice += entrada.length + n.length;
  }
  const fim = campos([[0x06054b50, 4], [0, 2], [0, 2], [arquivos.length, 2], [arquivos.length, 2], [tamanhoIndice, 4], [posicao, 4], [0, 2]]);
  return new Blob([...partes, ...indice, fim], { type: 'application/zip' });
}
