// Janela "Editar servidor", so do dono: nome, cor, codigo e membros. O que nao
// tem volta pede confirmacao. Quem decide de verdade e o servidor.

import { sumir } from './animacao.js';
import { criarCores, mostrarEmblema } from './emblema.js';
import { criarLinhaMembro, nomesDosMembros } from './painel-membros.js';

const LIMITE_MEMBROS = 20;

export class PainelServidor {
  // pedir(msg) rejeita com o motivo; confirmar(pergunta) devolve { opcao } ou null
  constructor({ pedir, confirmar, avisar, fotoDe, aoAlternar = () => {} }) {
    Object.assign(this, { pedir, confirmar, avisar, fotoDe, aoAlternar });
    this.fundo = null;
    this.ocupado = false;
    this.aoTeclar = (e) => e.key === 'Escape' && this.fechar();
  }

  abrir(servidor, eu) {
    if (this.fundo) return;
    this.fundo = document.createElement('div');
    this.fundo.className = 'seletor painel-servidor';
    this.fundo.innerHTML = `
      <form class="seletor-caixa caixa-servidor" role="dialog" aria-label="Editar servidor">
        <h2>Editar servidor</h2>
        <div class="colunas">
          <div class="dados-servidor">
            <label for="editar-nome">Nome do servidor</label>
            <div class="linha-nome"><span class="emblema" aria-hidden="true"></span><input id="editar-nome" class="campo-nome" maxlength="30" autocomplete="off"></div>
            <span class="rotulo">Cor</span>
            <div class="cores"></div>
            <span class="rotulo">Código</span>
            <div class="linha-codigo"><span class="codigo codigo-atual"></span><button type="button" class="trocar-codigo">Trocar código</button></div>
            <p class="dica-codigo">Só troque se ele vazar. O antigo para de funcionar e quem já é membro continua.</p>
          </div>
          <div class="membros-servidor"><h3></h3><ul></ul></div>
        </div>
        <div class="seletor-rodape">
          <button type="button" class="excluir perigo">Excluir servidor</button>
          <div class="botoes-confirmacao"><button type="button" class="cancelar">Cancelar</button><button type="submit" class="salvar primario">Salvar</button></div>
        </div>
      </form>`;
    this.$ = (seletor) => this.fundo.querySelector(seletor);
    const nome = this.$('.campo-nome');
    const desenhar = () => mostrarEmblema(this.$('.emblema'), { nome: nome.value, cor: this.cores.atual() });
    this.cores = criarCores(this.$('.cores'), desenhar);
    nome.value = servidor.nome;
    this.cores.marcar(servidor.cor);
    desenhar();
    nome.addEventListener('input', desenhar);
    this.$('form').addEventListener('submit', (e) => {
      e.preventDefault();
      this._salvar();
    });
    this.$('.cancelar').addEventListener('click', () => this.fechar());
    this.$('.trocar-codigo').addEventListener('click', () => this._trocarCodigo());
    this.$('.excluir').addEventListener('click', () => this._excluir());
    document.addEventListener('keydown', this.aoTeclar);
    document.body.append(this.fundo);
    this._mostrar(servidor, eu);
    this.aoAlternar(true);
  }

  fechar() {
    if (!this.fundo) return;
    document.removeEventListener('keydown', this.aoTeclar);
    sumir(this.fundo, undefined, { encolher: this.fundo.firstElementChild });
    this.fundo = null;
    this.aoAlternar(false);
  }

  // novidade do servidor; o que a pessoa esta digitando fica
  atualizar(servidor, eu) {
    if (!this.fundo) return;
    if (servidor?.dono !== eu) return this.fechar();
    this._mostrar(servidor, eu);
  }

  _mostrar(servidor, eu) {
    this.servidor = servidor;
    this.$('.codigo-atual').textContent = servidor.codigo;
    this.$('h3').textContent = `Membros, ${servidor.membros.length} de ${LIMITE_MEMBROS}`;
    const nomes = nomesDosMembros(servidor.membros);
    this.$('ul').replaceChildren(
      ...servidor.membros.map((m) => {
        const nome = nomes.get(m.perfil);
        const linha = criarLinhaMembro({ nome, foto: this.fotoDe(m), cor: m.cor, souEu: m.perfil === eu });
        if (m.perfil === servidor.dono) {
          const dono = document.createElement('span');
          dono.className = 'marca-dono';
          dono.textContent = 'Dono';
          linha.append(dono);
        } else {
          linha.append(
            this._botao('tornar-dono', 'Tornar dono', nome, () => this._tornarDono(m.perfil, nome)),
            this._botao('remover', 'Remover', nome, () => this._remover(m.perfil, nome)),
          );
        }
        return linha;
      }),
    );
  }

  _botao(classe, texto, nome, acao) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `link ${classe}`;
    b.textContent = texto;
    b.setAttribute('aria-label', `${texto}: ${nome}`);
    b.addEventListener('click', acao);
    return b;
  }

  // uma coisa por vez: clique repetido nao manda de novo
  async _fazer(tarefa) {
    if (this.ocupado) return;
    this.ocupado = true;
    try {
      await tarefa();
    } catch (erro) {
      this.avisar(erro.message);
    } finally {
      this.ocupado = false;
    }
  }

  _salvar() {
    const nome = this.$('.campo-nome').value.trim();
    if (!nome) return this.avisar('nome_invalido');
    return this._fazer(async () => {
      await this.pedir({ tipo: 'mudar-servidor', nome, cor: this.cores.atual() });
      this.fechar();
    });
  }

  _trocarCodigo() {
    return this._fazer(async () => {
      const sim = await this.confirmar({
        titulo: 'Trocar o código?',
        texto: 'O código de agora para de funcionar. Quem já é membro continua.',
        acao: 'Trocar código',
      });
      if (sim) await this.pedir({ tipo: 'trocar-codigo' });
    });
  }

  _tornarDono(perfil, nome) {
    return this._fazer(async () => {
      const sim = await this.confirmar({
        titulo: `Tornar ${nome} dono do servidor?`,
        texto: 'Você continua como membro, mas não pode mais editar nem excluir.',
        acao: 'Tornar dono',
      });
      if (sim) await this.pedir({ tipo: 'passar-dono', perfil });
    });
  }

  _remover(perfil, nome) {
    return this._fazer(async () => {
      const sim = await this.confirmar({
        titulo: `Remover ${nome}?`,
        texto: `${nome} sai agora, mas consegue voltar se souber o código.`,
        acao: 'Remover',
        perigo: true,
        opcao: 'Trocar o código também',
      });
      if (!sim) return;
      await this.pedir({ tipo: 'remover-membro', perfil });
      if (sim.opcao) await this.pedir({ tipo: 'trocar-codigo' });
    });
  }

  _excluir() {
    return this._fazer(async () => {
      const sim = await this.confirmar({
        titulo: `Excluir ${this.servidor.nome}?`,
        texto: 'O servidor some para todos os membros e quem está dentro sai agora. Não dá para desfazer.',
        acao: 'Excluir servidor',
        perigo: true,
      });
      if (sim) await this.pedir({ tipo: 'excluir-servidor' });
    });
  }
}
