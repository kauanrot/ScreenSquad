// Liga e desliga microfone e camera. Abrir um aparelho leva um instante, e
// nesse meio tempo a pessoa pode clicar de novo ou sair da sala: nenhuma
// trilha pode ficar aberta sem o app saber.

// locais: { microfone, camera, ... } com as trilhas ligadas
// visita(): numero que muda ao sair da sala (o aparelho que abrir depois e desligado)
// aoMudar(slot): a trilha do slot mudou; avisar(motivo): texto em avisos.js
export function criarAparelhos({ locais, visita, aoMudar, avisar }) {
  const abrindo = new Map(); // slot -> visita em que o aparelho comecou a abrir

  async function desligar(slot) {
    const trilha = locais[slot];
    locais[slot] = null;
    try {
      await aoMudar(slot);
    } finally {
      trilha.stop();
    }
  }

  async function ligar(slot, abrir, motivoErro) {
    const minha = visita();
    if (abrindo.get(slot) === minha) return; // clique repetido
    abrindo.set(slot, minha);
    let trilha;
    try {
      trilha = await abrir();
    } catch {
      if (visita() === minha) avisar(motivoErro);
      return;
    } finally {
      if (abrindo.get(slot) === minha) abrindo.delete(slot);
    }
    if (visita() !== minha) return trilha.stop(); // saiu da sala enquanto abria
    locais[slot] = trilha;
    // aparelho desconectado do PC (stop() nao dispara "ended")
    trilha.addEventListener('ended', () => {
      if (locais[slot] !== trilha) return;
      avisar(`${slot}_desconectado`);
      desligar(slot);
    });
    await aoMudar(slot);
  }

  return { alternar: (slot, abrir, motivoErro) => (locais[slot] ? desligar(slot) : ligar(slot, abrir, motivoErro)) };
}
