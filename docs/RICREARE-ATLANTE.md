# Ricreare Atlante da zero

Questa è la specifica completa per ricostruire **Atlante**, un creatore di mappe fantasy per GDR
(simile a Forgetales Atlas) che gira interamente nel browser. Seguendo questo documento si ottiene
un'app equivalente a quella in `public/map-maker/`. Può essere usato anche come prompt per un
assistente di programmazione.

---

## 1. Obiettivo e vincoli

- Editor di mappe fantasy: si dipinge il terreno, si posizionano icone, si tracciano fiumi e strade,
  si scrivono nomi, si genera un mondo casuale.
- **Importazione ed esportazione** obbligatorie: progetto modificabile (`.atlas.json`) e immagine
  (PNG/JPEG/WebP).
- **HTML + CSS + JavaScript puro**, senza framework, senza build e senza dipendenze npm.
- Script classici (non moduli ES), così l'app funziona anche aprendo `index.html` da `file://`.
- Interfaccia in italiano.
- Un piccolo server Node (solo moduli integrati) serve i file statici.

## 2. Struttura dei file

```
package.json            "start": "node server.js"
server.js               server statico, porta $PORT o 3000, "/" → redirect a /map-maker/
public/map-maker/
  index.html            layout, pannelli, dialoghi <dialog>
  css/style.css         tema scuro dell'interfaccia
  js/noise.js           PRNG con seme + rumore di Perlin 2D  → window.AtlasNoise
  js/icons.js           icone vettoriali + cache di sprite   → window.AtlasIcons
  js/app.js             tutto il resto (IIFE con 'use strict')
```

Ordine di caricamento in `index.html`: `noise.js`, `icons.js`, `app.js` (in fondo al `<body>`).

### server.js

- `http.createServer`; decodifica `pathname` con `new URL(req.url, 'http://x')` (400 se non valido).
- `/` → 302 a `/map-maker/`.
- Percorso = `path.normalize(path.join(ROOT, pathname))`; se non inizia con `ROOT` → 403.
- Cartella → `index.html`; file mancante → 404 `Non trovato`.
- Content-Type per `.html .js .css .json .png .jpg .svg .ico`.

## 3. noise.js

Esporta `{ mulberry32, hashString, createPerlin }`.

- `mulberry32(seed)` → funzione che restituisce numeri in [0,1).
- `hashString(str)` → FNV-1a a 32 bit (trasforma il seme testuale in numero).
- `createPerlin(seed)` → `{ noise(x,y), fbm(x,y,octaves=5,lacunarity=2,gain=0.5) }`:
  - permutazione di 0..255 mescolata con `mulberry32(seed)` e duplicata a 512;
  - curva di smorzamento `t³(t(6t−15)+10)`, 8 gradienti (`x+y, −x+y, x−y, −x−y, x, −x, y, −y`);
  - `fbm` somma le ottave, sfasando ogni ottava (`+o*17.31`, `+o*9.73`), e normalizza per la
    somma delle ampiezze.

## 4. Modello dati

### Costanti

- `CELL = 2`: il terreno è una griglia di biomi con una cella ogni 2 px "mondo".
- `FORMAT = 'atlante-map'`, `VERSION = 1`, chiave autosalvataggio `atlante:autosave`.
- Dimensioni mappa: piccola 1600×1100, media 2400×1600 (predefinita), grande 3200×2200,
  quadrata 2000×2000, verticale 1600×2200.

### Biomi (l'indice è il valore salvato nella griglia)

| # | chiave | nome |
|---|--------|------|
| 0 | water | Acqua |
| 1 | grass | Pianura |
| 2 | forest | Bosco |
| 3 | desert | Deserto |
| 4 | snow | Neve |
| 5 | rock | Altopiano |
| 6 | swamp | Palude |
| 7 | beach | Spiaggia |
| 8 | ash | Terre bruciate |
| 9 | farm | Campi |

### Stato

