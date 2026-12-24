// Guarda um texto protegido pela conta do Windows (DPAPI): so esta pessoa,
// neste PC, consegue abrir. Nao usa o safeStorage do Electron porque ele
// depende de um segredo que o Chromium so grava no disco uns 10 s depois: se o
// PC desligasse nesse meio tempo, a chave do perfil se perdia para sempre.

const SEM_JANELAS = 1; // CRYPTPROTECT_UI_FORBIDDEN

function criarCofreWindows({ plataforma = process.platform, carregar = () => require('koffi') } = {}) {
  let api;

  function obter() {
    if (api !== undefined) return api;
    api = null;
    if (plataforma !== 'win32') return api;
    try {
      const koffi = carregar();
      const crypt32 = koffi.load('crypt32.dll');
      const bloco = koffi.struct({ cbData: 'uint32_t', pbData: 'void *' });
      const entrada = koffi.pointer(bloco);
      const saida = koffi.out(koffi.pointer(bloco));
      const parametros = [entrada, 'void *', 'void *', 'void *', 'void *', 'uint32_t', saida];
      api = {
        koffi,
        proteger: crypt32.func('__stdcall', 'CryptProtectData', 'bool', parametros),
        desproteger: crypt32.func('__stdcall', 'CryptUnprotectData', 'bool', parametros),
        soltar: koffi.load('kernel32.dll').func('void *__stdcall LocalFree(void *memoria)'),
      };
    } catch {
      api = null;
    }
    return api;
  }

  function passar(nome, dados) {
    const a = obter();
    if (!a) throw new Error('cofre indisponivel');
    const resultado = {};
    if (!a[nome]({ cbData: dados.length, pbData: dados }, null, null, null, null, SEM_JANELAS, resultado)) {
      throw new Error('o Windows recusou');
    }
    const copia = Buffer.from(a.koffi.decode(resultado.pbData, 'uint8_t', resultado.cbData));
    a.soltar(resultado.pbData);
    return copia;
  }

  return {
    disponivel: () => obter() !== null,
    fechar: (texto) => passar('proteger', Buffer.from(texto, 'utf8')),
    abrir: (dados) => passar('desproteger', dados).toString('utf8'),
  };
}

module.exports = { criarCofreWindows };
