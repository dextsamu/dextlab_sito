/**
 * I referti salvati nel database, con l'email e i consensi di chi li ha chiesti.
 *
 * Qui gli errori del database escono al chiamante, salvo dove è scritto: un id
 * inventato per un salvataggio fallito, un «referto scaduto» per un database fermo
 * o uno zero per una quota da rispettare sarebbero tutte risposte false. Nel log
 * non finiscono né email né indirizzi analizzati.
 */
import { randomBytes } from 'node:crypto';
import { getPool, query, tryQuery } from '../db.ts';
import type { Referto } from './tipi.ts';

/** 16 byte casuali: l'id è l'unica cosa che protegge un referto, non si indovina. */
export const nuovoId = (): string => randomBytes(16).toString('base64url');

export const idValido = (id: string): boolean => /^[A-Za-z0-9_-]{22}$/.test(id);

/**
 * L'analisi delle ultime 24 ore per lo stesso indirizzo, da riusare. Prima quelle
 * senza email, per non dare a un visitatore la riga di un altro. È solo un
 * risparmio: se la ricerca fallisce si rifà l'analisi.
 */
export async function cercaRecente(chiave: string): Promise<string | null> {
  const righe = await tryQuery<{ id: string }>(
    `SELECT id FROM site_analyses
      WHERE chiave = $1 AND created_at > now() - interval '24 hours'
      ORDER BY (email IS NULL) DESC, created_at DESC LIMIT 1`,
    [chiave]
  );
  return righe[0]?.id ?? null;
}

export async function salvaReferto(chiave: string, r: Referto, psiUsato: boolean): Promise<string> {
  const id = nuovoId();
  await query(
    `INSERT INTO site_analyses (id, chiave, host, referto, psi_usato)
     VALUES ($1, $2, $3, $4, $5)`,
    [id, chiave, r.host, JSON.stringify(r), psiUsato]
  );
  return id;
}

export async function leggiAnalisi(id: string): Promise<{
  referto: Referto;
  email: string | null;
  ricontatto: boolean;
  inviatoIl: string | null;
} | null> {
  if (!idValido(id)) return null;
  const [riga] = await query<{
    referto: Referto;
    email: string | null;
    consenso_ricontatto_at: Date | null;
    inviato_at: Date | null;
  }>(
    `SELECT referto, email, consenso_ricontatto_at, inviato_at
       FROM site_analyses WHERE id = $1`,
    [id]
  );
  if (!riga) return null;
  return {
    referto: riga.referto,
    email: riga.email,
    ricontatto: riga.consenso_ricontatto_at !== null,
    inviatoIl: riga.inviato_at?.toISOString() ?? null,
  };
}

/**
 * L'analisi a cui legare un contatto: `null` se l'id non vale, se il referto non
 * c'è più o se il database non risponde. Qui l'errore si ferma, perché per il
 * modulo contatti un referto che non si legge non deve costare il messaggio. Di
 * chi ha chiesto il referto non esce niente.
 */
export async function analisiCollegata(id: string): Promise<{ id: string; host: string } | null> {
  try {
    const analisi = await leggiAnalisi(id);
    if (!analisi) return null;
    const host: unknown = analisi.referto?.host;
    return { id, host: typeof host === 'string' ? host : '' };
  } catch (err) {
    console.error('[analisi] referto non letto per il contatto:', (err as Error).message);
    return null;
  }
}

/** Quali di questi referti ci sono ancora, in una sola query. */
export async function refertiPresenti(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const righe = await query<{ id: string }>(
    'SELECT id FROM site_analyses WHERE id = ANY($1::text[])',
    [ids]
  );
  return new Set(righe.map((r) => r.id));
}

/** Il giorno è quello italiano, non quello del server: il tetto si azzera a mezzanotte qui. */
export async function chiamatePsiOggi(): Promise<number> {
  const [riga] = await query<{ n: number }>(
    `SELECT count(*)::int AS n FROM site_analyses
      WHERE psi_usato
        AND created_at >= date_trunc('day', now() AT TIME ZONE 'Europe/Rome')
                          AT TIME ZONE 'Europe/Rome'`
  );
  return riga!.n;
}

export interface Registrazione {
  /** La riga che ora tiene l'email: può non essere quella chiesta. */
  id: string;
  /** La riga ha il consenso al ricontatto, di adesso o di prima. */
  ricontatto: boolean;
  /** Il consenso al ricontatto è di adesso: chi riprova non lo dà una seconda volta. */
  ricontattoNuovo: boolean;
}

/**
 * Dentro una transazione now() non cambia: se la data del consenso è uguale a now()
 * l'ha scritta questa richiesta. Leggerla prima darebbe la stessa risposta a due
 * richieste insieme.
 */
const REGISTRAZIONE = (tabella: 'site_analyses' | 'copia') =>
  `${tabella}.id, ${tabella}.consenso_ricontatto_at IS NOT NULL AS ricontatto,
   coalesce(${tabella}.consenso_ricontatto_at = now(), false) AS "ricontattoNuovo"`;

