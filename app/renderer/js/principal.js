// Liga as pecas da interface. Nao guarda regra propria: decisoes, calculos
// e textos ficam nos modulos com teste (sinalizacao, mesh, midia, grade, avisos).

import { Sinalizacao } from './sinalizacao.js';
import { Mesh, SLOTS } from './mesh.js';
import { criarAparelhos } from './aparelhos.js';
import { ligarMicrofone, ligarCamera, capturarTela, somProprioExcluido, desligar } from './midia.js';
import { abrirSeletor } from './seletor.js';
import { Grade, escolherVisual, textoSelo } from './grade.js';
import { obterQualidade } from './qualidade.js';
import { ocultarAposInatividade } from './inatividade.js';
import { textoAviso, textoAtualizacao } from './avisos.js';
import { conectarComEspera } from './servidor.js';
import { lerAtalhos, acaoDoAtalho, escolherTela, criarToc, microfoneAberto } from './atalhos.js';
import { abrirPainelAtalhos } from './painel-atalhos.js';
import { SOM_DO_VOLUME, lerVolumes, volumeDe, mudarVolume } from './volume.js';
import { criarDetectorFala, criarMedidorNivel } from './fala.js';
import { LIMITE_VOLTA_MS, pedidoDeVolta, estadoDasTrilhas } from './reconexao.js';
import { modoDoSom, criarSomDoPrograma } from './som-programa.js';

const $ = (id) => document.getElementById(id);
const { servidor, soTurn } = window.screensquad;

const telas = {
  apelido: $('tela-apelido'),
  inicio: $('tela-inicio'),
  sala: $('tela-sala'),
};

const grade = new Grade($('grade'), undefined, {
  aoPedirTelaCheia: (id) => entrarTelaCheia(id),
  aoSairTelaCheia: () => sairTelaCheia(),
  aoMudarVolume: (id, tipo, valor) => mudarVolumeDe(id, tipo, valor),
});
const barraFlutuante = ocultarAposInatividade($('barra'));
let sinalizacao = null;
let mesh = null;
let meuId = null;
let codigoSala = null;
let minhaChave = null; // o servidor da ao entrar; prova quem eu era se a conexao cair
let reconectando = false;
const locais = { microfone: null, camera: null, tela: null, somTela: null };
let visita = 0; // muda ao sair da sala: o que ainda estava abrindo nao vale mais
let somMarcado = true; // lembra a ultima escolha do "Incluir som"
// janela com som no Windows 11: so o som do programa dela
const somDoPrograma = criarSomDoPrograma({ ponte: window.screensquad });
// id -> { estado, trilhas: { camera, tela }, sons: { microfone, somTela } }
const pessoas = new Map();
let temporizadorAviso = null;
let atalhos = lerAtalhos(localStorage.getItem('atalhos'));
// volume de cada amigo, pelo apelido, so para mim
let volumes = lerVolumes(localStorage.getItem('volumes'));
// destaque de quem fala: le os niveis a cada 100 ms enquanto estou na sala
const detectorFala = criarDetectorFala({ aoMudar: (id, falando) => grade.mostrarFalando(id, falando) });
let relogioFala = null;
let medidorLocal = null;
let trilhaMedida = null;
const toc = criarToc();

// ---------- telas ----------

function mostrar(nome) {
  for (const [chave, el] of Object.entries(telas)) el.hidden = chave !== nome;
}

// fixo: fica na tela ate esconderAviso() (ex.: esperando o servidor responder)
function avisar(motivo, fixo = false) {
  const el = $('aviso');
  el.textContent = textoAviso(motivo);
  el.hidden = false;
  clearTimeout(temporizadorAviso);
  if (!fixo) temporizadorAviso = setTimeout(() => (el.hidden = true), 5000);
}

function esconderAviso() {
  clearTimeout(temporizadorAviso);
  $('aviso').hidden = true;
}

function irParaInicio() {
  travarInicio(false);
  $('nome-apelido').textContent = localStorage.getItem('apelido');
  mostrar('inicio');
  $('campo-codigo').focus();
}

// ---------- apelido ----------

$('form-apelido').addEventListener('submit', (e) => {
  e.preventDefault();
  const apelido = $('campo-apelido').value.trim();
  if (!apelido) return avisar('apelido_invalido');
  localStorage.setItem('apelido', apelido);
  irParaInicio();
});

$('botao-trocar-apelido').addEventListener('click', () => {
  $('campo-apelido').value = localStorage.getItem('apelido') ?? '';
  mostrar('apelido');
  $('campo-apelido').focus();
});

