# Cardcollector

Mobile App zum Verwalten einer Pokémon-Kartensammlung.

Die App läuft als **Android-App** (Capacitor) und als **PWA** im Browser.

---

## Funktionen

| Ansicht | Beschreibung |
|---|---|
| **Sammlung** | Eigene Karten nach Set gruppiert, mit Fortschritt pro Set, Cardmarket-Preis pro Karte und geschätztem Gesamtwert |
| **Set-Ansicht** | Alle Karten eines Sets; vorhandene und fehlende Karten mit Filter. Fehlende Karten direkt hinzufügen |
| **Katalog** | Liste aller Sets (Daten von TCGdex) mit eigenem Fortschritt |
| **Erfassen** | Karte per **Kamera-Scanner** (Texterkennung) oder per Suche finden und mit Variante, Zustand und Anzahl hinzufügen |
| **Karten-Detail** | Grosses Bild mit Zoom, eigenes Foto (Kamera/Galerie), Preis, Variante/Zustand/Anzahl bearbeiten, löschen |
| **Wunschliste** | Gesuchte Karten; Antippen öffnet die Detailansicht |
| **Wunsch-Detail** | Kartendaten und Preise; „Gefunden“ legt die Karte in die Sammlung und entfernt sie von der Wunschliste |
| **Einstellungen** | Manueller Dark Mode (Hell / Dunkel / System), Verbindungsstatus, Infos zur App |

### Anforderungen aus dem Modul

- **CRUD mit Supabase:** Sammlung (Create, Read, Update, Delete), Wunschliste (Create, Read, Delete)
- **Geräteschnittstellen (Capacitor):**
  - **Kamera** – eigenes Kartenfoto aufnehmen bzw. aus der Galerie wählen, Karten scannen
  - **Network** – Verbindungsstatus; offline werden gespeicherte Daten angezeigt und Änderungen gesperrt
  - **Preferences** – Dark-Mode-Einstellung und lokaler Zwischenspeicher für den Offline-Betrieb
- **Manueller Dark Mode** in den Einstellungen
- **Theming:** App-Name, eigenes App-Icon und Splashscreen
- **Formularprüfung** mit Rückmeldung (Anzahl 1–99, Variante, doppelte Karte)

---

## Technologien

