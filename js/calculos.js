// Regras do app, sem tela e sem rede (testadas em testes.html).
const PONTOS = ['N', 'NNE', 'NE', 'ENE', 'L', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];

export const cardeal = (g) => PONTOS[Math.round(((g % 360) + 360) % 360 / 22.5) % 16];
export const grausDe = (nome) => PONTOS.indexOf(nome) * 22.5;
export const diferenca = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

// ventoDe = de onde o vento vem; face = para onde a praia olha.
export function tipoVento(ventoDe, face) {
  const d = diferenca(ventoDe, face);
  if (d >= 135) return 'terral';
  if (d <= 45) return 'maral';
  return 'cruzado';
}

// Energia em aguas profundas, kW por metro de crista.
export const energia = (altura, periodo) => 0.49 * altura * altura * periodo;

// Faixas provisorias, a calibrar com os relatos (30/12: 1,1 kW/m foi "pouca energia").
export const nomeEnergia = (kw) => (kw < 3 ? 'fraca' : kw < 10 ? 'média' : 'forte');

// Estimativa NAO calibrada do tamanho na praia:
// 1) reduz a altura de mar aberto conforme o angulo do swell com a praia;
// 2) aplica a formula de arrebentacao de Komar e Gaughan (periodo longo quebra maior);
// 3) multiplica pelo fator da praia, ajustado com os relatos.
export function tamanhoNaPraia(altura, swellDe, periodo, praia) {
  const d = diferenca(swellDe, praia.face);
  let exposicao = 1;
  if (d > 45) exposicao = d >= 120 ? 0.3 : 1 - (0.7 * (d - 45)) / 75;
  const h = altura * exposicao;
  return 0.39 * 9.81 ** 0.2 * (periodo * h * h) ** 0.4 * praia.fator;
}

export function nomeTamanho(m) {
  if (m < 0.2) return 'flat';
  if (m < 0.6) return 'joelho';
  if (m < 1.0) return 'cintura';
  if (m < 1.4) return 'peito';
  if (m < 1.8) return 'cabeça';
  return 'acima da cabeça';
}

// o tamanho em frase, comparado ao corpo
export function nomeAltura(m) {
  const nome = nomeTamanho(m);
  if (nome === 'flat') return 'Mar flat';
  if (nome.startsWith('acima')) return 'Acima da cabeça';
  return `Na altura ${nome === 'cintura' || nome === 'cabeça' ? 'da' : 'do'} ${nome}`;
}

export const FAIXAS = { iniciante: [0.4, 1.0], intermediario: [0.7, 1.8], avancado: [1.1, 3.0] };

export function swellEncaixa(swellDe, praia) {
  return praia.swell.some((n) => diferenca(swellDe, grausDe(n)) <= 30);
}

// Nota de 0 a 10: tamanho (4), vento (3), periodo (1,5), direcao do swell (1,5).
export function avaliar({ altura, swellDe, periodo, vento, ventoDe }, praia, nivel) {
  const tamanho = tamanhoNaPraia(altura, swellDe, periodo, praia);
  const tipo = tipoVento(ventoDe, praia.face);
  const [min, max] = FAIXAS[nivel];

  let pTamanho = 4;
  if (tamanho < min) pTamanho = 4 * Math.max(0, tamanho / min) ** 2;
  if (tamanho > max) pTamanho = Math.max(0, 4 - (tamanho - max) * (nivel === 'iniciante' ? 8 : 4));

  let pVento;
  if (vento < 8) pVento = 3;
  else if (tipo === 'terral') pVento = vento <= 25 ? 3 : 2;
  else if (tipo === 'cruzado') pVento = vento <= 15 ? 2 : vento <= 25 ? 1 : 0.3;
  else pVento = vento <= 12 ? 1.2 : vento <= 20 ? 0.5 : 0;

  const pPeriodo = 1.5 * Math.min(1, Math.max(0, (periodo - 6) / 6));
  const encaixa = swellEncaixa(swellDe, praia);
  const pSwell = praia.swell.length === 0 ? 0.75 : encaixa ? 1.5 : 0.4;

  let nota = pTamanho + pVento + pPeriodo + pSwell;
  if (tamanho < 0.25) nota = Math.min(nota, 1);
  if (nivel === 'iniciante' && tamanho > 1.6) nota = Math.min(nota, 2);

  const motivos = [];
  motivos.push(tamanho < min ? 'mar pequeno para o seu nível' : tamanho > max ? 'mar grande para o seu nível' : 'tamanho bom para o seu nível');
  motivos.push(vento < 8 ? 'vento fraco' : `vento ${tipo}`);
  if (encaixa) motivos.push(`swell de ${cardeal(swellDe)} encaixa`);
  return { nota: Math.round(nota * 10) / 10, tamanho, tipo, motivo: motivos.join(', ') };
}

// Seus relatos definem praia.fator (e marcam praia.calibrado). Os votos do botao
// corrigem em torno dele: no maximo 15% se a praia ja foi calibrada, senao -40% a +50%.
export function fatorFinal(praia, { ajustes = {}, travas = {} } = {}) {
  const voto = travas[praia.id] ?? ajustes[`${praia.id}|${praia.fator}`] ?? 1;
  const [min, max] = praia.calibrado ? [0.85, 1.15] : [0.6, 1.5];
  return praia.fator * Math.min(max, Math.max(min, voto));
}

export function nivelPorRespostas(pontos) {
  // cinco respostas de 0 a 2
  const total = pontos.reduce((a, b) => a + b, 0);
  if (total <= 3 || pontos[1] === 0) return 'iniciante';
  return total >= 8 ? 'avancado' : 'intermediario';
}

const minutos = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

// Altura da mare numa hora, por interpolacao em cosseno entre os registros da tabua.
export function mareEm(eventosDoDia, hhmm, vespera = [], seguinte = []) {
  const todos = [
    ...vespera.map(([h, a]) => [minutos(h) - 1440, a]),
    ...eventosDoDia.map(([h, a]) => [minutos(h), a]),
    ...seguinte.map(([h, a]) => [minutos(h) + 1440, a]),
  ];
  const t = minutos(hhmm);
  for (let i = 0; i < todos.length - 1; i++) {
    const [t0, a0] = todos[i];
    const [t1, a1] = todos[i + 1];
    if (t >= t0 && t <= t1) return a0 + ((a1 - a0) * (1 - Math.cos((Math.PI * (t - t0)) / (t1 - t0)))) / 2;
  }
  return null;
}