```js
state = {
  name, width, height, theme: 'parchment',
  settings: {
    coastLines: true, paper: true, vignette: true, frame: true,
    grid: 'none' | 'square' | 'hex', gridSize: 80, gridOpacity: 0.3,
    scaleBar: true, scaleValue: 100, scaleUnit: 'leghe',
    layers: { stamps: true, paths: true, labels: true, images: true },
  },
  objects: [],      // vedi sotto
  assets: {},       // id → dataURL delle immagini di riferimento
  nextId: 1,
}
cells: Uint8Array(gw*gh)   // gw = ceil(width/CELL), gh = ceil(height/CELL)
view = { x, y, zoom }      // schermo = (mondo − view.x) * zoom
```

### Oggetti

Gli id sono `'o' + nextId.toString(36)`.

```js
{ id, type:'stamp', icon, x, y, size, rot /*gradi*/, flip, variant /*0..5*/ }
{ id, type:'label', text, x, y, size, font, color /*#rrggbb|null=tema*/, rot,
  spacing /*em*/, curve /*gradi −180..180*/, bold, italic, upper, halo }
{ id, type:'path', style:'river'|'road'|'trail'|'border'|'wall', width, color|null, pts:[[x,y],…] }
{ id, type:'image', asset /*id in assets*/, x, y, w, h, opacity }
```

Le immagini stanno in `assets` (non negli oggetti) così le istantanee per l'annulla restano leggere.

## 5. Temi

Quattro temi. Ognuno definisce: `ocean`, `shallow` (alone delle acque basse), `coast` (contorno),
`ring` + `ringAlpha` (linee costiere), `variation` (intensità della texture del terreno), i colori dei
9 biomi di terra, `label`, `halo`, `grid`, `paper` (opacità della carta), `vignette`, `frame`,
`path` (colore per stile), `icon` (tavolozza delle icone).

| Tema | Oceano | Terra (pianura) | Inchiostro |
|------|--------|-----------------|------------|
| Pergamena antica (`parchment`) | `#b7cdc6` | `#e6d7a6` | `#3b2a1a` |
| Atlante a colori (`atlas`) | `#3d78a8` | `#9fc46c` | `#23272b` |
| Notte stellata (`night`) | `#0f1c2c` | `#33433a` | `#e6d6a8` (contorni dorati) |
| Inchiostro (`ink`) | `#f3f0e7` | `#fdfbf5` | `#111111` |

Tavolozza delle icone (chiavi): `ink, light, shade, dark, snow, green, greenDark, trunk, wall,
wallShade, roof, accent, water, smoke, sand, bone`. I valori esatti sono in `js/app.js` (`THEMES`):
copiarli da lì oppure sceglierli coerenti con la tabella (pergamena = toni seppia, atlante = colori
vivaci, notte = toni scuri e desaturati, inchiostro = bianco/grigi).

Cambiare tema: ricalcola la tavolozza RGB, ricolora tutta la griglia, svuota la cache delle icone,
ricompone la base, rigenera i pulsanti dei biomi e la tavolozza delle icone.

## 6. Pipeline di rendering

### Canvas fuori schermo

- `colorCv` (gw×gh): colore del terreno; acqua = trasparente.
- `maskCv` (gw×gh): alfa 255 sulla terra, 0 sull'acqua.
- `baseCv` (width×height): composizione finale di mare + coste + terreno.
- Pool di canvas temporanei riutilizzati per chiave (`tmp(key,w,h)`).

### Texture del terreno

All'inizializzazione si crea `varTex: Int8Array` con
`fbm(x/50,y/50,3)*18 + noise(x/5,y/5)*5 + rumore bianco ±3`, limitato a ±60 (Perlin con seme fisso 1234).

`recolor(x0,y0,x1,y1)` riempie le `ImageData` di colore e maschera per il rettangolo:
colore = RGB del bioma + `varTex*variation` (blu ×0,8), e chiama `putImageData` solo sull'area sporca.

### composite(rect?)

Se `rect` è dato, si ritaglia (`clip`) il rettangolo allargato di 60 px: serve durante la pittura.

