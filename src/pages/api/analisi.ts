/**
 * L'analisi gratuita di un sito: riceve un indirizzo, restituisce l'id del referto.
 *
 * Il controllo di origine non è qui: lo fa src/middleware.ts per ogni rotta, prima
 * di arrivare fin qui.
 *
 * Nel log vanno solo codici d'errore. Né l'IP né l'indirizzo analizzato: messaggio
 * e stack di un errore di rete li contengono.
 */
import type { APIRoute } from 'astro';
import { cercaRecente, chiamatePsiOggi, salvaReferto } from '../../lib/analisi/archivio.ts';
import { eseguiAnalisi, occupaPosto } from '../../lib/analisi/esegui.ts';
import { ErroreAnalisi, normalizzaUrl } from '../../lib/analisi/url.ts';
import { rateLimit } from '../../lib/db.ts';
import { pagespeedKey } from '../../lib/env.ts';

/** Sotto la quota gratuita giornaliera di PageSpeed Insights, con margine. */
const MAX_PSI_AL_GIORNO = 500;

/** Gli errori di lettura che si possono dire al visitatore; ogni altro è nostro. */
const STATI = new Map([
  ['host-privato', 400],
  ['irraggiungibile', 502],
  ['timeout', 502],
  ['troppi-redirect', 502],
]);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

const fail = (errore: string, status: number) => json({ ok: false, errore }, status);

/** Il campo `url`; `null` se il corpo non è un modulo con al più un testo in quel campo. */
async function campoUrl(request: Request): Promise<string | null> {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return null;
  }
  const valori = form.getAll('url');
  if (valori.length === 0) return '';
  const [valore] = valori;
  return valori.length === 1 && typeof valore === 'string' ? valore : null;
}

export const POST: APIRoute = async ({ request, locals }) => {
  const testo = await campoUrl(request);
  if (testo === null) return fail('formato', 400);
  const valido = normalizzaUrl(testo);
  if (!valido.ok) return fail(valido.motivo, 400);

  let libera: ReturnType<typeof occupaPosto> = null;
  try {
    // Prima del limite: rileggere un referto già pronto non costa niente.
    const recente = await cercaRecente(valido.chiave);
    if (recente) return json({ ok: true, id: recente });

    // Anche questo prima del limite: chi trova tutto occupato non perde un tentativo.
    libera = occupaPosto();
    if (!libera) {
      console.warn('[analisi] troppe analisi insieme: richiesta rifiutata');
      return fail('servizio', 503);
    }

    if (!(await rateLimit('analisi', 5, 3600, locals.clientIp))) return fail('limite', 429);

    // Si conta anche senza chiave PSI: le due letture qui sopra tacciono se il
    // database è fermo, questa no, e ferma tutto prima di chiamare chiunque.
    const chiamate = await chiamatePsiOggi();
    const usaPsi = pagespeedKey() !== '' && chiamate < MAX_PSI_AL_GIORNO;

    const { referto, psiUsato } = await eseguiAnalisi(valido.url, { usaPsi });
    return json({ ok: true, id: await salvaReferto(valido.chiave, referto, psiUsato) });
  } catch (err) {
    const { codice, code, name } = err as { codice?: string; code?: string; name?: string };
    console.error('[analisi] non eseguita:', codice ?? code ?? name);
    if (err instanceof ErroreAnalisi) {
      const stato = STATI.get(err.codice);
      if (stato) return fail(err.codice, stato);
    }
    return fail('servizio', 503);
  } finally {
    libera?.();
  }
};

/** Il modulo è l'unico ingresso previsto: una GET non deve far partire niente. */
export const ALL: APIRoute = () => fail('metodo', 405);
