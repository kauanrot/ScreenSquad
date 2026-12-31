// Liga as pecas da interface. Nao guarda regra propria: decisoes, calculos
// e textos ficam nos modulos com teste (sinalizacao, mesh, midia, grade, avisos).

import { Sinalizacao } from './sinalizacao.js';
import { Mesh, SLOTS } from './mesh.js';
import { criarAparelhos } from './aparelhos.js';
import { ligarMicrofone, ligarCamera, capturarTela, somProprioExcluido, desligar } from './midia.js';
import { abrirSeletor } from './seletor.js';
import { abrirMenu } from './menu.js';
import { Grade, escolherVisual, textoSelo, mostrandoTela, textoLegenda, textoFalando } from './grade.js';
import { PainelVolume } from './painel-volume.js';
import { criarPerfil, criarConversa, criarFotosDosAmigos, nomesNaSala, perfilDeAgora } from './perfil.js';
import { PainelPerfil } from './painel-perfil.js';
import { prepararFoto } from './foto.js';
import { mostrarAvatar } from './avatar.js';
import { ligarAnimacoes, trocarTela, vaiParaFrente } from './animacao.js';
import { mostrarNovidades } from './novidades.js';
import { ligarFundo } from './fundo.js';
import { criarCasa, fazerPedido, lerServidor, guardarServidor } from './casa.js';
import { TelaInicio, TelaCriar } from './inicio.js';
import { PainelMembros } from './painel-membros.js';
import { PainelServidor } from './painel-servidor.js';
import { Convite } from './convite.js';
import { mostrarEmblema } from './emblema.js';
import { confirmar } from './confirmar.js';
import { obterQualidade } from './qualidade.js';
import { ocultarAposInatividade } from './inatividade.js';
import { textoAviso, textoAtualizacao, textoPessoas } from './avisos.js';
import { conectarComEspera } from './servidor.js';
import { lerAtalhos, acaoDoAtalho, escolherTela, criarToc, microfoneAberto } from './atalhos.js';
import { abrirPainelAtalhos } from './painel-atalhos.js';
import { SOM_DO_VOLUME, lerVolumes, volumeDe, mudarVolume } from './volume.js';
import { criarDetectorFala, criarMedidorNivel } from './fala.js';
import { LIMITE_VOLTA_MS, pedidoDeVolta, avisoDaVolta, estadoDasTrilhas } from './reconexao.js';
import { modoDoSom, criarSomDoPrograma } from './som-programa.js';

const $ = (id) => document.getElementById(id);
const { servidor, soTurn } = window.screensquad;

const telas = {
  perfil: $('tela-perfil'),
  chave: $('tela-chave'),
  inicio: $('tela-inicio'),
  criar: $('tela-criar'),
  sala: $('tela-sala'),
};

ligarAnimacoes($('opcao-animacoes'));
ligarFundo(document.body, { avisar });

const perfil = criarPerfil({
  armazenamento: localStorage,
  ponte: window.screensquad,
  pedir: criarConversa({ criar: () => new Sinalizacao(servidor) }),
});
const painelPerfil = new PainelPerfil(document.body, {
  perfil,
  preparar: prepararFoto,
  copiar,
  mostrar,
  avisar,
  aoFechar: (modo) => {
    if (modo === 'sala') return atualizarPerfis();
    esconderAviso(); // ex.: a chave errada de antes
    irParaInicio();
  },
});
const fotosDosAmigos = criarFotosDosAmigos({
  pedir: (deQuem) => {
    const sinal = sinalDoServidor();
    sinal?.enviar({ tipo: 'foto', perfil: deQuem });
    return !!sinal;
  },
  aoChegar: (deQuem, foto) => {
    mostrarServidor();
    painelServidor.atualizar(meuServidor, meuPerfil);
    for (const [id, pessoa] of pessoas) if (pessoa.perfil === deQuem && !pessoa.local) grade.mostrarFoto(id, foto);
  },
});

