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
