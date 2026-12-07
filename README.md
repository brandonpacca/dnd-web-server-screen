# dnd-web-server-screen
a server side companion for dnd-web-gamemaster-screen and dnd-web-player-screen 

## Atlante — creatore di mappe fantasy

`public/map-maker/` contiene **Atlante**, un editor di mappe per GDR che gira interamente nel browser
(HTML + JavaScript puro, nessuna dipendenza né build).

### Avvio

```bash
npm start            # oppure: node server.js
# apri http://localhost:3000/map-maker/
```

La porta si cambia con `PORT=8080 npm start`. In alternativa si può aprire direttamente
`public/map-maker/index.html` nel browser.

### Funzionalità

- **Generatore di mondi**: continente, due continenti, arcipelago, isole sparse o regione interna.
  Il seme è riproducibile; si regolano quantità di terra, frastagliatura, scala dei rilievi e clima.
  Opzionalmente aggiunge montagne, foreste, fiumi, città con nomi, luoghi misteriosi, nomi di mari e
  terre e una rosa dei venti.
- **Pennello terreno** con 10 biomi (acqua, pianura, bosco, deserto, neve, altopiano, palude, spiaggia,
  terre bruciate, campi), bordi irregolari e modalità "solo terra" / "solo acqua". L'acqua fa da gomma.
- **Riempi area** (secchiello) per ricolorare intere regioni.
- **Icone** vettoriali disegnate a mano (montagne, vulcani, alberi, castelli, città, villaggi, torri,
  rovine, dungeon, navi, mostri marini, rosa dei venti…), anche con **pennello a spargimento** per
  foreste e catene montuose.
- **Percorsi** a mano libera: fiumi che si allargano verso la foce, strade, sentieri, confini, mura.
- **Testi** con 6 caratteri, colore, spaziatura, curvatura, rotazione, maiuscolo e alone.
- **Selezione**: sposta, duplica, elimina e modifica ogni elemento dal pannello delle proprietà.
- **4 stili**: Pergamena antica, Atlante a colori, Notte stellata, Inchiostro (bianco e nero).
- Linee costiere, texture carta, vignettatura, cornice, scala grafica, griglia quadrata o esagonale.
- **Annulla/Ripeti** (Ctrl+Z / Ctrl+Y) e salvataggio automatico nel browser.

### Importazione ed esportazione

| Azione | Formato | Note |
| --- | --- | --- |
| **Esporta progetto** (Ctrl+S) | `.atlas.json` | Mappa completa e modificabile: terreno, icone, percorsi, testi, stile e immagini di riferimento. |
| **Importa** (Ctrl+O o trascinamento) | `.atlas.json` | Ricarica un progetto esportato. |
| **Importa** un'immagine | PNG/JPEG/WebP | Viene aggiunta come livello di riferimento semitrasparente da ricalcare. |
| **Esporta immagine** | PNG, JPEG, WebP | Al 50%, 100% o 200% della risoluzione della mappa. |

Il formato `.atlas.json` è JSON leggibile: `format: "atlante-map"`, `version`, dimensioni, impostazioni,
`terrain` (griglia dei biomi compressa RLE in base64, una cella ogni 2 px) e l'elenco `objects`.

### Scorciatoie

`V` seleziona · `H` vista · `B` terreno · `G` riempi · `S` icone · `P` percorsi · `T` testo ·
`[` `]` dimensione pennello · `Spazio`+trascina sposta la vista · rotella zoom · `0` adatta ·
`Canc` elimina · `Ctrl+D` duplica · frecce spostano l'elemento selezionato.
