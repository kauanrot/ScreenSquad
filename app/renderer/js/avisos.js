// Texto mostrado na tela para cada motivo de aviso.

const TEXTOS = {
  codigo_invalido: 'Codigo nao encontrado. Confira e tente de novo.',
  sala_cheia: 'Sala cheia (maximo de 5 pessoas).',
  apelido_invalido: 'Digite um apelido.',
  servidor_fora: 'Nao foi possivel falar com o servidor.',
  conexao_caiu: 'A conexao com o servidor caiu.',
  sem_microfone: 'Nao foi possivel usar o microfone.',
  sem_camera: 'Nao foi possivel usar a camera.',
  microfone_desconectado: 'O microfone foi desconectado.',
  camera_desconectado: 'A camera foi desconectada.',
  sem_tela: 'Nao foi possivel compartilhar a tela.',
  sem_som_programa: 'Nao deu para pegar o som do programa; a tela vai sem som.',
  muitas_tentativas: 'Muitas tentativas. Espere um minuto e tente de novo.',
  servidor_acordando: 'Conectando ao servidor, aguarde...',
  reconectando: 'A conexao caiu. Voltando para a sala...',
  reconexao_falhou: 'A conexao caiu e nao deu para voltar para a sala.',
};

export function textoAviso(motivo) {
  return TEXTOS[motivo] ?? 'Algo deu errado. Tente de novo.';
}

// Faixa da tela inicial quando o app ja baixou uma versao nova
export function textoAtualizacao(versao) {
  return `Versao ${versao} pronta.`;
}
