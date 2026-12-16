// Regra da captura de tela no processo principal (CommonJS).
// main.js so liga isto ao desktopCapturer e ao setDisplayMediaRequestHandler.

// Telas primeiro, depois janelas, no formato que o seletor usa.
function mapearFontes(sources) {
  const tipo = (s) => (s.id.startsWith('screen:') ? 'tela' : 'janela');
  return [...sources]
    .sort((a, b) => (tipo(a) === tipo(b) ? 0 : tipo(a) === 'tela' ? -1 : 1))
    .map((s) => ({ id: s.id, nome: s.name, tipo: tipo(s), miniatura: s.thumbnail.toDataURL() }));
}

// Guarda as fontes mostradas no seletor e a escolhida, e entrega essa fonte
// quando a interface chama getDisplayMedia. Usa a lista ja guardada (listar
// de novo as janelas do Windows leva segundos). A escolha vale para um pedido so.
function criarHandlerTela() {
  let fontes = [];
  let escolha = null;

  return {
    guardarFontes(lista) {
      fontes = lista;
    },

    escolher(id, comSom) {
      escolha = { id, comSom: !!comSom };
    },

    async aoPedirTela(request, callback) {
      const atual = escolha;
      escolha = null;
      const fonte = atual && fontes.find((f) => f.id === atual.id);
      if (!fonte) return callback({});
      const resposta = { video: fonte };
      if (atual.comSom) resposta.audio = 'loopback';
      callback(resposta);
    },
  };
}

module.exports = { mapearFontes, criarHandlerTela };
