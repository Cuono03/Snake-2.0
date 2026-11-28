# Snake 2.0

Il classico Snake, scritto da zero in **HTML, CSS e JavaScript puri**, senza librerie né framework. Si gioca da computer e da smartphone.

**▶ [Gioca ora](https://Cuono03.github.io/Snake-2.0/)** · [Versione su Altervista](https://italiasnake.altervista.org/)

![Schermata di gioco](docs/screenshot.jpg)

## Funzionalità

- Campo di 25×25 celle che si adatta a qualsiasi schermo
- Velocità regolabile da 1 a 10, con anteprima animata nel menu
- Comandi da tastiera, swipe e croce direzionale sugli schermi touch
- Pausa manuale e automatica quando si cambia scheda
- Record, velocità e preferenza audio salvati nel browser
- Suoni generati dal codice con la Web Audio API, senza file audio
- Effetti visivi (particelle, rimbalzi, scossa) che rispettano l'impostazione "riduci movimento"
- Schermata di vittoria quando il serpente riempie il campo

## Comandi

| Azione                       | Tastiera         | Touch                         |
| ---------------------------- | ---------------- | ----------------------------- |
| Muoversi                     | Frecce o W A S D | Swipe o croce direzionale     |
| Pausa / riprendi             | Spazio, P o Esc  | Pulsante centrale della croce |
| Iniziare                     | Invio            | Pulsante centrale della croce |
| Cambiare velocità (nel menu) | + e −            | Pulsanti + e −                |
| Audio on/off                 | M                | Pulsante 🔊                   |

## Come funziona

- **Stato separato dalla grafica.** Il serpente è un array di celle `{x, y}` su una griglia; il DOM serve solo a disegnarlo. I confronti tra posizioni sono esatti e ridimensionare la finestra non cambia la partita.
- **Macchina a stati.** Il gioco è sempre in uno di quattro stati: `menu`, `gioco`, `pausa`, `fine`.
- **Game loop a passo fisso.** `requestAnimationFrame` gira a ogni frame, ma la logica avanza solo ogni 50–140 ms in base alla velocità: il gioco va alla stessa velocità su qualsiasi schermo.
- **Coda degli input.** Le svolte vengono accodate e confrontate con l'ultima in coda: due tasti premuti in fretta funzionano entrambi e l'inversione a U è impossibile.
- **Mela su celle libere.** La mela viene scelta a caso solo tra le celle libere, quindi il tempo non cresce con la lunghezza del serpente.
- **Movimento fluido.** Le transizioni CSS durano quanto un passo del gioco, impostato da JavaScript tramite la variabile CSS `--tick`.

## Struttura

```
index.html   struttura della pagina e delle schermate
Style.css    aspetto, animazioni, layout per smartphone
main.js      logica di gioco, input, disegno, audio, salvataggio
*.svg, *.png immagini di testa, corpo e mela
docs/        immagini per questo README
```

## Avviarlo in locale

Non serve installare niente: basta aprire `index.html` nel browser.

Per provarlo come su un server (consigliato), da questa cartella:

```bash
python -m http.server 8000
```

e poi aprire `http://localhost:8000`.

## Tecnologie

HTML5 · CSS3 (flexbox, grid, custom properties, keyframes, media query) · JavaScript ES6+ · Web Audio API · Pointer e Touch Events · localStorage
