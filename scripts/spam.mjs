/**
 * Banco di prova del riconoscimento dello spam.
 *
 * Serve a una cosa che i controlli sul server non possono fare: dire se una
 * regola nuova continua a far passare i contatti VERI. Aggiungere un indizio è
 * facile, accorgersi che quell'indizio da domani scarta il falegname che incolla
 * l'indirizzo del suo sito è quasi impossibile guardando il codice.
 *
 * Quindi la tabella qui sotto ha due metà, e la metà che conta è la prima:
 *
 *   VERI    contatti plausibili di questo sito. Nessuno di questi deve mai
 *           risultare spam. Se una regola nuova ne prende uno, la regola è
 *           sbagliata — non l'esempio.
 *   FINTI   spam come arriva davvero. Devono risultare tutti spam.
 *
 * I «veri» sono scritti apposta scomodi: uno ha un link, uno arriva senza token
 * di visita, uno è brevissimo. Un banco di prova con esempi facili non prova
 * niente.
 *
 *   npm run spam              elenca i verdetti
 *   npm run spam -- --verifica esce con 1 se un verdetto non è quello atteso
 */
import { domainToASCII } from 'node:url';
import { valutaContatto, SOGLIA } from '../src/lib/spam.ts';

const base = {
  secondi: 40,
  visitaValida: true,
  ripetuto: false,
  trappola: false,
  // Il dominio del sito arriva dal chiamante anche qui, con lo stesso valore che
  // ha in produzione: le due regole che lo usano — non contare le menzioni del
  // nostro dominio, e riconoscere chi ne registra uno che lo imita — non si
  // possono provare senza.
  dominioSito: 'dextlab.it',
};