const grade = new Grade($('grade'), undefined, {
  aoPedirTelaCheia: (id) => entrarTelaCheia(id),
  aoSairTelaCheia: () => sairTelaCheia(),
  aoMudarGrande: (id) => mudouGrande(id),
});
const painelVolume = new PainelVolume($('painel-volume'), {
  aoMudarVolume: (id, tipo, valor) => mudarVolumeDe(id, tipo, valor),
  aoAlternar: (aberto) => $('botao-volume').setAttribute('aria-expanded', String(aberto)),
});
// com alguem grande, os controles somem depois de 3 s sem mexer
const controles = ocultarAposInatividade(telas.sala, {
  segurar: () => painelVolume.aberto || painelMembros.aberto || painelPerfil.naSala || !!document.querySelector('.seletor:not([inert])'),
});
// ---------- servidor fixo ----------
let { servidor: meuServidor, eu: meuPerfil } = lerServidor(localStorage); // undefined: ainda nao se sabe
let ligada = null; // conexao da tela inicial: null (tentando), true ou false
let chaveCarregada = false;
let chaveDaCasa = null;
let recemCriado = false;
const casa = criarCasa({
  criar: () => new Sinalizacao(servidor),
  // outro PC pode ter mudado o nome ou a foto, e quem acabou de chegar ainda nao tem perfil la
  antes: async () => {
    if (await perfil.sincronizar()) mostrarMeuPerfil();
  },
  aoServidor: recebeuServidor,
  aoFora: (motivo) => {
    recebeuServidor(null);
    avisar(motivo);
  },
  aoFoto: (msg) => fotosDosAmigos.receber(msg),
  aoLigar: (sim) => {
    ligada = sim;
    if (sim) fotosDosAmigos.recomecar();
    mostrarServidor();
  },
});
const fotoDoMembro = (m) => (m.perfil === meuPerfil ? perfil.dados().foto : fotosDosAmigos.obter(m.perfil, m.foto));
const telaInicio = new TelaInicio(document.body, {
  aoEntrar: () => entrarNoServidor(),
  aoCriar: () => {
    mostrar('criar');
    telaCriar.abrir();
  },
  aoUsarCodigo: usarCodigo,
  aoEditar: () => painelServidor.abrir(meuServidor, meuPerfil),
  aoSair: sairDoServidor,
  aoDonoTrocar: () => avisar('dono_nao_sai'),
  fotoDe: fotoDoMembro,
  copiar,
});
const telaCriar = new TelaCriar(document.body, {
  aoCriar: async (dados) => {
    if (!(await tentarPedido({ tipo: 'criar-servidor', ...dados }))) return;
    recemCriado = true;
    await entrarNoServidor();
  },
  aoVoltar: () => irParaInicio(),
  avisar,
});
const painelMembros = new PainelMembros($('painel-membros'), {
  fotoDe: fotoDoMembro,
  copiar,
  aoGerir: () => {
    painelMembros.fechar();
    if (meuServidor.dono === meuPerfil) painelServidor.abrir(meuServidor, meuPerfil);
    else sairDoServidor();
  },
  aoEditarPerfil: () => {
    painelMembros.fechar();
    painelPerfil.abrir('sala');
  },
  aoAlternar: (aberto) => {
    $('botao-membros').setAttribute('aria-expanded', String(aberto));
    mostrarMembros();
  },
});
const painelServidor = new PainelServidor({ pedir: pedirAoServidor, confirmar, avisar, fotoDe: fotoDoMembro });
const convite = new Convite(document.body, { copiar });

let sinalizacao = null;
let mesh = null;
let meuId = null;
let servidorSala = null; // id do servidor em que estou agora
let minhaChave = null; // o servidor da ao entrar; prova quem eu era se a conexao cair
let reconectando = false;
const locais = { microfone: null, camera: null, tela: null, somTela: null };
let visita = 0; // muda ao sair da sala: o que ainda estava abrindo nao vale mais
let somMarcado = true; // lembra a ultima escolha do "Incluir som"
// janela com som: so o som do programa dela
const somDoPrograma = criarSomDoPrograma({ ponte: window.screensquad });
// id -> { apelido, nome (o mostrado), perfil, estado, trilhas: { camera, tela }, sons: { microfone, somTela } }
const pessoas = new Map();
let temporizadorAviso = null;
let atalhos = lerAtalhos(localStorage.getItem('atalhos'));
// volume de cada amigo, pelo perfil, so para mim
let volumes = lerVolumes(localStorage.getItem('volumes'));
// destaque de quem fala: le os niveis a cada 100 ms enquanto estou na sala
const falando = new Set();
const detectorFala = criarDetectorFala({ aoMudar: (id, fala) => mostrarFala(id, fala) });
let relogioFala = null;
let medidorLocal = null;
let trilhaMedida = null;
const toc = criarToc();

