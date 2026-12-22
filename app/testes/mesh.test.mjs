import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Mesh, SLOTS, ordenarCodecs } from '../renderer/js/mesh.js';
import { ConexaoFalsa, SinalizacaoFalsa, trilhaFalsa, esperar, CODECS_VIDEO } from './falsos.mjs';

function novo(codecs = CODECS_VIDEO) {
  const sinal = new SinalizacaoFalsa();
  const mesh = new Mesh(sinal, (cfg) => new ConexaoFalsa(cfg), (kind) => (kind === 'video' ? codecs : []));
  return { sinal, mesh };
}

const tipos = (lista) => lista.map((c) => c.mimeType);

test('ordenarCodecs poe H264 primeiro mantendo a ordem do resto', () => {
  assert.deepEqual(tipos(ordenarCodecs(CODECS_VIDEO)), ['video/H264', 'video/H264', 'video/VP8', 'video/VP9']);
  assert.equal(ordenarCodecs(CODECS_VIDEO)[0].sdpFmtpLine, 'profile-level-id=42e01f');
});

test('ordenarCodecs sem H264 devolve a mesma ordem', () => {
  const semH264 = [{ mimeType: 'video/VP8' }, { mimeType: 'video/VP9' }];
  assert.deepEqual(ordenarCodecs(semH264), semH264);
});

test('conectarCom prefere H264 nos dois canais de video e nao mexe no audio', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  const [mic, cam, tela, som] = ultima().transceivers;
  assert.equal(cam.preferencias[0].mimeType, 'video/H264');
  assert.equal(tela.preferencias[0].mimeType, 'video/H264');
  assert.equal(mic.preferencias, null);
  assert.equal(som.preferencias, null);
});

test('quem responde tambem prefere H264', async () => {
  const { mesh } = novo();
  await mesh.receberSinal('b', { descricao: { type: 'offer', sdp: 'x' } });
  assert.equal(ultima().transceivers[2].preferencias[0].mimeType, 'video/H264');
});

test('sem codecs conhecidos nao chama setCodecPreferences', async () => {
  const { mesh } = novo([]);
  await mesh.conectarCom('b');
  assert.equal(ultima().transceivers[1].preferencias, null);
});

test('falha em setCodecPreferences nao impede a conexao', async () => {
  const { sinal, mesh } = novo();
  const original = ConexaoFalsa.prototype.addTransceiver;
  ConexaoFalsa.prototype.addTransceiver = function (k, o) {
    const t = original.call(this, k, o);
    t.setCodecPreferences = () => {
      throw new Error('InvalidModificationError');
    };
    return t;
  };
  try {
    await mesh.conectarCom('b');
  } finally {
    ConexaoFalsa.prototype.addTransceiver = original;
  }
  assert.equal(sinal.sinaisPara('b')[0].dados.descricao.type, 'offer');
});

const ultima = () => ConexaoFalsa.instancias.at(-1);

test('SLOTS tem a ordem dos canais', () => {
  assert.deepEqual(SLOTS, ['microfone', 'camera', 'tela', 'somTela']);
});

