// Opcoes de qualidade da tela compartilhada. Quem compartilha escolhe e vale
// para todos. bitrate e o limite de envio por amigo (sem ele o WebRTC usa um
// limite baixo e a imagem borra); upload e o mesmo valor para mostrar na tela.

const opcao = (id, rotulo, largura, altura, fps, bitrate, upload) => ({ id, rotulo, largura, altura, fps, bitrate, upload });

export const QUALIDADES = {
  '720p30': opcao('720p30', '720p 30', 1280, 720, 30, 2500000, '2,5'),
  '720p60': opcao('720p60', '720p 60', 1280, 720, 60, 4000000, '4'),
  '1080p30': opcao('1080p30', '1080p 30', 1920, 1080, 30, 5000000, '5'),
  '1080p60': opcao('1080p60', '1080p 60', 1920, 1080, 60, 8000000, '8'),
};

export const QUALIDADE_PADRAO = '1080p30';

// id salvo pode ser de versao antiga ou qualquer texto: cai no padrao
export function obterQualidade(id) {
  return Object.hasOwn(QUALIDADES, id) ? QUALIDADES[id] : QUALIDADES[QUALIDADE_PADRAO];
}

export function restricoesCaptura(q) {
  return {
    width: { max: q.largura },
    height: { max: q.altura },
    frameRate: { ideal: q.fps, max: q.fps },
  };
}

// Parametros de envio (RTCRtpSender.setParameters). Em 60 fps prefere manter
// o fps quando a rede aperta (jogo); em 30 deixa o navegador equilibrar.
export function aplicarParametros(parametros, q) {
  if (!parametros.encodings?.length) parametros.encodings = [{}];
  Object.assign(parametros.encodings[0], { maxBitrate: q.bitrate, maxFramerate: q.fps });
  parametros.degradationPreference = q.fps >= 60 ? 'maintain-framerate' : 'balanced';
  return parametros;
}

export function textoUpload(q) {
  return `Usa cerca de ${q.upload} Mbps de upload para cada amigo assistindo.`;
}
