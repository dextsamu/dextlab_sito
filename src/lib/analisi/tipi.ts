/** I tipi che le fasi dell'analisi si passano fra loro. */

export type Area = 'velocita' | 'telefono' | 'google' | 'sicurezza' | 'privacy';

/** `nd`: non abbiamo potuto guardare. Non è un verdetto, e il referto lo dice. */
export type Semaforo = 'verde' | 'giallo' | 'rosso' | 'nd';

export interface Voce {
  area: Area;
  semaforo: Semaforo;
  /** Le chiavi di `TESTI`, dalla più grave. */
  codici: string[];
  /** I valori che cambiano da sito a sito: la pagina li stampa fuori dalle frasi. */
  valori: Record<string, string>;
}

/** Ciò che serve di una risposta di PageSpeed Insights. */
export interface DatiPsi {
  /** Da 0 a 1. */
  punteggio: number;
  lcpMs: number | null;
  /** Id dell'audit → esito da 0 a 1, `null` se non si applica alla pagina. */
  audit: Record<string, number | null>;
  /** Gli indirizzi contattati all'apertura, prima di qualsiasi clic. */
  richieste: string[];
}

export interface Referto {
  url: string;
  host: string;
  voci: Voce[];
  psi: boolean;
  creatoIl: string;
}