// ---------- entrar / criar ----------

$('botao-criar').addEventListener('click', () => iniciar({ tipo: 'criar' }));

$('form-entrar').addEventListener('submit', (e) => {
  e.preventDefault();
  iniciar({ tipo: 'entrar', codigo: $('campo-codigo').value });
});

function travarInicio(travado) {
  for (const id of ['botao-criar', 'campo-codigo', 'botao-entrar']) $(id).disabled = travado;
}

// volta: entrando de novo depois de uma queda (ver voltarParaSala)
async function iniciar(pedido, volta = false) {
  if (sinalizacao) return; // ja conectando
  travarInicio(true);
  sinalizacao = {}; // marca "conectando" para ignorar cliques repetidos
  let conectada;
  try {
    conectada = await conectarComEspera(() => new Sinalizacao(servidor), {
      aoEsperar: () => volta || avisar('servidor_acordando', true),
      ...(volta ? { limiteMs: LIMITE_VOLTA_MS } : {}),
    });
  } catch {
    if (volta && !reconectando) return; // saiu da sala enquanto tentava voltar
    sinalizacao = null;
    if (volta) {
      sairDaSala();
      return avisar('reconexao_falhou');
    }
    travarInicio(false);
    return avisar('servidor_fora');
  }
  if (volta && !reconectando) {
    conectada.fechar(); // saiu da sala enquanto tentava voltar
    return;
  }
  sinalizacao = conectada;
  if (!volta) esconderAviso();

  mesh = new Mesh(sinalizacao);

  sinalizacao.addEventListener('entrou', (e) => {
    const { id, codigo, participantes } = e.detail;
    meuId = id;
    codigoSala = codigo;
    minhaChave = e.detail.chave ?? null;
    // depois de uma queda, o que estava ligado volta junto (sem nada, nao muda nada)
    const qualidade = obterQualidade(localStorage.getItem('qualidade')).id;
    for (const slot of SLOTS) mesh.trocarTrilha(slot, locais[slot]);
    mesh.definirQualidadeTela(qualidade);
    mesh.definirEstado(estadoDasTrilhas(locais, qualidade));
    if (reconectando) {
      reconectando = false;
      esconderAviso();
    }
    $('codigo-sala').textContent = codigo;
    $('campo-codigo').value = '';
    mesh.definirIceServers(e.detail.iceServers, soTurn);
    adicionarPessoa(id, localStorage.getItem('apelido'), true);
    for (const p of participantes) {
      adicionarPessoa(p.id, p.apelido, false);
      mesh.conectarCom(p.id);
    }
    atualizarBotoes();
    mostrar('sala');
    ativarAtalhos(true);
    ligarDestaqueFala(true);
  });

  sinalizacao.addEventListener('chegou', (e) => adicionarPessoa(e.detail.id, e.detail.apelido, false));
  sinalizacao.addEventListener('saiu', (e) => {
    mesh.remover(e.detail.id);
    removerPessoa(e.detail.id);
  });
  sinalizacao.addEventListener('sinal', (e) => mesh.receberSinal(e.detail.de, e.detail.dados));
  sinalizacao.addEventListener('erro', (e) => {
    const eraVolta = reconectando;
    sairDaSala();
    avisar(eraVolta ? 'reconexao_falhou' : e.detail.motivo);
  });
  sinalizacao.addEventListener('caiu', () => {
    const pedido = pedidoDeVolta({ codigo: codigoSala, id: meuId, chave: minhaChave });
    if (!pedido) {
      sairDaSala();
      return avisar('conexao_caiu');
    }
    voltarParaSala(pedido);
  });

  mesh.addEventListener('trilha', (e) => {
    const { id, slot, track } = e.detail;
    const pessoa = pessoas.get(id);
    if (!pessoa) return;
    if (pessoa.sons[slot]) pessoa.sons[slot].srcObject = new MediaStream([track]);
    else pessoa.trilhas[slot] = track;
    atualizarPessoa(id);
  });
  mesh.addEventListener('conexao', (e) => grade.mostrarSemConexao(e.detail.id, e.detail.falhou));
  mesh.addEventListener('estado', (e) => {
    const pessoa = pessoas.get(e.detail.id);
    if (!pessoa) return;
    pessoa.estado = e.detail.estado;
    atualizarPessoa(e.detail.id);
  });

  sinalizacao.enviar({ ...pedido, apelido: localStorage.getItem('apelido') });
}

// ---------- pessoas ----------

