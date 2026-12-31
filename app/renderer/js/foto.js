// Foto do perfil: corta em quadrado e reduz antes de sair do PC. Guardada e
// enviada como JPEG em base64, sem o comeco "data:". A imagem de fundo da
// entrada usa o mesmo caminho, inteira, e nunca sai do PC.

export const LADO = 128;
export const FOTO_MAXIMA = 32768; // bytes; o servidor recusa acima disso
export const FUNDO_MAXIMO = 2000000; // bytes; o localStorage guarda uns 5 milhoes de letras
export const ARQUIVO_MAXIMO = 30 * 1024 * 1024;

const COMECO = 'data:image/jpeg;base64,';
const FUNDO = '#45484d'; // atras de imagem transparente
const JPEG_BASE64 = /^\/9j\/[A-Za-z0-9+/]+={0,2}$/;

export function recorteQuadrado(largura, altura) {
  const lado = Math.min(largura, altura);
  return { x: Math.round((largura - lado) / 2), y: Math.round((altura - lado) / 2), lado };
}

// tamanho que cabe em 2560x1440, sem esticar nem aumentar
export function caberNoFundo(largura, altura) {
  const escala = Math.min(1, 2560 / largura, 1440 / altura);
  return { largura: Math.round(largura * escala), altura: Math.round(altura * escala) };
}

// endereco para o <img>; null se nao for uma foto nossa
export function enderecoDaFoto(foto) {
  return typeof foto === 'string' && JPEG_BASE64.test(foto) ? COMECO + foto : null;
}

const bytesDe = (base64) => Math.floor((base64.replace(/=+$/, '').length * 3) / 4);

// Arquivo escolhido -> JPEG pronto. Rejeita com "foto_invalida".
// medir(largura, altura): { x, y, l, a } do original e { largura, altura } do resultado
async function reduzir(
  arquivo,
  { medir, qualidades, maximo, filtro = null },
  { abrir = (a) => createImageBitmap(a), criarTela = () => document.createElement('canvas') } = {},
) {
  let imagem = null;
  try {
    if (!arquivo || arquivo.size > ARQUIVO_MAXIMO) throw new Error();
    imagem = await abrir(arquivo);
    if (!imagem.width || !imagem.height) throw new Error();
    const { x, y, l, a, largura, altura } = medir(imagem.width, imagem.height);
    const tela = criarTela();
    tela.width = largura;
    tela.height = altura;
    const desenho = tela.getContext('2d');
    desenho.imageSmoothingQuality = 'high';
    desenho.fillStyle = FUNDO;
    desenho.fillRect(0, 0, largura, altura);
    if (filtro) desenho.filter = filtro;
    desenho.drawImage(imagem, x, y, l, a, 0, 0, largura, altura);
    for (const qualidade of qualidades) {
      const foto = tela.toDataURL('image/jpeg', qualidade).slice(COMECO.length);
      if (enderecoDaFoto(foto) && bytesDe(foto) <= maximo) return foto;
    }
    throw new Error();
  } catch {
    throw new Error('foto_invalida');
  } finally {
    imagem?.close?.();
  }
}

export function prepararFoto(arquivo, externos) {
  const medir = (largura, altura) => {
    const { x, y, lado } = recorteQuadrado(largura, altura);
    return { x, y, l: lado, a: lado, largura: LADO, altura: LADO };
  };
  return reduzir(arquivo, { medir, qualidades: [0.9, 0.75, 0.5], maximo: FOTO_MAXIMA }, externos);
}

// A imagem de fundo ja desfocada, bem pequena, para ficar atras da sala. Pronta de
// uma vez: desfocar pelo CSS custaria placa de video a cada quadro de um jogo.
export function desfocarFundo(arquivo, externos) {
  const medir = (largura, altura) => ({ x: 0, y: 0, l: largura, a: altura, largura: 160, altura: 90 });
  return reduzir(arquivo, { medir, qualidades: [0.8], maximo: FOTO_MAXIMA, filtro: 'blur(5px)' }, externos);
}

export function prepararFundo(arquivo, externos) {
  const medir = (largura, altura) => ({ x: 0, y: 0, l: largura, a: altura, ...caberNoFundo(largura, altura) });
  return reduzir(arquivo, { medir, qualidades: [0.88, 0.75, 0.6, 0.4], maximo: FUNDO_MAXIMO }, externos);
}
