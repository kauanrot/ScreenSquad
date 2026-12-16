// Voltar sozinho para a sala quando a conexao com o servidor cai.
// O app reconecta, entra de novo com o mesmo codigo dizendo quem era (o
// servidor tira a conexao antiga, se ainda estiver la) e religa o que estava
// ligado. Os amigos veem a pessoa sair e entrar de novo em segundos.

import { microfoneAberto } from './atalhos.js';

export const LIMITE_VOLTA_MS = 120000; // um roteador reiniciando leva perto disso

// sala: { codigo, id, chave } de quando eu estava na sala; null se nao havia sala
export function pedidoDeVolta({ codigo, id, chave }) {
  if (!codigo) return null;
  const pedido = { tipo: 'entrar', codigo };
  if (id && chave) pedido.voltando = { id, chave };
  return pedido;
}

// O que mandar aos amigos ao voltar, a partir das trilhas que continuaram ligadas
export function estadoDasTrilhas(locais, qualidade) {
  const estado = { microfone: microfoneAberto(locais.microfone), camera: !!locais.camera, tela: !!locais.tela };
  if (estado.tela) estado.qualidade = qualidade;
  return estado;
}
