// Conexao da tela inicial: fica aberta para mostrar o servidor da pessoa e
// quem esta la agora. Se cair, tenta de novo sozinha, cada vez com mais espera.
// Tambem guarda no PC o ultimo servidor visto, para aparecer mesmo sem internet.

// criar(): uma Sinalizacao nova; antes(): roda antes de cada tentativa (acertar o perfil)
export function criarCasa({
  criar, antes = async () => {},
  aoServidor = () => {}, // (servidor ou null, meu perfil)
  aoFora = () => {}, aoFoto = () => {},
  aoLigar = () => {}, // (true ou false)
  esperaMs = 8000, intervaloMs = 3000, maximoMs = 30000,
}) {
  let chave = null; // null: fechada
  let atual = null; // tentativa que vale; as anteriores sao ignoradas
  let relogio = null;
  let falhas = 0;

  async function tentar() {
    const vez = { sinal: null, pronta: false };
    atual = vez;
    await antes();
    if (atual !== vez) return;
    const sinal = criar();
    vez.sinal = sinal;
    let eu = null;

    const falhar = () => {
      if (atual !== vez) return;
      soltar();
      aoLigar(false);
      relogio = setTimeout(tentar, Math.min(intervaloMs * 2 ** falhas++, maximoMs));
    };
    const ouvir = (tipo, f) => sinal.addEventListener(tipo, (e) => atual === vez && f(e.detail));

    ouvir('inicio', (msg) => {
      clearTimeout(relogio);
      falhas = 0;
      vez.pronta = true;
      eu = msg.perfil?.id ?? null;
      aoLigar(true);
      aoServidor(msg.servidor ?? null, eu);
    });
    ouvir('servidor', (msg) => aoServidor(msg.servidor, eu));
    ouvir('fora', (msg) => aoFora(msg.motivo));
    ouvir('foto', aoFoto);
    ouvir('erro', falhar);
    ouvir('caiu', falhar);
    relogio = setTimeout(falhar, esperaMs);
    sinal.conectar().then(() => atual === vez && sinal.enviar({ tipo: 'inicio', identidade: chave }), falhar);
  }

  function soltar() {
    clearTimeout(relogio);
    atual?.sinal?.fechar();
    atual = null;
  }

  function fechar() {
    soltar();
    chave = null;
    falhas = 0;
  }

  return {
    abrir(nova) {
      if (chave === nova) return;
      fechar();
      chave = nova;
      tentar();
    },
    fechar,
    sinal: () => (atual?.pronta ? atual.sinal : null),
  };
}

// Um pedido do servidor fixo (criar, mudar, sair...). Devolve o servidor como
// ficou; rejeita com o motivo do aviso. A conexao continua aberta.
export function fazerPedido(sinal, msg, esperaMs = 8000) {
  if (!sinal) return Promise.reject(new Error('servidor_fora'));
  const ouvintes = [];
  let relogio;
  return new Promise((resolver, rejeitar) => {
    const ouvir = (tipo, f) => {
      ouvintes.push([tipo, f]);
      sinal.addEventListener(tipo, f);
    };
    const fora = () => rejeitar(new Error('servidor_fora'));
    ouvir('servidor', (e) => e.detail.pedido === msg.tipo && resolver(e.detail.servidor));
    ouvir('recusado', (e) => e.detail.pedido === msg.tipo && rejeitar(new Error(e.detail.motivo)));
    ouvir('caiu', fora);
    relogio = setTimeout(fora, esperaMs);
    try {
      sinal.enviar(msg);
    } catch {
      fora();
    }
  }).finally(() => {
    clearTimeout(relogio);
    for (const [tipo, f] of ouvintes) sinal.removeEventListener(tipo, f);
  });
}

// ---------- ultimo servidor visto neste PC ----------

const TEXTOS = ['id', 'nome', 'cor', 'dono', 'codigo'];
const servidorValido = (s) =>
  s === null || (!!s && typeof s === 'object' && TEXTOS.every((c) => typeof s[c] === 'string') && Array.isArray(s.membros));

// servidor undefined: ainda nao se sabe; null: a pessoa nao tem servidor
export function lerServidor(armazenamento) {
  try {
    const { servidor, eu } = JSON.parse(armazenamento.getItem('servidor'));
    if (servidorValido(servidor)) return { servidor, eu: eu ?? null };
  } catch {
    // nada salvo ou estragado
  }
  return { servidor: undefined, eu: null };
}

export function guardarServidor(armazenamento, servidor, eu = null) {
  if (servidor === undefined) armazenamento.removeItem('servidor');
  else armazenamento.setItem('servidor', JSON.stringify({ servidor, eu }));
}