| Bereich | Technologie |
|---|---|
| Framework | Ionic 9, Angular 22 (Standalone Components, Signals) |
| Native | Capacitor 9 (Android) – Camera, Network, Preferences |
| Backend | Supabase (PostgreSQL, Row Level Security, Storage, anonyme Anmeldung) |
| Kartendaten & Preise | [TCGdex API](https://tcgdex.dev) (frei, ohne Schlüssel); Preise von Cardmarket, täglich aktualisiert |
| Texterkennung | Tesseract.js (Scanner) |
| PWA | Angular Service Worker, Web-Manifest |

---

## Voraussetzungen

- Node.js (LTS) und npm
- Ionic CLI: `npm install -g @ionic/cli`
- Android Studio (für die Android-App)
- Ein Supabase-Projekt

---

## Installation

```bash
git clone https://github.com/Jason-Z-tech/Modul335.git
cd Modul335
npm install
```

### Supabase einrichten

1. Neues Projekt auf [supabase.com](https://supabase.com) erstellen.
2. Im **SQL Editor** den Inhalt von `supabase/schema.sql` ausführen.
   Erstellt die Tabellen `sammlung_eintrag` und `wunschliste`, die RLS-Policies und den privaten Storage-Bucket `kartenfotos`.
   > Für eine bestehende, ältere Datenbank stattdessen die Migrationen `supabase/migration_01_…` und `migration_02_…` ausführen.
3. Unter **Authentication → Sign In / Providers** die Option **Allow anonymous sign-ins** aktivieren.
4. URL und **Publishable Key** (Project Settings → API Keys) in
   `src/environments/environment.ts` und `src/environments/environment.prod.ts` eintragen:

```ts
export const environment = {
  production: false,
  supabaseUrl: 'https://<projekt>.supabase.co',
  supabaseKey: 'sb_publishable_…',
};
```

> Der Publishable Key ist für die App gedacht und darf im Code stehen; geschützt sind die Daten durch Row Level Security (jeder Benutzer sieht nur seine eigenen Einträge). Der **Secret/Service-Role-Key** gehört **nie** in die App.

---

## Starten

### Im Browser (Entwicklung)

```bash
ionic serve
```

### Android

```bash
ionic build
npx cap sync android
npx cap open android
```

In Android Studio das Gerät oder den Emulator wählen und auf **Run ▶** klicken.

> Wird nach einem Update noch die alte Version angezeigt: App auf dem Gerät einmal deinstallieren und erneut starten.

### APK erstellen

In Android Studio: **Build → Generate App Bundles or APKs → Generate APKs**.
Die Datei liegt danach unter `android/app/build/outputs/apk/debug/app-debug.apk`.

### PWA

```bash
ionic build
```

Der Ordner `www/` kann auf einem beliebigen Webserver (HTTPS) veröffentlicht werden. Der Service Worker ist nur im Browser aktiv, nicht in der Android-App.

---

## Projektstruktur

```
src/app/
├── components/   Wiederverwendbare Bausteine (Kartenbild, Zoom, Preis, Hinzufügen-Formular, Offline-Hinweis)
├── models/       Datentypen (Sammlungseintrag, Wunsch, Karte, Preis)
├── pages/        Ansichten (Sammlung, Katalog, Set, Erfassen, Details, Wunschliste, Einstellungen)
├── services/     Logik und Datenzugriff (Supabase, TCGdex, Preise, Kamera, Scanner, Netzwerk, Speicher, Darstellung)
├── tabs/         Tab-Navigation und Routen
└── utils/        Hilfsfunktionen (Fehlermeldungen, Formatierung)
resources/        Quellbilder für App-Icon und Splashscreen
supabase/         Datenbankschema und Migrationen
```

App-Icon und Splashscreen neu erzeugen:

```bash
npx capacitor-assets generate --android
```

---

## Datenmodell (Supabase)

**sammlung_eintrag** – eine Zeile pro Karte und Variante

| Spalte | Typ | Beschreibung |
|---|---|---|
| id | uuid | Primärschlüssel |
| user_id | uuid | Besitzer (`auth.uid()`) |
| karten_id | text | TCGdex-ID, z. B. `sv06-130` |
| kartenname, set_id, set_name, nummer, seltenheit, bild_url | text | Kartendaten |
| variante | text | Normal / Holo / Reverse Holo |
| zustand | text | Mint / Near Mint / Excellent / Played |
| anzahl | integer | ≥ 1 |
| foto_pfad | text | Eigenes Foto im Bucket `kartenfotos` |
| erstellt_am | timestamptz | Erstellungszeitpunkt |

Eindeutig: `(user_id, karten_id, variante)`

**wunschliste** – eine Zeile pro gesuchter Karte

| Spalte | Typ | Beschreibung |
|---|---|---|
| id | uuid | Primärschlüssel |
| user_id | uuid | Besitzer |
| karten_id, kartenname, set_name, bild_url | text | Kartendaten |
| notiz | text | optional |
| erstellt_am | timestamptz | Erstellungszeitpunkt |

Eindeutig: `(user_id, karten_id)`

---

## Hinweise

- Kartendaten, Bilder und Preise stammen von **TCGdex**. Fehlt ein deutsches Bild oder ein Preis, wird der englische Eintrag verwendet.
- Der **Scanner** braucht beim ersten Mal Internet (Sprachdaten der Texterkennung). Er schlägt passende Karten vor; die Auswahl bestätigt der Benutzer.

---

## Autor

Jason Zeitz – ÜK Modul 335, 10.12.2026