// ---------- telas ----------

let telaAtual = null; // nome da tela na frente
let fecharNovidades = () => {};

function mostrar(nome) {
  // voltando de uma queda, o perfil aberto por cima da sala continua aberto
  const ficaAberto = nome === 'sala' && painelPerfil.naSala;
  for (const [chave, el] of Object.entries(telas)) el.hidden = chave !== nome && !(ficaAberto && chave === 'perfil');
  const primeira = telaAtual === 'perfil' && painelPerfil.modo === 'primeira';
  trocarTela(telas[telaAtual] ?? null, telas[nome], { frente: vaiParaFrente(telaAtual, nome, primeira) });
  telaAtual = nome;
  if (nome === 'sala') fecharNovidades(); // na chamada nada cobre os amigos
}

// fixo: fica na tela ate esconderAviso() (ex.: esperando o servidor responder)
function avisar(motivo, fixo = false) {
  const el = $('aviso');
  el.textContent = textoAviso(motivo);
  el.classList.toggle('esperando', fixo);
  el.hidden = false;
  clearTimeout(temporizadorAviso);
  if (!fixo) temporizadorAviso = setTimeout(() => (el.hidden = true), 5000);
}

function esconderAviso() {
  clearTimeout(temporizadorAviso);
  $('aviso').hidden = true;
}

function copiar(texto) {
  return navigator.clipboard.writeText(texto);
}

function irParaInicio() {
  telaInicio.travar(false);
  telaInicio.trocar(false);
  mostrarMeuPerfil();
  mostrar('inicio');
  abrirCasa();
}

// ---------- perfil ----------

function mostrarMeuPerfil() {
  const { nome, foto, cor } = perfil.dados();
  $('nome-apelido').textContent = nome;
  mostrarAvatar($('meu-avatar'), nome, foto, cor);
}

$('botao-editar-perfil').addEventListener('click', () => painelPerfil.abrir('editar'));

// ---------- meu servidor ----------

// Conexao que fica aberta na tela inicial; na sala, a da sala faz o mesmo papel.
function abrirCasa() {
  if (!chaveCarregada) return mostrarServidor();
  const chave = perfil.chave();
  if (!chave) {
    // sem chave neste PC: a tela aparece e o clique explica
    ligada = true;
    return recebeuServidor(null);
  }
  if (chaveDaCasa && chaveDaCasa !== chave) recebeuServidor(undefined, null); // virou outro perfil
  chaveDaCasa = chave;
  casa.abrir(chave);
  mostrarServidor();
}

function recebeuServidor(novo, eu = meuPerfil) {
  meuServidor = novo;
  meuPerfil = eu;
  guardarServidor(localStorage, novo, eu);
  painelServidor.atualizar(novo, eu);
  mostrarServidor();
}

function mostrarServidor() {
  telaInicio.mostrar({ servidor: meuServidor, eu: meuPerfil, ligada });
  if (!meuServidor || !servidorSala) return;
  atualizarPerfis();
  mostrarEmblema($('emblema-sala'), meuServidor);
  $('nome-sala').textContent = meuServidor.nome;
  mostrarMembros();
  mostrarConvite();
}

function mostrarConvite() {
  convite.mostrar({
    servidor: servidorSala ? meuServidor : null,
    eu: perfil.dados(),
    recem: recemCriado,
    grande: grade.ampliadoId !== null,
  });
}

function mostrarMembros() {
  if (!painelMembros.aberto || !meuServidor) return;
  const atividades = new Map();
  for (const [id, p] of pessoas) {
    const estado = p.local ? mesh?.estado ?? {} : p.estado;
    atividades.set(p.perfil, { tela: !!estado.tela, camera: !!estado.camera, microfone: !!estado.microfone, falando: falando.has(id) });
  }
  painelMembros.mostrar(meuServidor, meuPerfil, atividades);
}

