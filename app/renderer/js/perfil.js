// Perfil: nome, foto e cor, sem e-mail nem senha. Vale primeiro o que esta neste PC
// (o app funciona sem internet) e depois acerta com o servidor.

import { enderecoDaFoto } from './foto.js';

// armazenamento: localStorage ("apelido" ja existia na 0.4)
// ponte: chavePerfil(), validarChave(texto), trocarChave(texto) do processo principal
// pedir(msg, resposta): uma conversa curta com o servidor (criarConversa)
export function criarPerfil({ armazenamento, ponte, pedir }) {
  let chave = null;
  let revisao = 0; // muda a cada mudanca feita neste PC
  let fila = Promise.resolve(); // uma conversa por vez, na ordem

  const naFila = (tarefa) => {
    const vez = fila.then(tarefa);
    fila = vez.catch(() => {});
    return vez;
  };

  const dados = () => ({ nome: armazenamento.getItem('apelido') ?? '', foto: armazenamento.getItem('foto'), cor: armazenamento.getItem('cor') });

  // a pessoa ja passou pela tela que avisa o que o dono do app recebe; antes
  // disso (quem vem da 0.4 so tem o apelido) nada e enviado
  const confirmado = () => armazenamento.getItem('perfilConfirmado') !== null;

  function guardar({ nome, foto, cor }) {
    armazenamento.setItem('perfilConfirmado', '1');
    armazenamento.setItem('apelido', nome);
    if (foto) armazenamento.setItem('foto', foto);
    else armazenamento.removeItem('foto');
    if (cor) armazenamento.setItem('cor', cor);
    else armazenamento.removeItem('cor');
  }

  async function acertar() {
    const { nome, foto, cor } = dados();
    if (!chave) return false;
    const minha = revisao;
    const pendente = armazenamento.getItem('perfilPendente');
    const naNuvem = pendente ? null : (await pedir({ tipo: 'inicio', identidade: chave }, 'inicio')).perfil;
    if (revisao !== minha) return false; // mudou aqui no meio: a proxima da fila manda
    if (!naNuvem) {
      if (!nome || !confirmado()) return false; // primeira vez: espera a pessoa dizer quem e
      await pedir({ tipo: 'salvar-perfil', identidade: chave, nome, foto, cor }, 'perfil-salvo');
      if (revisao === minha) armazenamento.removeItem('perfilPendente');
      return false;
    }
    const novo = { nome: naNuvem.nome, foto: naNuvem.dadosFoto ?? null, cor: naNuvem.cor ?? null };
    if (novo.nome === nome && novo.foto === foto && novo.cor === cor && confirmado()) return false;
    guardar(novo);
    return true;
  }

  // true se o nome, a foto ou a cor deste PC mudaram; sem internet fica para a proxima
  const sincronizar = () => naFila(acertar).catch(() => false);

  return {
    dados,
    confirmado,
    sincronizar,
    chave: () => chave,
    // mudou neste PC e o servidor ainda nao confirmou
    pendente: () => armazenamento.getItem('perfilPendente') !== null,

    async carregar() {
      chave = await ponte.chavePerfil().catch(() => null);
    },

    salvar(novo) {
      revisao++;
      guardar(novo);
      armazenamento.setItem('perfilPendente', '1');
      return sincronizar();
    },

    // Troca para o perfil de outro PC. So mexe no daqui depois de o servidor
    // confirmar que a chave tem perfil; rejeita com o motivo do aviso.
    usarChave: (texto) =>
      naFila(async () => {
        const nova = await ponte.validarChave(texto);
        if (!nova) throw new Error('chave_invalida');
        const { perfil } = await pedir({ tipo: 'inicio', identidade: nova }, 'inicio');
        if (!perfil) throw new Error('chave_sem_perfil');
        if (!(await ponte.trocarChave(nova))) throw new Error('chave_invalida');
        chave = nova;
        revisao++;
        armazenamento.removeItem('perfilPendente');
        guardar({ nome: perfil.nome, foto: perfil.dadosFoto ?? null, cor: perfil.cor ?? null });
      }),
  };
}

// Conversa curta: abre a conexao, manda, espera a resposta e fecha. Servidor
// que nao conhece o pedido (versao antiga) nao responde: conta como fora.
export function criarConversa({ criar, esperaMs = 8000 }) {
  return (msg, resposta) => {
    const sinalizacao = criar();
    let relogio;
    return new Promise((resolver, rejeitar) => {
      const falhar = (motivo) => rejeitar(new Error(motivo));
      relogio = setTimeout(() => falhar('servidor_fora'), esperaMs);
      sinalizacao.addEventListener(resposta, (e) => resolver(e.detail));
      sinalizacao.addEventListener('erro', (e) => falhar(e.detail.motivo));
      sinalizacao.addEventListener('caiu', () => falhar('servidor_fora'));
      sinalizacao.conectar().then(
        () => sinalizacao.enviar(msg),
        () => falhar('servidor_fora'),
      );
    }).finally(() => {
      clearTimeout(relogio);
      sinalizacao.fechar();
    });
  };
}

// Alguem na sala mudou o perfil: { nome, cor, foto } como estao agora. O meu vale
// o deste PC; o do amigo, o que o servidor mandou. undefined: continua como esta
// (servidor antigo nao manda a cor; a foto nova ainda esta vindo). null: nao e membro.
export function perfilDeAgora(pessoa, membros, eu, fotoDe) {
  if (pessoa.local) return eu;
  const m = pessoa.perfil && membros.find((x) => x.perfil === pessoa.perfil);
  if (!m) return null;
  return { nome: m.nome, cor: m.cor, foto: m.foto ? fotoDe(m) ?? undefined : null };
}

// Nome de cada um na sala. So quando dois tem o mesmo nome aparece um final
// curto do identificador: "Caio #4F2A".
export function nomesNaSala(lista) {
  const igual = (nome) => nome.trim().normalize().toLowerCase();
  const quantos = new Map();
  for (const { apelido } of lista) quantos.set(igual(apelido), (quantos.get(igual(apelido)) ?? 0) + 1);
  return new Map(
    lista.map(({ id, apelido, perfil }) => {
      const repetido = quantos.get(igual(apelido)) > 1 && perfil;
      return [id, repetido ? `${apelido} #${perfil.slice(0, 4).toUpperCase()}` : apelido];
    }),
  );
}

// Fotos dos amigos, pedidas ao servidor uma vez por versao. pedir(perfil)
// devolve se deu para pedir (havia conexao).
export function criarFotosDosAmigos({ pedir, aoChegar }) {
  const guardadas = new Map(); // perfil -> { versao, foto }
  const pedidas = new Map(); // perfil -> versao ja pedida nesta conexao
  return {
    // a foto, se ja estiver aqui; senao pede e avisa em aoChegar(perfil, foto)
    obter(perfil, versao) {
      if (!perfil || !versao) return null;
      const guardada = guardadas.get(perfil);
      if (guardada && guardada.versao >= versao) return guardada.foto;
      if (!(pedidas.get(perfil) >= versao) && pedir(perfil)) pedidas.set(perfil, versao);
      return null;
    },
    // conexao nova: o que nao chegou na anterior e pedido de novo
    recomecar: () => pedidas.clear(),
    receber({ perfil, versao, dados }) {
      if (!enderecoDaFoto(dados)) return;
      guardadas.set(perfil, { versao, foto: dados });
      aoChegar(perfil, dados);
    },
  };
}
