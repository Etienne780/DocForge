// Feature guide: Images and files (format: see ../FeatureTabs.js)
export default {
  id: 'files',
  title: { en: 'Images and files', de: 'Bilder und Dateien' },
  entries: [
    {
      id: 'insert-files',
      title: { en: 'Insert an image or file', de: 'Bild oder Datei einfügen' },
      content: {
        en: [
          'Images, PDFs and other files go directly into your project. You don\'t have to upload them anywhere.',
          '**Three ways:**',
          [
            '- Drag the file from the explorer to the place in the editor.',
            '- Take a screenshot and paste it in the editor ({{key:Edit:paste}}).',
            '- Copy the file and paste it.',
          ],
          'DocForge copies it into the project and writes this into the text:',
          [
            '```',
            '![Start page](assets/start-page.png)',
            '```',
          ],
          [
            '| Part | Meaning |',
            '|---|---|',
            '| `!` | show it instead of only linking |',
            '| `[Start page]` | description if the image doesn\'t load, and for screen readers |',
            '| `(assets/start-page.png)` | the file in the project |',
          ],
          'Because it is a copy, you can delete the original afterwards.',
          '**Image from the internet:** `![Logo](https://example.com/logo.png)`. But then the reader needs internet, and if it is deleted there, it is missing in your docs too.',
          '**Spaces in the name:** `<assets/my image.png>` or `assets/my%20image.png`. Videos aren\'t played, they appear as a card with name and size.',
        ],
        de: [
          'Bilder, PDFs und andere Dateien kommen direkt in dein Projekt. Du musst sie nicht irgendwo hochladen.',
          '**Drei Wege:**',
          [
            '- Die Datei aus dem Explorer an die Stelle im Editor ziehen.',
            '- Einen Screenshot machen und im Editor einfügen ({{key:Edit:paste}}).',
            '- Die Datei kopieren und einfügen.',
          ],
          'DocForge kopiert sie ins Projekt und schreibt das in den Text:',
          [
            '```',
            '![Startseite](assets/startseite.png)',
            '```',
          ],
          [
            '| Teil | Bedeutung |',
            '|---|---|',
            '| `!` | anzeigen statt nur verlinken |',
            '| `[Startseite]` | Beschreibung, falls das Bild nicht lädt, und für Screenreader |',
            '| `(assets/startseite.png)` | die Datei im Projekt |',
          ],
          'Weil es eine Kopie ist, darfst du das Original danach löschen.',
          '**Bild aus dem Internet:** `![Logo](https://example.com/logo.png)`. Dann braucht der Leser aber Internet, und wird es dort gelöscht, fehlt es auch bei dir.',
          '**Leerzeichen im Namen:** `<assets/mein bild.png>` oder `assets/mein%20bild.png`. Videos werden nicht abgespielt, sie erscheinen als Karte mit Name und Größe.',
        ],
      },
      keywords: {
        en: 'photo, screenshot, upload, picture, attachment, paste, image not showing, video, insert pdf',
        de: 'Foto, Screenshot, hochladen, Grafik, Anhang, Strg+V, Bild wird nicht angezeigt, Video, PDF einfügen',
      },
    },
    {
      id: 'embed-or-link',
      title: { en: 'Link or embed', de: 'Link oder Anzeige' },
      content: {
        en: [
          'Whether a file is shown or only linked is decided by the exclamation mark in front:',
          [
            '| Written | Result |',
            '|---|---|',
            '| `[Manual](assets/manual.pdf)` | a link with the text “Manual” |',
            '| `![Manual](assets/manual.pdf)` | a card with the name and size of the file |',
            '| `![Photo](assets/photo.png)` | the image |',
            '| `![Config](assets/config.json)` | the first lines of the file |',
          ],
          'How a file is shown depends on its kind. With `as` you set it yourself:',
          [
            '| Setting | Shows |',
            '|---|---|',
            '| `as=image` | an image |',
            '| `as=text` | the content as text |',
            '| `as=card` | a card |',
          ],
          '**Example:** a long `config.json` should only be there to download: `{as=card}![Config](assets/config.json)`.',
        ],
        de: [
          'Ob eine Datei angezeigt oder nur verlinkt wird, entscheidet das Ausrufezeichen davor:',
          [
            '| Geschrieben | Ergebnis |',
            '|---|---|',
            '| `[Handbuch](assets/handbuch.pdf)` | ein Link mit dem Text „Handbuch“ |',
            '| `![Handbuch](assets/handbuch.pdf)` | eine Karte mit Name und Größe der Datei |',
            '| `![Foto](assets/foto.png)` | das Bild |',
            '| `![Config](assets/config.json)` | die ersten Zeilen der Datei |',
          ],
          'Wie eine Datei angezeigt wird, hängt von ihrer Art ab. Mit `as` legst du es selbst fest:',
          [
            '| Angabe | Zeigt |',
            '|---|---|',
            '| `as=image` | ein Bild |',
            '| `as=text` | den Inhalt als Text |',
            '| `as=card` | eine Karte |',
          ],
          '**Beispiel:** Eine lange `config.json` soll nur zum Herunterladen da sein: `{as=card}![Config](assets/config.json)`.',
        ],
      },
      keywords: {
        en: 'embed, card, preview, exclamation mark, as',
        de: 'einbetten, Embed, Karte, Vorschau, Ausrufezeichen, as',
      },
    },
    {
      id: 'embed-size',
      title: { en: 'Size and position', de: 'Größe und Position' },
      content: {
        en: [
          'An image is shown as large as it is, at most as wide as the page. You change that in curly braces directly in front.',
          [
            '| I want | I write |',
            '|---|---|',
            '| half as wide as the page | `{width=50%}![Image](assets/a.png)` |',
            '| exactly 200 pixels wide | `{width=200}![Image](assets/a.png)` |',
            '| in the middle | `{width=200 align=center}![Image](assets/a.png)` |',
            '| text runs past it on the right | `{width=150 float=left}![Image](assets/a.png)` |',
            '| a small icon in a sentence | `Click {height=18}![gear](assets/gear.png).` |',
          ],
          '**Which one do I use?** `align` is for an image that stands alone. With `float` the text goes on next to it, like in a magazine: `float=left` means image on the left, text on the right.',
          'If you only set the width, the height adapts and nothing is distorted. The edit button at the image opens a window in which you set everything without writing.',
          '{{props:embed}}',
        ],
        de: [
          'Ein Bild wird so groß angezeigt, wie es ist, höchstens so breit wie die Seite. In geschweiften Klammern direkt davor änderst du das.',
          [
            '| Ich will | Ich schreibe |',
            '|---|---|',
            '| halb so breit wie die Seite | `{width=50%}![Bild](assets/a.png)` |',
            '| genau 200 Pixel breit | `{width=200}![Bild](assets/a.png)` |',
            '| in die Mitte | `{width=200 align=center}![Bild](assets/a.png)` |',
            '| Text läuft rechts vorbei | `{width=150 float=left}![Bild](assets/a.png)` |',
            '| kleines Symbol im Satz | `Klicke auf {height=18}![Zahnrad](assets/gear.png).` |',
          ],
          '**Welches nehme ich?** `align` ist für ein Bild, das allein steht. Bei `float` läuft der Text daneben weiter, wie in einer Zeitschrift: `float=left` heißt Bild links, Text rechts.',
          'Gibst du nur die Breite an, passt sich die Höhe an, und nichts wird verzerrt. Der Bearbeiten-Knopf am Bild öffnet ein Fenster, in dem du alles ohne Schreiben einstellst.',
          '{{props:embed}}',
        ],
      },
      keywords: {
        en: 'width, height, center, text wraps image, resize, float, display, image too big, scale, image side by side',
        de: 'Breite, Höhe, zentrieren, Text umfließt Bild, kleiner machen, width, float, display, Bild zu groß, Bild zu klein, skalieren, Bild mittig, nebeneinander',
      },
    },
    {
      id: 'embed-caption',
      title: { en: 'Caption', de: 'Bildunterschrift' },
      content: {
        en: [
          'A caption is small text below the image that explains what you see.',
          [
            '```',
            '{width=60% caption="The start page after the first login"}',
            '![Start page](assets/start-page.png)',
            '```',
          ],
          'The text in `[Start page]` is something else: you only see it if the image doesn\'t load. You always see the caption. The quotes are needed because the text contains spaces.',
        ],
        de: [
          'Eine Bildunterschrift steht klein unter dem Bild und erklärt, was man sieht.',
          [
            '```',
            '{width=60% caption="Die Startseite nach dem ersten Anmelden"}',
            '![Startseite](assets/startseite.png)',
            '```',
          ],
          'Der Text in `[Startseite]` ist etwas anderes: Den sieht man nur, wenn das Bild nicht lädt. Die Unterschrift sieht man immer. Die Anführungszeichen sind nötig, weil der Text Leerzeichen enthält.',
        ],
      },
      keywords: {
        en: 'caption, figure text, source',
        de: 'Beschriftung, Bildtext, Quelle',
      },
    },
    {
      id: 'embed-crop',
      title: { en: 'Fit and crop an image', de: 'Bild einpassen und zuschneiden' },
      content: {
        en: [
          'Sometimes only a part of an image matters, or several images should have the same size. The file itself always stays unchanged.',
          '**Show a cut-out:** a screenshot is only about a button at the top right. Instead of cutting the image in another program, click the edit button and draw a frame with the mouse. DocForge then writes e.g.:',
          [
            '```',
            '{clip=60%,0,40%,30%}![Menu](assets/screenshot.png)',
            '```',
          ],
          'The four values are: distance from the left, distance from the top, width, height.',
          '**Images of the same size:** set the width and height and choose what happens with a different aspect ratio:',
          [
            '| Setting | Result |',
            '|---|---|',
            '| `{width=200 height=200 fit=contain}` | the whole image, there is space left at the sides |',
            '| `{width=200 height=200 fit=cover}` | the field is full, the edges are cut off |',
          ],
          'For photos of people you mostly use `cover`, for logos `contain`.',
        ],
        de: [
          'Manchmal ist nur ein Teil eines Bildes wichtig, oder mehrere Bilder sollen gleich groß sein. Die Datei selbst bleibt immer unverändert.',
          '**Ausschnitt zeigen:** Auf einem Screenshot geht es nur um einen Knopf oben rechts. Statt das Bild in einem anderen Programm zu schneiden, klickst du auf den Bearbeiten-Knopf und ziehst mit der Maus einen Rahmen. DocForge schreibt dann z. B.:',
          [
            '```',
            '{clip=60%,0,40%,30%}![Menü](assets/screenshot.png)',
            '```',
          ],
          'Die vier Werte sind: Abstand von links, Abstand von oben, Breite, Höhe.',
          '**Gleich große Bilder:** Gib Breite und Höhe an und wähle, was bei einem anderen Seitenverhältnis passiert:',
          [
            '| Angabe | Ergebnis |',
            '|---|---|',
            '| `{width=200 height=200 fit=contain}` | das ganze Bild, an den Seiten bleibt Platz |',
            '| `{width=200 height=200 fit=cover}` | das Feld ist voll, die Ränder werden abgeschnitten |',
          ],
          'Für Fotos von Personen nimmt man meist `cover`, für Logos `contain`.',
        ],
      },
      keywords: {
        en: 'crop, cut out, trim, fit, clip, cover',
        de: 'Ausschnitt, croppen, beschneiden, fit, clip, cover',
      },
    },
    {
      id: 'embed-text',
      title: { en: 'Show text and code files', de: 'Text- und Codedateien anzeigen' },
      content: {
        en: [
          'Instead of copying code from a file into the text, you can show the file itself. If you change it later, you [replace](#assets) it once and all pages are up to date.',
          '**Example:** your docs should show an example config. Drag `config.json` into the editor:',
          [
            '| Written | Shows |',
            '|---|---|',
            '| `![Config](assets/config.json)` | the first lines, a click opens the rest |',
            '| `{lines=20}![Config](assets/config.json)` | the first 20 lines |',
            '| `{lines=all}![Config](assets/config.json)` | the whole file |',
            '| `{lang=ini}![Config](assets/app.conf)` | with the colors of INI |',
          ],
          'You only need `lang` if DocForge doesn\'t recognize the language by the file extension, here with `.conf`.',
        ],
        de: [
          'Statt Code aus einer Datei in den Text zu kopieren, kannst du die Datei selbst anzeigen. Änderst du sie später, [ersetzt](#assets) du sie einmal, und alle Seiten sind aktuell.',
          '**Beispiel:** Deine Doku soll eine Beispielkonfiguration zeigen. Ziehe `config.json` in den Editor:',
          [
            '| Geschrieben | Zeigt |',
            '|---|---|',
            '| `![Config](assets/config.json)` | die ersten Zeilen, ein Klick öffnet den Rest |',
            '| `{lines=20}![Config](assets/config.json)` | die ersten 20 Zeilen |',
            '| `{lines=all}![Config](assets/config.json)` | die ganze Datei |',
            '| `{lang=ini}![Config](assets/app.conf)` | mit den Farben von INI |',
          ],
          '`lang` brauchst du nur, wenn DocForge die Sprache nicht an der Endung erkennt, hier bei `.conf`.',
        ],
      },
      keywords: {
        en: 'include source file, excerpt, show file, lines, lang',
        de: 'Quelldatei einbinden, Auszug, Datei anzeigen, lines, lang',
      },
    },
    {
      id: 'assets',
      title: { en: 'Assets window', de: 'Assets-Fenster' },
      content: {
        en: [
          'Here you see all images and files of the project and where they are used. To open it: Edit -> Assets.',
          [
            '| I want to | How to do it |',
            '|---|---|',
            '| replace an image everywhere | select the file -> “Replace file...” |',
            '| give it a better name | change the file name, all links in the text change too |',
            '| know where it appears | “Used in”, a click opens the entry |',
            '| make the project smaller | “Remove unused” |',
            '| show a file as a card everywhere | “Shown as” |',
          ],
          '**Example:** your app has a new look, and the screenshot of the start page appears on five pages. With “Replace file...” you choose the new one once, and all five pages show it. Nothing changes in the text.',
        ],
        de: [
          'Hier siehst du alle Bilder und Dateien des Projekts und wo sie benutzt werden. Öffnen: Bearbeiten -> Assets.',
          [
            '| Ich will | So geht es |',
            '|---|---|',
            '| ein Bild überall austauschen | Datei auswählen -> „Datei ersetzen…“ |',
            '| einen besseren Namen vergeben | Dateinamen ändern, alle Links im Text ändern sich mit |',
            '| wissen, wo es vorkommt | „Verwendet in“, ein Klick öffnet den Eintrag |',
            '| das Projekt kleiner machen | „Ungenutzte entfernen“ |',
            '| eine Datei überall als Karte zeigen | „Anzeigen als“ |',
          ],
          '**Beispiel:** Eure App hat ein neues Aussehen, und der Screenshot der Startseite kommt auf fünf Seiten vor. Mit „Datei ersetzen…“ wählst du einmal den neuen, und alle fünf Seiten zeigen ihn. Im Text ändert sich nichts.',
        ],
      },
      keywords: {
        en: 'media, file manager, unused images, replace, rename, clean up, delete file, attachments, project too big',
        de: 'Medien, Dateiverwaltung, ungenutzte Bilder, ersetzen, umbenennen, aufräumen, Datei löschen, Projekt zu groß, Anhänge',
      },
    },
  ],
};
