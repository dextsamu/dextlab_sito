/**
 * La cancellazione giornaliera dei referti scaduti, da un timer dentro il
 * processo: per il perché non è un cron vedi `../promemoria.ts`.
 */
import { pulisciScadute } from './archivio.ts';

const PASSO_MS = 24 * 60 * 60 * 1000;

let avviato = false;

/** Una volta per processo, anche se in sviluppo il modulo viene ricaricato. */
export function avviaPuliziaAnalisi(): void {
  if (avviato) return;
  avviato = true;

  // Non subito: all'avvio il database può non accettare ancora connessioni.
  const primo = setTimeout(() => void giro(), 60_000);
  const timer = setInterval(() => void giro(), PASSO_MS);
  primo.unref?.();
  timer.unref?.();
}

async function giro(): Promise<void> {
  try {
    await pulisciScadute();
  } catch (err) {
    // Al giro successivo si riprova.
    console.warn('[analisi] pulizia non riuscita:', (err as Error).message);
  }
}
