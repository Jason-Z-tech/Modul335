import { Injectable } from '@angular/core';

import { CardmarketPreise, KarteDetail, KarteKurz, SetDetail, SetKurz } from '../models/karte';

type Sprache = 'de' | 'en';

/** Öffentliche Pokémon-TCG-Datenbank, kein API-Key nötig */
const API_URL = 'https://api.tcgdex.net/v2';
/** Hauptsprache der App; Englisch dient als Ersatz für fehlende Bilder und Preise */
const SPRACHE: Sprache = 'de';
const ERSATZ_SPRACHE: Sprache = 'en';
const MAX_TREFFER = 30;

/**
 * Liest Karten-, Set- und Preisdaten von TCGdex (https://tcgdex.dev).
 * Diese Daten werden nicht in Supabase gespeichert, sondern bei Bedarf geladen.
 *
 * Fehlende Bilder: Für viele (vor allem ältere) deutsche Sets hat TCGdex keine Kartenbilder.
 * Die Karten-IDs sind in allen Sprachen gleich, darum ergänzt der Service fehlende Bilder
 * mit dem Bild derselben Karte aus der englischen Ausgabe.
 */
@Injectable({
  providedIn: 'root',
})
export class TcgdexService {
  // Sets und Karten ändern sich kaum: Anfragen pro Sprache merken (Schlüssel "de:swsh3")
  private readonly setCache = new Map<string, Promise<SetDetail>>();
  private readonly kartenCache = new Map<string, Promise<KarteDetail>>();
  private setListe: Promise<SetKurz[]> | null = null;

  /** Sucht Karten nach Name (z.B. "Glumanda") oder Sammlernummer (z.B. "25" oder "025/185"). */
  async kartenSuchen(suchbegriff: string): Promise<KarteKurz[]> {
    const begriff = suchbegriff.trim();
    if (begriff.length < 2 && !/^\d+$/.test(begriff)) {
      return [];
    }

    const nummer = begriff.match(/^0*(\d+)(\s*\/\s*\d+)?$/)?.[1];
    const filter = nummer ? `localId=${nummer}` : `name=like:${encodeURIComponent(begriff)}`;
    let karten = await this.abrufen<KarteKurz[]>(
      SPRACHE,
      `/cards?${filter}&pagination:page=1&pagination:itemsPerPage=${MAX_TREFFER}`,
    );

    // Der Filter sucht "enthält"; bei einer Nummer nur exakte Treffer behalten (25, nicht 125)
    if (nummer) {
      karten = karten.filter((k) => Number(k.localId) === Number(nummer));
    }
    return this.bilderErgaenzen(karten);
  }

  /** Alle Karten mit einer bestimmten Nummer, z.B. für den Scanner (ohne Bild-Ergänzung, schneller) */
  async kartenMitNummer(nummer: number): Promise<KarteKurz[]> {
    const karten = await this.abrufen<KarteKurz[]>(
      SPRACHE,
      `/cards?localId=${nummer}&pagination:page=1&pagination:itemsPerPage=250`,
    );
    return karten.filter((k) => Number(k.localId) === nummer);
  }

  /** Lädt eine einzelne Karte mit Set, Seltenheit und Varianten (Bild bei Bedarf ergänzt). */
  async karteLaden(kartenId: string): Promise<KarteDetail> {
    const karte = { ...(await this.rohdatenKarte(kartenId, SPRACHE)) };
    if (!karte.image) {
      const [ergaenzt] = await this.bilderErgaenzen([karte]);
      karte.image = ergaenzt.image;
    }
    return karte;
  }

  /**
   * Cardmarket-Preise einer Karte (in den TCGdex-Kartendaten enthalten, täglich aktualisiert).
   * Fehlen sie in der deutschen Ausgabe, wird die englische versucht. null = kein Preis bekannt.
   */
  async cardmarketPreiseLaden(kartenId: string): Promise<CardmarketPreise | null> {
    for (const sprache of [SPRACHE, ERSATZ_SPRACHE]) {
      try {
        const preise = (await this.rohdatenKarte(kartenId, sprache)).pricing?.cardmarket;
        if (preise) return preise;
      } catch {
        // in dieser Sprache nicht vorhanden: nächste versuchen
      }
    }
    return null;
  }