const sinalDoServidor = () => (sinalizacao?.enviar ? sinalizacao : casa.sinal());

async function pedirAoServidor(msg) {
  if (!perfil.chave()) throw new Error('sem_chave');
  return fazerPedido(sinalDoServidor(), msg);
}

// true se deu certo; se nao, avisa o motivo
async function tentarPedido(msg) {
  try {
    await pedirAoServidor(msg);
    return true;
  } catch (erro) {
    avisar(erro.message);
    return false;
  }
}

async function usarCodigo(codigo) {
  if (meuServidor) {
    const sim = await confirmar({
      titulo: 'Trocar de servidor?',
      texto: `Você sai de ${meuServidor.nome}. Para voltar, vai precisar do código dele.`,
      acao: 'Trocar',
    });
    if (!sim) return;
  }
  telaInicio.travar(true);
  if (await tentarPedido({ tipo: 'usar-codigo', codigo })) telaInicio.trocar(false);
  telaInicio.travar(false);
}

async function sairDoServidor() {
  const sim = await confirmar({
    titulo: `Sair de ${meuServidor.nome}?`,
    texto: 'Você deixa de ser membro. Para voltar, vai precisar do código.',
    acao: 'Sair do servidor',
    perigo: true,
  });
  if (sim) await tentarPedido({ tipo: 'sair-do-servidor' });
}

const entrarNoServidor = () => iniciar({ tipo: 'entrar', servidor: meuServidor.id });

$('botao-membros').addEventListener('click', () => {
  painelPerfil.fecharNaSala();
  painelMembros.alternar();
});

// ---------- entrar na sala ----------

