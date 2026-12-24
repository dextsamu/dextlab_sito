# Effetti "wow" in homepage: design

Data: 2026-12-24. Stato: approvato da Samuele il 2026-12-24, testi compresi.

## Perché

Obiettivo di Samuele: **più richieste di preventivo**, con un sito che faccia dire "wow" e funzioni che invoglino a scrivere. È il secondo dei due progetti: il primo, l'analisi gratuita, è online.

Pubblico: attività locali senza sito o con un sito vecchio, e chi cerca un gestionale.

## Cosa si costruisce

### 1. "Scrivi il nome", nella prima schermata

Prende il posto del pannello "Siti in produzione" (gli stessi tre siti sono già nella sezione Lavori).

- A sinistra: titolo e frase di oggi, poi il campo per il nome, cinque pulsanti (Ristorante, Negozio, Studio, Artigiano, Gestionale), il pulsante principale e "Guarda i lavori". I tre impegni (24 ore, Fisso, tempi) restano.
- A destra: una finestra di browser e un telefono con lo stesso sito d'esempio. Il nome e l'indirizzo cambiano a ogni lettera; cambiando attività il sito appare prima a linee, poi una luce lo colora.
- Finché nessuno tocca niente, la pagina mostra da sola le cinque attività: **un giro solo**, poi si ferma. C'è un pulsante per fermarla.
- Su telefono l'anteprima sta fra il titolo e il campo, così si vede mentre si scrive.
- **"Voglio un sito così" porta al modulo contatti già scritto**, con nome e attività. Il testo resta modificabile e non sovrascrive mai quello che il visitatore ha già scritto, né quello di chi arriva dal referto.

### 2. "Lavori di luce", nella sezione Lavori

Stessa sezione, stesse schede, stessi testi e link. Cambia la finestra con la schermata.

- Quando la sezione entra in vista, il logo Dext Lab fatto di punti di luce si scioglie e compone il primo sito. A fine movimento c'è l'immagine nitida di sempre.
- Scegliendo un'altra scheda, i punti si sciolgono e ricompongono l'altro sito.
- Con il mouse sopra, i punti si aprono. Il clic apre il sito vero, come oggi.
- **Non gira da solo**: accanto c'è un testo da leggere, che non deve cambiare sotto gli occhi.
- L'inclinazione 3D della finestra si toglie: due effetti sullo stesso oggetto si disturbano.

## Testi da approvare

| Dove | Italiano | Inglese |
|---|---|---|
| Etichetta del campo | Come si chiama la tua attività? | What is your business called? |
| Campo vuoto | Scrivi qui il nome | Type the name here |
| Attività | Ristorante, Negozio, Studio, Artigiano, Gestionale | Restaurant, Shop, Practice, Tradesperson, Business software |
| Pulsante | Voglio un sito così | I want a site like this |
| Pulsante, con Gestionale | Voglio un gestionale così | I want software like this |
| Nota | È un assaggio: il tuo lo disegno su misura. | This is just a taste: yours is designed from scratch. |
| Ferma / riparti | Ferma l'esempio / Fai ripartire l'esempio | Stop the demo / Restart the demo |
| Oggetto nel modulo | Un sito per {nome} / Un gestionale per {nome} | A website for {name} / Software for {name} |
| Messaggio nel modulo | Ciao, vorrei un sito per {nome} ({attività}). | Hi, I'd like a website for {name} ({business}). |
| Messaggio, gestionale | Ciao, vorrei un gestionale per {nome}. | Hi, I'd like business software for {name}. |
| Senza nome | Ciao, vorrei un sito per la mia attività ({attività}). | Hi, I'd like a website for my business ({business}). |

Siti d'esempio, nomi inventati (restano uguali in inglese):

| Attività | Nome | Frase | Pulsante |
|---|---|---|---|
| Ristorante | Trattoria da Anna | Cucina di casa, pasta fatta la mattina. / Home cooking, pasta made every morning. | Prenota un tavolo / Book a table |
| Negozio | Bottega Lilla | Cose belle scelte una per una. Le ordini qui, le ritiri quando vuoi. / Lovely things, picked one by one. Order here, collect whenever you like. | Guarda le novità / See what's new |
| Studio | Studio Ferri | Il primo incontro si prenota da qui, senza telefonare. / Book your first meeting here, no phone call needed. | Prenota un incontro / Book a meeting |
| Artigiano | Falegnameria Rossi | Mobili su misura, dal disegno al montaggio. / Custom furniture, from drawing to fitting. | Mandami le misure / Send me the measurements |
| Gestionale | Officina Conti | Ordini di oggi, clienti, magazzino, fatture. / Today's orders, customers, stock, invoices. | |