const VERI = [
  {
    nome: 'preventivo normale',
    campi: {
      name: 'Marco Bianchi',
      email: 'marco@esempio.it',
      subject: 'Richiesta preventivo',
      message: 'Buongiorno, avrei bisogno di un sito per la mia falegnameria. Mi può richiamare?',
    },
    ctx: base,
  },
  {
    nome: 'cliente che incolla il suo sito attuale',
    campi: {
      name: 'Giulia Rossi',
      email: 'info@trattoriarossi.it',
      subject: 'Rifacimento sito',
      message:
        'Il nostro sito adesso è https://www.trattoriarossi.it e va rifatto da zero, è del 2015.',
    },
    ctx: base,
  },
  {
    nome: 'messaggio brevissimo',
    campi: { name: 'Luca', email: 'luca@esempio.it', subject: '', message: 'Quanto costa?' },
    ctx: base,
  },
  {
    nome: 'database giù quando ha aperto la pagina: nessun token di visita',
    campi: {
      name: 'Anna Verdi',
      email: 'anna@esempio.it',
      subject: 'Informazioni',
      message: 'Vorrei parlare del sito per la mia associazione, quando è disponibile?',
    },
    ctx: { ...base, visitaValida: false },
  },
  {
    nome: 'pagina vecchia in cache: nessuna marca temporale',
    campi: {
      name: 'Paolo Neri',
      email: 'paolo@esempio.it',
      subject: 'E-commerce',
      message: 'Ho un negozio di ferramenta e vorrei vendere online. Che tempi ci vogliono?',
    },
    ctx: { ...base, secondi: null },
  },
  {
    // È IL FALSO POSITIVO CHE HA FATTO ALZARE LA SOGLIA. Trovato provando
    // l'endpoint vero, non qui: il banco aveva lo stesso contatto con il token
    // valido, quindi passava. Una pagina lasciata aperta una notte ha il token
    // scaduto (12 ore) e chi la usa non ha fatto niente di male.
    nome: 'token di visita scaduto E link del proprio sito',
    campi: {
      name: 'Marta Gialli',
      email: 'marta@esempio.it',
      subject: 'Rifacimento',
      message: 'Il sito è https://www.pasticceriagialli.it, vorrei rifarlo tutto.',
    },
    ctx: { ...base, visitaValida: false },
  },
  {
    nome: 'compilato di fretta ma da una persona (8 secondi)',
    campi: {
      name: 'Sara Conti',
      email: 'sara@esempio.it',
      subject: 'Call',
      message: 'Richiamami quando puoi, grazie.',
    },
    ctx: { ...base, secondi: 8 },
  },
  {
    // Le due frasi che la regola «offre servizi a noi» avrebbe preso nella sua
    // prima versione: un complimento al nostro sito con il link al proprio (che
    // faceva tre punti) e una domanda del tutto normale sulla disponibilità.
    // Restano qui perché quella regola dipende dalla lingua, ed è la sola del
    // gruppo che può sbagliare su una persona.
    nome: 'complimento al nostro sito, con il link al proprio',
    campi: {
      name: 'Davide Longo',
      email: 'davide@esempio.it',
      subject: 'Sito nuovo',
      message:
        'Ho visto il tuo sito e mi piace molto. Il mio è https://www.officinalongo.it e vorrei rifarlo così.',
    },
    ctx: base,
  },
  {
    nome: 'chiede una call, come fa un cliente',
    campi: {
      name: 'Chiara Fabbri',
      email: 'chiara@esempio.it',
      subject: 'Disponibilità',
      message: 'Buongiorno, sei disponibile per una call la settimana prossima? Vorrei un preventivo.',
    },
    ctx: base,
  },
  {
    // Nomina il nostro dominio scritto nudo. Da quando contiamo anche i domini
    // senza schema, senza l'esclusione del nostro questa frase avrebbe fatto un
    // punto per aver detto il nostro nome.
    nome: 'nomina dextlab.it e il proprio sito, entrambi nudi',
    campi: {
      name: 'Elena Bruni',
      email: 'elena@esempio.it',
      subject: 'Preventivo',
      message:
        'Ho trovato dextlab.it cercando su Google. Il mio sito è pasticceriabruni.it e vorrei rifarlo.',
    },
    ctx: base,
  },
  {
    // Le quattro frasi italiane su cui il conteggio dei domini nudi sbagliava
    // appena l'ho aggiunto: contava un indirizzo web dove c'era un'email nel
    // corpo, un'abbreviazione, o solo uno spazio mancante dopo il punto. Ognuna
    // faceva un punto a un cliente vero. Da qui vengono le due regole che salvano
    // la situazione: suffisso minuscolo e nessuna chiocciola davanti.
    nome: "lascia la propria email nel corpo del messaggio",
    campi: {
      name: 'Mario Rossi',
      email: 'mario@esempio.it',
      subject: 'Contatto',
      message: 'Buongiorno, richiamami o scrivimi a mario.rossi@gmail.com quando puoi.',
    },
    ctx: base,
  },
  {
    nome: 'spazio mancante dopo il punto',
    campi: {
      name: 'Franco Sala',
      email: 'franco@esempio.it',
      subject: 'Informazioni',
      message: 'Ho visto il vostro sito.In particolare mi interessa il configuratore.',
    },
    ctx: base,
  },
  {
    nome: 'abbreviazione con il punto',
    campi: {
      name: 'Rita Moro',
      email: 'rita@esempio.it',
      subject: 'E-commerce',
      message: 'Vorrei un e-commerce p.es. con pagamenti e spedizioni incluse nel preventivo.',
    },
    ctx: base,
  },
  {
    nome: 'accenti e apostrofi italiani',
    campi: {
      name: "Niccolò D'Angelo",
      email: 'niccolo@esempio.it',
      subject: 'Sito per attività',
      message: 'Perché il mio sito è lentissimo? Vorrei però capire prima quanto verrebbe a costare.',
    },
    ctx: base,
  },
  // --- Chi arriva dal referto: oggetto e messaggio glieli scriviamo noi, con
  // dentro l'indirizzo del sito analizzato. Quell'indirizzo non deve pesare.
  {
    nome: "messaggio da un'analisi, con l'indirizzo del sito incollato e token di visita scaduto",
    campi: {
      name: 'Rosa Amato',
      email: 'rosa@esempio.it',
      subject: 'Sistemare il sito pizzeriarossi.it',
      message:
        'Ho analizzato pizzeriarossi.it con il vostro strumento e vorrei sistemare i problemi trovati. Il sito è https://www.pizzeriarossi.it/menu',
    },
    ctx: { ...base, visitaValida: false, sitoAnalizzato: 'pizzeriarossi.it' },
  },
  {
    // Il testo precompilato è uguale per chiunque analizzi lo stesso sito: il
    // titolare e un suo collaboratore che lo mandano senza toccarlo risultano
    // una ripetizione.
    nome: 'testo precompilato intatto, già mandato da un collega',
    campi: {
      name: 'Ugo Ferri',
      email: 'ugo@esempio.it',
      subject: 'Sistemare il sito pizzeriarossi.it',
      message:
        'Ho analizzato pizzeriarossi.it con il vostro strumento e vorrei sistemare i problemi trovati.',
    },
    ctx: { ...base, ripetuto: true, sitoAnalizzato: 'pizzeriarossi.it' },
  },
  {
    // Il database tiene l'host in punycode, la persona lo legge e lo scrive con
    // l'accento.
    nome: "sito analizzato con l'accento nel dominio",
    campi: {
      name: 'Ines Villa',
      email: 'ines@esempio.it',
      subject: 'Sistemare il sito caffèrossi.it',
      message:
        'Ho analizzato caffèrossi.it con il vostro strumento e vorrei sistemare i problemi trovati. Ecco: www.caffèrossi.it',
    },
    ctx: { ...base, visitaValida: false, sitoAnalizzato: domainToASCII('caffèrossi.it') },
  },
  // Il testo precompilato mandato così com'è non porta niente di chi lo scrive:
  // che sia già arrivato dice solo che due persone hanno analizzato lo stesso sito.
  ...[
    ['italiano', 'Ho analizzato pizzeriarossi.it con il vostro strumento e vorrei sistemare i problemi trovati.'],
    ['inglese', "I analysed pizzeriarossi.it with your tool and I'd like to fix the problems it found."],
  ].map(([lingua, message]) => ({
    nome: `precompilato in ${lingua} intatto, già arrivato, token di visita scaduto`,
    campi: { name: 'Ugo Ferri', email: 'ugo@esempio.it', subject: 'Sito', message },
    ctx: { ...base, ripetuto: true, visitaValida: false, sitoAnalizzato: 'pizzeriarossi.it' },
  })),
  // Chi arriva da «Scrivi il nome» senza averlo scritto manda la stessa frase di
  // chiunque altro abbia fatto lo stesso.
  ...[
    ['italiano', 'Ciao, vorrei un sito per la mia attività (ristorante).'],
    ['inglese', "Hi, I'd like business software for my business."],
  ].map(([lingua, message]) => ({
    nome: `testo della prima schermata in ${lingua}, senza nome, già arrivato`,
    campi: { name: 'Ada Neri', email: 'ada@esempio.it', subject: 'Un sito', message },
    ctx: { ...base, ripetuto: true, visitaValida: false },
  })),
  {
    nome: 'sito analizzato seguito da virgolette, puntini o una virgola senza spazio',
    campi: {
      name: 'Lea Riva',
      email: 'lea@esempio.it',
      subject: 'Sito',
      message:
        'Il sito “pizzeriarossi.it” e anche ‘www.pizzeriarossi.it’… cioè https://pizzeriarossi.it,che va rifatto.',
    },
    ctx: { ...base, visitaValida: false, sitoAnalizzato: 'pizzeriarossi.it' },
  },
];