/**
 * Lega l'email e i consensi a un referto. Restituisce la riga che ora tiene
 * l'email, o `null` se il referto non esiste.
 *
 * Per 24 ore visitatori diversi ricevono lo stesso referto, quindi l'email di un
 * altro non si sovrascrive mai: chi arriva dopo ottiene una copia con un id suo, e
 * se riprova ritrova quella.
 * La condizione sta nella WHERE dell'UPDATE, così due richieste insieme non
 * passano entrambe: la seconda aspetta la prima e poi non trova più la riga libera.
 *
 * Il consenso al ricontatto si aggiunge e non si toglie, e di ogni consenso resta
 * la prima data.
 */
export async function registraEmail(
  id: string,
  email: string,
  ricontatto: boolean
): Promise<Registrazione | null> {
  if (!idValido(id)) return null;
  const [aggiornata] = await query<Registrazione>(
    `UPDATE site_analyses
        SET email = $2::text,
            consenso_invio_at = coalesce(consenso_invio_at, now()),
            consenso_ricontatto_at =
              coalesce(consenso_ricontatto_at, CASE WHEN $3::boolean THEN now() END)
      WHERE id = $1 AND (email IS NULL OR lower(email) = lower($2::text))
      RETURNING ${REGISTRAZIONE('site_analyses')}`,
    [id, email, ricontatto]
  );
  return aggiornata ?? copiaPer(id, email, ricontatto);
}

/**
 * La copia di `id` intestata a `email`: quella che c'è già, altrimenti una nuova.
 * Il blocco sulla riga di partenza mette in fila due invii dello stesso modulo,
 * che altrimenti ne creerebbero due (e in elenco lo stesso contatto due volte).
 */
async function copiaPer(
  id: string,
  email: string,
  ricontatto: boolean
): Promise<Registrazione | null> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT 1 FROM site_analyses WHERE id = $1 FOR UPDATE', [id]);
    // Le copie di un referto ne condividono chiave e data.
    let { rows } = await client.query<Registrazione>(
      `UPDATE site_analyses AS copia
          SET consenso_invio_at = coalesce(copia.consenso_invio_at, now()),
              consenso_ricontatto_at =
                coalesce(copia.consenso_ricontatto_at, CASE WHEN $3::boolean THEN now() END)
         FROM site_analyses AS origine
        WHERE origine.id = $1
          AND copia.chiave = origine.chiave
          AND copia.created_at = origine.created_at
          AND lower(copia.email) = lower($2::text)
        RETURNING ${REGISTRAZIONE('copia')}`,
      [id, email, ricontatto]
    );
    if (rows.length === 0) {
      // La copia tiene la data dell'originale (riuso e scadenza restano quelli) e
      // non conta una seconda chiamata a PSI.
      ({ rows } = await client.query<Registrazione>(
        `INSERT INTO site_analyses
           (id, chiave, host, referto, psi_usato, email,
            consenso_invio_at, consenso_ricontatto_at, created_at)
         SELECT $2, chiave, host, referto, false, $3,
                now(), CASE WHEN $4::boolean THEN now() END, created_at
           FROM site_analyses WHERE id = $1
         RETURNING ${REGISTRAZIONE('site_analyses')}`,
        [id, nuovoId(), email, ricontatto]
      ));
    }
    await client.query('COMMIT');
    return rows[0] ?? null;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function segnaInviato(id: string): Promise<void> {
  if (!idValido(id)) return;
  await query('UPDATE site_analyses SET inviato_at = now() WHERE id = $1', [id]);
}

/**
 * Toglie email e consensi quando la persona lo chiede; il referto resta, e senza il
 * consenso torna a scadere a 90 giorni. Lo stesso indirizzo si toglie da tutte le copie
 * di quell'analisi. Restituisce quante righe lo tenevano.
 */
export async function cancellaEmail(id: string): Promise<number> {
  if (!idValido(id)) return 0;
  const righe = await query(
    `UPDATE site_analyses AS riga
        SET email = NULL, consenso_invio_at = NULL,
            consenso_ricontatto_at = NULL, inviato_at = NULL
       FROM site_analyses AS scelta
      WHERE scelta.id = $1
        AND riga.chiave = scelta.chiave
        AND riga.created_at = scelta.created_at
        AND lower(riga.email) = lower(scelta.email)
      RETURNING riga.id`,
    [id]
  );
  return righe.length;
}

/** I termini di conservazione dichiarati nell'informativa. */
export async function pulisciScadute(): Promise<number> {
  const { rowCount } = await getPool().query(
    `DELETE FROM site_analyses
      WHERE (consenso_ricontatto_at IS NULL AND created_at < now() - interval '90 days')
         OR (consenso_ricontatto_at IS NOT NULL AND created_at < now() - interval '24 months')`
  );
  const cancellate = rowCount ?? 0;
  if (cancellate > 0) console.log(`[analisi] referti scaduti cancellati: ${cancellate}`);
  return cancellate;
}
