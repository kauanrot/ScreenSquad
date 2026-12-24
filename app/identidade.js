// A chave do perfil: nasce neste PC e prova quem a pessoa e, sem e-mail nem
// senha. Fica no disco protegida pela conta do Windows (cofre.js).

const { createHash, randomBytes } = require('node:crypto');

const ARQUIVO = 'identidade';
const FORMATO = /^SQ1-[A-Za-z0-9_-]{48}$/;
const conferencia = (segredo) => createHash('sha256').update(segredo).digest().subarray(0, 4);

// 32 bytes sorteados + 4 de conferencia, para perceber chave colada errada
function gerarChave() {
  const segredo = randomBytes(32);
  return `SQ1-${Buffer.concat([segredo, conferencia(segredo)]).toString('base64url')}`;
}

// Devolve a chave limpa, ou null se nao for uma chave inteira
function validarChave(texto) {
  if (typeof texto !== 'string') return null;
  const chave = texto.replace(/\s/g, '');
  if (!FORMATO.test(chave)) return null;
  const bytes = Buffer.from(chave.slice(4), 'base64url');
  return conferencia(bytes.subarray(0, 32)).equals(bytes.subarray(32)) ? chave : null;
}

// arquivos: { existe, ler, gravar, mover } na pasta do app; cofre: { disponivel, fechar, abrir } (cofre.js)
function criarIdentidade({ arquivos, cofre }) {
  let atual = null;

  function guardar(chave) {
    arquivos.gravar(ARQUIVO, cofre.fechar(chave));
    atual = chave;
  }

  function abrir() {
    try {
      return validarChave(cofre.abrir(arquivos.ler(ARQUIVO)));
    } catch {
      return null;
    }
  }

  // null: o Windows nao pode proteger a chave; o app segue so com o nome
  function chave() {
    if (atual) return atual;
    if (!cofre.disponivel()) return null;
    if (arquivos.existe(ARQUIVO)) {
      atual = abrir();
      if (atual) return atual;
      arquivos.mover(ARQUIVO, `${ARQUIVO}-estragada`); // nao apaga: pode dar para recuperar
    }
    guardar(gerarChave());
    return atual;
  }

  // Passa a usar a chave de outro PC. A que estava aqui fica guardada de lado.
  function trocar(texto) {
    const nova = validarChave(texto);
    if (!nova || !cofre.disponivel()) return false;
    if (nova === chave()) return true;
    const protegida = cofre.fechar(nova); // se o Windows recusar, nada mudou ainda
    arquivos.mover(ARQUIVO, `${ARQUIVO}-anterior`);
    try {
      arquivos.gravar(ARQUIVO, protegida);
    } catch (erro) {
      arquivos.mover(`${ARQUIVO}-anterior`, ARQUIVO); // sem isto o app abriria com outra chave
      throw erro;
    }
    atual = nova;
    return true;
  }

  return { chave, trocar };
}

module.exports = { gerarChave, validarChave, criarIdentidade };
