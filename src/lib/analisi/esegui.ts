/**
 * Un'analisi intera: si legge la pagina, si chiede a PageSpeed Insights, si danno
 * i cinque semafori.
 *
 * Le due chiamate sono in fila e non in parallelo: un indirizzo scritto senza
 * schema diventa https, ma il sito può rispondere solo in http, e PSI deve provare
 * l'indirizzo che risponde davvero. Se la pagina non si legge l'errore esce subito,
 * senza spendere una chiamata PSI.
 */
import { pagespeedKey } from '../env.ts';
import { chiamaPsi } from './psi.ts';
import { scaricaPagina } from './scarica.ts';
import type { Referto } from './tipi.ts';
import {
  htmlLeggibile,
  valutaGoogle,
  valutaPrivacy,
  valutaSicurezza,
  valutaTelefono,
  valutaVelocita,
} from './verifiche.ts';

/** Il visitatore non aspetta oltre ~50 secondi, pagina e PSI insieme. */
const TEMPO_TOTALE_MS = 50_000;
const TEMPO_PSI_MS = 45_000;

/** Si sostituiscono solo nel banco di prova. */
const DIPENDENZE = { scarica: scaricaPagina, psi: chiamaPsi, chiave: pagespeedKey };

export async function eseguiAnalisi(
  url: URL,
  opz: { usaPsi: boolean },
  { scarica, psi: chiama, chiave } = DIPENDENZE
): Promise<{ referto: Referto; psiUsato: boolean }> {
  const inizio = Date.now();
  const pagina = await scarica(url);

  const key = chiave();
  // Conta la chiamata, non l'esito: il tetto giornaliero vale anche se va a vuoto.
  const psiUsato = opz.usaPsi && key !== '';
  const psi = psiUsato
    ? await chiama(
        pagina.urlFinale,
        key,
        Math.min(TEMPO_PSI_MS, TEMPO_TOTALE_MS - (Date.now() - inizio))
      )
    : null;

  const html = htmlLeggibile(pagina);
  return {
    referto: {
      url: pagina.urlFinale,
      host: url.hostname.replace(/^www\./, ''),
      voci: [
        valutaVelocita(psi),
        valutaTelefono(psi, html),
        valutaGoogle(psi, pagina),
        valutaSicurezza(pagina),
        valutaPrivacy(psi, html, pagina.troncata),
      ],
      psi: psi !== null,
      creatoIl: new Date().toISOString(),
    },
    psiUsato,
  };
}
