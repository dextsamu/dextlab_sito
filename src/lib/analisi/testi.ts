// Testi approvati da Samuele il 2026-12-22: una modifica va fatta riapprovare.
/**
 * Le frasi del referto, una per ogni codice che esce da `verifiche.ts`.
 *
 * `frase` dice cosa si è visto, `rischio` cosa può comportare. Regole:
 *  - ogni frase è vera in tutti i casi che producono il suo codice;
 *  - niente cifre di sanzioni e niente giudizi legali: si dice cosa si è visto e
 *    cosa chiede la regola;
 *  - i valori che cambiano (punteggio, secondi, nomi dei servizi) non stanno qui
 *    ma in `Voce.valori`, perché `i18n.js` traduce frasi intere.
 */
import type { Area, Semaforo } from './tipi.ts';

export const TITOLI_AREA: Record<Area, string> = {
  velocita: 'Velocità su telefono',
  telefono: 'Uso da telefono',
  google: 'Presenza su Google',
  sicurezza: 'Sicurezza',
  privacy: 'Privacy e cookie',
};

export const PAROLA_SEMAFORO: Record<Semaforo, string> = {
  verde: 'Nessun problema rilevato',
  giallo: 'Da verificare',
  rosso: 'Da sistemare',
  nd: 'Non valutato',
};

