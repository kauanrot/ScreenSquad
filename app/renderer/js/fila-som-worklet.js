// Roda no AudioWorklet: toca o som que chega pela porta, a partir da FilaSom.

import { FilaSom } from './fila-som.js';

class ProcessadorFilaSom extends AudioWorkletProcessor {
  constructor() {
    super();
    this.fila = new FilaSom();
    this.port.onmessage = (e) => this.fila.empurrar(e.data);
  }

  process(entradas, saidas) {
    const [esquerda, direita] = saidas[0];
    this.fila.tirar(esquerda, direita ?? new Float32Array(esquerda.length));
    return true;
  }
}

registerProcessor('fila-som', ProcessadorFilaSom);
