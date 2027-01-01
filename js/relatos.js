// Envio das respostas "a previsao acertou?" e leitura dos ajustes da planilha.

// Endereco do programa da planilha (termina em /exec). Vazio ate ser criado.
export const RELATOS_URL = 'https://script.google.com/macros/s/AKfycbx1WkgCRClzjSPOqDHCgQ27s6v_TBrhTeNqK4tJv2nMRaIsDmdCwUgRH3K-I-c43b--bg/exec';

const FILA = 'relatos-fila';
const AJUSTES = 'ajustes-v1';

const ler = (chave, padrao) => {
  try { return JSON.parse(localStorage.getItem(chave)) ?? padrao; } catch { return padrao; }
};

// codigo aleatorio, so para contar um voto por celular
export function aparelho() {
  let id = localStorage.getItem('aparelho');
  if (!id) {
    id = Math.random().toString(36).slice(2, 12).padEnd(10, '0');
    localStorage.setItem('aparelho', id);
  }
  return id;
}

let enviando = false;

// Sem sinal, a resposta fica na fila e vai na proxima vez.
export async function enviarFila() {
  if (!RELATOS_URL || enviando) return;
  enviando = true;
  try {
    let fila = ler(FILA, []);
    while (fila.length) {
      await fetch(RELATOS_URL, { method: 'POST', mode: 'no-cors', body: new URLSearchParams(fila[0]) });
      fila = ler(FILA, []).slice(1);
      localStorage.setItem(FILA, JSON.stringify(fila));
    }
  } catch {
    /* sem internet: tenta depois */
  } finally {
    enviando = false;
  }
}

export function guardarRelato(relato) {
  localStorage.setItem(FILA, JSON.stringify([...ler(FILA, []), { ...relato, aparelho: aparelho() }]));
  return enviarFila();
}

export const ajustesSalvos = () => ler(AJUSTES, { ajustes: {}, travas: {} });

export async function buscarAjustes() {
  if (!RELATOS_URL) return;
  try {
    const r = await fetch(RELATOS_URL, { signal: AbortSignal.timeout(10000) });
    const dados = await r.json();
    if (dados.ajustes) localStorage.setItem(AJUSTES, JSON.stringify(dados));
  } catch {
    /* fica com os ultimos ajustes salvos */
  }
}
