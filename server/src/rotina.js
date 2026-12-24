// Rotina de todo dia, logo depois da meia-noite: manda o resumo do dia que
// acabou e apaga perfis abandonados. Quem acorda e o alarme do Durable Object.

import { resumoDoDia } from './avisos-discord.js';

const UMA_HORA = 3600000;
const UM_DIA = 24 * UMA_HORA;
const BRASILIA = -3 * UMA_HORA; // sem horario de verao desde 2019
const CINCO_MINUTOS = 300000;
const DIAS_GUARDADOS = 7; // resumo que nao foi aceito ate aqui e esquecido
const DIAS_SEM_USO = 180;

export const diaDe = (ms) => new Date(ms + BRASILIA).toISOString().slice(0, 10);

export function proximaRotina(agora) {
  const hoje = Date.parse(`${diaDe(agora)}T00:00:00Z`) - BRASILIA + CINCO_MINUTOS;
  return hoje > agora ? hoje : hoje + UM_DIA;
}

// enviar(texto) -> true se aceito; null sem link. Devolve quando rodar de novo.
export async function rodarRotina({ cadastro, enviar, agora }) {
  cadastro.apagarSemUso(agora - DIAS_SEM_USO * UM_DIA);
  const velho = diaDe(agora - DIAS_GUARDADOS * UM_DIA);
  for (const dia of cadastro.diasAntesDe(diaDe(agora))) {
    const usaram = cadastro.usoDoDia(dia);
    if (enviar && dia >= velho && usaram.length) {
      // o dia so e esquecido depois de o Discord aceitar
      if (!(await enviar(resumoDoDia({ dia, usaram, ...cadastro.totais() })))) return agora + UMA_HORA;
    }
    cadastro.esquecerDia(dia);
  }
  return proximaRotina(agora);
}
