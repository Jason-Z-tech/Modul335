import { inject, Injectable } from '@angular/core';
import { createWorker, PSM, Worker } from 'tesseract.js';

import { KarteKurz } from '../models/karte';
import { TcgdexService } from './tcgdex.service';

/** Was der Scanner auf der Karte gelesen hat und welche Karten dazu passen */
export interface ScanErgebnis {
  nummer: number | null; // z.B. 25 aus "025/185"
  setGroesse: number | null; // z.B. 185 aus "025/185"
  namensWoerter: string[]; // gelesene Wörter aus dem Kartenkopf
  kandidaten: KarteKurz[]; // passende Karten, beste zuerst
}

/** Bildausschnitte in Prozent der Kartenhöhe: oben steht der Name, unten die Sammlernummer */
const KOPF_BEREICH = { oben: 0.02, hoehe: 0.16 };
const FUSS_BEREICH = { oben: 0.82, hoehe: 0.18 };

/** Wörter im Kartenkopf, die nicht zum Namen gehören */
const KEINE_NAMEN = new Set([
  'basis', 'basic', 'phase', 'stage', 'stufe', 'entwickelt', 'evolves', 'from', 'aus', 'pokemon', 'pokémon',
  'trainer', 'energie', 'energy', 'item', 'supporter', 'unterstützung', 'stadion', 'stadium', 'tool',
]);

const MAX_KANDIDATEN = 10;

/**
 * Erkennt Pokémon-Karten auf einem Foto mit Texterkennung (OCR, Tesseract.js).
 *
 * Ablauf:
 * 1. Kopf- und Fussbereich der Karte ausschneiden und vergrössern
 * 2. Text lesen (Deutsch und Englisch)
 * 3. Sammlernummer "025/185" suchen: 25 = Nummer im Set, 185 = offizielle Set-Grösse
 * 4. Bei TCGdex alle Karten mit dieser Nummer holen und nur Sets mit passender Grösse behalten
 * 5. Nach Übereinstimmung mit den gelesenen Namenswörtern sortieren
 *
 * Die Erkennung liefert Vorschläge; die Person wählt die richtige Karte selbst aus.
 */
@Injectable({
  providedIn: 'root',
})
export class KartenScannerService {
  private readonly tcgdex = inject(TcgdexService);
  private worker: Promise<Worker> | null = null;

  async scannen(foto: Blob, fortschritt?: (text: string) => void): Promise<ScanErgebnis> {
    fortschritt?.('Texterkennung wird geladen …');
    const worker = await this.workerHolen();
    const bild = await createImageBitmap(foto);

    fortschritt?.('Sammlernummer wird gelesen …');
    const fussText = await this.bereichLesen(worker, bild, FUSS_BEREICH);
    fortschritt?.('Kartenname wird gelesen …');
    const kopfText = await this.bereichLesen(worker, bild, KOPF_BEREICH);
    bild.close();

    const { nummer, setGroesse } = this.sammlernummerFinden(fussText);
    const namensWoerter = this.namensWoerterFinden(kopfText);

    fortschritt?.('Passende Karten werden gesucht …');
    const kandidaten = await this.kandidatenSuchen(nummer, setGroesse, namensWoerter);
    return { nummer, setGroesse, namensWoerter, kandidaten };
  }

