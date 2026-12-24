// Perfil sem e-mail nem senha: quem tem a chave e a pessoa.
// A chave nasce no PC (app/identidade.js) e o servidor nunca a guarda nem
// repassa: o identificador publico sai do hash dela e nao da para voltar.

export const FOTO_MAXIMA = 32768; // bytes; o app manda 128x128

const FORMATO_CHAVE = /^SQ1-[A-Za-z0-9_-]{48}$/;
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;

export function chaveValida(chave) {
  return typeof chave === 'string' && FORMATO_CHAVE.test(chave);
}

export async function idDaChave(chave) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(chave)));
  return [...hash.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// JPEG inteiro (comeco e fim certos) em base64, ate FOTO_MAXIMA
export function fotoValida(foto) {
  if (typeof foto !== 'string' || foto.length > Math.ceil(FOTO_MAXIMA / 3) * 4) return false;
  if (foto.length % 4 !== 0 || !BASE64.test(foto)) return false;
  const bytes = atob(foto);
  return bytes.length <= FOTO_MAXIMA && bytes.startsWith('\xff\xd8\xff') && bytes.endsWith('\xff\xd9');
}
