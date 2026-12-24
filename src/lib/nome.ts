/**
 * «Scrivi il nome», nella prima schermata: le attività e il testo che il modulo
 * contatti trova già scritto.
 *
 * Sta in un posto solo per la stessa ragione di analisi/precompilato.ts: lo leggono
 * la pagina, che lo passa a nome.js, e l'antispam, che deve riconoscere la frase
 * di chi non ha scritto il nome. `{nome}` lo sostituisce il browser: il nome non
 * passa dal server finché il visitatore non invia il modulo.
 */
export type Chiave = 'ristorante' | 'negozio' | 'studio' | 'artigiano' | 'gestionale';

export interface Attivita {
  chiave: Chiave;
  it: string;
  en: string;
  /** Il nome inventato del sito d'esempio: resta uguale in inglese. */
  esempio: string;
}

export const ATTIVITA: Attivita[] = [
  { chiave: 'ristorante', it: 'Ristorante', en: 'Restaurant', esempio: 'Trattoria da Anna' },
  { chiave: 'negozio', it: 'Negozio', en: 'Shop', esempio: 'Bottega Lilla' },
  { chiave: 'studio', it: 'Studio', en: 'Practice', esempio: 'Studio Ferri' },
  { chiave: 'artigiano', it: 'Artigiano', en: 'Tradesperson', esempio: 'Falegnameria Rossi' },
  { chiave: 'gestionale', it: 'Gestionale', en: 'Business software', esempio: 'Officina Conti' },
];

export interface Modello {
  oggetto: string;
  messaggio: string;
  oggettoVuoto: string;
  messaggioVuoto: string;
}

function modello(a: Attivita): Record<'it' | 'en', Modello> {
  if (a.chiave === 'gestionale') {
    return {
      it: {
        oggetto: 'Un gestionale per {nome}',
        messaggio: 'Ciao, vorrei un gestionale per {nome}.',
        oggettoVuoto: 'Un gestionale per la mia attività',
        messaggioVuoto: 'Ciao, vorrei un gestionale per la mia attività.',
      },
      en: {
        oggetto: 'Software for {nome}',
        messaggio: "Hi, I'd like business software for {nome}.",
        oggettoVuoto: 'Software for my business',
        messaggioVuoto: "Hi, I'd like business software for my business.",
      },
    };
  }
  const it = a.it.toLowerCase();
  const en = a.en.toLowerCase();
  return {
    it: {
      oggetto: 'Un sito per {nome}',
      messaggio: `Ciao, vorrei un sito per {nome} (${it}).`,
      oggettoVuoto: 'Un sito per la mia attività',
      messaggioVuoto: `Ciao, vorrei un sito per la mia attività (${it}).`,
    },
    en: {
      oggetto: 'A website for {nome}',
      messaggio: `Hi, I'd like a website for {nome} (${en}).`,
      oggettoVuoto: 'A website for my business',
      messaggioVuoto: `Hi, I'd like a website for my business (${en}).`,
    },
  };
}

export const MODELLI = Object.fromEntries(ATTIVITA.map((a) => [a.chiave, modello(a)])) as Record<
  Chiave,
  Record<'it' | 'en', Modello>
>;

const VUOTI = new Set(Object.values(MODELLI).flatMap((m) => [m.it.messaggioVuoto, m.en.messaggioVuoto]));

/** Vero se è la nostra frase senza nome, senza una parola in più. */
export function messaggioSenzaNome(testo: string): boolean {
  return VUOTI.has(testo.trim());
}