// volta: entrando de novo depois de uma queda (ver voltarParaSala)
async function iniciar(pedido, volta = false) {
  if (sinalizacao) return; // ja conectando
  telaInicio.travar(true);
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
    irParaInicio();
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
    const { id, participantes, servidor: onde } = e.detail;
    const eu = perfil.dados();
    meuId = id;
    servidorSala = onde.id;
    casa.fechar();
    ligada = null;
    fotosDosAmigos.recomecar();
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
    mesh.definirIceServers(e.detail.iceServers, soTurn);
    adicionarPessoa({ id, apelido: eu.nome, perfil: e.detail.perfil, cor: eu.cor }, true);
    grade.mostrarFoto(id, eu.foto);
    for (const p of participantes) {
      adicionarPessoa(p, false);
      mesh.conectarCom(p.id);
    }
    recebeuServidor(onde, e.detail.perfil);
    atualizarBotoes();
    mostrar('sala');
    ativarAtalhos(true);
    ligarDestaqueFala(true);
    if (perfil.pendente()) perfil.sincronizar(); // mudou o perfil bem na queda
  });

  sinalizacao.addEventListener('chegou', (e) => adicionarPessoa(e.detail, false));
  sinalizacao.addEventListener('foto', (e) => fotosDosAmigos.receber(e.detail));
  sinalizacao.addEventListener('saiu', (e) => {
    mesh.remover(e.detail.id);
    removerPessoa(e.detail.id);
  });
  sinalizacao.addEventListener('sinal', (e) => mesh.receberSinal(e.detail.de, e.detail.dados));
  sinalizacao.addEventListener('servidor', (e) => recebeuServidor(e.detail.servidor));
  // removido, excluido, saiu ou entrou por outro PC: sai de vez, sem tentar voltar
  sinalizacao.addEventListener('fora', (e) => {
    const { motivo } = e.detail;
    if (motivo !== 'outro_pc') recebeuServidor(null);
    sairDaSala();
    avisar(motivo);
  });
  sinalizacao.addEventListener('erro', (e) => {
    const eraVolta = reconectando;
    sairDaSala();
    avisar(eraVolta ? avisoDaVolta(e.detail.motivo) : e.detail.motivo);
  });
  sinalizacao.addEventListener('caiu', () => {
    const pedido = pedidoDeVolta({ servidor: servidorSala, id: meuId, chave: minhaChave });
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

  sinalizacao.enviar({ ...pedido, apelido: perfil.dados().nome, identidade: perfil.chave() ?? undefined });
}

// ---------- pessoas ----------

// foto: versao da foto do perfil (0: sem foto); app 0.4 entra sem perfil
function adicionarPessoa({ id, apelido, perfil: deQuem = null, foto = 0, cor = null }, local) {
  if (pessoas.has(id)) return;
  grade.adicionar(id, apelido, local);
  grade.mostrarCor(id, cor);
  const sons = {};
  if (!local) {
    for (const slot of ['microfone', 'somTela']) {
      sons[slot] = document.createElement('audio');
      sons[slot].autoplay = true;
      $('sons').append(sons[slot]);
    }
  }
  pessoas.set(id, { estado: {}, trilhas: {}, sons, local, apelido, nome: apelido, perfil: deQuem });
  if (!local) {
    painelVolume.adicionar(id, apelido);
    aplicarVolume(id);
    grade.mostrarFoto(id, fotosDosAmigos.obter(deQuem, foto));
  }
  atualizarPessoa(id);
  atualizarNomes();
}

// alguem mudou nome, foto ou cor no meio da chamada
function atualizarPerfis() {
  if (!meuServidor) return;
  for (const [id, pessoa] of pessoas) {
    const novo = perfilDeAgora(pessoa, meuServidor.membros, perfil.dados(), fotoDoMembro);
    if (!novo) continue;
    pessoa.apelido = novo.nome;
    grade.mudarApelido(id, novo.nome);
    if (novo.cor !== undefined) grade.mostrarCor(id, novo.cor);
    if (novo.foto !== undefined) grade.mostrarFoto(id, novo.foto);
  }
  atualizarNomes();
  mostrarMembros();
}

// dois com o mesmo nome aparecem diferentes; quando um sai, o outro volta ao normal
function atualizarNomes() {
  const lista = [...pessoas].map(([id, p]) => ({ id, apelido: p.apelido, perfil: p.perfil }));
  for (const [id, nome] of nomesNaSala(lista)) {
    if (pessoas.get(id).nome === nome) continue;
    pessoas.get(id).nome = nome;
    grade.mudarNome(id, nome);
    painelVolume.mudarNome(id, nome);
    atualizarPessoa(id);
  }
}

function atualizarPessoa(id) {
  const pessoa = pessoas.get(id);
  if (!pessoa) return;
  const estado = pessoa.local ? mesh.estado : pessoa.estado;
  const trilhas = pessoa.local ? locais : pessoa.trilhas;
  const comTela = mostrandoTela(estado, trilhas);
  grade.mostrarVideo(id, escolherVisual(estado, trilhas));
  grade.mostrarTela(id, comTela);
  painelVolume.mostrarTela(id, comTela);
  grade.mostrarMicDesligado(id, !estado.microfone);
  grade.mostrarSelo(id, textoSelo(estado));
  atualizarTopo();
}

function aplicarVolume(id) {
  const pessoa = pessoas.get(id);
  const volume = volumeDe(volumes, pessoa.apelido, pessoa.perfil);
  for (const [tipo, slot] of Object.entries(SOM_DO_VOLUME)) pessoa.sons[slot].volume = volume[tipo];
  painelVolume.mostrarVolume(id, volume);
}

function mudarVolumeDe(id, tipo, valor) {
  const pessoa = pessoas.get(id);
  if (!pessoa || pessoa.local) return;
  volumes = mudarVolume(volumes, pessoa.apelido, tipo, valor, pessoa.perfil);
  localStorage.setItem('volumes', JSON.stringify(volumes));
  // vale tambem para outro quadro da mesma pessoa
  const dono = (p) => p.perfil ?? p.apelido;
  for (const [outroId, outra] of pessoas) if (!outra.local && dono(outra) === dono(pessoa)) aplicarVolume(outroId);
}

function removerPessoa(id) {
  const pessoa = pessoas.get(id);
  if (!pessoa) return;
  grade.remover(id);
  for (const som of Object.values(pessoa.sons)) som.remove();
  painelVolume.remover(id);
  mostrarFala(id, false);
  pessoas.delete(id);
  atualizarNomes();
  atualizarTopo();
}

// ---------- imagem grande ----------

function mudouGrande(id) {
  telas.sala.classList.toggle('com-grande', id !== null);
  if (id === null) controles.parar();
  else controles.mexeu();
  atualizarTopo();
}

// em cima: de quem e a imagem grande, ou quantas pessoas estao na sala
function atualizarTopo() {
  const grande = pessoas.get(grade.ampliadoId);
  const estado = grande?.local ? mesh?.estado : grande?.estado;
  $('legenda').textContent = grande ? textoLegenda(grande.nome, estado, grande.local) : textoPessoas(pessoas.size);
  $('botao-tela-cheia').disabled = grade.alvoTelaCheia() === null;
  mostrarMembros();
  mostrarConvite();
}

// aviso pequeno com quem fala, para quando os controles estao escondidos
function mostrarFala(id, fala) {
  grade.mostrarFalando(id, fala);
  if (fala) falando.add(id);
  else falando.delete(id);
  const texto = textoFalando([...falando].map((f) => pessoas.get(f)?.nome).filter(Boolean));
  $('quem-fala').textContent = texto ?? '';
  $('quem-fala').hidden = !texto;
  mostrarMembros();
}

for (const evento of ['mousemove', 'mousedown', 'keydown', 'focusin']) {
  document.addEventListener(evento, () => grade.ampliadoId !== null && controles.mexeu(), true);
}

// ---------- volume ----------

$('botao-volume').addEventListener('click', () => {
  painelPerfil.fecharNaSala();
  painelVolume.alternar();
});
document.addEventListener('click', (e) => {
  if (!e.target.closest?.('#painel-volume, #botao-volume')) painelVolume.fechar();
  if (!e.target.closest?.('#painel-membros, #botao-membros')) painelMembros.fechar();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  painelVolume.fechar();
  painelMembros.fechar();
  painelPerfil.fecharNaSala();
});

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
// Ja compartilhando, troca: a tela de antes continua ate a nova abrir.
async function ligarTela() {
  let escolha;
  try {
    escolha = await abrirSeletor(
      window.screensquad.listarFontes(),
      somMarcado,
      localStorage.getItem('qualidade'),
      locais.tela ? 'Trocar para qual tela?' : undefined,
    );
  } catch {
    return avisar('sem_tela');
  }
  if (!escolha) return;
  await compartilhar(escolha);
}

// Captura a fonte escolhida (no seletor ou pelo atalho) e manda para todos.
// Com outra ja no ar, a nova entra no mesmo canal: ninguem ve o
// compartilhamento parar. Se a nova falhar, a de antes continua.
async function compartilhar(escolha) {
  if (!servidorSala) return; // saiu da sala com o seletor aberto
  const minha = visita;
  somMarcado = escolha.comSom;
  const qualidade = obterQualidade(escolha.qualidade).id;
  localStorage.setItem('qualidade', qualidade);
  const modo = modoDoSom(escolha);
  let captura;
  try {
    captura = await capturarTela(escolha.id, modo === 'pc', qualidade);
  } catch {
    return avisar('sem_tela');
  }
  if (modo === 'programa') {
    captura.audio = await somDoPrograma.ligar(escolha.id).catch(() => null);
    if (!captura.audio) avisar('sem_som_programa');
  } else somDoPrograma.desligar(); // o som do programa de antes
  if (visita !== minha) {
    // saiu da sala enquanto a captura abria
    desligar(captura.video);
    desligar(captura.audio);
    somDoPrograma.desligar();
    return;
  }
  if (captura.audio) console.info('som do proprio app excluido:', somProprioExcluido(captura.audio));
  const antes = { ...locais };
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
  desligar(antes.tela);
  desligar(antes.somTela);
  atualizarPessoa(meuId);
  atualizarBotoes();
}

async function desligarTela() {
  const { tela, somTela } = locais;
  locais.tela = null;
  locais.somTela = null;
  window.screensquad.compartilhandoTela(false);
  somDoPrograma.desligar();
  if (mesh) {
    // a janela de antes pode fechar bem na hora da troca: vale o que estiver no ar
    await mesh.trocarTrilha('tela', locais.tela);
    await mesh?.trocarTrilha('somTela', locais.somTela);
    mesh?.definirEstado({ tela: !!locais.tela });
    atualizarPessoa(meuId);
  }
  desligar(tela);
  desligar(somTela);
  atualizarBotoes();
}

// enquanto o seletor/captura esta em andamento, ignora cliques repetidos
let telaOcupada = false;
async function mexerNaTela(acao) {
  if (telaOcupada) return;
  telaOcupada = true;
  try {
    await acao();
  } finally {
    telaOcupada = false;
  }
}
$('botao-tela').addEventListener('click', () => mexerNaTela(() => (locais.tela ? desligarTela() : ligarTela())));

// Botao direito no botao da tela ou no meu quadro, enquanto compartilho
let fecharMenuTela = () => {};
function abrirMenuTela(e) {
  if (!locais.tela) return;
  e.preventDefault();
  fecharMenuTela = abrirMenu({ x: e.clientX, y: e.clientY }, [
    { texto: 'Trocar de tela', acao: () => mexerNaTela(ligarTela) },
    { texto: 'Parar de compartilhar', acao: () => mexerNaTela(desligarTela) },
  ]);
}
$('botao-tela').addEventListener('contextmenu', abrirMenuTela);
$('grade').addEventListener('contextmenu', (e) => {
  const id = e.target.closest('.palco') ? grade.ampliadoId : e.target.closest('.quadro')?.dataset.id;
  if (id && id === meuId) abrirMenuTela(e);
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
    await mexerNaTela(() => (locais.tela ? desligarTela() : compartilharTelaDoAtalho()));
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
  filaAtalhos = filaAtalhos.then(() => servidorSala && acao()).catch(() => {});
});

$('botao-sair').addEventListener('click', () => sairDaSala());

// ---------- tela cheia ----------
// A grade decide o que aparece; aqui so liga a tela cheia do Windows.

async function entrarTelaCheia(id) {
  grade.entrarTelaCheia(id);
  marcarTelaCheia(true);
  try {
    // a pagina toda: as janelas e os avisos ficam fora da sala no HTML
    await document.documentElement.requestFullscreen();
  } catch {
    // sem tela cheia do Windows: continua com a imagem grande na janela
  }
}

function sairTelaCheia() {
  if (grade.telaCheiaId !== null) grade.sairTelaCheia();
  marcarTelaCheia(false);
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

function marcarTelaCheia(ligada) {
  const botao = $('botao-tela-cheia');
  telas.sala.classList.toggle('tela-cheia', ligada);
  botao.setAttribute('aria-pressed', String(ligada));
  botao.title = ligada ? 'Sair da tela cheia' : 'Tela cheia';
}

$('botao-tela-cheia').addEventListener('click', () => {
  if (grade.telaCheiaId !== null) return sairTelaCheia();
  const alvo = grade.alvoTelaCheia();
  if (alvo !== null) entrarTelaCheia(alvo);
});
// Esc ou o Windows tiraram a tela cheia
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && telas.sala.classList.contains('tela-cheia')) sairTelaCheia();
});