1. Riempi con `ocean`.
2. Alone ampio: maschera sfocata (fattore 24) colorata `shallow`, alfa 0,55, scalata a tutta la mappa.
3. Alone vicino: fattore 6, alfa 0,9.
4. Linee costiere (se attive): canvas degli anelli colorato `ring`, alfa `ringAlpha`.
5. Contorno: maschera colorata `coast` disegnata negli 8 spostamenti di ±1,7 px.
6. `colorCv` scalato a tutta la mappa con `imageSmoothingQuality='high'`.

**Sfocatura economica**: dimezza ripetutamente la maschera (drawImage a metà dimensione) finché la
larghezza è circa `larghezza/fattore`; poi la si ingrandisce con interpolazione.

**Colorare** (`tint`): copia la sorgente, `globalCompositeOperation='source-in'`, `fillRect` col colore.

**Anelli costieri** (`buildRings`, solo quando la pittura è finita): dilata la maschera 18 volte
disegnandola spostata di 1 cella, alternando 4 direzioni (passi dispari) e 8 direzioni (passi pari)
per una forma ottagonale. Ai passi 3, 7, 12, 18 salva l'anello = dilatazione corrente meno la
precedente (`destination-out`) con alfa 0,95 / 0,7 / 0,45 / 0,25.

Durante la pittura: `scheduleComposite` unisce i rettangoli sporchi e ricompone al massimo ogni 40 ms.
A fine pennellata: ricomposizione completa con anelli.

### Texture della carta

Canvas 512×512 ripetibile: rumore che si ripete ai bordi (media pesata dei 4 angoli) con macchie
(scala 90), fibre (scala 12), grana casuale e qualche puntino scuro. Colore ≈ 236 ± variazioni, tinta
calda. Si applica sopra la mappa con `multiply` e alfa `theme.paper`. Un `CanvasPattern` per ogni
contesto (cache con `WeakMap`).

### drawMap(ctx, scale, rect)

Il contesto è già trasformato in coordinate mondo. Ritaglio alla mappa, poi in ordine:

