// Avisos de uso para o dono do app, num canal privado do Discord. O link do
// webhook e segredo do Worker (DISCORD_WEBHOOK); sem ele nada e enviado.
// Falha aqui nunca atrapalha quem esta usando o app.

const LIMITE_LETRAS = 1900; // o Discord recusa acima de 2000

// Entre crases o Discord mostra o texto como ele e: sem marcar, link ou negrito.
export function nomeSeguro(nome) {
  const limpo = nome.replaceAll('`', "'").replace(/\p{Cc}/gu, ' ').replace(/\p{Cf}/gu, '').replace(/\s+/g, ' ').trim();
  return `\`${limpo || '(sem nome)'}\``;
}

export const avisoPessoaNova = ({ nome }) => `Pessoa nova no ScreenSquad: ${nomeSeguro(nome)}`;

function nomesDoDia(usaram) {
  const igual = (nome) => nome.trim().toLowerCase();
  return usaram.map(({ perfil, nome }) => {
    const repetido = usaram.filter((u) => igual(u.nome) === igual(nome)).length > 1;
    return nomeSeguro(repetido ? `${nome} #${perfil.slice(0, 4).toUpperCase()}` : nome);
  });
}

const contar = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// usaram: [{ perfil, nome, novo }]
export function resumoDoDia({ dia, usaram, pessoas, servidores, bytes }) {
  const nomes = nomesDoDia(usaram);
  const montar = (quantos) => {
    const resto = nomes.length - quantos;
    return [
      `**ScreenSquad em ${dia.split('-').reverse().join('/')}**`,
      `Usaram: ${nomes.length} (${nomes.slice(0, quantos).join(', ')}${resto ? ` e mais ${resto}` : ''})`,
      `Pessoas novas: ${usaram.filter((u) => u.novo).length}`,
      `Total: ${contar(pessoas, 'pessoa', 'pessoas')} e ${contar(servidores, 'servidor', 'servidores')}`,
      `Espaço usado: ${(bytes / 1048576).toFixed(1).replace('.', ',')} MB de 5 GB`,
    ].join('\n');
  };
  let quantos = nomes.length;
  while (quantos > 1 && montar(quantos).length > LIMITE_LETRAS) quantos--;
  return montar(quantos);
}

// true se o Discord aceitou. O link nunca vai para o registro de erros.
export async function enviarDiscord(link, texto, pedir = fetch) {
  try {
    const resposta = await pedir(link.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: texto, allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(5000),
    });
    if (resposta.ok) return true;
    console.warn('Discord recusou o aviso:', resposta.status);
  } catch (erro) {
    console.warn('Discord nao respondeu:', erro.name);
  }
  return false;
}

// enviar(texto), ou null sem link configurado
export function criarAvisos(link) {
  return link?.trim() ? (texto) => enviarDiscord(link, texto) : null;
}
