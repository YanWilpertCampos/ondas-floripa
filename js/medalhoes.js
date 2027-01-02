// Medalhoes dos recordes: desenhos pintados em madeira, um para cada recorde.
const TRACO = '#3b210d', CREME = '#ffedc9', VERMELHO = '#d2502c', MAR = '#0b7c99', SOL = '#ffcf5c', FOLHA = '#2f8f5b';

const ponteiro = (giro, c, l, cor) => `<path transform="rotate(${giro} 32 32)" d="M32 ${32 - c}C${32 + l} ${32 - c * 0.6} ${32 + l} ${32 - c * 0.2} ${32 + l / 2} 34H${32 - l / 2}C${32 - l} ${32 - c * 0.2} ${32 - l} ${32 - c * 0.6} 32 ${32 - c}z" fill="${cor}" stroke="${TRACO}" stroke-width="1.5" stroke-linejoin="round"/>`;
const ondinha = (x, y) => `<path transform="translate(${x} ${y})" d="M0 9C5 9 4-3 13-4c7 0 8 7 3 9 1-4-5-5-5 0 0 3 4 4 9 4z" fill="${MAR}" stroke="${TRACO}" stroke-width="1.7" stroke-linejoin="round"/>`;

const DESENHOS = {
  // relogio com ponteiros em forma de prancha
  longa: `<circle cx="32" cy="32" r="21.5" fill="${CREME}" stroke="${TRACO}" stroke-width="2.2"/>${Array.from({ length: 12 }, (_, i) => `<path transform="rotate(${i * 30} 32 32)" d="M32 13.5v${i % 3 ? 2.5 : 5}" stroke="${i % 3 ? TRACO : MAR}" stroke-width="${i % 3 ? 1.6 : 3}" stroke-linecap="round"/>`).join('')}${ponteiro(60, 11.5, 3.2, VERMELHO)}${ponteiro(0, 16.5, 2.8, MAR)}<circle cx="32" cy="32" r="2.6" fill="${SOL}" stroke="${TRACO}" stroke-width="1.4"/>`,
  ondas: ondinha(23, 17) + ondinha(11, 32) + ondinha(33, 34),
  mar: `<g transform="translate(0 1)"><path d="M8 47C19 46 17 18 38 15c14-1 19 13 11 20 0-9-11-11-15-4-4 8 5 16 22 16z" fill="${MAR}" stroke="${TRACO}" stroke-width="2" stroke-linejoin="round"/><path d="M25 22c5-5 14-8 20-5 9 4 9 13 4 18 0-9-9-12-15-7-2-3-5-5-9-6z" fill="${CREME}"/></g>`,
  // hibisco
  mes: `<g transform="translate(32 33) scale(1.15)">${[0, 72, 144, 216, 288].map((a) => `<path transform="rotate(${a})" d="M0 0C-9-5-10-17-3-19-1-17 1-17 3-19 10-17 9-5 0 0z" fill="${VERMELHO}" stroke="${TRACO}" stroke-width="1.6"/>`).join('')}<path d="M0 0L9-9" stroke="${SOL}" stroke-width="3.4" stroke-linecap="round"/><circle r="3" fill="${SOL}"/></g>`,
  // canoa a vela
  sequencia: `<g transform="translate(3 4) scale(.91)"><path d="M30 40C25 29 29 15 45 11c-3 9-2 20-9 29z" fill="${VERMELHO}" stroke="${TRACO}" stroke-width="2" stroke-linejoin="round"/><path d="M8 38q24 8 48 0-2 12-13 12H21Q10 50 8 38z" fill="${CREME}" stroke="${TRACO}" stroke-width="2" stroke-linejoin="round"/><path d="M10 54q6-4 11 0t11 0 11 0 11 0" fill="none" stroke="${MAR}" stroke-width="3" stroke-linecap="round"/></g>`,
  // ilha com palmeira
  picos: `<g transform="translate(2 1) scale(.94)"><path d="M10 48q22-13 44 0z" fill="${SOL}" stroke="${TRACO}" stroke-width="2" stroke-linejoin="round"/><path d="M31 43q5-10 2-22" fill="none" stroke="${TRACO}" stroke-width="3.4" stroke-linecap="round"/><path d="M33 21C27 13 19 14 15 21c7-3 12-2 18 0zM33 21c5-9 14-9 18-2-7-2-12-1-18 2zM33 21c-9 0-14 6-13 13 4-6 8-10 13-13zM33 21c9 0 13 6 12 13-3-6-7-10-12-13z" fill="${FOLHA}" stroke="${TRACO}" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 51q6-4 12 0t12 0 12 0 12 0" fill="none" stroke="${MAR}" stroke-width="3.4" stroke-linecap="round"/></g>`,
};

let vez = 0; // cada desenho tem a sua cor de madeira: um escondido na tela nao apaga a dos outros
export function medalhao(qual, classe = '') {
  const id = `madeira-${vez += 1}`;
  return `<svg class="medalhao ${classe}" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#d9a566"/><stop offset=".55" stop-color="#b97c41"/><stop offset="1" stop-color="#94592a"/></linearGradient></defs>
    <path d="M32 2.5C49 2 61 14 61.5 31 62 49 49 61 33 61.5 15 62 3 50 2.500 33 2 16 15 3 32 2.5z" fill="url(#${id})" stroke="#5d3a1d" stroke-width="2.6"/><g fill="none" stroke="#6b3f1b" stroke-opacity=".28" stroke-width="1.3"><path d="M32 7C46 7 56 17 57 31c0 15-10 25-24 26C18 57 8 47 7 33 7 18 17 8 32 7z"/><path d="M33 12c11 0 19 8 19 19 0 12-8 20-19 21-12 0-20-8-21-20 0-11 9-20 21-20z"/></g>${DESENHOS[qual]}</svg>`;
}
