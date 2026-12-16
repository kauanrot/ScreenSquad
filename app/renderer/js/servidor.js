// Conecta no servidor tentando de novo se a rede falhar (Wi-Fi caindo,
// servidor local ainda subindo), avisando uma vez que esta esperando, e
// desiste depois do limite.

const esperarDeVerdade = (ms) => new Promise((ok) => setTimeout(ok, ms));

export async function conectarComEspera(
  criar,
  {
    limiteMs = 30000,
    intervaloMs = 3000,
    tentativaMs = 15000, // conexao que fica pendurada conta como falha
    aoEsperar = () => {},
    esperar = esperarDeVerdade,
    agora = Date.now,
  } = {},
) {
  const inicio = agora();
  let avisou = false;
  for (;;) {
    const sinalizacao = criar();
    const resultado = await Promise.race([
      sinalizacao.conectar().then(
        () => 'ok',
        () => 'falhou',
      ),
      esperar(tentativaMs).then(() => 'demorou'),
    ]);
    if (resultado === 'ok') return sinalizacao;
    sinalizacao.fechar();
    if (agora() - inicio >= limiteMs) throw new Error('servidor_fora');
    if (!avisou) {
      avisou = true;
      aoEsperar();
    }
    await esperar(intervaloMs);
  }
}