  /** Der Worker lädt Sprachdaten (einige MB) beim ersten Scan; danach wird er wiederverwendet */
  private workerHolen(): Promise<Worker> {
    if (!this.worker) {
      this.worker = createWorker(['deu', 'eng']).then(async (w) => {
        await w.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT });
        return w;
      });
      this.worker.catch(() => (this.worker = null)); // bei Fehler beim nächsten Mal neu versuchen
    }
    return this.worker;
  }

  /** Schneidet einen Bereich aus, vergrössert ihn und macht ihn grau, dann liest Tesseract ihn */
  private async bereichLesen(worker: Worker, bild: ImageBitmap, bereich: { oben: number; hoehe: number }): Promise<string> {
    const faktor = Math.max(1, 1600 / bild.width); // kleine Schrift wird so besser erkannt
    const quelleY = Math.round(bild.height * bereich.oben);
    const quelleHoehe = Math.round(bild.height * bereich.hoehe);

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bild.width * faktor);
    canvas.height = Math.round(quelleHoehe * faktor);
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.filter = 'grayscale(1) contrast(1.4)';
    ctx.drawImage(bild, 0, quelleY, bild.width, quelleHoehe, 0, 0, canvas.width, canvas.height);

    const { data } = await worker.recognize(canvas);
    return data.text;
  }

  /**
   * Sucht "025/185" im Text. Typische Lesefehler werden vorher korrigiert:
   * O → 0, l/I/| → 1, S → 5, B → 8 (nur innerhalb von Zahlengruppen).
   */
  sammlernummerFinden(text: string): { nummer: number | null; setGroesse: number | null } {
    const korrigiert = text.replace(/[0-9OolI|SB]{1,3}\s*\/\s*[0-9OolI|SB]{2,3}/g, (treffer) =>
      treffer.replace(/[Oo]/g, '0').replace(/[lI|]/g, '1').replace(/S/g, '5').replace(/B/g, '8'),
    );
    const treffer = korrigiert.match(/(\d{1,3})\s*\/\s*(\d{2,3})/);
    if (!treffer) return { nummer: null, setGroesse: null };
    return { nummer: Number(treffer[1]), setGroesse: Number(treffer[2]) };
  }

  /** Wörter aus dem Kartenkopf, die zum Namen gehören könnten (nur Buchstaben, mind. 3 Zeichen) */
  namensWoerterFinden(text: string): string[] {
    return [
      ...new Set(
        text
          .split(/[^A-Za-zÄÖÜäöüßéÉ-]+/)
          .map((w) => w.trim())
          .filter((w) => w.length >= 3 && !KEINE_NAMEN.has(w.toLowerCase())),
      ),
    ];
  }

  private async kandidatenSuchen(
    nummer: number | null,
    setGroesse: number | null,
    namensWoerter: string[],
  ): Promise<KarteKurz[]> {
    let kandidaten: KarteKurz[] = [];

    if (nummer !== null) {
      const [karten, sets] = await Promise.all([this.tcgdex.kartenMitNummer(nummer), this.tcgdex.setsLaden()]);
      const groesseProSet = new Map(sets.map((s) => [s.id, s.cardCount.official]));
      const mitPassenderGroesse = karten.filter(
        (k) => setGroesse !== null && groesseProSet.get(this.tcgdex.setIdVonKarte(k.id)) === setGroesse,
      );
      // Passt keine Set-Grösse (z.B. falsch gelesen), alle Karten mit der Nummer nehmen und nach Namen sortieren
      kandidaten = mitPassenderGroesse.length > 0 ? mitPassenderGroesse : karten;
    } else if (namensWoerter.length > 0) {
      // Keine Nummer lesbar: mit dem längsten Wort nach dem Namen suchen
      const laengstesWort = [...namensWoerter].sort((a, b) => b.length - a.length)[0];
      kandidaten = await this.tcgdex.kartenSuchen(laengstesWort);
    }

    const sortiert = kandidaten
      .map((karte) => ({ karte, punkte: this.namensPunkte(karte.name, namensWoerter) }))
      .sort((a, b) => b.punkte - a.punkte)
      .slice(0, MAX_KANDIDATEN)
      .map((e) => e.karte);
    return this.tcgdex.bilderErgaenzen(sortiert);
  }

  /** Wie viele gelesene Wörter im Kartennamen vorkommen (Gross-/Kleinschreibung egal) */
  private namensPunkte(kartenname: string, woerter: string[]): number {
    const name = kartenname.toLowerCase();
    return woerter.filter((w) => name.includes(w.toLowerCase())).length;
  }
}