function adicionarPessoa(id, apelido, local) {
  if (pessoas.has(id)) return;
  grade.adicionar(id, apelido, local);
  const sons = {};
  if (!local) {
    for (const slot of ['microfone', 'somTela']) {
      sons[slot] = document.createElement('audio');
      sons[slot].autoplay = true;
      $('sons').append(sons[slot]);
    }
  }
  pessoas.set(id, { estado: {}, trilhas: {}, sons, local, apelido });
  if (!local) aplicarVolume(id);
  atualizarPessoa(id);
}

function atualizarPessoa(id) {
  const pessoa = pessoas.get(id);
  if (!pessoa) return;
  const estado = pessoa.local ? mesh.estado : pessoa.estado;
  const trilhas = pessoa.local ? locais : pessoa.trilhas;
  grade.mostrarVideo(id, escolherVisual(estado, trilhas));
  grade.mostrarMicDesligado(id, !estado.microfone);
  grade.mostrarSelo(id, textoSelo(pessoa.apelido, estado));
}

function aplicarVolume(id) {
  const pessoa = pessoas.get(id);
  const volume = volumeDe(volumes, pessoa.apelido);
  for (const [tipo, slot] of Object.entries(SOM_DO_VOLUME)) pessoa.sons[slot].volume = volume[tipo];
  grade.mostrarVolume(id, volume);
}

function mudarVolumeDe(id, tipo, valor) {
  const pessoa = pessoas.get(id);
  if (!pessoa || pessoa.local) return;
  volumes = mudarVolume(volumes, pessoa.apelido, tipo, valor);
  localStorage.setItem('volumes', JSON.stringify(volumes));
  // vale tambem para outro quadro com o mesmo apelido
  for (const [outroId, outra] of pessoas) if (!outra.local && outra.apelido === pessoa.apelido) aplicarVolume(outroId);
}

function removerPessoa(id) {
  const pessoa = pessoas.get(id);
  if (!pessoa) return;
  grade.remover(id);
  for (const som of Object.values(pessoa.sons)) som.remove();
  pessoas.delete(id);
}

// ---------- controles ----------

// Microfone e camera. Sem mesh (voltando para a sala) so a trilha local muda:
// o "entrou" manda tudo de novo aos amigos.
const { alternar } = criarAparelhos({
  locais,
  visita: () => visita,
  avisar,
  aoMudar: async (slot) => {
    await mesh?.trocarTrilha(slot, locais[slot]);
    mesh?.definirEstado({ [slot]: !!locais[slot] });
    atualizarPessoa(meuId);
    atualizarBotoes();
  },
});

$('botao-microfone').addEventListener('click', () => alternarMicrofone());
$('botao-camera').addEventListener('click', () => alternar('camera', ligarCamera, 'sem_camera'));

// Tela: escolhe no seletor proprio, captura e manda video + som do PC.
async function ligarTela() {
  let escolha;
  try {
    escolha = await abrirSeletor(
      window.screensquad.listarFontes(),
      somMarcado,
      localStorage.getItem('qualidade'),
      window.screensquad.somDoPrograma,
    );
  } catch {
    return avisar('sem_tela');
  }
  if (!escolha) return;
  await compartilhar(escolha);
}

// Captura a fonte escolhida (no seletor ou pelo atalho) e manda para todos.
async function compartilhar(escolha) {
  if (!codigoSala) return; // saiu da sala com o seletor aberto
  const minha = visita;
  somMarcado = escolha.comSom;
  const qualidade = obterQualidade(escolha.qualidade).id;
  localStorage.setItem('qualidade', qualidade);
  let captura;
  try {
    const modo = modoDoSom(escolha, window.screensquad.somDoPrograma);
    captura = await capturarTela(escolha.id, modo === 'pc', qualidade);
    if (modo === 'programa') {
      captura.audio = await somDoPrograma.ligar(escolha.id);
      if (!captura.audio) avisar('sem_som_programa');
    }
  } catch {
    desligar(captura?.video);
    somDoPrograma.desligar();
    return avisar('sem_tela');
  }
  if (visita !== minha) {
    // saiu da sala enquanto a captura abria
    desligar(captura.video);
    desligar(captura.audio);
    somDoPrograma.desligar();
    return;
  }
  if (captura.audio) console.info('som do proprio app excluido:', somProprioExcluido(captura.audio));
  locais.tela = captura.video;
  locais.somTela = captura.audio;
  window.screensquad.compartilhandoTela(true);
  // janela compartilhada fechou ou "Parar compartilhamento" do Windows
  captura.video.addEventListener('ended', () => {
    if (locais.tela === captura.video) desligarTela();
  });
  await mesh?.definirQualidadeTela(qualidade);
  await mesh?.trocarTrilha('tela', locais.tela);
  await mesh?.trocarTrilha('somTela', locais.somTela);
  mesh?.definirEstado({ tela: !!locais.tela, qualidade });
  atualizarPessoa(meuId);
  atualizarBotoes();
}

