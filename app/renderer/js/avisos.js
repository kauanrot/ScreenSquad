// Texto mostrado na tela para cada motivo de aviso.

const TEXTOS = {
  codigo_invalido: 'Código não encontrado. Confira e tente de novo.',
  sala_cheia: 'O servidor está cheio (máximo de 5 pessoas ao mesmo tempo).',
  fora_do_servidor: 'Você não faz mais parte desse servidor.',
  removido: 'Você foi removido do servidor.',
  excluido: 'O servidor foi excluído.',
  saiu: 'Você saiu do servidor.',
  outro_pc: 'Você entrou por outro PC, então saiu daqui.',
  so_o_dono: 'Só o dono do servidor pode fazer isso.',
  dono_nao_sai: 'Você é o dono. Antes, torne outra pessoa dona ou exclua o servidor.',
  ja_tem_servidor: 'Você já tem um servidor.',
  sem_servidor: 'Você não está em nenhum servidor.',
  sem_perfil: 'Seu perfil ainda não chegou ao servidor. Tente de novo em instantes.',
  sem_chave: 'O Windows não deixou guardar sua chave neste PC. Feche e abra o app.',
  nao_e_membro: 'Essa pessoa não está mais no servidor.',
  servidor_cheio: 'Esse servidor já tem 20 membros.',
  nome_invalido: 'Digite um nome para o servidor.',
  cor_invalida: 'Escolha uma das cores.',
  apelido_invalido: 'Digite um nome.',
  foto_invalida: 'Não deu para usar essa imagem. Escolha uma foto JPG, PNG ou WebP.',
  chave_invalida: 'Essa chave não está certa. Copie de novo no outro PC.',
  chave_sem_perfil: 'Essa chave não tem perfil salvo. Abra o app no outro PC, com internet, e tente de novo.',
  servidor_fora: 'Não foi possível falar com o servidor.',
  conexao_caiu: 'A conexão com o servidor caiu.',
  sem_microfone: 'Não foi possível usar o microfone.',
  sem_camera: 'Não foi possível usar a câmera.',
  microfone_desconectado: 'O microfone foi desconectado.',
  camera_desconectado: 'A câmera foi desconectada.',
  sem_tela: 'Não foi possível compartilhar a tela.',
  sem_som_programa: 'Não deu para pegar o som do programa; a tela vai sem som.',
  muitas_tentativas: 'Muitas tentativas. Espere um minuto e tente de novo.',
  servidor_acordando: 'Conectando ao servidor, aguarde...',
  reconectando: 'A conexão caiu. Voltando para a sala...',
  reconexao_falhou: 'A conexão caiu e não deu para voltar para a sala.',
};

export function textoAviso(motivo) {
  return TEXTOS[motivo] ?? 'Algo deu errado. Tente de novo.';
}

// Faixa da tela inicial quando o app ja baixou uma versao nova
export function textoAtualizacao(versao) {
  return `Versão ${versao} pronta.`;
}

// Em cima da sala, quando ninguem esta grande
export function textoPessoas(quantidade) {
  return quantidade <= 1 ? 'Só você aqui' : `${quantidade} pessoas aqui`;
}

// Tela inicial: quem esta no servidor agora
export function textoQuemEsta(nomes) {
  if (nomes.length === 0) return 'Ninguém aqui agora';
  if (nomes.length === 1) return `${nomes[0]} está aqui`;
  if (nomes.length === 2) return `${nomes[0]} e ${nomes[1]} estão aqui`;
  return `${nomes[0]}, ${nomes[1]} e mais ${nomes.length - 2} estão aqui`;
}
