/**
 * La cancellazione giornaliera dei dati scaduti, da un timer dentro il processo:
 * per il perché non è un cron vedi `../promemoria.ts`.
 *
 * Toglie i referti e i conteggi di tutti i limiti del sito, dove l'IP sta per intero.
 * I tempi sono promessi in /privacy: chi li cambia cambia anche quella pagina.
 */
import { pruneRateLimits } from '../db.ts';
import { pulisciScadute } from './archivio.ts';

const PASSO_MS = 24 * 60 * 60 * 1000;

let avviato = false;

/** Una volta per processo, anche se in sviluppo il modulo viene ricaricato. */
export function avviaPuliziaAnalisi(): void {
  if (avviato) return;
  avviato = true;

  // Non subito: all'avvio il database può non accettare ancora connessioni.
  const primo = setTimeout(() => void puliziaGiornaliera(), 60_000);
  const timer = setInterval(() => void puliziaGiornaliera(), PASSO_MS);
  primo.unref?.();
  timer.unref?.();
}

/** Una pulizia che fallisce non ferma l'altra. */
export async function puliziaGiornaliera(): Promise<void> {
  try {
    await pulisciScadute();
  } catch (err) {
    // Al giro successivo si riprova.
    console.warn('[analisi] pulizia non riuscita:', (err as Error).message);
  }
  try {
    await pruneRateLimits();
  } catch (err) {
    console.warn('[rate-limit] pulizia non riuscita:', (err as { code?: string }).code ?? 'errore');
  }
}
