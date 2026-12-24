// Icones desenhados em linha (SVG), na cor do texto de onde estao.

const NS = 'http://www.w3.org/2000/svg';
const TRACOS = {
  'mic-desligado': ['M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0z', 'M5 11a7 7 0 0 0 14 0M12 18v3', 'M4 4l16 16'],
  'tela-cheia': ['M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5'],
};

export function criarIcone(nome) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'icone');
  svg.setAttribute('aria-hidden', 'true');
  for (const d of TRACOS[nome] ?? []) {
    const traco = document.createElementNS(NS, 'path');
    traco.setAttribute('d', d);
    svg.append(traco);
  }
  return svg;
}