function atualizarBotoes() {
  $('botao-microfone').setAttribute('aria-pressed', String(microfoneAberto(locais.microfone)));
  $('botao-camera').setAttribute('aria-pressed', String(!!locais.camera));
  $('botao-tela').setAttribute('aria-pressed', String(!!locais.tela));
  $('botao-tela').title = locais.tela ? 'Parar de compartilhar (botão direito: trocar de tela)' : 'Compartilhar tela';
  if (!locais.tela) fecharMenuTela();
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
  painelVolume.fechar();
  painelMembros.fechar();
  painelPerfil.fecharNaSala();
  painelServidor.fechar();
  meuId = null;
  servidorSala = null;
  recemCriado = false;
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

fecharNovidades = mostrarNovidades(); // antes de qualquer nome ser salvo aqui

// quem vem da 0.4 confirma o nome uma vez, na tela que diz o que o dono do app recebe
if (perfil.dados().nome && perfil.confirmado()) irParaInicio();
else painelPerfil.abrir('primeira');
perfil.carregar().then(async () => {
  chaveCarregada = true;
  if (!telas.inicio.hidden) return abrirCasa();
  // o PC perdeu o nome mas tinha a chave: nao precisa perguntar quem e
  if ((await perfil.sincronizar()) && !telas.perfil.hidden && painelPerfil.modo === 'primeira') irParaInicio();
});
