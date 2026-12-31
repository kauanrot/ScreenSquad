// Tela inicial (com ou sem servidor) e a tela de criar o servidor.

import { COR_PADRAO, criarCores, mostrarEmblema } from './emblema.js';
import { criarLinhaMembro, nomesDosMembros } from './painel-membros.js';
import { copiarNoBotao } from './botao-copiar.js';
import { textoQuemEsta } from './avisos.js';

const buscar = (raiz) => (id) => raiz.querySelector(`#${id}`);

export class TelaInicio {
  constructor(raiz, { aoEntrar, aoCriar, aoUsarCodigo, aoEditar, aoSair, aoDonoTrocar, fotoDe, copiar = async () => {} }) {
    const $ = (this.$ = buscar(raiz));
    this.fotoDe = fotoDe;
    this.estado = { servidor: undefined, eu: null, ligada: null };
    this.trocando = false; // colando o codigo de outro servidor

    $('botao-entrar-servidor').addEventListener('click', () => aoEntrar());
    $('botao-criar').addEventListener('click', () => aoCriar());
    $('form-codigo').addEventListener('submit', (e) => {
      e.preventDefault();
      aoUsarCodigo($('campo-codigo').value.trim());
    });
    $('botao-gerir').addEventListener('click', () => (this._souDono() ? aoEditar() : aoSair()));
    $('botao-copiar-inicio').addEventListener('click', (e) => copiarNoBotao(e.currentTarget, this.estado.servidor.codigo, copiar));
    $('botao-usar-outro').addEventListener('click', () => {
      if (!this.trocando && this._souDono()) return aoDonoTrocar();
      this.trocar(!this.trocando);
      if (this.trocando) $('campo-codigo').focus();
    });
  }

  _souDono() {
    return !!this.estado.servidor && this.estado.servidor.dono === this.estado.eu;
  }

  trocar(ligado) {
    this.trocando = ligado;
    this.$('campo-codigo').value = '';
    this._desenhar();
  }

  // servidor undefined: ainda nao se sabe. ligada: null (tentando), true ou false
  mostrar(estado) {
    this.estado = estado;
    this._desenhar();
  }

  travar(travado) {
    for (const id of ['botao-criar', 'campo-codigo', 'botao-usar-codigo', 'botao-entrar-servidor']) this.$(id).disabled = travado;
  }

  _desenhar() {
    const { $ } = this;
    const { servidor, eu, ligada } = this.estado;
    const trocando = this.trocando && !!servidor;
    $('bloco-servidor').hidden = !servidor || trocando;
    $('bloco-sem-servidor').hidden = servidor === undefined || (!!servidor && !trocando);
    $('acoes-servidor').hidden = !servidor;
    $('botao-gerir').hidden = trocando;
    $('botao-gerir').disabled = ligada !== true;
    $('botao-gerir').textContent = this._souDono() ? 'Editar servidor' : 'Sair do servidor';
    $('botao-usar-outro').textContent = trocando ? 'Voltar' : 'Usar outro código';

    const tentando = ligada === null && servidor === undefined;
    $('estado-conexao').hidden = !tentando && ligada !== false;
    $('estado-conexao').textContent = tentando ? 'Conectando...' : 'Sem conexão com o servidor. Tentando de novo...';

    $('titulo-inicio').textContent = trocando ? 'Usar outro código' : 'Crie seu servidor';
    $('explica-inicio').textContent = trocando
      ? `Ao entrar no outro servidor, você sai de ${servidor.nome}.`
      : 'É um lugar fixo para você e seus amigos, com um código que não muda.';
    $('botao-criar').hidden = trocando;
    $('rotulo-codigo').textContent = trocando ? 'Código do outro servidor' : 'Já tem o código de um servidor?';
    if (!servidor) return;

    mostrarEmblema($('emblema-inicio'), servidor);
    $('nome-servidor').textContent = servidor.nome;
    $('codigo-inicio').textContent = servidor.codigo;
    const outros = servidor.membros.filter((m) => m.perfil !== eu);
    const dentro = outros.filter((m) => m.dentro);
    const sabe = ligada === true; // sem conexao nao da para saber quem esta la
    $('linha-quem-esta').hidden = !sabe;
    $('quem-esta').textContent = textoQuemEsta(dentro.map((m) => m.nome));
    const nomes = nomesDosMembros(servidor.membros);
    $('gente-inicio').hidden = !sabe || outros.length === 0;
    $('gente-inicio').replaceChildren(
      ...[...dentro, ...outros.filter((m) => !m.dentro)].map((m) => {
        const linha = criarLinhaMembro({ nome: nomes.get(m.perfil), foto: this.fotoDe(m), cor: m.cor, estado: m.dentro ? 'No servidor' : 'Fora' });
        linha.classList.toggle('fora', !m.dentro);
        return linha;
      }),
    );
  }
}

export class TelaCriar {
  // aoCriar({ nome, cor }) devolve uma promessa; ate ela acabar, fica travada
  constructor(raiz, { aoCriar, aoVoltar, avisar }) {
    const $ = (this.$ = buscar(raiz));
    this.ocupada = false;
    const desenhar = () => mostrarEmblema($('emblema-criar'), { nome: $('campo-nome-servidor').value, cor: this.cores.atual() });
    this.desenhar = desenhar;
    this.cores = criarCores($('cores-criar'), desenhar);
    $('campo-nome-servidor').addEventListener('input', desenhar);
    $('botao-voltar-criar').addEventListener('click', () => aoVoltar());
    $('form-criar').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (this.ocupada) return;
      const nome = $('campo-nome-servidor').value.trim();
      if (!nome) return avisar('nome_invalido');
      this._ocupar(true);
      try {
        await aoCriar({ nome, cor: this.cores.atual() });
      } finally {
        this._ocupar(false);
      }
    });
  }

  abrir() {
    this.$('campo-nome-servidor').value = '';
    this.cores.marcar(COR_PADRAO);
    this.desenhar();
    this.$('campo-nome-servidor').focus();
  }

  _ocupar(sim) {
    this.ocupada = sim;
    for (const id of ['botao-criar-servidor', 'botao-voltar-criar']) this.$(id).disabled = sim;
  }
}