async function desligarTela() {
  const { tela, somTela } = locais;
  locais.tela = null;
  locais.somTela = null;
  window.screensquad.compartilhandoTela(false);
  if (mesh) {
    await mesh.trocarTrilha('tela', null);
    await mesh.trocarTrilha('somTela', null);
    mesh.definirEstado({ tela: false });
    atualizarPessoa(meuId);
  }
  desligar(tela);
  desligar(somTela);
  somDoPrograma.desligar();
  atualizarBotoes();
}

// enquanto o seletor/captura esta em andamento, ignora cliques repetidos
let telaOcupada = false;
$('botao-tela').addEventListener('click', async () => {
  if (telaOcupada) return;
  telaOcupada = true;
  try {
    await (locais.tela ? desligarTela() : ligarTela());
  } finally {
    telaOcupada = false;
  }
});

// ---------- queda da conexao ----------

// A conexao com o servidor caiu: desfaz as conexoes com os amigos (vao ser
// refeitas), mas mantem microfone, camera e tela, e entra de novo na sala.
function voltarParaSala(pedido) {
  reconectando = true;
  avisar('reconectando', true);
  ligarDestaqueFala(false);
  mesh?.fecharTudo();
  sinalizacao?.fechar?.(); // pode ser so a marca de "conectando"
  mesh = null;
  sinalizacao = null;
  for (const id of [...pessoas.keys()]) removerPessoa(id);
  // meuId fica: se cair de novo antes do "entrou", o pedido ainda diz quem eu era
  iniciar(pedido, true);
}

// ---------- destaque de quem fala ----------

function niveisDaSala() {
  if (locais.microfone !== trilhaMedida) {
    medidorLocal?.parar();
    medidorLocal = locais.microfone ? criarMedidorNivel(locais.microfone) : null;
    trilhaMedida = locais.microfone;
  }
  const remotos = mesh?.niveisDeVoz() ?? new Map();
  const niveis = new Map();
  for (const [id, pessoa] of pessoas) {
    if (pessoa.local) {
      if (microfoneAberto(locais.microfone)) niveis.set(id, medidorLocal.ler());
    } else if (pessoa.estado.microfone) niveis.set(id, remotos.get(id) ?? 0);
  }
  return niveis;
}

function ligarDestaqueFala(ligado) {
  clearInterval(relogioFala);
  // janela escondida (jogando): ninguem ve o destaque, nao precisa medir
  relogioFala = ligado ? setInterval(() => document.hidden || detectorFala.atualizar(niveisDaSala()), 100) : null;
  if (ligado) return;
  detectorFala.atualizar(new Map());
  medidorLocal?.parar();
  medidorLocal = null;
  trilhaMedida = null;
}

// ---------- atalhos ----------

// O processo principal so le o teclado dentro da sala e com o painel fechado.
function ativarAtalhos(ligado) {
  window.screensquad.definirAtalhos(ligado ? atalhos : null);
}

$('botao-atalhos').addEventListener('click', async () => {
  ativarAtalhos(false);
  const escolha = await abrirPainelAtalhos({
    atalhos,
    telas: window.screensquad.listarTelas(),
    telaPadrao: localStorage.getItem('telaAtalho'),
  });
  atalhos = escolha.atalhos;
  localStorage.setItem('atalhos', JSON.stringify(atalhos));
  localStorage.setItem('telaAtalho', String(escolha.telaPadrao));
  if (mesh) ativarAtalhos(true);
});

// Microfone fechado pelo "falar" (trilha desligada) so abre de novo; aberto, desliga de vez.
function alternarMicrofone() {
  if (locais.microfone && !microfoneAberto(locais.microfone)) return abrirOuFecharMicrofone(true);
  return alternar('microfone', ligarMicrofone, 'sem_microfone');
}

function abrirOuFecharMicrofone(aberto) {
  locais.microfone.enabled = aberto;
  mesh?.definirEstado({ microfone: aberto });
  atualizarPessoa(meuId);
  atualizarBotoes();
}

async function compartilharTelaDoAtalho() {
  let fonte;
  try {
    fonte = escolherTela(await window.screensquad.listarTelas(), localStorage.getItem('telaAtalho'));
  } catch {
    fonte = null;
  }
  if (!fonte) return avisar('sem_tela');
  await compartilhar({ id: fonte.id, comSom: somMarcado, qualidade: localStorage.getItem('qualidade') });
}

