// Voltar sozinho para a sala quando a conexao com o servidor cai.
// O app reconecta, entra de novo no mesmo servidor dizendo quem era (o
// servidor tira a conexao antiga, se ainda estiver la) e religa o que estava
// ligado. Os amigos veem a pessoa sair e entrar de novo em segundos.

import { microfoneAberto } from './atalhos.js';

export const LIMITE_VOLTA_MS = 120000; // um roteador reiniciando leva perto disso

// servidor, id e chave de quando eu estava na sala; null se nao havia sala
export function pedidoDeVolta({ servidor, id, chave }) {
  if (!servidor) return null;
  const pedido = { tipo: 'entrar', servidor };
  if (id && chave) pedido.voltando = { id, chave };
  return pedido;
}

// Por que nao deu para voltar; motivo que a pessoa nao entende vira o geral
export const avisoDaVolta = (motivo) => (['fora_do_servidor', 'sala_cheia'].includes(motivo) ? motivo : 'reconexao_falhou');

// O que mandar aos amigos ao voltar, a partir das trilhas que continuaram ligadas
export function estadoDasTrilhas(locais, qualidade) {
  const estado = { microfone: microfoneAberto(locais.microfone), camera: !!locais.camera, tela: !!locais.tela };
  if (estado.tela) estado.qualidade = qualidade;
  return estado;
}
