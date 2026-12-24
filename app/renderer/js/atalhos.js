// Regras dos atalhos na interface: transformar a tecla (ou botao do mouse)
// apertada em atalho, o texto que aparece, ler o que ficou salvo, decidir o
// que cada atalho faz e o "toc" de aviso. Quem le o teclado com o jogo na
// frente e o processo principal (teclado.js); aqui so ha regra.

export const NOMES_ATALHO = { mutar: 'Mutar microfone', falar: 'Apertar para falar', tela: 'Compartilhar tela' };
export const EXPLICA_ATALHO = { mutar: 'Liga e desliga', falar: 'Abre só enquanto você segura', tela: 'Começa e para' };

// KeyboardEvent.code (tecla fisica, igual em qualquer layout) -> codigo virtual do Windows
const CODIGOS = {
  Space: 0x20, Tab: 0x09, Enter: 0x0d, Backspace: 0x08, CapsLock: 0x14,
  PageUp: 0x21, PageDown: 0x22, End: 0x23, Home: 0x24,
  ArrowLeft: 0x25, ArrowUp: 0x26, ArrowRight: 0x27, ArrowDown: 0x28,
  Insert: 0x2d, Delete: 0x2e, Pause: 0x13, ScrollLock: 0x91,
  NumpadMultiply: 0x6a, NumpadAdd: 0x6b, NumpadSubtract: 0x6d, NumpadDecimal: 0x6e, NumpadDivide: 0x6f,
  Semicolon: 0xba, Equal: 0xbb, Comma: 0xbc, Minus: 0xbd, Period: 0xbe, Slash: 0xbf, Backquote: 0xc0,
  BracketLeft: 0xdb, Backslash: 0xdc, BracketRight: 0xdd, Quote: 0xde, IntlBackslash: 0xe2, IntlRo: 0xc1,
};
const NOMES_FIXOS = {
  Space: 'Espaço', Tab: 'Tab', Enter: 'Enter', Backspace: 'Backspace', CapsLock: 'Caps Lock',
  PageUp: 'Page Up', PageDown: 'Page Down', End: 'End', Home: 'Home',
  ArrowLeft: 'Seta esquerda', ArrowUp: 'Seta cima', ArrowRight: 'Seta direita', ArrowDown: 'Seta baixo',
  Insert: 'Insert', Delete: 'Delete', Pause: 'Pause', ScrollLock: 'Scroll Lock',
  NumpadMultiply: 'Num *', NumpadAdd: 'Num +', NumpadSubtract: 'Num -', NumpadDecimal: 'Num ,', NumpadDivide: 'Num /',
};

function vkDoCodigo(code) {
  let m;
  if ((m = /^Key([A-Z])$/.exec(code))) return m[1].charCodeAt(0);
  if ((m = /^Digit(\d)$/.exec(code))) return 0x30 + Number(m[1]);
  if ((m = /^Numpad(\d)$/.exec(code))) return 0x60 + Number(m[1]);
  if ((m = /^F(\d{1,2})$/.exec(code)) && m[1] >= 1 && m[1] <= 24) return 0x6f + Number(m[1]);
  return CODIGOS[code] ?? null;
}

function nomeDaTecla(code, key) {
  if (NOMES_FIXOS[code]) return NOMES_FIXOS[code];
  const num = /^Numpad(\d)$/.exec(code);
  if (num) return `Num ${num[1]}`;
  return key && key.length === 1 ? key.toUpperCase() : code;
}

const MODIFICADORES = /^(Control|Shift|Alt|Meta|OS)(Left|Right)?$/;

// null enquanto so um modificador esta apertado (o painel espera a outra tecla)
export function atalhoDoTeclado(evento) {
  if (MODIFICADORES.test(evento.code)) return null;
  const tecla = vkDoCodigo(evento.code);
  if (tecla === null) return null;
  return { tecla, ctrl: !!evento.ctrlKey, shift: !!evento.shiftKey, alt: !!evento.altKey, nome: nomeDaTecla(evento.code, evento.key) };
}

// MouseEvent.button -> codigo virtual (so meio e laterais; esquerdo e direito sao do jogo)
const MOUSE = { 1: [0x04, 'Botão do meio'], 3: [0x05, 'Mouse 4'], 4: [0x06, 'Mouse 5'] };

export function atalhoDoMouse(evento) {
  const botao = MOUSE[evento.button];
  if (!botao) return null;
  return { tecla: botao[0], ctrl: false, shift: false, alt: false, nome: botao[1] };
}

// versoes ate a 0.4.2 salvavam estes nomes sem acento
const NOMES_ANTIGOS = { Espaco: 'Espaço', 'Botao do meio': 'Botão do meio' };

export function textoAtalho(atalho) {
  if (!atalho) return 'Nenhum';
  return [atalho.ctrl && 'Ctrl', atalho.shift && 'Shift', atalho.alt && 'Alt', NOMES_ANTIGOS[atalho.nome] ?? atalho.nome].filter(Boolean).join(' + ');
}

const valido = (a) =>
  !!a && Number.isInteger(a.tecla) && a.tecla > 0 && a.tecla < 255 && typeof a.nome === 'string' && a.nome !== '';

// Le o JSON salvo no localStorage; o que estiver quebrado vira "sem atalho"
export function lerAtalhos(texto) {
  let salvo = {};
  try {
    salvo = JSON.parse(texto) ?? {};
  } catch {
    salvo = {};
  }
  const atalhos = {};
  for (const nome of Object.keys(NOMES_ATALHO)) {
    const a = salvo[nome];
    atalhos[nome] = valido(a) ? { tecla: a.tecla, ctrl: !!a.ctrl, shift: !!a.shift, alt: !!a.alt, nome: a.nome } : null;
  }
  return atalhos;
}

export function mesmoAtalho(a, b) {
  return !!a && !!b && a.tecla === b.tecla && !!a.ctrl === !!b.ctrl && !!a.shift === !!b.shift && !!a.alt === !!b.alt;
}

// Com "apertar para falar" a trilha do microfone fica, so desligada, com a
// tecla solta: o microfone so esta aberto com a trilha ligada.
export function microfoneAberto(trilha) {
  return !!trilha && trilha.enabled;
}

// O que a interface faz quando um atalho e apertado ou solto
export function acaoDoAtalho(nome, apertado) {
  if (nome === 'mutar') return apertado ? 'alternar-microfone' : null;
  if (nome === 'falar') return apertado ? 'abrir-microfone' : 'fechar-microfone';
  if (nome === 'tela') return apertado ? 'alternar-tela' : null;
  return null;
}

// Tela fixa do atalho pela posicao (0 = Tela 1); se ela sumiu, a Tela 1
export function escolherTela(fontes, indice) {
  const telas = fontes.filter((f) => f.tipo === 'tela');
  return telas[Number(indice)] ?? telas[0] ?? null;
}

// "Toc" de aviso para quem usa o atalho dentro do jogo; so toca aqui, nao vai para os amigos
export function criarToc(criarContexto = () => new AudioContext()) {
  let ctx = null;
  return function tocar(ligado) {
    ctx ??= criarContexto();
    const agora = ctx.currentTime;
    const osc = ctx.createOscillator();
    const volume = ctx.createGain();
    osc.frequency.value = ligado ? 880 : 440;
    volume.gain.setValueAtTime(0.15, agora);
    volume.gain.exponentialRampToValueAtTime(0.001, agora + 0.08);
    osc.connect(volume);
    volume.connect(ctx.destination);
    osc.start(agora);
    osc.stop(agora + 0.08);
  };
}
