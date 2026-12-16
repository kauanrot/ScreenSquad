// Qual servidor de sinalizacao o app usa.
// Instalado: o da nuvem. "npm start": o do proprio PC. "npm run nuvem"
// (--nuvem): o da nuvem, rodando o app direto do codigo. --local forca o
// do proprio PC (para testar o app instalado contra o servidor local).

function escolherServidor({ empacotado, argumentos, config }) {
  if (argumentos.includes('--local')) return config.servidorLocal;
  if (empacotado || argumentos.includes('--nuvem')) return config.servidor;
  return config.servidorLocal;
}

// Le "--nome=valor" ("--nome" sozinho vale ''); null se nao veio.
function lerOpcao(argumentos, nome) {
  for (const a of argumentos) {
    if (a === `--${nome}`) return '';
    if (a.startsWith(`--${nome}=`)) return a.slice(nome.length + 3);
  }
  return null;
}

module.exports = { escolherServidor, lerOpcao };