test('conexao usa o STUN do Google', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  assert.deepEqual(ultima().config, { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
});

test('conectarCom cria 4 transceivers na ordem audio, video, video, audio e envia oferta', async () => {
  const { sinal, mesh } = novo();
  await mesh.conectarCom('b');
  const pc = ultima();
  assert.deepEqual(pc.transceivers.map((t) => t.kind), ['audio', 'video', 'video', 'audio']);
  assert.ok(pc.transceivers.every((t) => t.direction === 'sendrecv'));
  const [msg] = sinal.sinaisPara('b');
  assert.equal(msg.dados.descricao.type, 'offer');
});

test('receberSinal com oferta cria o par e responde', async () => {
  const { sinal, mesh } = novo();
  await mesh.receberSinal('b', { descricao: { type: 'offer', sdp: 'x' } });
  assert.equal(ultima().remoteDescription.type, 'offer');
  const [msg] = sinal.sinaisPara('b');
  assert.equal(msg.dados.descricao.type, 'answer');
});

test('resposta sem par conhecido e ignorada', async () => {
  const { sinal, mesh } = novo();
  const antes = ConexaoFalsa.instancias.length;
  await mesh.receberSinal('z', { descricao: { type: 'answer', sdp: 'x' } });
  assert.equal(ConexaoFalsa.instancias.length, antes);
  assert.equal(sinal.enviados.length, 0);
});

test('quem responde poe sendrecv e aplica as trilhas locais atuais', async () => {
  const { mesh } = novo();
  const mic = trilhaFalsa('audio');
  await mesh.trocarTrilha('microfone', mic);
  await mesh.receberSinal('b', { descricao: { type: 'offer', sdp: 'x' } });
  const pc = ultima();
  assert.ok(pc.transceivers.every((t) => t.direction === 'sendrecv'));
  assert.equal(pc.transceivers[0].sender.track, mic);
});

test('quem oferece aplica as trilhas locais atuais', async () => {
  const { mesh } = novo();
  const cam = trilhaFalsa('video');
  await mesh.trocarTrilha('camera', cam);
  await mesh.conectarCom('b');
  assert.equal(ultima().transceivers[1].sender.track, cam);
});

test('candidato que chega antes da descricao fica na fila e e aplicado depois', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  const pc = ultima();
  await mesh.receberSinal('b', { candidato: { candidate: 'c1' } });
  assert.equal(pc.candidatos.length, 0);
  await mesh.receberSinal('b', { descricao: { type: 'answer', sdp: 'y' } });
  assert.deepEqual(pc.candidatos, [{ candidate: 'c1' }]);
});

test('candidato depois da descricao e aplicado na hora', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  await mesh.receberSinal('b', { descricao: { type: 'answer', sdp: 'y' } });
  await mesh.receberSinal('b', { candidato: { candidate: 'c2' } });
  assert.deepEqual(ultima().candidatos, [{ candidate: 'c2' }]);
});

test('candidato local e enviado ao par', async () => {
  const { sinal, mesh } = novo();
  await mesh.conectarCom('b');
  ultima().emitirCandidato({ candidate: 'meu' });
  ultima().emitirCandidato(null); // fim dos candidatos: nao envia
  const candidatos = sinal.sinaisPara('b').filter((m) => m.dados.candidato);
  assert.deepEqual(candidatos.map((m) => m.dados.candidato), [{ candidate: 'meu' }]);
});

test('trocarTrilha chama replaceTrack no slot certo de todos os pares', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  const pcB = ultima();
  await mesh.conectarCom('c');
  const pcC = ultima();
  const cam = trilhaFalsa('video');
  await mesh.trocarTrilha('camera', cam);
  assert.equal(pcB.transceivers[1].sender.track, cam);
  assert.equal(pcC.transceivers[1].sender.track, cam);
  assert.equal(pcB.transceivers[0].sender.track, null);
});

test('trocarTrilha com null desliga o slot', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  await mesh.trocarTrilha('microfone', trilhaFalsa('audio'));
  await mesh.trocarTrilha('microfone', null);
  assert.equal(ultima().transceivers[0].sender.track, null);
});

test('trocarTrilha no slot tela usa a qualidade padrao 1080p 30', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  await mesh.trocarTrilha('tela', trilhaFalsa('video'));
  const p = ultima().transceivers[2].sender.parametros;
  assert.equal(p.encodings[0].maxBitrate, 5000000);
  assert.equal(p.encodings[0].maxFramerate, 30);
});

test('definirQualidadeTela antes de ligar a tela vale no envio', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  mesh.definirQualidadeTela('1080p60');
  await mesh.trocarTrilha('tela', trilhaFalsa('video'));
  const p = ultima().transceivers[2].sender.parametros;
  assert.equal(p.encodings[0].maxBitrate, 8000000);
  assert.equal(p.encodings[0].maxFramerate, 60);
  assert.equal(p.degradationPreference, 'maintain-framerate');
});

