![Generador CACE](img/portada-social.png)

# Generador CACE

Aplicació web per crear **llibres de comunicació en paper**, **monogràfics** d'una sola pàgina i **taulers d'Asterics AAC** amb el vocabulari CACE de la UTAC i els pictogrames d'ARASAAC. És gratuïta i funciona al navegador, també sense connexió.

**https://utacub.github.io/generadorCACE/**

## Què fa

- **Vocabulari CACE** amb els pictogrames triats per la UTAC, en 20 o en 15 categories, amb exactament les mateixes paraules.
- **Format a mida**: files i columnes, tot ple o en escacs, mida del full, separació, cantonades, posició del text, majúscules o minúscules, línia de gestió i pestanyes per retallar.
- **Caselles lliures**: s'arrosseguen a qualsevol lloc de la graella, amb els blancs que calgui.
- **Paraules noves** amb un cercador dels més de 13.700 pictogrames d'ARASAAC, o amb fotografies i imatges pròpies.
- **En color o en línia negra**, per a tot el vocabulari, per categoria o per casella.
- **Un idioma o dos**: català o castellà i 30 llengües més.
- **Monogràfics**: plafons d'una sola pàgina amb el vocabulari d'una activitat, amb mida, orientació i graella pròpies, organitzables en carpetes. Les paraules poden agafar l'aspecte del llibre, la clau Fitzgerald modificada, la de Goossens, Crain i Elder, o qualsevol altre color.
- **Exportació** a PDF, PowerPoint, Word i Asterics AAC (`.grd`), o tot junt en un ZIP organitzat en carpetes. Es pot exportar tot, només el llibre, només els monogràfics o un de sol. Els documents es desen en fitxers `.cace`.

Les traduccions a les 30 llengües que acompanyen el català i el castellà s'han fet amb IA i encara no les ha revisat cap persona que les parli. Convé revisar-les abans de fer servir un llibre o un tauler.

La guia d'ús és a [LLEGEIX-ME.txt](LLEGEIX-ME.txt).

## Instal·lar-la i fer-la servir sense connexió

A Chrome i Edge, el botó **Instal·la** la instal·la com una app més. A l'iPad, a l'iPhone i al Safari del Mac, explica com fer-ho des del menú del navegador. Es pot triar què es baixa:

| | Mida aproximada |
|---|---|
| Només l'app (tot el CACE, en color i en línia negra, i tots els idiomes) | 28 MB |
| Biblioteca d'ARASAAC en color | 88 MB més |
| Biblioteca d'ARASAAC en línia negra | 54 MB més |

Els documents i les imatges que s'hi afegeixen es queden al dispositiu. L'app no té servidor, no recull dades i només es connecta a ARASAAC, per buscar pictogrames i baixar-los en alta resolució.

## Codi

HTML, CSS i JavaScript, sense compilar ni dependències per instal·lar. Es pot provar obrint `index.html`.

| Carpeta | Contingut |
|---|---|
| `js/` | `app.js` (interfície), `model.js` (maquetació en mil·límetres), `render.js` (SVG i PDF), `office.js` (PowerPoint i Word), `monos.js` i `monos-view.js` (monogràfics), `asterics.js` i `asterics-view.js` (Asterics AAC), `pictos.js` (cerca i imatges), `langs.js` (idiomes), `info.js` (crèdits), `install.js` (instal·lació i ús sense connexió) |
| `data/` | Vocabulari, traduccions i pictogrames |
| `fonts/`, `lib/` | Tipus de lletra i biblioteques de tercers |
| `eines/` | `munta.mjs` prepara la web que es publica i `sw.js` és el model del service worker |
| `proves/` | `pwa.mjs` comprova la instal·lació, l'ús sense connexió i el pas a una versió nova |

Cada canvi a `main` es comprova i es publica a GitHub Pages (`.github/workflows/publica.yml`). Per penjar l'app en un altre web, `node eines/munta.mjs carpeta` hi deixa tots els fitxers a punt.

## Crèdits i llicències

- **Codi**: [GNU GPL 3.0 o posterior](LICENSE).
- **Pictogrames** (`data/`): Sergio Palao. Origen: [ARASAAC](https://arasaac.org). Llicència: [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ca). Propietat: Govern d'Aragó (Espanya). No se'n permet l'ús comercial.
- **Vocabulari CACE i traduccions**: UTAC, CC BY-NC-SA 4.0. Selecció basada en l'exemple genèric de llibret de comunicació amb vocabulari CACE, fet a partir de la plantilla creada per Pilar Borràs (CREDA Tarragona). Algunes caselles porten imatges de versions anteriors del CACE; els noms i logotips comercials que hi surten són marques dels seus titulars.
- **Llibres i taulers creats amb l'app**: CC BY-NC-SA 4.0. Ja porten els crèdits.
- **Logotips** (`img/`): els del Generador CACE, la UTAC, la Universitat de Barcelona, la Fundació Bosch i Gimpera i la Generalitat de Catalunya pertanyen a les seves institucions i **no s'inclouen en aquestes llicències**.
- **Tipus de lletra**: Manrope, Andika, Atkinson Hyperlegible, Liberation Sans i Noto Sans, SIL Open Font License 1.1.
- **Biblioteques**: pdf-lib, fontkit (amb un petit canvi, indicat al fitxer) i regenerator-runtime, llicència MIT.

Creada des de la [Unitat de Tècniques Augmentatives de Comunicació (UTAC)](https://www.utac.cat/) amb eines d'intel·ligència artificial.
