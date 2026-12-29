# Chrome Web Store – Video Speed Control with Keyboard

Stand: 2026-12-29. Version 2026.12.4 ist für lokale Installation vorbereitet; keine Store-Einreichung vorgenommen.

## Store-Eintrag

Name: Video Speed Control with Keyboard

Kurzbeschreibung: Videotempo pro Kanal, für YouTube Kids, YouTube Music, Live-TV-Seiten und Nicht-Video-Websites, einzelne Videos manuell überschreiben, YouTube dunkel nutzen und KI-Zusammenfassungen optional öffnen.

Beschreibung: Steuere die Geschwindigkeit von HTML-Videos mit frei wählbaren Tasten. Verwalte Startvorgaben für einzelne YouTube-Kanäle. 56 Sportkanäle (darunter sportstudio, sportstudio fußball, Sportschau, Sky Sport, DAZN, Serie A) spielen standardmäßig mit 1,0-facher Geschwindigkeit; YouTube Kids startet auf Wunsch jedes Video mit 1,0×. YouTube Music läuft auf music.youtube.com immer mit 1,0×, unabhängig vom Standardtempo. Livestream-Seiten bekannter deutscher TV-Sender (z. B. ARD, ZDF, arte, Joyn, RTL+) starten ebenfalls mit 1,0×, während Mediathek-Videos auf Abruf dein Standardtempo nutzen. Auf Nicht-Video-Websites außerhalb bekannter Video-, Streaming- und Social-Video-Plattformen (z. B. YouTube, Mediatheken, Vimeo, Twitch, Netflix, X/Twitter, Bluesky) gilt standardmäßig 1,0×; Hotkeys überschreiben dort nur das laufende Video, ohne das Standardtempo zu ändern. Du kannst das Tempo im laufenden Video per Hotkey oder im Player überschreiben; auf Video-Websites wird es mit S und D als neues Standardtempo gemerkt, R schaltet nur vorübergehend auf 1,0×. Pausieren und Spulen behalten deine aktuelle Auswahl. Kanal-, Kids- und YouTube-Music-Vorgaben haben weiterhin Vorrang. YouTube wird immer in seiner eigenen Dunkelansicht angezeigt, ohne Bilder oder Videos zu invertieren. Optional bleibt auf YouTube der Kino-Modus aktiv. Auf Wunsch öffnet die Erweiterung YouTubes vorhandene KI-Zusammenfassung automatisch; standardmäßig ist diese Option ausgeschaltet. Auf Wunsch zeigt die Erweiterung die Laufzeit geladener YouTube-Playlists und einen Knopf zum Kopieren eines Zeitstempel-Links an. Bekannte Redirect-Zwischenseiten externer Links werden übersprungen.

Bedienung: Erweiterungssymbol anklicken, Kanal hinzufügen, Tempo eintragen und Einstellungen speichern. Unter „Erkannter Kanal“ zeigt die Optionsseite für offene YouTube-Tabs den erkannten Kanal, die greifende Regel und das aktuelle Tempo.

Kategorie: Productivity. Sprache: Deutsch.

Zweck: Die Wiedergabegeschwindigkeit von Webvideos mit Startvorgaben und einer manuellen Auswahl pro Video steuern.

## Grafiken

Die vorhandenen PNG-Icons unter `icons/` haben 16, 32, 48 und 128 Pixel. Store-Screenshots der neuen Kanalverwaltung sowie eine öffentliche Datenschutzerklärung müssen vor einer Store-Veröffentlichung ergänzt werden.

## Berechtigungen

| Berechtigung | Begründung |
| --- | --- |
| `storage` | Hotkeys, Standardtempo, Kanalregeln, KI-Zusammenfassung und weitere Einstellungen speichern und über das angemeldete Chrome-Profil synchronisieren. |
| `<all_urls>` (Host-Zugriff und Content Scripts) | HTML-Videos auf beliebigen Websites und in eingebetteten Playern per Tastatur steuern; bekannte Weiterleitungslinks lokal zum Ziel auflösen. Kanalregeln werten nur den Video-Owner auf YouTube aus. |

Es kommen keine neuen Berechtigungen hinzu.

## Datenschutz

Kein eigener Server, keine Analyse, keine Werbung und keine Übermittlung an den Entwickler. Die Erweiterung liest die aktuelle Seitenadresse und die Kanalangabe des abgespielten Videos lokal zur Regelauswahl. Beim Speichern eines neuen Kanal-Handles oder Kanal-Links wird einmalig dessen öffentliche YouTube-Kanalseite ohne Anmelde-Cookies abgerufen, um Handle und Kanal-ID abzugleichen. YouTube erhält dabei die normale Webanfrage inklusive IP-Adresse. Bereits aufgelöste Regeln benötigen keinen weiteren Kanalabruf. Wenn YouTube bei gemeinsamen Uploads keinen Kanal-Link anzeigt, werden die öffentlichen Videodaten dieses Videos einmalig ohne Anmelde-Cookies bei YouTube abgerufen, um dessen Hauptkanal zu erkennen; der Cache bleibt nur für die laufende Seite und hält höchstens 20 Videos. Es wird kein Wiedergabe- oder Browserverlauf gespeichert. Gespeicherte Einstellungen einschließlich selbst eingetragener Kanalregeln werden über Chrome Sync verarbeitet, wenn der Nutzer diese Funktion aktiviert hat.