test('definirQualidadeTela com a tela ligada reaplica no envio', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  await mesh.trocarTrilha('tela', trilhaFalsa('video'));
  await mesh.definirQualidadeTela('720p30');
  assert.equal(ultima().transceivers[2].sender.parametros.encodings[0].maxBitrate, 2500000);
});

test('definirQualidadeTela com id desconhecido usa o padrao', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  mesh.definirQualidadeTela('4k240');
  await mesh.trocarTrilha('tela', trilhaFalsa('video'));
  assert.equal(ultima().transceivers[2].sender.parametros.encodings[0].maxBitrate, 5000000);
});

test('conexao que fica connected com a tela ligada recebe os parametros de novo', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  mesh.definirQualidadeTela('1080p60');
  await mesh.trocarTrilha('tela', trilhaFalsa('video'));
  const sender = ultima().transceivers[2].sender;
  const antes = sender.parametrosAplicados.length;
  ultima().mudarEstado('connected');
  await esperar();
  assert.equal(sender.parametrosAplicados.length, antes + 1);
  assert.equal(sender.parametros.encodings[0].maxBitrate, 8000000);
});

test('conexao que fica connected sem tela ligada nao mexe nos parametros', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  ultima().mudarEstado('connected');
  await esperar();
  assert.equal(ultima().transceivers[2].sender.parametrosAplicados.length, 0);
});

test('trocarTrilha em outro slot nao mexe nos parametros', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  await mesh.trocarTrilha('camera', trilhaFalsa('video'));
  assert.equal(ultima().transceivers[1].sender.parametrosAplicados.length, 0);
});

test('falha ao ajustar parametros da tela nao impede a troca', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  const sender = ultima().transceivers[2].sender;
  sender.setParameters = async () => {
    throw new Error('InvalidModificationError');
  };
  const t = trilhaFalsa('video');
  await mesh.trocarTrilha('tela', t);
  assert.equal(sender.track, t);
});

test('trilha remota vira evento trilha com o slot pelo indice do transceiver', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  let recebido = null;
  mesh.addEventListener('trilha', (e) => (recebido = e.detail));
  const t = trilhaFalsa('video');
  ultima().emitirTrilha(2, t);
  assert.deepEqual(recebido, { id: 'b', slot: 'tela', track: t });
});

test('estado recebido vira evento estado', async () => {
  const { mesh } = novo();
  let recebido = null;
  mesh.addEventListener('estado', (e) => (recebido = e.detail));
  const estado = { microfone: false, camera: true, tela: false };
  await mesh.receberSinal('b', { estado });
  assert.deepEqual(recebido, { id: 'b', estado });
});

test('ao conectar envia o estado atual so para aquele par', async () => {
  const { sinal, mesh } = novo();
  await mesh.conectarCom('b');
  const pcB = ultima();
  await mesh.conectarCom('c');
  mesh.estado = { microfone: true, camera: false, tela: false };
  pcB.mudarEstado('connected');
  const paraB = sinal.sinaisPara('b').filter((m) => m.dados.estado);
  const paraC = sinal.sinaisPara('c').filter((m) => m.dados.estado);
  assert.equal(paraB.length, 1);
  assert.deepEqual(paraB[0].dados.estado, { microfone: true, camera: false, tela: false });
  assert.equal(paraC.length, 0);
});

test('definirEstado envia para todos os pares', async () => {
  const { sinal, mesh } = novo();
  await mesh.conectarCom('b');
  await mesh.conectarCom('c');
  mesh.definirEstado({ camera: true });
  for (const id of ['b', 'c']) {
    const estados = sinal.sinaisPara(id).filter((m) => m.dados.estado);
    assert.deepEqual(estados.at(-1).dados.estado, { microfone: false, camera: true, tela: false });
  }
});

test('remover fecha a conexao', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  const pc = ultima();
  mesh.remover('b');
  assert.equal(pc.fechada, true);
  assert.equal(mesh.pares.has('b'), false);
});

test('remover id desconhecido nao lanca', () => {
  const { mesh } = novo();
  assert.doesNotThrow(() => mesh.remover('ninguem'));
});

