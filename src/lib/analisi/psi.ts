/**
 * PageSpeed Insights: Google apre la pagina da telefono e dice quanto ci mette,
 * quali controlli passa e a chi si collega appena si apre.
 *
 * La risposta arriva da fuori: ogni campo si controlla, e ciò che manca resta
 * mancante. Uno zero inventato diventerebbe un difetto che il sito non ha.
 */
import type { DatiPsi } from './tipi.ts';

const ENDPOINT = 'https://www.googleapis.com/pagespeedonline/v5/runPagespeed';
/** `target-size`, sui pulsanti troppo vicini, sta solo in «accessibility». */
const CATEGORIE = ['performance', 'accessibility', 'seo', 'best-practices'];
/** Il referto finisce nel database: un sito che fa richieste senza fine non lo gonfia. */
const MAX_RICHIESTE = 2000;
const MAX_INDIRIZZO = 8192;
/** Con questi Lighthouse non dà un verdetto, qualunque cosa ci sia nel punteggio. */
const SENZA_VERDETTO = new Set(['notApplicable', 'manual', 'informative', 'error']);

type Oggetto = Record<string, unknown>;

const oggetto = (v: unknown): Oggetto =>
  typeof v === 'object' && v !== null ? (v as Oggetto) : {};

const numero = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;

export function estraiPsi(lighthouseResult: unknown): DatiPsi | null {
  const referto = oggetto(lighthouseResult);
  // Lighthouse risponde anche quando la pagina non si è caricata: quei dati non
  // descrivono il sito.
  const guasto = oggetto(referto.runtimeError).code;
  if (guasto && guasto !== 'NO_ERROR') return null;
  const punteggio = numero(oggetto(oggetto(referto.categories).performance).score);
  if (punteggio === null || punteggio > 1) return null;

  const audits = oggetto(referto.audits);
  const audit = Object.fromEntries(
    Object.entries(audits).map(([id, v]) => {
      const { score, scoreDisplayMode } = oggetto(v);
      return [id, SENZA_VERDETTO.has(String(scoreDisplayMode)) ? null : numero(score)];
    })
  );

  const voci = oggetto(oggetto(audits['network-requests']).details).items;
  const richieste = (Array.isArray(voci) ? voci : [])
    .map((voce) => oggetto(voce).url)
    // Gli indirizzi `data:` sono pezzi della pagina, non qualcuno che la osserva.
    .filter((url): url is string => typeof url === 'string' && /^https?:/i.test(url))
    .slice(0, MAX_RICHIESTE)
    .map((url) => url.slice(0, MAX_INDIRIZZO));

  return {
    punteggio,
    lcpMs: numero(oggetto(audits['largest-contentful-paint']).numericValue),
    audit,
    richieste,
  };
}

/**
 * Non lancia mai: senza dati il referto dice che la velocità non è disponibile.
 * Nel log va solo il motivo, perché errori e indirizzi di `fetch` possono
 * contenere la chiave e la pagina scritta dal visitatore.
 */
export async function chiamaPsi(
  url: string,
  chiave: string,
  timeoutMs = 45000,
  scarica: typeof fetch = fetch
): Promise<DatiPsi | null> {
  if (!chiave) return null;
  const parametri = new URLSearchParams({ url, strategy: 'mobile', key: chiave });
  for (const categoria of CATEGORIE) parametri.append('category', categoria);

  let motivo = 'risposta non valida';
  try {
    // La scadenza copre anche la lettura del corpo.
    const risposta = await scarica(`${ENDPOINT}?${parametri}`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (risposta.ok) {
      const dati = estraiPsi(oggetto(await risposta.json()).lighthouseResult);
      if (dati) return dati;
    } else {
      motivo = `http ${risposta.status}`;
      // Il corpo non si legge: va chiuso, o la connessione resta occupata.
      await risposta.body?.cancel();
    }
  } catch (e) {
    const nome = (e as Error).name;
    if (nome === 'TimeoutError') motivo = 'timeout';
    else if (nome !== 'SyntaxError') motivo = 'rete';
  }
  console.warn(`[psi] analisi non riuscita: ${motivo}`);
  return null;
}
