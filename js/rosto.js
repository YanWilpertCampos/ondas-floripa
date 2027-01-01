// Procura rostos na foto, no proprio celular, antes de qualquer envio.
// Usa o detector do MediaPipe (Google, licenca Apache 2.0). Nao e infalivel.
const BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODELO = 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite';

// Medido com fotos reais: nuvens e folhas chegaram a 0,63; retratos ficaram acima de 0,94.
export const CONFIANCA = 0.7;

let detector = null;

async function carregar() {
  const { FaceDetector, FilesetResolver } = await import(`${BASE}/vision_bundle.mjs`);
  const arquivos = await FilesetResolver.forVisionTasks(`${BASE}/wasm`);
  return FaceDetector.createFromOptions(arquivos, {
    baseOptions: { modelAssetPath: MODELO },
    runningMode: 'IMAGE',
    minDetectionConfidence: CONFIANCA,
  });
}

// O detector so ve bem rostos grandes; por isso a foto tambem e examinada em pedacos.
export function pedacos(largura, altura, divisoes = [1, 2, 3, 5]) {
  const lista = [];
  for (const n of divisoes) {
    const l = largura / n;
    const a = altura / n;
    // meio passo de sobreposicao, para nao cortar um rosto na emenda
    for (let y = 0; y <= (n - 1) * 2; y++) {
      for (let x = 0; x <= (n - 1) * 2; x++) lista.push([(x * l) / 2, (y * a) / 2, l, a]);
    }
  }
  return lista;
}

// Se o detector nao carregar, lanca erro: sem verificacao, a foto nao sai.
export async function temRosto(canvas) {
  detector ??= await carregar();
  const recorte = document.createElement('canvas');
  const ctx = recorte.getContext('2d');
  for (const [x, y, l, a] of pedacos(canvas.width, canvas.height)) {
    const lado = Math.max(l, a);
    const escala = 384 / lado;
    recorte.width = Math.round(l * escala);
    recorte.height = Math.round(a * escala);
    ctx.drawImage(canvas, x, y, l, a, 0, 0, recorte.width, recorte.height);
    if (detector.detect(recorte).detections.length) return true;
  }
  return false;
}
