// Contas do diario, sem tela e sem rede (testadas em testes.html).
export const COMO = { ruim: 'Ruim', ok: 'Ok', bom: 'Bom', epico: 'Épico' };
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

export const seguro = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// '2027-01-02 07:30' no horario de Floripa
export const localDe = (quando) => new Date(quando).toLocaleString('sv-SE', { timeZone: 'America/Sao_Paulo' }).slice(0, 16);
export const instante = (dia, hora) => new Date(`${dia}T${hora}:00-03:00`);

export function duracao(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (!h) return `${m}min`;
  return m ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
}

export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// periodo: 'mes', 'ano', 'tudo' ou um mes escolhido ('2026-12'); hoje: '2027-01-02'
export function doPeriodo(lista, periodo, hoje) {
  const inicio = { mes: hoje.slice(0, 7), ano: hoje.slice(0, 4), tudo: '' }[periodo] ?? periodo;
  return lista.filter((q) => localDe(q.inicio).startsWith(inicio));
}

export function resumo(lista) {
  const picos = {};
  for (const q of lista) picos[q.praia] = (picos[q.praia] ?? 0) + 1;
  return {
    quedas: lista.length,
    minutos: lista.reduce((s, q) => s + q.minutos, 0),
    ondas: lista.reduce((s, q) => s + (q.ondas ?? 0), 0),
    picos: Object.entries(picos).sort((a, b) => b[1] - a[1]),
  };
}

// os doze meses do ano, com as quedas e os minutos de cada um
export const porMes = (lista, ano) => Array.from({ length: 12 }, (_, i) => {
  const id = `${ano}-${String(i + 1).padStart(2, '0')}`;
  const r = resumo(lista.filter((q) => localDe(q.inicio).startsWith(id)));
  return { id, quedas: r.quedas, minutos: r.minutos };
});

// mes com mais quedas; no empate, o de mais tempo na agua
export const melhorMes = (meses) => meses.filter((m) => m.quedas).sort((a, b) => b.quedas - a.quedas || b.minutos - a.minutos)[0] ?? null;

// os tres ultimos meses, do mais antigo ao atual: ['2026-11', '2026-12', '2027-01']
export function ultimosMeses(hoje, quantos = 3) {
  const total = Number(hoje.slice(0, 4)) * 12 + Number(hoje.slice(5, 7)) - 1;
  return Array.from({ length: quantos }, (_, i) => {
    const m = total - quantos + 1 + i;
    return `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}`;
  });
}

// dias do mes, com os vazios antes do dia 1 (semana comeca no domingo)
export function calendario(mes) {
  const [a, m] = mes.split('-').map(Number);
  const vazios = new Date(Date.UTC(a, m - 1, 1)).getUTCDay();
  const dias = new Date(Date.UTC(a, m, 0)).getUTCDate();
  return [...Array(vazios).fill(null), ...Array.from({ length: dias }, (_, i) => i + 1)];
}

// ---------- recordes e sequencia ----------
const DIA = 864e5;
const somarDias = (dia, n) => new Date(Date.parse(dia) + n * DIA).toISOString().slice(0, 10);
// a semana vai de domingo a sabado e e chamada pelo seu domingo
export const semanaDe = (dia) => somarDias(dia, -new Date(Date.parse(dia)).getUTCDay());

// atual: semanas seguidas ate agora. A semana em andamento so quebra a sequencia depois que termina.
export function sequencia(lista, hoje) {
  const semanas = [...new Set(lista.map((q) => semanaDe(localDe(q.inicio).slice(0, 10))))].sort();
  let maior = null;
  let corrente = null;
  for (const s of semanas) {
    corrente = corrente && somarDias(corrente.ultima, 7) === s ? { ...corrente, ultima: s, semanas: corrente.semanas + 1 } : { de: s, ultima: s, semanas: 1 };
    if (!maior || corrente.semanas > maior.semanas) maior = corrente; // no empate, vale a primeira
  }
  const esta = semanaDe(hoje);
  const viva = corrente && corrente.ultima >= somarDias(esta, -7);
  const surfadas = new Set(semanas);
  return {
    atual: viva ? corrente.semanas : 0,
    maior: maior && { semanas: maior.semanas, de: maior.de, ate: somarDias(maior.ultima, 6) },
    ultimas: Array.from({ length: 8 }, (_, i) => { const s = somarDias(esta, (i - 7) * 7); return { dia: s, surfou: surfadas.has(s) }; }),
  };
}

// Recordes de sempre. Empate nao bate recorde: vale quem chegou primeiro.
export function recordes(lista, hoje) {
  const emOrdem = [...lista].sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio));
  const achados = [];
  const melhorQueda = (id, medir) => {
    let melhor = null;
    for (const q of emOrdem) { const valor = medir(q); if (valor > (melhor?.valor ?? 0)) melhor = { id, valor, queda: q }; }
    if (melhor) achados.push(melhor);
  };
  melhorQueda('longa', (q) => q.minutos);
  melhorQueda('ondas', (q) => q.ondas ?? 0);
  // em decimos de metro, como aparece na tela
  melhorQueda('mar', (q) => (typeof q.previsao?.tamanho === 'number' ? Math.round(q.previsao.tamanho * 10) / 10 : 0));
  const meses = new Map();
  for (const q of emOrdem) { const m = localDe(q.inicio).slice(0, 7); meses.set(m, [...(meses.get(m) ?? []), q]); }
  const melhorMesPor = (id, medir, minimo) => {
    let melhor = null;
    for (const [mes, quedas] of meses) { const valor = medir(quedas); if (valor >= minimo && valor > (melhor?.valor ?? 0)) melhor = { id, valor, mes }; }
    if (melhor) achados.push(melhor);
  };
  melhorMesPor('mes', (quedas) => quedas.length, 1);
  const { maior } = sequencia(lista, hoje);
  if (maior?.semanas > 1) achados.push({ id: 'sequencia', valor: maior.semanas, de: maior.de, ate: maior.ate });
  melhorMesPor('picos', (quedas) => new Set(quedas.map((q) => q.praia)).size, 2);
  return achados;
}

// Recordes batidos por uma queda: [{ novo, antes }]. Sem recorde anterior nao ha o que comemorar.
// Mes, picos e sequencia so avisam quando passam o dono anterior, e nao a cada queda a mais.
export function recordesBatidos(lista, id, hoje) {
  if (!lista.some((q) => q.id === id)) return [];
  const anteriores = recordes(lista.filter((q) => q.id !== id), hoje);
  return recordes(lista, hoje).flatMap((novo) => {
    const antes = anteriores.find((a) => a.id === novo.id);
    if (!antes || novo.valor <= antes.valor) return [];
    if (novo.queda) return novo.queda.id === id ? [{ novo, antes }] : [];
    if (novo.mes) return novo.mes !== antes.mes ? [{ novo, antes }] : [];
    return antes.de < novo.de || antes.de > novo.ate ? [{ novo, antes }] : [];
  });
}
