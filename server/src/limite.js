// Limite de tentativas de codigo errado por IP, numa janela deslizante.

export class LimiteTentativas {
  constructor({ maximo = 10, janela = 60000, relogio = Date.now } = {}) {
    this.maximo = maximo;
    this.janela = janela;
    this.relogio = relogio;
    this.falhas = new Map(); // ip -> tempos das falhas, do mais velho ao mais novo
  }

  _limpar(ip) {
    const tempos = this.falhas.get(ip);
    if (!tempos) return null;
    const limite = this.relogio() - this.janela;
    while (tempos.length && tempos[0] <= limite) tempos.shift();
    if (tempos.length === 0) {
      this.falhas.delete(ip);
      return null;
    }
    return tempos;
  }

  bloqueado(ip) {
    const tempos = this._limpar(ip);
    return tempos !== null && tempos.length >= this.maximo;
  }

  registrarFalha(ip) {
    this._limpar(ip);
    if (!this.falhas.has(ip)) this.falhas.set(ip, []);
    this.falhas.get(ip).push(this.relogio());
  }
}
