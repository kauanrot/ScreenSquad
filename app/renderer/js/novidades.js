// Quadro pequeno com o que mudou, uma vez so, na primeira abertura depois de
// atualizar. A cada versao com novidade para contar: trocar NOVIDADES.

import { sumir } from './animacao.js';

export const NOVIDADES = {
  versao: '0.5.1',
  itens: [
    'Visual novo, com seus amigos já na tela inicial',
    'Animações em todo o app',
    'Troque a tela compartilhada sem parar: botão direito no botão de tela',
    'Edite seu perfil sem sair da chamada',
  ],
  nota: 'Seu servidor e o código continuam os mesmos.',
};

const FICA_MS = 15000;
const CHAVE = 'novidadesVistas';

// Quem acabou de instalar nao tem "antes" para comparar: so marca como visto.
export function temNovidade(armazenamento, versao = NOVIDADES.versao) {
  if (armazenamento.getItem(CHAVE) === versao) return false;
  if (armazenamento.getItem('apelido') !== null) return true;
  armazenamento.setItem(CHAVE, versao);
  return false;
}

// O tempo so corre com o app a vista e o mouse fora do quadro.
// Devolve a funcao que fecha (entrar na sala fecha antes).
export function mostrarNovidades({ armazenamento = localStorage, novidades = NOVIDADES, ms = FICA_MS } = {}) {
  if (!temNovidade(armazenamento, novidades.versao)) return () => {};
  const quadro = document.createElement('aside');
  quadro.className = 'novidades';
  quadro.setAttribute('aria-labelledby', 'titulo-novidades');
  quadro.innerHTML = '<h2 id="titulo-novidades"></h2><button type="button" class="fechar-novidades" aria-label="Fechar" title="Fechar"><svg class="icone" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button><ul></ul><p></p>';
  quadro.querySelector('h2').textContent = `Novidades da versão ${novidades.versao.replace(/\.0$/, '')}`;
  quadro.querySelector('ul').append(
    ...novidades.itens.map((texto) => Object.assign(document.createElement('li'), { textContent: texto })),
  );
  quadro.querySelector('p').textContent = novidades.nota;

  let resta = ms;
  let desde = null; // quando o tempo voltou a correr; null: parado
  let relogio;
  let mouseEmCima = false;
  let aberto = true;
  const ajustar = () => {
    const correr = aberto && !mouseEmCima && !document.hidden;
    if (correr === (desde !== null)) return;
    if (correr) {
      desde = Date.now();
      relogio = setTimeout(fechar, resta);
    } else {
      clearTimeout(relogio);
      resta -= Date.now() - desde;
      desde = null;
    }
  };
  function fechar() {
    if (!aberto) return;
    aberto = false;
    ajustar();
    document.removeEventListener('visibilitychange', aoMudarVista);
    sumir(quadro, 240, { encolher: quadro });
  }
  // so conta como visto quando o app esteve mesmo na tela
  const aoMudarVista = () => {
    if (!document.hidden) armazenamento.setItem(CHAVE, novidades.versao);
    ajustar();
  };
  const mouse = (em) => () => {
    mouseEmCima = em;
    ajustar();
  };
  quadro.addEventListener('mouseenter', mouse(true));
  quadro.addEventListener('mouseleave', mouse(false));
  quadro.querySelector('button').addEventListener('click', fechar);
  document.addEventListener('visibilitychange', aoMudarVista);
  document.body.append(quadro);
  aoMudarVista();
  return fechar;
}