  /** Lädt ein Set mit allen Karten (fehlende Bilder ergänzt), für die Set-Ansicht. */
  async setLaden(setId: string): Promise<SetDetail> {
    const set = await this.rohdatenSet(setId, SPRACHE);
    return { ...set, cards: await this.bilderErgaenzen(set.cards) };
  }

  /** Alle Sets, neueste zuerst (für den Katalog). */
  setsLaden(): Promise<SetKurz[]> {
    if (!this.setListe) {
      this.setListe = this.abrufen<SetKurz[]>(SPRACHE, '/sets').then((sets) => [...sets].reverse());
      this.setListe.catch(() => (this.setListe = null)); // Fehler nicht zwischenspeichern
    }
    return this.setListe;
  }

  /** Set-ID aus einer Karten-ID: "swsh3-136" → "swsh3" */
  setIdVonKarte(kartenId: string): string {
    return kartenId.slice(0, kartenId.lastIndexOf('-'));
  }

  /**
   * Ergänzt fehlende Bilder mit dem Bild derselben Karte aus der englischen Ausgabe.
   * Pro Set wird dafür nur einmal die englische Kartenliste geladen (Cache).
   */
  async bilderErgaenzen<T extends KarteKurz>(karten: T[]): Promise<T[]> {
    const ohneBild = karten.filter((k) => !k.image);
    if (ohneBild.length === 0) return karten;

    const setIds = [...new Set(ohneBild.map((k) => this.setIdVonKarte(k.id)))];
    const ersatzBilder = new Map<string, string>();
    await Promise.all(
      setIds.map(async (setId) => {
        try {
          const set = await this.rohdatenSet(setId, ERSATZ_SPRACHE);
          for (const karte of set.cards) {
            if (karte.image) ersatzBilder.set(karte.id, karte.image);
          }
        } catch {
          // kein Ersatz verfügbar: Platzhalter wird angezeigt
        }
      }),
    );

    return karten.map((k) => (k.image ? k : { ...k, image: ersatzBilder.get(k.id) }));
  }

  private rohdatenKarte(kartenId: string, sprache: Sprache): Promise<KarteDetail> {
    return this.ausCache(this.kartenCache, `${sprache}:${kartenId}`, () =>
      this.abrufen<KarteDetail>(sprache, `/cards/${encodeURIComponent(kartenId)}`),
    );
  }

  private rohdatenSet(setId: string, sprache: Sprache): Promise<SetDetail> {
    return this.ausCache(this.setCache, `${sprache}:${setId}`, () =>
      this.abrufen<SetDetail>(sprache, `/sets/${encodeURIComponent(setId)}`),
    );
  }

  /** Gibt eine laufende oder fertige Anfrage zurück; fehlgeschlagene werden nicht gemerkt */
  private ausCache<T>(cache: Map<string, Promise<T>>, schluessel: string, laden: () => Promise<T>): Promise<T> {
    let anfrage = cache.get(schluessel);
    if (!anfrage) {
      anfrage = laden();
      anfrage.catch(() => cache.delete(schluessel));
      cache.set(schluessel, anfrage);
    }
    return anfrage;
  }

  private async abrufen<T>(sprache: Sprache, pfad: string): Promise<T> {
    let antwort: Response;
    try {
      antwort = await fetch(`${API_URL}/${sprache}${pfad}`);
    } catch {
      throw new Error('Kartendaten konnten nicht geladen werden. Bitte die Internetverbindung prüfen.');
    }
    if (antwort.status === 404) {
      throw new Error('Diese Karte oder dieses Set wurde bei TCGdex nicht gefunden.');
    }
    if (!antwort.ok) {
      throw new Error(`Die Kartendatenbank antwortet nicht (Status ${antwort.status}).`);
    }
    return (await antwort.json()) as T;
  }
}
