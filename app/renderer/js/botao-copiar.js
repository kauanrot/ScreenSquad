// Copia e mostra "Copiado" no proprio botao por um instante.

export async function copiarNoBotao(botao, texto, copiar, voltaMs = 1500) {
  try {
    await copiar(texto);
  } catch {
    return; // nao copiou: o botao nao diz que copiou
  }
  botao.dataset.rotulo ??= botao.textContent;
  botao.textContent = 'Copiado';
  clearTimeout(botao.voltar);
  botao.voltar = setTimeout(() => (botao.textContent = botao.dataset.rotulo), voltaMs);
}