Daten werden weder verkauft noch für andere Zwecke, Bonitätsprüfungen oder Kreditentscheidungen verwendet. Eine öffentliche Datenschutz-URL und die verbindlichen Store-Offenlegungen sind vor einer Einreichung einzutragen.

## Vertrieb und Anbieter

Aktuell: entpackte lokale Erweiterung und ZIP. Store-Sichtbarkeit und Regionen noch nicht festgelegt. Autor laut Manifest: Vitus Schuhwerk. Herausgeber und öffentliche Kontaktadresse vor einer Store-Einreichung bestätigen. Support: https://github.com/ysamjo/video-speed-control-chrome/issues

## Versionsverlauf

| Version | Datum | Änderung | Status |
| --- | --- | --- | --- |
| 2026.12.4 | 2026-12-29 | Nicht-Video-Websites starten standardmäßig mit 1,0× (abschaltbar); Video-, Mediathek-, Streaming- und Social-Video-Plattformen inkl. X/Twitter & Bluesky behalten das Standardtempo; S/D ändern das Standardtempo auf Nicht-Video-Websites nicht | Lokal vorbereitet |
| 2026.12.3 | 2026-12-25 | YouTube Music (music.youtube.com) läuft fest mit 1,0×, unabhängig vom Standardtempo und mit Vorrang vor Kanal- und URL-Regeln | Lokal vorbereitet |
| 2026.12.2 | 2026-12-12 | Live-TV-Seiten bekannter Sender (ARD, ZDF, arte, Joyn, RTL+ u. a.) starten mit 1,0×; Mediathek-Videos bleiben beim Standardtempo; abschaltbar | Lokal vorbereitet |
| 2026.12.1 | 2026-12-02 | sportstudio fußball mit 1,0×; neue Standardkanäle werden bei bestehenden Installationen automatisch übernommen | Lokal vorbereitet |
| 2026.11.11 | 2026-11-27 | Playlist-Laufzeit und Zeitstempel-Knopf als abschaltbare YouTube-Werkzeuge | Lokal vorbereitet |
| 2026.11.10 | 2026-11-25 | Optionale native YouTube-KI-Zusammenfassung: standardmäßig aus, nur auf Watch-Seiten und nur bei vorhandener Zusammenfassung | Lokal vorbereitet |
| 2026.11.9 | 2026-11-25 | YouTube immer in der nativen Dunkelansicht; vorhandene Vorgaben bleiben erhalten, andere Websites unverändert | Lokal vorbereitet |
| 2026.11.8 | 2026-11-24 | 31 weitere Sportkanäle mit 1,0× (DAZN UEFA Champions League, HBL, easyCredit BBL, PENNY DEL, ServusTV, PDC, Premier League, LALIGA, Serie A, Ligue 1, Sky Sports, TNT Sports, ESPN, FIFA, Olympia, ATP/Wimbledon/US Open/Roland-Garros/Australian Open, MLB, NHL, UFC, NASCAR, IndyCar, WRC, Tour de France, Giro, Sportbuzzer, Transfermarkt) | Lokal vorbereitet |
| 2026.11.7 | 2026-11-24 | S und D merken das Tempo nach 500 ms als neues Standardtempo (chrome.storage.sync); R und Player-Menü bleiben temporär | Lokal vorbereitet |
| 2026.11.3 | 2026-11-02 | Temporäre manuelle Auswahl per Hotkey/Player, Rückkehr zur Vorgabe beim nächsten Video, Einstellungen bleiben unverändert | Lokal vorbereitet |
| 2026.11.2 | 2026-11-02 | Feste Kanalregeln, sportstudio 1,0×, YouTube Kids 1,0×, Kanalverwaltung, SPA-Wechsel und Live-Übernahme | Lokal vorbereitet |

## Review-Hinweise

Ein @Handle oder eine Kanal-ID ist eindeutiger als ein Anzeigename; identische Anzeigenamen unterschiedlicher Kanäle sind möglich. Die Kanalerkennung verwendet sichtbare Owner-Links auf Watch-, Live-, Shorts-, mobilen und eingebetteten YouTube-Seiten; Veränderungen am YouTube-Layout können Anpassungen erfordern. Die Funktion zum Überspringen externer Redirect-Seiten gehört zum bestehenden Stand und ist bei einer Store-Einreichung im Zweck und in der Berechtigungsbegründung mit zu prüfen.