## Vincoli

- **Velocità.** La home oggi è a 100 su PageSpeed da telefono. Obiettivo: resta 100. Sotto 95 non si pubblica, si toglie peso.
  - Il primo sito d'esempio esce già colorato dal server: la prima schermata non aspetta il JavaScript. L'animazione parte dopo, dalla seconda attività.
  - Il codice dei punti e le immagini si caricano solo quando la sezione Lavori si avvicina.
- **Caratteri.** I quattro caratteri dei siti d'esempio stanno sul nostro server, mai su Google: l'analisi gratuita segnala proprio quello. Ognuno si scarica solo quando serve.
- **Privacy.** Il nome scritto resta nel browser: arriva a Dext Lab solo se il visitatore invia il modulo. Nessun dato nell'indirizzo della pagina. L'informativa non cambia.
- **Sicurezza.** Il nome entra nella pagina solo come testo, mai come HTML. Massimo 28 caratteri.
- **Accessibilità.** Con "riduci movimento" niente animazioni: sito colorato e immagine ferma. Le anteprime sono decorative per chi usa lo screen reader; campo, pulsanti e schede si usano da tastiera.
- **Senza JavaScript.** Resta la Trattoria colorata e il pulsante porta ai contatti; i lavori si vedono come oggi.
- **Senza WebGL, con risparmio dati, o se la scheda grafica cede:** immagini ferme, come oggi. Sui telefoni meno punti.

## Cose trovate nel codice, da gestire

- **Antispam.** Un messaggio identico già arrivato vale 2 punti su 3. Il testo "Senza nome" sarà uguale per molti: va riconosciuto come nostro, come già succede per quello del referto (`testoNostro` in `src/lib/spam.ts`). Il testo sta in un posto solo, letto dalla pagina e dall'antispam.
- **Configuratore.** Il modulo porta sempre con sé il tipo di progetto del configuratore. Chi arriva dalla prima schermata non deve risultare interessato a una scelta che non ha fatto.
- **CI.** Un controllo pretende nella prima schermata un link a `#preventivo`: diventa `#contatti`. Quello verso `#portfolio` resta.
- **Pulizia.** `HeroSistema.astro` e `HeroTech.astro` non servono più: si tolgono con stili, script e traduzioni loro. La copia resta nella storia di git.

## Non-obiettivi e anti-obiettivi

- Non è un costruttore di siti: niente scelta di colori, niente salvataggio, niente link da condividere.
- Non deve sembrare un catalogo di modelli pronti: il sito promette "Senza template". Per questo c'è la nota "È un assaggio".
- "Vecchio e nuovo" non si costruisce ora.
- Nessun prezzo.

## Approcci considerati

| | Come | Esito |
|---|---|---|
| **A. Nome in prima schermata, punti nei Lavori** | Ogni effetto dove serve: il primo fa scrivere, il secondo dà forza alla prova | **Proposto** |
| B. Tutti e due in prima schermata | Più scena subito | Scartato: si contendono lo sguardo e la prima schermata si appesantisce |
| C. Punti in prima schermata, nome più in basso | Il più spettacolare per primo | Scartato: ciò che porta richieste finirebbe dove arrivano in pochi |

## Lasciato al costruttore

- Divisione dei file, numero di punti sui telefoni, tempi esatti delle animazioni.
- Come precompilare il modulo senza scontrarsi con configuratore e referto, purché valgano le regole sopra e ci siano prove automatiche.

## Come si verifica

- Prove automatiche: testo precompilato nelle due lingue, antispam, nome con caratteri HTML, link della prima schermata, pagina senza JavaScript.
- A occhio: computer e telefono, italiano e inglese, movimento ridotto, senza WebGL.
- PageSpeed da telefono prima e dopo la pubblicazione.