1. `baseCv`
2. immagini di riferimento (alfa = `opacity`)
3. percorsi
4. icone visibili, **ordinate per y** (profondità)
5. griglia
6. testi
7. scala grafica
8. carta (multiply), vignettatura (gradiente radiale dal 35% del lato minore all'angolo), cornice

`rect` serve per non disegnare oggetti fuori vista; nell'export vale `null`.

### Vista

`requestAnimationFrame` con flag anti-doppio. Il canvas usa `devicePixelRatio`. Sfondo `#111114`,
ombra sotto la mappa, `setTransform(z,0,0,z,−view.x*z,−view.y*z)` con `z = zoom*dpr`, poi `drawMap` e
il livello dell'interfaccia: riquadro tratteggiato dorato sulla selezione, cerchio del pennello,
anteprima semitrasparente dell'icona, anteprima del percorso che si sta disegnando.

## 7. Icone (icons.js)

Ogni icona: `{ name, cat, draw(ctx, rnd, P) }`, disegnata in coordinate unitarie (x,y in [−1,1],
y verso il basso), tratto base `LW = 0.07`, giunzioni arrotondate. `rnd` è un PRNG con seme
`variant*7919+13`, così ogni variante ha piccole irregolarità "a mano".

| Categoria | Icone (id) |
|-----------|-----------|
| Rilievi | `mountain`, `snowpeak`, `range` (3 cime), `volcano`, `hill`, `dunes` |
| Vegetazione | `pine`, `oak`, `bush`, `palm`, `cactus`, `reeds` |
| Insediamenti | `castle`, `city`, `village`, `tower`, `camp` |
| Luoghi | `ruins`, `temple`, `cave`, `dungeon` (teschio), `poi` (stella), `pin`, `bridge` |
| Mare | `ship`, `anchor` (porto), `seamonster`, `whirlpool`, `waves` |
| Simboli | `compass`, `banner`, `crossed` (spade incrociate) |

Tecniche utili:
- **Montagna**: sagoma con curve quadratiche e cima spostata a caso; lato destro in ombra
  (`shade`), 4–6 tratteggi sul lato in ombra, calotta di neve a zigzag opzionale, contorno senza base.
- **Chioma dell'albero**: disegna il tratto spesso di tutti i cerchi, poi riempi tutti i cerchi
  con `greenDark`, poi cerchi più piccoli spostati in alto a sinistra con `green` → contorno unito.
- **Casa** (riusata da città e villaggio): corpo, metà destra in ombra, tetto triangolare, porta.

**Cache di sprite**: `sprite(id, variant, res, P, themeKey)` disegna su un canvas `res×res` con
`translate(res/2)` e `scale(res/2.4)`. Chiave `id|variant|res`; la cache si svuota al cambio tema o
oltre 1500 voci. Al disegno: lato `d = size*1.2`, `res` = potenza di 2 ≥ `d*scala` (32…512).

`seaIcons` = icone che si possono mettere anche in acqua: ship, seamonster, whirlpool, waves,
compass, banner, crossed, pin, poi, anchor, bridge.

## 8. Percorsi e testi

### Percorsi

Si disegna lungo una spline Catmull-Rom (6 campioni per segmento), con estremità e giunzioni
arrotondate.

- **river**: 12 tratti con larghezza crescente da 0,3·w a w (più largo verso la foce), prima un
  contorno `coast` (+1,6 px, alfa 0,7), poi il colore del fiume.
- **road**: tratteggio `[2,6w, 1,6w]`.
- **trail**: puntini `[0,01, 2,4w]` con estremità rotonde.
- **border**: fascia larga 3,5w con alfa 0,22, poi linea tratto-punto `[3w,1,4w,0,6w,1,4w]`, larga 0,7w.
- **wall**: tratto d'inchiostro w+2, riempimento `wall`, tratteggio d'inchiostro sottile per i merli.

Il disegno a mano libera aggiunge un punto ogni 4/zoom px, poi semplifica con Ramer-Douglas-Peucker
(ε = max(0,8, 1,5/zoom)); il percorso viene scartato se è più corto di 6 px.

### Testi

Font: `${italic} ${bold?700:400} ${size}px "${font}", Georgia, serif`. Caratteri disponibili: Cinzel,
IM Fell English, MedievalSharp, Uncial Antiqua (Google Fonts), Georgia, Palatino Linotype.

- Multiriga (`\n`), interlinea 1,15·size, maiuscolo opzionale.
- Senza spaziatura né curva: un solo `fillText` centrato (mantiene la crenatura).
- Con spaziatura: carattere per carattere, spaziatura = `spacing*size`.
- **Curva**: θ = curve in radianti, R = larghezzaTotale/|θ|; ogni carattere al centro s ha
  a = s/R, x = R·sin a, y = segno·R·(1−cos a), ruotato di segno·a (curva > 0 = arco ∩).
- Alone: `strokeText` col colore `halo`, larghezza max(2, 0,2·size), prima del riempimento.

## 9. Strumenti e interazioni

Barra sinistra: Seleziona (V), Vista (H), Terreno (B), Riempi (G), Icone (S), Percorsi (P), Testo (T).

- **Pennello terreno**: bioma, dimensione 6–400, irregolarità 0–1, modalità *Tutto / Solo terra /
  Solo acqua*. Una cella è dipinta se `d < r·(1 + rough·0,45·(noise(x·0,06) + 0,5·noise(x·0,2)))`
  (Perlin fisso con seme 777, quindi le coste sono organiche e coerenti). Interpola i punti lungo il
  trascinamento con passo max(2, 0,18·size).
- **Riempi**: riempimento a righe (scanline), connessione a 4 vicini.
- **Icone**: tavolozza per categorie con anteprime, dimensione, variazione casuale della dimensione,
  specchiatura casuale (30%), variante casuale 0–5. Opzione *Solo sulla terraferma*. **Pennello a
  spargimento**: raggio e densità; a ogni passo (spostamento > 0,3·raggio) prova
  `2 + densità·8` punti casuali nel cerchio e scarta quelli troppo vicini alle icone esistenti
  (distanza minima ≈ size·(1,15 − 0,7·densità)).
- **Percorsi**: stile (larghezze predefinite: fiume 5, strada 3, sentiero 3, confine 4, mura 6) e
  spessore.
- **Testo**: un clic crea "Nuovo luogo", lo seleziona e mette il cursore nella casella di testo
  (con un piccolo ritardo, altrimenti il clic sul canvas toglie il cursore). Un clic su un testo
  esistente lo seleziona.
- **Seleziona**: verifica del clic in ordine testi → icone (dall'alto in basso per y) → percorsi
  (distanza dal segmento) → immagini. Trascinare sposta; un clic sul vuoto deseleziona e sposta la vista.
- **Vista**: tasto centrale o Spazio+trascina con qualsiasi strumento; rotella = zoom sul cursore
  (0,05–8, con Ctrl per il pinch del trackpad); pizzico a due dita sul touch; `0` adatta alla finestra.
- **Tastiera** (ignorata mentre si scrive in un campo o con un dialogo aperto): Ctrl+Z/Y/Shift+Z,
  Ctrl+S esporta, Ctrl+O importa, Ctrl+D duplica, Canc/Backspace elimina, Esc deseleziona, frecce
  spostano di 1 px (10 con Shift), `[` `]` cambiano la dimensione del pennello o dell'icona, `+` `−`.

### Pannello delle proprietà (elemento selezionato)

Si ricostruisce solo quando cambia la selezione. Ogni controllo ha `data-k`: `input` aggiorna e
ridisegna, `change` registra il passo di annulla.

- Icona: tipo (menu raggruppato), dimensione, rotazione, specchia; *Variante*, *Duplica*, *Elimina*.
- Testo: testo, carattere, dimensione, colore (+ pulsante "Tema" = `null`), spaziatura, curvatura,
  rotazione, grassetto, corsivo, maiuscolo, alone.
- Percorso: stile, spessore, colore; *Inverti* (inverte la direzione dei punti).
- Immagine: opacità, scala (attorno al centro).

### Impostazioni della mappa (sempre visibili)

Stile, linee costiere, texture carta, vignettatura, cornice, griglia (+ passo e opacità), scala
grafica (+ valore e unità), livelli visibili, riepilogo (dimensioni e numero di elementi).

## 10. Annulla / Ripeti

Pila di massimo 80 azioni:

- `{type:'objects', before, after}`: stringhe JSON di `state.objects`. Si tiene `committedObjects`
  (ultimo JSON registrato); `commitObjects()` confronta e aggiunge un'azione solo se è cambiato.
  Ogni modifica agli oggetti finisce con `commitObjects()`.
- `{type:'terrain', x,y,w,h, before, after}`: all'inizio di una pennellata si copia `cells`; alla
  fine si trova il rettangolo delle celle cambiate e si salvano solo quelle due porzioni.
- `{type:'multi', actions}`: per il generatore (terreno + oggetti); l'annulla le applica in ordine inverso.

Ogni azione pianifica anche un autosalvataggio.

## 11. Generatore di mondi

Dialogo: tipo (continente, due continenti, arcipelago, isole sparse, regione interna), seme testuale
(🎲 per un seme casuale), quantità di terra 15–75%, frastagliatura (gain dell'fbm 0,35–0,7), scala
dei rilievi 0,6–2,5, clima −0,4…+0,4, montagne e foreste, fiumi, insediamenti 0–20, sostituisci icone
e testi.

1. **Seme**: `hashString(seed)`; Perlin separati per elevazione, umidità, temperatura e distorsione.
2. **Elevazione** per cella, con coordinate distorte (`domain warp`, ampiezza 0,2) e
   `freq = 2,1·scala`, aspetto = gw/gh:
   - continente: `v·1,1 + 0,35 − (0,85dx² + 1,15dy²)·0,62`;
   - due continenti / isole: centri casuali, `best = max(1 − d/r)`;
     due continenti `v + 0,6·best`, isole `0,75v + 0,75·best`;
   - arcipelago: fbm a frequenza ×1,9, `·1,2 − 0,18·d²`;
   - regione interna: `v + 0,2`, senza bordo d'acqua e con terra minima 82%;
   - bordi: entro il 7% dal margine `v −= (0,07 − e)·6`.
3. **Livello del mare per percentile**: istogramma a 4096 classi; la soglia lascia esattamente la
   quantità di terra richiesta.
4. **Biomi**: `h = ((v−soglia)/(max−soglia))^0,85`, umidità `m = fbm·1,6`,
   temperatura `t = 0,15 + 0,7·ny + fbm·0,6 + clima − 0,45·h` (nord freddo). Regole in ordine:
   neve (h > 0,84 o t < 0,1), altopiano (h > 0,6), spiaggia (h < 0,03 e m < 0,4),
   deserto (t > 0,72 e m < 0,08), palude (m > 0,3 e h < 0,16), bosco (m > 0,02), altrimenti pianura.
5. **Fiumi** (circa 5–10, scalati con l'area): partono da celle con h tra 0,4 e 0,72, scendono
   controllando 16 direzioni a passo 3 celle, preferendo la discesa (più una piccola penalità sui cambi
   di direzione, così il fiume scorre senza zig-zag), salita massima tollerata 0,025, senza ripassare
   dagli stessi punti. Il fiume è valido se raggiunge il mare (≥ 18 passi) o si unisce a un altro fiume
   (≥ 10 passi). Si semplifica e diventa un percorso `river`.
6. **Insediamenti**: 4000 punti candidati con un punteggio (bonus pianura, vicino al mare o a un
   fiume, malus deserto/palude), distanza minima `√(W·H/n)·0,5`. Il primo è un castello (capitale),
   poi città (40%) o villaggi; campi coltivati (bioma `farm`) dipinti intorno; nome inventato sotto
   (Cinzel in grassetto per la capitale, IM Fell English per gli altri). In più `n/3` luoghi misteriosi
   (rovine, caverne, dungeon, torri, templi, accampamenti).
7. **Rilievi e vegetazione**: una griglia di occupazione (celle da 10 px) evita sovrapposizioni.
   Montagne su una griglia sfalsata (passo 40) dove h > 0,6, picchi innevati se h > 0,82; colline
   dove h > 0,42 (45%). Vulcano occasionale con terre bruciate attorno. Alberi su una griglia a passo
   17: bosco 82% (abeti se freddo, altrimenti querce), qualche albero in pianura, canneti in palude,
   dune, cactus e palme nel deserto, palme sulle spiagge calde.
8. **Nomi geografici**: griglia ridotta (1 cella ogni 8) e campo di distanza calcolato a partire
   dalla costa. I 2 punti di mare più lontani dalla terra ricevono "Mare/Oceano/Baia/Golfo/Stretto di X"
   (corsivo, spaziato, leggermente curvo); i punti di terra più lontani dal mare ricevono il nome della
   regione in maiuscolo, molto spaziato. Rosa dei venti nel primo angolo che risulta tutto acqua.
9. **Generatore di nomi**: sillaba + (35%: vocale + 2 lettere di un'altra sillaba) + finale
   (`dor, gard, heim, mere, wick, …`), senza tre lettere uguali di fila, con l'iniziale maiuscola.

Tutte le misure (dimensioni, distanze, caratteri) si scalano con `k = √(W·H/(2400·1600))`.

## 12. Formato `.atlas.json`

```json
{
  "format": "atlante-map", "version": 1, "app": "Atlante",
  "name": "Regni del Nord", "width": 2400, "height": 1600, "cell": 2,
  "theme": "parchment", "settings": { … },
  "biomes": ["water","grass","forest", …],
  "terrain": "<base64 di coppie RLE [valore, ripetizioni 1..255]>",
  "objects": [ … ], "assets": { "aXXXX": "data:image/png;base64,…" },
  "savedAt": "ISO-8601"
}
```

- Si salvano solo gli `assets` usati da almeno un'immagine.
- Base64 a blocchi da 0x8000 byte, per non superare il limite di argomenti di `String.fromCharCode`.
- **Importazione e validazione**: `format` deve corrispondere, `version` ≤ quella supportata,
  dimensioni limitate tra 200 e 8000, `cell` = 2, biomi rimappati per nome tramite l'array `biomes`,
  valori sconosciuti → acqua. Ogni oggetto è sanificato (icone e stili esistenti, numeri finiti,
  colori solo `#rrggbb`), immagini accettate solo come `data:image/(png|jpeg|webp|gif);base64`, id
  duplicati rigenerati. Gli errori appaiono in un avviso rosso.
- Importare un'**immagine** (max 15 MB) la aggiunge come riferimento al 50% di opacità, adattata al
  90% della mappa, e la seleziona.
- Si importa dal pulsante (input file nascosto) o trascinando il file sulla vista (bordo tratteggiato
  durante il trascinamento).

### Esportazione dell'immagine

Dialogo con formato (png/jpeg/webp) e risoluzione (50/100/200%, mostra la dimensione finale).
Attende `document.fonts.ready`, crea un canvas `W·s × H·s`, `setTransform(s,…)`, `drawMap(c, s, null)`,
`toBlob(type, 0.92)` e scarica tramite `<a download>` con un URL oggetto. Nome del file = nome della
mappa senza accenti e senza caratteri speciali (es. `regni-del-nord.png`, `regni-del-nord.atlas.json`).

## 13. Avvio e salvataggio automatico

- `boot()`: genera la texture della carta, collega l'interfaccia, prova a ripristinare da
  `localStorage`; altrimenti crea una mappa media chiamata "Regni del Nord" e genera il seme
  `atlante` (continente, terra 42%, 8 insediamenti). Strumento iniziale: Terreno.
- Autosalvataggio 1,5 s dopo ogni modifica e su `beforeunload`; errori di spazio (immagini
  grandi) ignorati.
- "Nuova mappa": dimensione + partenza (oceano, terraferma, genera). Svuota la cronologia.
- Rende disponibile `window.atlante = { state, serialize, loadProject, exportImage, generate,
  setTool, view, fitView }` per i test automatici.

## 14. Interfaccia (index.html + style.css)

- Barra superiore (50 px): marchio "✦ Atlante" (Cinzel, oro), Nuova · Importa · Esporta progetto ·
  **Esporta immagine** (oro) | ✨ Genera mondo (viola) | ↶ ↷ − Adatta + | nome della mappa modificabile
  a destra.
- Colonna sinistra (74 px) con gli strumenti (icona + etichetta piccola, bordo oro se attivo).
- Vista centrale: canvas a tutto schermo (`touch-action:none`), barra di stato in basso a sinistra
  (zoom, coordinate, suggerimento dello strumento), avviso in alto al centro, indicatore di
  caricamento, area di rilascio dei file.
- Pannello destro (290 px): opzioni dello strumento attivo → proprietà della selezione →
  impostazioni della mappa.
- Dialoghi `<dialog>` con `form method="dialog"`; l'azione parte nell'evento `close` se
  `returnValue === 'ok'`.
- Colori: sfondi `#17171b / #202026 / #2a2a32`, bordi `#3a3a44`, testo `#e8e4da`, attenuato `#9a958a`,
  oro `#d6a756`. Cursori dei range con `accent-color` oro. Sotto 900 px il pannello si restringe a 240 px.

## 15. Verifica

Avviare il server e controllare con Playwright (o a mano):

1. Al primo avvio compare un continente generato senza errori in console.
2. Pennellata, riempimento, icona singola e sparsa, strada, testo curvo, trascinamento.
3. Annullando N volte si torna esattamente al numero di oggetti iniziale; ripetendo si torna indietro.
4. Esporta progetto → Nuova mappa → Importa: oggetti e terreno serializzato **identici**.
5. I 4 temi e la griglia esagonale si vedono correttamente; l'export PNG ha la dimensione attesa.
6. Un JSON qualsiasi mostra "Questo file non è una mappa di Atlante".
7. Ricaricando la pagina si ritrova l'ultima mappa (autosalvataggio).