const acoesDoAtalho = {
  'alternar-microfone': async () => {
    await alternarMicrofone();
    toc(microfoneAberto(locais.microfone));
  },
  'abrir-microfone': async () => {
    if (!locais.microfone) await alternar('microfone', ligarMicrofone, 'sem_microfone');
    else abrirOuFecharMicrofone(true);
  },
  'fechar-microfone': async () => {
    if (locais.microfone) abrirOuFecharMicrofone(false);
  },
  'alternar-tela': async () => {
    if (telaOcupada) return;
    telaOcupada = true;
    try {
      await (locais.tela ? desligarTela() : compartilharTelaDoAtalho());
    } finally {
      telaOcupada = false;
    }
    toc(!!locais.tela);
  },
};

// Uma acao por vez, na ordem das teclas: soltar o "falar" espera o microfone
// terminar de ligar, senao ele ficaria aberto.
let filaAtalhos = Promise.resolve();
window.screensquad.aoAtalho((nome, apertado) => {
  const acao = acoesDoAtalho[acaoDoAtalho(nome, apertado)];
  if (!acao) return;
  // vale tambem voltando para a sala: soltar o "falar" tem que fechar o microfone
  filaAtalhos = filaAtalhos.then(() => codigoSala && acao()).catch(() => {});
});

$('botao-copiar').addEventListener('click', async () => {
  await navigator.clipboard.writeText(codigoSala);
  $('botao-copiar').textContent = 'Copiado';
  setTimeout(() => ($('botao-copiar').textContent = 'Copiar'), 1500);
});

$('botao-sair').addEventListener('click', () => sairDaSala());

// ---------- tela cheia ----------
// A grade decide o que aparece; aqui so liga a tela cheia do Windows e a
// barra flutuante (a mesma barra de baixo, por cima da imagem).

async function entrarTelaCheia(id) {
  grade.entrarTelaCheia(id);
  telas.sala.classList.add('tela-cheia');
  barraFlutuante.mexeu();
  try {
    await telas.sala.requestFullscreen();
  } catch {
    // sem tela cheia do Windows: continua ocupando a janela inteira
  }
}

function sairTelaCheia() {
  if (grade.telaCheiaId !== null) grade.sairTelaCheia();
  telas.sala.classList.remove('tela-cheia');
  barraFlutuante.parar();
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

$('botao-sair-tela-cheia').addEventListener('click', () => sairTelaCheia());
// Esc ou o Windows tiraram a tela cheia
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && telas.sala.classList.contains('tela-cheia')) sairTelaCheia();
});
telas.sala.addEventListener('mousemove', () => {
  if (telas.sala.classList.contains('tela-cheia')) barraFlutuante.mexeu();
});

function atualizarBotoes() {
  $('botao-microfone').setAttribute('aria-pressed', String(microfoneAberto(locais.microfone)));
  $('botao-camera').setAttribute('aria-pressed', String(!!locais.camera));
  $('botao-tela').setAttribute('aria-pressed', String(!!locais.tela));
}

function sairDaSala() {
  visita++;
  reconectando = false;
  minhaChave = null;
  ligarDestaqueFala(false);
  ativarAtalhos(false);
  sairTelaCheia();
  mesh?.fecharTudo();
  sinalizacao?.fechar?.(); // pode ser so a marca de "conectando"
  mesh = null;
  sinalizacao = null;
  window.screensquad.compartilhandoTela(false);
  for (const slot of Object.keys(locais)) {
    desligar(locais[slot]);
    locais[slot] = null;
  }
  somDoPrograma.desligar();
  for (const id of [...pessoas.keys()]) removerPessoa(id);
  meuId = null;
  codigoSala = null;
  atualizarBotoes();
  irParaInicio();
}

// ---------- versao nova ----------

// O app instalado baixa a versao nova sozinho e instala ao fechar; a faixa na
// tela inicial deixa reiniciar na hora. Na sala nao aparece (nao atrapalha o jogo).
function mostrarAtualizacao(versao) {
  if (!versao) return;
  $('texto-atualizacao').textContent = textoAtualizacao(versao);
  $('atualizacao').hidden = false;
}
$('botao-atualizar').addEventListener('click', () => window.screensquad.instalarAtualizacao());
window.screensquad.aoAtualizacaoPronta(mostrarAtualizacao);
window.screensquad.versaoPronta().then(mostrarAtualizacao);

// ---------- comeco ----------

if (localStorage.getItem('apelido')) irParaInicio();
else mostrar('apelido');
