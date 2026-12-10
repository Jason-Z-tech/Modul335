import { inject, Injectable, signal } from '@angular/core';

import { CardmarketPreise } from '../models/karte';
import { KartenPreis } from '../models/preis';
import { Variante } from '../models/sammlung-eintrag';
import { NetzwerkService } from './netzwerk.service';
import { TcgdexService } from './tcgdex.service';
import { ZwischenspeicherService } from './zwischenspeicher.service';

const SPEICHER_SCHLUESSEL = 'preise';
const GLEICHZEITIGE_ANFRAGEN = 4;

/**
 * Cardmarket-Preise der Karten (Quelle: TCGdex, dort täglich von Cardmarket aktualisiert).
 *
 * - Online: Preise werden einmal pro App-Start frisch geladen.
 * - Offline: die zuletzt geladenen Preise kommen aus dem lokalen Speicher (Preferences).
 */
@Injectable({
  providedIn: 'root',
})
export class PreisService {
  private readonly tcgdex = inject(TcgdexService);
  private readonly netzwerk = inject(NetzwerkService);
  private readonly zwischenspeicher = inject(ZwischenspeicherService);

  /** Bekannte Preise pro Karte und Variante, Schlüssel "swsh3-136|Holo" */
  readonly preise = signal<Record<string, KartenPreis>>({});

  private speicherGelesen: Promise<void> | null = null;
  private readonly laufend = new Map<string, Promise<void>>(); // pro Karten-ID nur eine Anfrage
  private readonly geladenSeitStart = new Set<string>();

  /** Preis aus dem Signal lesen (für Templates) */
  preisVon(kartenId: string, variante: Variante): KartenPreis | null {
    return this.preise()[this.schluessel(kartenId, variante)] ?? null;
  }

  /** Lädt den Preis einer Karte (online frisch, sonst aus dem Speicher) */
  async preisLaden(kartenId: string, variante: Variante): Promise<KartenPreis | null> {
    await this.preiseAktualisieren([kartenId]);
    return this.preisVon(kartenId, variante);
  }

  /** Lädt die Preise mehrerer Karten, höchstens 4 Anfragen gleichzeitig */
  async preiseAktualisieren(kartenIds: string[]): Promise<void> {
    this.speicherGelesen ??= this.ausSpeicherLesen();
    await this.speicherGelesen;
    if (!this.netzwerk.online()) return;

    const offen = [...new Set(kartenIds)].filter((id) => !this.geladenSeitStart.has(id));
    for (let i = 0; i < offen.length; i += GLEICHZEITIGE_ANFRAGEN) {
      await Promise.all(offen.slice(i, i + GLEICHZEITIGE_ANFRAGEN).map((id) => this.eineKarteLaden(id)));
    }
    if (offen.length > 0) {
      await this.zwischenspeicher.speichern(SPEICHER_SCHLUESSEL, this.preise());
    }
  }

  private eineKarteLaden(kartenId: string): Promise<void> {
    let anfrage = this.laufend.get(kartenId);
    if (!anfrage) {
      anfrage = this.tcgdex
        .cardmarketPreiseLaden(kartenId)
        .then((cardmarket) => {
          this.geladenSeitStart.add(kartenId);
          if (cardmarket) this.variantenUebernehmen(kartenId, cardmarket);
        })
        .catch(() => undefined) // ohne Preis bleibt der gespeicherte Wert stehen
        .finally(() => this.laufend.delete(kartenId));
      this.laufend.set(kartenId, anfrage);
    }
    return anfrage;
  }

  /**
   * Cardmarket liefert Werte für die normale Karte und mit Endung "-holo" für Holo.
   * Für Reverse Holo gibt es bei TCGdex keinen eigenen Cardmarket-Preis: dort gilt der Normalpreis.
   */
  private variantenUebernehmen(kartenId: string, cm: CardmarketPreise): void {
    const wert = (feld: string): number | null => (typeof cm[feld] === 'number' ? (cm[feld] as number) : null);
    const aktualisiert = typeof cm.updated === 'string' ? cm.updated : null;

    const normal: KartenPreis = {
      trend: wert('trend'),
      durchschnitt30: wert('avg30'),
      tiefstpreis: wert('low'),
      aktualisiert,
      hinweis: null,
    };
    const hatHolo = wert('trend-holo') !== null || wert('avg-holo') !== null;
    const holo: KartenPreis = hatHolo
      ? {
          trend: wert('trend-holo'),
          durchschnitt30: wert('avg30-holo'),
          tiefstpreis: wert('low-holo'),
          aktualisiert,
          hinweis: null,
        }
      : normal;
    const reverse: KartenPreis = { ...normal, hinweis: 'Preis der Normalversion (kein eigener Reverse-Preis)' };

    this.preise.update((alle) => ({
      ...alle,
      [this.schluessel(kartenId, 'Normal')]: normal,
      [this.schluessel(kartenId, 'Holo')]: holo,
      [this.schluessel(kartenId, 'Reverse Holo')]: reverse,
    }));
  }

  private async ausSpeicherLesen(): Promise<void> {
    const gespeichert = await this.zwischenspeicher.laden<Record<string, KartenPreis>>(SPEICHER_SCHLUESSEL);
    if (gespeichert) {
      this.preise.update((aktuell) => ({ ...gespeichert.daten, ...aktuell }));
    }
  }

  private schluessel(kartenId: string, variante: Variante): string {
    return `${kartenId}|${variante}`;
  }
}
