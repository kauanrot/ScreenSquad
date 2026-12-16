// Fila do som que chega do processo principal (estereo intercalado, 48000 Hz)
// e sai em blocos para o AudioWorklet. Junta 60 ms antes de tocar (o som
// chega em rajadas) e, se acumular mais de 250 ms (atraso crescendo), joga
// fora o mais antigo e fica so com os 60 ms mais novos.

export const ALVO_QUADROS = 2880; // 60 ms
export const MAXIMO_QUADROS = 12000; // 250 ms

export class FilaSom {
  constructor() {
    this.dados = new Float32Array(MAXIMO_QUADROS * 2);
    this.leitura = 0; // em quadros
    this.quadros = 0;
    this.tocando = false;
  }

  // intercalado: [e0, d0, e1, d1, ...]
  empurrar(intercalado) {
    let novos = intercalado;
    let n = novos.length >> 1;
    if (this.quadros + n > MAXIMO_QUADROS) {
      // atrasou demais: fica so com os ALVO_QUADROS mais novos
      if (n >= ALVO_QUADROS) {
        novos = novos.subarray((n - ALVO_QUADROS) * 2);
        n = ALVO_QUADROS;
        this.quadros = 0;
      } else {
        const descartar = this.quadros - (ALVO_QUADROS - n);
        this.leitura = (this.leitura + descartar) % MAXIMO_QUADROS;
        this.quadros -= descartar;
      }
    }
    let escrita = (this.leitura + this.quadros) % MAXIMO_QUADROS;
    for (let i = 0; i < n; i++) {
      this.dados[escrita * 2] = novos[i * 2];
      this.dados[escrita * 2 + 1] = novos[i * 2 + 1];
      escrita = escrita + 1 === MAXIMO_QUADROS ? 0 : escrita + 1;
    }
    this.quadros += n;
  }

  // preenche os dois canais de saida; o que faltar fica em silencio
  tirar(esquerda, direita) {
    const pedido = esquerda.length;
    if (!this.tocando && this.quadros >= ALVO_QUADROS) this.tocando = true;
    const usar = this.tocando ? Math.min(pedido, this.quadros) : 0;
    for (let i = 0; i < usar; i++) {
      esquerda[i] = this.dados[this.leitura * 2];
      direita[i] = this.dados[this.leitura * 2 + 1];
      this.leitura = this.leitura + 1 === MAXIMO_QUADROS ? 0 : this.leitura + 1;
    }
    this.quadros -= usar;
    esquerda.fill(0, usar);
    direita.fill(0, usar);
    if (this.tocando && this.quadros === 0) this.tocando = false; // acabou: espera juntar de novo
  }
}
