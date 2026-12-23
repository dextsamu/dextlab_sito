/**
 * Il testo che il modulo contatti trova già scritto quando si arriva dal referto.
 *
 * Sta in un posto solo perché lo leggono in due: la pagina, che lo scrive nei
 * campi, e l'antispam, che lo riconosce quando torna indietro intatto. Due copie
 * finirebbero per dire cose diverse e il riconoscimento si spegnerebbe in
 * silenzio. L'inglese sta qui e non in i18n.js perché dentro c'è l'host: il
 * dizionario traduce solo frasi fisse.
 */
import { domainToUnicode } from 'node:url';

export interface Precompilato {
  oggetto: string;
  messaggio: string;
}

/** `host` come lo tiene il database (punycode): nel testo va con gli accenti, come nel referto. */
export function precompilato(host: string): { it: Precompilato; en: Precompilato } {
  const sito = domainToUnicode(host) || host;
  // I limiti sono quelli di /api/contact.
  const taglia = (oggetto: string, messaggio: string): Precompilato => ({
    oggetto: oggetto.slice(0, 190),
    messaggio: messaggio.slice(0, 5000),
  });
  return {
    it: taglia(
      `Sistemare il sito ${sito}`,
      `Ho analizzato ${sito} con il vostro strumento e vorrei sistemare i problemi trovati.`
    ),
    en: taglia(
      `Fix the website ${sito}`,
      `I analysed ${sito} with your tool and I'd like to fix the problems it found.`
    ),
  };
}
