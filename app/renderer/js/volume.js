// Volume de cada amigo, so para quem ajusta: a voz e o som da tela.
// Fica salvo no PC pelo perfil, para valer de novo na proxima sala. Quem nao
// tem perfil (app 0.4) usa o apelido, que tambem e o valor inicial de quem tem.

// tipo de volume -> slot do som em principal.js (pessoa.sons)
export const SOM_DO_VOLUME = { voz: 'microfone', tela: 'somTela' };

const PADRAO = 1;
const entre0e1 = (v) => typeof v === 'number' && v >= 0 && v <= 1;

// JSON do localStorage -> { perfil ou apelido: { voz, tela } }; o que estiver estranho volta a 100%
export function lerVolumes(texto) {
  let salvo;
  try {
    salvo = JSON.parse(texto);
  } catch {
    return {};
  }
  if (!salvo || typeof salvo !== 'object' || Array.isArray(salvo)) return {};
  const volumes = {};
  for (const [apelido, v] of Object.entries(salvo)) {
    if (!v || typeof v !== 'object') continue;
    volumes[apelido] = { voz: entre0e1(v.voz) ? v.voz : PADRAO, tela: entre0e1(v.tela) ? v.tela : PADRAO };
  }
  return volumes;
}

export function volumeDe(volumes, apelido, perfil = null) {
  return { voz: PADRAO, tela: PADRAO, ...(volumes[perfil] ?? volumes[apelido]) };
}

// Devolve um objeto novo com o volume mudado (preso entre 0 e 100%)
export function mudarVolume(volumes, apelido, tipo, valor, perfil = null) {
  if (!Object.hasOwn(SOM_DO_VOLUME, tipo)) return volumes;
  const numero = typeof valor === 'number' && !Number.isNaN(valor) ? Math.min(1, Math.max(0, valor)) : PADRAO;
  return { ...volumes, [perfil ?? apelido]: { ...volumeDe(volumes, apelido, perfil), [tipo]: numero } };
}

export function textoVolume(valor) {
  return valor === 0 ? 'Mudo' : `${Math.round(valor * 100)}%`;
}
