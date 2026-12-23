/**
 * Il referto in breve, per chi lo legge fuori dalla sua pagina: le email, l'avviso
 * e l'elenco nel pannello.
 *
 * Il referto arriva da una colonna JSON e può essere di mesi fa: ciò che non si
 * riconosce si salta, perché una riga storta non deve fermare un elenco intero.
 */
import { domainToUnicode } from 'node:url';
import { PAROLA_SEMAFORO, TITOLI_AREA } from './testi.ts';
import type { Area, Referto, Semaforo } from './tipi.ts';

export interface Luce {
  semaforo: Semaforo;
  titolo: string;
  parola: string;
}

export function luci(referto: unknown): Luce[] {
  const voci = (referto as { voci?: unknown } | null)?.voci;
  if (!Array.isArray(voci)) return [];
  return voci.flatMap((voce) => {
    const area = String(voce?.area) as Area;
    const semaforo = String(voce?.semaforo) as Semaforo;
    if (!Object.hasOwn(TITOLI_AREA, area) || !Object.hasOwn(PAROLA_SEMAFORO, semaforo)) return [];
    return [{ semaforo, titolo: TITOLI_AREA[area], parola: PAROLA_SEMAFORO[semaforo] }];
  });
}

/** C'è abbastanza da scrivere un'email: il sito e almeno un semaforo. */
export function refertoLeggibile(referto: unknown): referto is Referto {
  const host = (referto as { host?: unknown } | null)?.host;
  return typeof host === 'string' && host !== '' && luci(referto).length > 0;
}

/** «pizzeria-è.it» si salva come «xn--pizzeria--…»: il proprietario non lo riconosce. */
export const hostLeggibile = (host: string): string => domainToUnicode(host) || host;

/**
 * L'host come testo che non diventa un link. Lo ha scritto uno sconosciuto, e i
 * programmi di posta rendono cliccabile da soli tutto ciò che somiglia a un
 * indirizzo: uno spazio di larghezza zero prima di ogni punto lo impedisce, e a
 * occhio non si vede.
 */
export const hostInerte = (host: string): string =>
  hostLeggibile(host).replaceAll('.', '\u200B.');