export const TESTI: Record<string, { frase: string; rischio?: string }> = {
  // --- Velocità
  'velocita-buona': {
    frase: 'Nel test di Google su telefono la pagina ottiene un buon punteggio di velocità.',
  },
  'velocita-media': {
    frase: 'Nel test di Google su telefono la pagina ottiene un punteggio di velocità intermedio.',
    rischio: 'Con una connessione debole, chi ti cerca dal telefono può dover aspettare.',
  },
  'velocita-lenta': {
    frase: 'Nel test di Google su telefono la pagina ottiene un punteggio di velocità basso.',
    rischio: 'Chi ti cerca dal telefono può stancarsi di aspettare e passare a un altro sito.',
  },
  'velocita-non-disponibile': {
    frase: 'Analisi della velocità non disponibile al momento.',
  },

  // --- Telefono
  'telefono-ok': {
    frase: 'La pagina è impostata per adattarsi allo schermo del telefono.',
  },
  'telefono-ok-google': {
    frase:
      'Non siamo riusciti a leggere la pagina del sito, ma nel test di Google risulta impostata per lo schermo del telefono.',
  },
  'telefono-senza-viewport': {
    frase: 'Alla pagina manca l’impostazione che la adatta allo schermo del telefono.',
    rischio:
      'Sul telefono il sito può apparire rimpicciolito, e per leggere o toccare un pulsante bisogna ingrandire con le dita.',
  },
  'telefono-larghezza-fissa': {
    frase: 'La pagina ha un’impostazione per i telefoni, ma non segue la larghezza dello schermo.',
    rischio:
      'Su alcuni telefoni i testi possono risultare piccoli, o una parte della pagina può restare fuori dallo schermo.',
  },
  'telefono-da-verificare': {
    frase:
      'Non abbiamo trovato la solita impostazione che adatta la pagina al telefono, ma altri segnali dicono che potrebbe adattarsi lo stesso: è da verificare.',
    rischio: 'Se non si adatta, chi la apre dal telefono deve ingrandire per leggere.',
  },
  'telefono-adattamento': {
    frase: 'Il test di Google segnala un problema in come la pagina si adatta al telefono.',
    rischio: 'Sul telefono la pagina può essere scomoda da leggere o lenta a rispondere al tocco.',
  },
  'telefono-testi-piccoli': {
    frase: 'Il test di Google segnala testi troppo piccoli per leggerli bene sul telefono.',
    rischio: 'Chi cerca orari, prezzi o indirizzo può fare fatica a trovarli.',
  },
  'telefono-pulsanti-vicini': {
    frase: 'Il test di Google segnala link o pulsanti troppo piccoli o troppo vicini fra loro.',
    rischio: 'Sul telefono è facile toccare la voce sbagliata.',
  },
  'telefono-non-letto': {
    frase: 'Non siamo riusciti a leggere la pagina del sito, quindi non sappiamo come si vede dal telefono.',
  },

  // --- Google
  'google-ok': {
    frase: 'La pagina ha un titolo e una descrizione, e non chiede a Google di restarne fuori.',
  },
  'google-noindex': {
    frase: 'La pagina chiede a Google di non comparire nei risultati di ricerca.',
    rischio:
      'Chi ti cerca su Google può non trovare questa pagina. A volte è un’impostazione rimasta da quando il sito era in costruzione.',
  },
  'google-senza-titolo': {
    frase: 'Alla pagina manca il titolo che Google usa nei risultati di ricerca.',
    rischio: 'Google ne ricava uno da solo, e può non dire chi sei o cosa fai.',
  },
  'google-senza-descrizione': {
    frase: 'Alla pagina manca la descrizione che Google può mostrare sotto il titolo.',
    rischio: 'Google sceglie da solo un pezzo di testo, e può non essere quello che ti presenta meglio.',
  },
  'google-da-verificare': {
    frase:
      'Nel codice della pagina manca il titolo o la descrizione, ma il sito può aggiungerli mentre si apre: è da verificare cosa vede Google.',
    rischio: 'Se mancano davvero, Google sceglie da solo il testo da mostrare nei risultati.',
  },
  'google-non-letto': {
    frase: 'Non siamo riusciti a leggere la pagina del sito, quindi non sappiamo cosa ci trova Google.',
  },

  // --- Sicurezza
  'sicurezza-ok': {
    frase:
      'Il sito usa una connessione protetta (HTTPS), con un certificato valido, e chiede ai browser di usare sempre quella.',
  },
  'sicurezza-ok-connessione': {
    frase: 'Il sito usa una connessione protetta (HTTPS), con un certificato valido.',
  },
  'sicurezza-senza-https': {
    frase: 'La pagina si apre senza connessione protetta (HTTPS).',
    rischio:
      'I browser possono segnalarla come «Non sicura», e i dati scritti in un modulo possono viaggiare senza protezione.',
  },
  'sicurezza-certificato': {
    frase:
      'Il certificato di sicurezza non ha superato il nostro controllo: può essere scaduto, intestato a un altro indirizzo o installato in modo incompleto.',
    rischio: 'Chi apre il sito può trovarsi davanti un avviso del browser al posto della pagina.',
  },
  'sicurezza-http-aperto': {
    frase: 'Chi scrive l’indirizzo con http:// non viene portato subito alla versione protetta.',
    rischio: 'Chi arriva da un vecchio link può navigare senza protezione, anche se il sito la offre.',
  },
  'sicurezza-senza-hsts': {
    frase: 'Il sito non chiede ai browser di usare sempre la connessione protetta.',
    rischio:
      'Su una rete non affidabile, come un Wi-Fi pubblico, il primo collegamento può avvenire senza protezione.',
  },

  // --- Privacy
  'privacy-ok': {
    frase:
      'All’apertura della pagina non risultano servizi di tracciamento fra quelli che conosciamo, e c’è un link all’informativa privacy.',
  },
  'privacy-ok-solo-codice': {
    frase:
      'Nel codice della pagina non risultano servizi di tracciamento fra quelli che conosciamo, e c’è un link all’informativa privacy.',
  },
  'privacy-meta-pixel': {
    frase:
      'Appena si apre la pagina si carica il Meta Pixel, lo strumento pubblicitario di Facebook e Instagram, prima che il visitatore possa scegliere.',
    rischio:
      'Le linee guida del Garante chiedono il consenso prima di usare strumenti di tracciamento pubblicitario.',
  },
  'privacy-ga-senza-consenso': {
    frase:
      'Google Analytics riceve i dati della visita appena si apre la pagina, prima che il visitatore possa scegliere e senza indicazioni sul consenso.',
    rischio:
      'Le linee guida del Garante chiedono il consenso prima di usare strumenti di analisi che possono riconoscere il singolo visitatore.',
  },
  'privacy-tracciatori-senza-banner': {
    frase:
      'Appena si apre la pagina si caricano servizi esterni che possono misurare o seguire chi la visita, e non abbiamo trovato un banner per i cookie.',
    rischio:
      'Per i servizi che tracciano, le linee guida del Garante chiedono il consenso prima che partano: senza banner il visitatore non può darlo né rifiutarlo.',
  },
  'privacy-tracciatori-da-verificare': {
    frase:
      'Appena si apre la pagina si caricano servizi esterni che possono misurare o seguire chi la visita: è da verificare se raccolgono dati prima del consenso.',
    rischio: 'Per i servizi che tracciano, le linee guida del Garante chiedono il consenso prima che partano.',
  },
  'privacy-ga-consent-mode': {
    frase:
      'Google Analytics si collega appena si apre la pagina, con i parametri che Google prevede per il consenso: è da verificare se il consenso viene gestito davvero e cosa parte prima della scelta del visitatore.',
    rischio:
      'Le linee guida del Garante chiedono il consenso prima: se non è gestito, i dati della visita possono partire lo stesso.',
  },
  'privacy-tracciatori-nel-codice': {
    frase:
      'Nel codice della pagina ci sono servizi esterni che possono misurare o seguire chi la visita: è da verificare se partono prima del consenso.',
    rischio: 'Per i servizi che tracciano, le linee guida del Garante chiedono il consenso prima che partano.',
  },
  'privacy-google-fonts': {
    frase:
      'La pagina richiama i caratteri di scrittura dai server di Google: è da verificare se l’informativa lo dice.',
    rischio:
      'Quando si caricano, l’indirizzo IP del visitatore arriva a Google. Si evita tenendo i caratteri sul proprio sito.',
  },
  'privacy-link-assente': {
    frase:
      'Nel codice della pagina non abbiamo trovato un link all’informativa privacy: è da verificare se c’è e se si trova facilmente.',
    rischio:
      'Se il sito raccoglie dati, anche solo con un modulo di contatto, chi lo visita deve poter sapere come vengono usati.',
  },
  'privacy-pagina-lunga': {
    frase:
      'La pagina è molto pesante e non l’abbiamo letta fino in fondo: quello che riguarda cookie e privacy è da verificare.',
  },
  'privacy-non-letta': {
    frase:
      'Non siamo riusciti a leggere la pagina del sito, quindi non sappiamo dire come tratta cookie e privacy.',
  },
};