test('fecharTudo fecha todas as conexoes', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  const pcB = ultima();
  await mesh.conectarCom('c');
  const pcC = ultima();
  mesh.fecharTudo();
  assert.equal(pcB.fechada, true);
  assert.equal(pcC.fechada, true);
  await esperar();
});

test('sem definirIceServers usa o STUN padrao', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  assert.ok(ultima().config.iceServers[0].urls.toString().includes('stun:'));
  assert.equal(ultima().config.iceTransportPolicy, undefined);
});

test('definirIceServers muda a config das proximas conexoes', async () => {
  const { mesh } = novo();
  mesh.definirIceServers([{ urls: 'turn:x', username: 'u', credential: 'c' }]);
  await mesh.conectarCom('b');
  assert.deepEqual(ultima().config.iceServers, [{ urls: 'turn:x', username: 'u', credential: 'c' }]);
  assert.equal(ultima().config.iceTransportPolicy, undefined);
});

test('definirIceServers com soRelay forca o TURN', async () => {
  const { mesh } = novo();
  mesh.definirIceServers([{ urls: 'turn:x' }], true);
  await mesh.conectarCom('b');
  assert.equal(ultima().config.iceTransportPolicy, 'relay');
});

test('definirIceServers com lista vazia ou invalida mantem o padrao', async () => {
  const { mesh } = novo();
  mesh.definirIceServers([]);
  mesh.definirIceServers(undefined);
  await mesh.conectarCom('b');
  assert.ok(ultima().config.iceServers[0].urls.toString().includes('stun:'));
});

// --- conexao com um amigo falhou ---

test('conexao que falha avisa e quem ofereceu tenta de novo, sem criar outra', async () => {
  const { sinal, mesh } = novo();
  const avisos = [];
  mesh.addEventListener('conexao', (e) => avisos.push(e.detail));
  await mesh.conectarCom('b');
  const pc = ultima();
  pc.mudarEstado('failed');
  await esperar();
  assert.deepEqual(pc.ofertas, [{}, { iceRestart: true }]);
  assert.equal(sinal.sinaisPara('b').filter((m) => m.dados.descricao).length, 2);
  pc.mudarEstado('connected');
  assert.deepEqual(avisos, [{ id: 'b', falhou: true }, { id: 'b', falhou: false }]);
  assert.equal(ultima(), pc);
});

test('quem respondeu espera a nova oferta e responde na mesma conexao', async () => {
  const { sinal, mesh } = novo();
  await mesh.receberSinal('b', { descricao: { type: 'offer', sdp: 'x' } });
  const pc = ultima();
  pc.mudarEstado('failed');
  await esperar();
  assert.equal(pc.ofertas.length, 0);
  await mesh.receberSinal('b', { descricao: { type: 'offer', sdp: 'y' } });
  assert.equal(ultima(), pc);
  assert.deepEqual(sinal.sinaisPara('b').map((m) => m.dados.descricao.type), ['answer', 'answer']);
});

// --- nivel da voz de cada amigo (destaque de quem fala) ---

test('niveisDeVoz pega o nivel do canal do microfone de cada amigo', async () => {
  const { mesh } = novo();
  await mesh.conectarCom('b');
  ultima().transceivers[0].receiver.fontes = [{ audioLevel: 0.25 }];
  ultima().transceivers[3].receiver.fontes = [{ audioLevel: 0.9 }]; // som da tela nao conta
  await mesh.conectarCom('c');
  assert.deepEqual([...mesh.niveisDeVoz()], [['b', 0.25], ['c', 0]]);
});

test('niveisDeVoz sem amigos e vazio', () => {
  const { mesh } = novo();
  assert.equal(mesh.niveisDeVoz().size, 0);
});

test('niveisDeVoz de conexao ainda sem canais conta zero', async () => {
  const { mesh } = novo();
  await mesh.receberSinal('b', { candidato: { candidate: 'x' } }); // sem par: ignorado
  mesh.pares.set('c', { pc: new ConexaoFalsa({}), fila: [] });
  assert.deepEqual([...mesh.niveisDeVoz()], [['c', 0]]);
});