const FINTI = [
  {
    // Basta una parola in più e non è più il nostro testo: la ripetizione pesa.
    nome: 'precompilato con testo aggiunto, già arrivato',
    campi: {
      name: 'Promo',
      email: 'p@esempio.example',
      subject: 'Sito',
      message:
        'Ho analizzato pizzeriarossi.it con il vostro strumento e vorrei sistemare i problemi trovati. Offriamo pacchetti.',
    },
    ctx: { ...base, ripetuto: true, visitaValida: false, sitoAnalizzato: 'pizzeriarossi.it' },
  },
  {
    nome: 'testo della prima schermata con una frase in più, già arrivato',
    campi: {
      name: 'Promo',
      email: 'p@esempio.example',
      subject: 'Sito',
      message: 'Ciao, vorrei un sito per la mia attività (ristorante). Offriamo pacchetti.',
    },
    ctx: { ...base, ripetuto: true, visitaValida: false },
  },
  {
    nome: 'sito analizzato, virgola e poi un nome utente di un altro dominio',
    campi: {
      name: 'Agency',
      email: 'a@esempio.example',
      subject: 'SEO',
      message:
        'Visit https://pizzeriarossi.it,x@altro.example and https://pizzeriarossi.it…altro.example now.',
    },
    ctx: { ...base, visitaValida: false, sitoAnalizzato: 'pizzeriarossi.it' },
  },
  {
    // L'esenzione vale per il sito analizzato e basta: un dominio che lo imita
    // o un indirizzo che lo usa come nome utente restano link.
    nome: "un'analisi non copre gli indirizzi che imitano il sito analizzato",
    campi: {
      name: 'Agency',
      email: 'a@esempio.example',
      subject: 'SEO',
      message:
        'Visit https://pizzeriarossi.it.offerte.example/x and https://pizzeriarossi.it:x@altro.example now.',
    },
    ctx: { ...base, visitaValida: false, sitoAnalizzato: 'pizzeriarossi.it' },
  },
  {
    nome: 'campo trappola compilato',
    campi: { name: 'Bot', email: 'b@b.com', subject: 'Hi', message: 'Nice site' },
    ctx: { ...base, trappola: true },
  },
  {
    nome: 'BBCode da modulo compilato in serie',
    campi: {
      name: 'SEOmaster',
      email: 'seo@offerte.example',
      subject: 'Proposta',
      message: 'Great website! [url=http://esempio.example]click here[/url] for cheap backlinks',
    },
    ctx: base,
  },
  {
    nome: 'cirillico',
    campi: {
      name: 'Иван',
      email: 'ivan@esempio.example',
      subject: 'Предложение',
      message: 'Здравствуйте, предлагаем услуги продвижения сайта.',
    },
    ctx: base,
  },
  {
    nome: 'inviato in un secondo',
    campi: {
      name: 'John Doe',
      email: 'john@esempio.example',
      subject: 'Offer',
      message: 'We can boost your ranking.',
    },
    ctx: { ...base, secondi: 1 },
  },
  {
    nome: 'due link e nessuna visita',
    campi: {
      name: 'Agency',
      email: 'a@esempio.example',
      subject: 'SEO',
      message: 'Visit http://uno.example and http://due.example for our offer.',
    },
    ctx: { ...base, visitaValida: false },
  },
  {
    nome: 'stesso testo ripetuto',
    campi: {
      name: 'Mark',
      email: 'mark@esempio.example',
      subject: 'Hello',
      message: 'I have a business proposal for you.',
    },
    ctx: { ...base, ripetuto: true, visitaValida: false },
  },
  {
    // Una proposta di sola prosa, senza link, il PRIMO giro non viene
    // riconosciuta: è il limite dichiarato di questo sistema, e va saputo. Viene
    // riconosciuta dal secondo invio, perché chi manda queste cose le manda in
    // serie — ed è il caso rappresentato qui.
    nome: 'proposta di sola prosa, ripetuta',
    campi: {
      name: 'Promo',
      email: 'p@esempio.example',
      subject: 'Increase your sales',
      message: 'Increase your sales, we have a business proposal for you.',
    },
    ctx: { ...base, visitaValida: false, ripetuto: true },
  },
  {
    nome: 'il nome è un indirizzo, e un link nel messaggio',
    campi: {
      name: 'www.offerte-seo.example',
      email: 'x@esempio.example',
      subject: 'Ciao',
      message: 'Scrivimi su http://offerte-seo.example per la promozione.',
    },
    ctx: base,
  },
  {
    // LO SPAM VERO arrivato a dextlab.it il 5 agosto 2026, dal modulo. Con le
    // regole di prima passava con ZERO punti: prosa pulita, nessun link, nessun
    // marcatore, alfabeto latino, tempi umani. È il messaggio da cui nascono le
    // due regole «offre servizi a noi» e «Gmail travestita». Il contesto è quello
    // più favorevole possibile — token valido e compilazione con calma — perché è
    // così che è arrivato.
    nome: 'agenzia che offre di rifare il nostro sito (caso reale)',
    campi: {
      name: 'Pranab P',
      email: 'p.r.an.a.bhu.e.co.d.e2@gmail.com',
      subject: 'Quick question about dextlab.it',
      message:
        'Ciao! Per Dext Lab, un sito più moderno potrebbe attrarre più clienti. Saremmo felici di condividere un paio di idee su come migliorare la vostra presenza online. Siete disponibili per una breve chiacchierata?',
    },
    ctx: base,
  },
  {
    // IL SECONDO SPAM VERO, arrivato il 6 agosto 2026 dal modulo, il giorno dopo
    // il rilascio delle prime regole. Passava con ZERO punti per due motivi che
    // erano entrambi buchi miei: i link sono scritti NUDI («helpindex.org», senza
    // schema e senza www) e il mittente usa un dominio registrato per somigliare
    // al nostro. Da qui nascono il conteggio dei domini nudi e la regola del
    // dominio imitatore.
    nome: 'registrazione su Google da un dominio che imita il nostro (caso reale)',
    campi: {
      name: 'Philipp',
      email: 'domains@search-dextlab.it',
      subject: 'Nuovo contatto dal sito',
      message:
        "Dear Sir/Madam\n\nRegister dextlab.it in Google's Search Index and have it show up in Google search results!\n\nInclude dextlab.it today:\n\nhelpindex.org",
    },
    ctx: base,
  },
  {
    nome: 'HTML nel messaggio',
    campi: {
      name: 'Spam',
      email: 's@esempio.example',
      subject: 'Ciao',
      message: 'Guarda qui <a href="http://esempio.example">offerta</a>',
    },
    ctx: base,
  },
];

