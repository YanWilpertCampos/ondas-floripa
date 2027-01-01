// Programa da Planilha Google (Extensoes > Apps Script). Recebe as respostas
// do botao "A previsao acertou?" e devolve o ajuste de cada praia para o app.

var PRAIAS = ['joaquina', 'mole', 'campeche', 'lomba', 'mocambique', 'barra', 'santinho', 'brava', 'ingleses', 'matadeiro', 'armacao', 'morro', 'lagoinha', 'acores'];
var CAMPOS = ['praia', 'dia', 'hora', 'estimativa', 'resposta', 'base', 'aparelho'];
var FORMATOS = {
  dia: /^\d{4}-\d{2}-\d{2}$/, hora: /^\d{2}:\d{2}$/, estimativa: /^\d{1,2}\.\d{1,2}$/,
  resposta: /^(sim|maior|menor)$/, base: /^\d(\.\d{1,3})?$/, aparelho: /^[a-z0-9]{6,20}$/
};

// Regra: cada "maior" sobe 5%, cada "menor" desce 5%, "sim" mantem.
// Vale a partir de 3 respostas, entre -40% e +50%. Um voto por celular, praia e dia.
function calcularAjustes(linhas) {
  var votos = {};
  linhas.forEach(function (l) {
    var praia = l[0], dia = l[1], resposta = l[4], base = l[5], aparelho = l[6];
    votos[aparelho + '|' + praia + '|' + dia] = { chave: praia + '|' + base, resposta: resposta };
  });
  var grupos = {};
  Object.keys(votos).forEach(function (k) {
    var v = votos[k];
    var g = grupos[v.chave] || (grupos[v.chave] = { total: 0, fator: 1 });
    g.total++;
    if (v.resposta === 'maior') g.fator *= 1.05;
    if (v.resposta === 'menor') g.fator *= 0.95;
  });
  var ajustes = {};
  Object.keys(grupos).forEach(function (chave) {
    var g = grupos[chave];
    if (g.total >= 3) ajustes[chave] = Math.round(Math.min(1.5, Math.max(0.6, g.fator)) * 1000) / 1000;
  });
  return ajustes;
}

function aba(nome, cabecalho) {
  var planilha = SpreadsheetApp.getActiveSpreadsheet();
  var a = planilha.getSheetByName(nome);
  if (!a) {
    a = planilha.insertSheet(nome);
    a.getRange('A:H').setNumberFormat('@'); // texto puro: nao converte datas
    a.appendRow(cabecalho);
  }
  return a;
}

function lerRespostas() {
  return aba('Respostas', CAMPOS.concat(['recebido'])).getDataRange().getDisplayValues().slice(1);
}

// Aba "Travas": escreva a praia (ex.: campeche) e o ajuste (1 = zerado) para travar.
function lerTravas() {
  var travas = {};
  aba('Travas', ['praia', 'ajuste']).getDataRange().getDisplayValues().slice(1).forEach(function (l) {
    var n = Number(String(l[1]).replace(',', '.'));
    if (PRAIAS.indexOf(l[0]) >= 0 && l[1] !== '' && n >= 0.6 && n <= 1.5) travas[l[0]] = n;
  });
  return travas;
}

function responder(dados) {
  return ContentService.createTextOutput(JSON.stringify(dados)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var p = (e && e.parameter) || {};
  var valido = PRAIAS.indexOf(p.praia) >= 0 && Object.keys(FORMATOS).every(function (c) { return FORMATOS[c].test(p[c] || ''); });
  if (!valido) return responder({ ok: false });
  var trava = LockService.getScriptLock();
  trava.waitLock(10000);
  try {
    aba('Respostas', CAMPOS.concat(['recebido'])).appendRow(CAMPOS.map(function (c) { return p[c]; }).concat([new Date().toISOString()]));
  } finally {
    trava.releaseLock();
  }
  return responder({ ok: true });
}

function doGet() {
  return responder({ ajustes: calcularAjustes(lerRespostas()), travas: lerTravas() });
}
