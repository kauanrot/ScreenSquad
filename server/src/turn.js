// Servidores ICE (STUN e TURN) que cada pessoa recebe ao entrar na sala.
//
// Com a chave da Cloudflare configurada, gera credenciais TURN temporarias
// (a chave fica so no servidor). Sem chave ou se a Cloudflare falhar, manda
// so STUN: a sala funciona, so sem o repasse para conexoes dificeis.

export const STUN_PADRAO = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const TTL = 43200; // 12 h: a conexao repassada cai quando a credencial vence, entao cobre uma noite de jogo
const PORTA_53 = /:53(\?|$)/;

export async function pedirCloudflare(keyId, token) {
  const resposta = await fetch(
    `https://rtc.live.cloudflare.com/v1/turn/keys/${keyId}/credentials/generate-ice-servers`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: TTL }),
      signal: AbortSignal.timeout(5000),
    },
  );
  if (!resposta.ok) throw new Error(`Cloudflare respondeu ${resposta.status}`);
  return resposta.json();
}

// navegadores travam tentando TURN na porta 53 (aviso da doc da Cloudflare)
export function filtrarPorta53(servidores) {
  const resultado = [];
  for (const servidor of servidores) {
    const urls = [servidor.urls].flat().filter((u) => typeof u === 'string' && !PORTA_53.test(u));
    if (urls.length) resultado.push({ ...servidor, urls });
  }
  return resultado;
}

export async function gerarIceServers(keyId, token, pedir = pedirCloudflare) {
  if (!keyId || !token) return STUN_PADRAO;
  try {
    const resposta = await pedir(keyId, token);
    const lista = resposta?.iceServers;
    if (!Array.isArray(lista)) throw new Error('resposta sem iceServers');
    const filtrada = filtrarPorta53(lista);
    if (filtrada.length === 0) throw new Error('iceServers vazio');
    return filtrada;
  } catch (erro) {
    console.warn('TURN indisponivel, usando so STUN:', erro.message);
    return STUN_PADRAO;
  }
}
