/**
 * Un lettore minimo di HTML: quanto basta per sapere quali tag ci sono davvero.
 *
 * Una regex sul testo intero non distingue un `<script>` da uno commentato, e
 * sulla pagina di uno sconosciuto può metterci minuti. Qui ogni carattere si
 * guarda un numero fisso di volte: ciò che non si chiude arriva fino in fondo e
 * lì finisce, come fa un browser, invece di essere cercato da capo.
 */

export interface Pezzo {
  tipo: 'testo' | 'apre' | 'chiude' | 'commento';
  /** Il nome del tag, minuscolo; vuoto per testo e commenti. */
  nome: string;
  /** Solo quelli in `ATTRIBUTI`, con il nome minuscolo. */
  attributi: Map<string, string>;
  /** Il testo; per script, style, title e simili quello che contengono. */
  testo: string;
  /** Dove finisce nell'HTML. */
  fine: number;
}

/** Quelli che servono alle verifiche: tenerli tutti costerebbe memoria e basta. */
const ATTRIBUTI = new Set([
  'name', 'content', 'http-equiv', 'href', 'src', 'rel', 'type', 'id', 'title', 'aria-label',
]);

/**
 * I tag il cui contenuto non è HTML. `noscript` c'è perché con il JavaScript
 * acceso, cioè sempre, il browser lo tratta così.
 */
const GREZZI = new Map(
  ['script', 'style', 'title', 'textarea', 'noscript', 'iframe'].map((nome) => [
    nome,
    new RegExp(`</${nome}(?=[\\s/>])`, 'gi'),
  ])
);

/** Un «<» seguito da altro è testo. */
const INIZIO_TAG = /<(?=[a-z!?/])/gi;
const NOME_TAG = /[a-z][^\s/>]*/iy;
const VUOTO = /[\s/]*/y;
const NOME_ATTRIBUTO = /[^\s/>][^\s/>=]*/y;
const UGUALE = /\s*=\s*/y;
const SENZA_VIRGOLETTE = /[^\s>]*/y;

/** Applica una regex «sticky» esattamente in `da`. */
function prendi(regex: RegExp, html: string, da: number): string | null {
  regex.lastIndex = da;
  return regex.exec(html)?.[0] ?? null;
}

/** Legge gli attributi da `i`; `fine` è dopo il `>`, o -1 se il tag non si chiude. */
function leggiAttributi(html: string, i: number) {
  const attributi = new Map<string, string>();
  for (;;) {
    i += prendi(VUOTO, html, i)?.length ?? 0;
    if (i >= html.length) return { attributi, fine: -1 };
    if (html[i] === '>') return { attributi, fine: i + 1 };
    const nome = prendi(NOME_ATTRIBUTO, html, i) ?? '';
    i += nome.length;
    const uguale = prendi(UGUALE, html, i);
    let valore = '';
    if (uguale !== null) {
      i += uguale.length;
      const virgoletta = html[i];
      if (virgoletta === '"' || virgoletta === "'") {
        const chiusa = html.indexOf(virgoletta, i + 1);
        if (chiusa === -1) return { attributi, fine: -1 };
        valore = html.slice(i + 1, chiusa);
        i = chiusa + 1;
      } else {
        valore = prendi(SENZA_VIRGOLETTE, html, i) ?? '';
        i += valore.length;
      }
    }
    const chiave = nome.toLowerCase();
    // Di un attributo ripetuto vale il primo, come nel browser.
    if (ATTRIBUTI.has(chiave) && !attributi.has(chiave)) attributi.set(chiave, valore);
  }
}

const NESSUNO: Map<string, string> = new Map();

/** I pezzi della pagina, in ordine. */
export function* leggiHtml(html: string): Generator<Pezzo> {
  let i = 0;
  while (i < html.length) {
    INIZIO_TAG.lastIndex = i;
    const minore = INIZIO_TAG.exec(html)?.index ?? -1;
    const finoA = minore === -1 ? html.length : minore;
    if (finoA > i) {
      yield { tipo: 'testo', nome: '', attributi: NESSUNO, testo: html.slice(i, finoA), fine: finoA };
    }
    if (minore === -1) return;

    if (html.startsWith('<!--', minore)) {
      // Da +2 perché `<!-->` è già un commento chiuso.
      const chiuso = html.indexOf('-->', minore + 2);
      i = chiuso === -1 ? html.length : chiuso + 3;
      yield {
        tipo: 'commento',
        nome: '',
        attributi: NESSUNO,
        testo: html.slice(minore, i),
        fine: i,
      };
      continue;
    }
    const chiude = html[minore + 1] === '/';
    const nome = prendi(NOME_TAG, html, minore + (chiude ? 2 : 1))?.toLowerCase();
    if (nome === undefined) {
      // `<!doctype>`, `<?xml?>` e simili si saltano.
      const maggiore = html.indexOf('>', minore);
      if (maggiore === -1) return;
      i = maggiore + 1;
      continue;
    }

    const { attributi, fine } = leggiAttributi(html, minore + (chiude ? 2 : 1) + nome.length);
    if (fine === -1) return;
    i = fine;
    if (chiude) {
      yield { tipo: 'chiude', nome, attributi: NESSUNO, testo: '', fine };
      continue;
    }
    let testo = '';
    const chiusura = GREZZI.get(nome);
    if (chiusura) {
      chiusura.lastIndex = fine;
      i = chiusura.exec(html)?.index ?? html.length;
      testo = html.slice(fine, i);
    }
    yield { tipo: 'apre', nome, attributi, testo, fine };
  }
}

/** L'HTML senza i commenti, per le ricerche che guardano tutto il testo. */
export function senzaCommenti(html: string): string {
  const tenuti: string[] = [];
  let da = 0;
  for (const { tipo, testo, fine } of leggiHtml(html)) {
    if (tipo !== 'commento') continue;
    tenuti.push(html.slice(da, fine - testo.length));
    da = fine;
  }
  tenuti.push(html.slice(da));
  return tenuti.join('');
}
