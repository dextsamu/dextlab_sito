/**
 * Il referto via email, e l'avviso a me quando chi lo chiede accetta di essere
 * ricontattato.
 *
 * Il controllo di origine lo fa src/middleware.ts, prima di arrivare fin qui.
 *
 * L'indirizzo lo scrive uno sconosciuto e può essere di chiunque: per questo c'è un
 * limite anche per destinatario, e la risposta non dice mai se su quel referto c'era
 * già l'email di un altro. Nel log non vanno né indirizzi, né IP, né siti analizzati.
 */
import type { APIRoute } from 'astro';
import { idValido, leggiAnalisi, registraEmail, segnaInviato } from '../../lib/analisi/archivio.ts';
import { hostInerte, luci, refertoLeggibile } from '../../lib/analisi/riepilogo.ts';
import type { Referto } from '../../lib/analisi/tipi.ts';
import { deriveToken } from '../../lib/crypto.ts';
import { getSettings, rateLimit } from '../../lib/db.ts';
import { appSecret, siteUrl } from '../../lib/env.ts';
import { isMailUsable, mailConfig, sendRefertoMail, sendRicontattoNotice } from '../../lib/mail.ts';
import { notifyLead, telegramConfig } from '../../lib/telegram.ts';

const MAX_EMAIL = 190;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

const ok = (inviata: boolean) => json({ ok: true, inviata });
const fail = (errore: string, status: number) => json({ ok: false, errore }, status);

/**
 * Permissiva come nel modulo contatti (contact.ts): la prova vera è la consegna. In più
 * rifiuta i segni che in un'intestazione separano gli indirizzi: qui il destinatario
 * lo sceglie chi scrive, e «altri,io@esempio.it» deve restare uno solo. Rifiuta anche i
 * tre segni che la posta legge come un punto: lo stesso indirizzo scritto in un altro
 * modo avrebbe un limite tutto suo.
 */
function isEmail(value: string): boolean {
  if (value.length > MAX_EMAIL || /[,;:<>()[\]\\"\u3002\uff0e\uff61]/.test(value)) return false;
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(value);
}

/**
 * La chiave del limite per destinatario. «anna+qualsiasi@…» arriva di solito ad «anna@…»:
 * senza togliere il «+», ogni variante sarebbe un destinatario nuovo. Derivata con il
 * nostro segreto: da un hash semplice l'indirizzo si ritrova per tentativi.
 */
function chiaveDestinatario(email: string): string {
  const casella = email.toLowerCase().replace(/\+.*(?=@)/, '');
  return deriveToken(appSecret(), `analisi-email:${casella}`);
}

/** L'avviso Telegram passa da `notifyLead`, che vuole la forma di un contatto. */
function comeLead(email: string, referto: Referto, link: string) {
  return {
    name: 'Contatto dall’analisi del sito',
    email,
    subject: 'Accetta di essere ricontattato',
    // Il link per primo: il testo si taglia a 600 caratteri, e un host può essere lungo.
    message: [
      `Referto: ${link}`,
      `Sito: ${hostInerte(referto.host)}`,
      '',
      ...luci(referto).map((l) => `${l.titolo}: ${l.parola}`),
    ].join('\n'),
  };
}

export const POST: APIRoute = async ({ request, locals }) => {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail('id', 400);
  }
  const campo = (nome: string) => {
    const v = form.get(nome);
    return typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim() : '';
  };

  // Il campo trappola: a chi lo compila si risponde come se tutto fosse andato bene.
  if (campo('website') !== '') return ok(true);

  const id = campo('id');
  const email = campo('email');
  const ricontatto = campo('consenso_ricontatto') === '1';
  if (!idValido(id)) return fail('id', 400);
  if (!isEmail(email)) return fail('email', 400);
  if (campo('consenso_invio') !== '1') return fail('consenso', 400);

  try {
    // Prima dei limiti: un referto scaduto non deve consumare i tentativi di nessuno.
    const analisi = await leggiAnalisi(id);
    if (!analisi) return fail('id', 400);
    const { referto } = analisi;
    // Qui e non al momento di scrivere l'email: un consenso non deve restare registrato
    // da una richiesta che poi fallisce. Per chi legge vale come un referto scaduto: la
    // pagina gli dice di rifare l'analisi, che è il rimedio giusto.
    if (!refertoLeggibile(referto)) {
      console.error('[analisi] referto salvato illeggibile: richiesta non registrata');
      return fail('id', 400);
    }

    // Il secondo limite protegge chi riceve, qualunque sia la connessione.
    if (
      !(await rateLimit('analisi-email', 3, 3600, locals.clientIp)) ||
      !(await rateLimit('analisi-email-dest', 3, 86_400, chiaveDestinatario(email)))
    ) {
      return fail('limite', 429);
    }

    const registrata = await registraEmail(id, email, ricontatto);
    if (!registrata) return fail('id', 400);

    // L'id della riga di chi scrive, che può essere una copia: esce solo nella sua email.
    const link = new URL(`/analisi/${registrata.id}`, siteUrl() + '/').href;
    const settings = await getSettings();
    const posta = mailConfig(settings);

    // Tutto insieme, come nel modulo contatti. L'avviso parte solo quando il consenso è
    // nuovo, non a ogni tentativo: se non arriva, il contatto è comunque nel pannello.
    const [inviata] = await Promise.all([
      sendRefertoMail(email, referto, link, registrata.ricontatto, posta),
      ...(registrata.ricontattoNuovo
        ? [
            notifyLead(telegramConfig(settings), comeLead(email, referto, link)),
            sendRicontattoNotice(email, referto, link, posta),
          ]
        : []),
    ]);

    if (inviata) {
      // L'email è già partita: se questa scrittura fallisce, la risposta non cambia.
      await segnaInviato(registrata.id).catch((err: { code?: string }) =>
        console.error('[analisi] invio non segnato:', err.code ?? 'errore')
      );
    } else if (!isMailUsable(posta)) {
      console.warn('[analisi] referto non inviato: SMTP non configurato in admin → Impostazioni');
    }
    return ok(inviata);
  } catch (err) {
    const { code, name } = err as { code?: string; name?: string };
    console.error('[analisi] richiesta del referto non registrata:', code ?? name);
    return fail('servizio', 503);
  }
};

/** Il modulo è l'unico ingresso previsto. */
export const ALL: APIRoute = () => fail('metodo', 405);