const verifica = process.argv.includes('--verifica');
let errori = 0;

const riga = (atteso, voce) => {
  const e = valutaContatto(voce.campi, voce.ctx);
  const ok = e.spam === atteso;
  if (!ok) errori = 1;
  const segno = ok ? 'ok  ' : 'NO  ';
  const verdetto = e.spam ? 'SPAM' : 'buono';
  console.log(`${segno} ${verdetto.padEnd(6)} ${String(e.punti)}p  ${voce.nome}`);
  if (e.motivi.length > 0) console.log(`               ${e.motivi.join(' · ')}`);
  if (!ok) {
    console.error(
      `::error::«${voce.nome}»: atteso ${atteso ? 'spam' : 'contatto buono'}, ottenuto ${verdetto}`
    );
  }
};

console.log(`soglia: ${SOGLIA} punti\n`);
console.log('CONTATTI VERI — nessuno deve risultare spam');
for (const v of VERI) riga(false, v);
console.log('\nSPAM — devono risultare tutti spam');
for (const v of FINTI) riga(true, v);

console.log(
  `\n[spam] ${VERI.length} veri, ${FINTI.length} finti, ${errori === 0 ? 'tutti i verdetti attesi' : 'CON ERRORI'}.`
);
process.exit(verifica ? errori : 0);
