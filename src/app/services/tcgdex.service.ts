import { Injectable } from '@angular/core';

import { KarteDetail, KarteKurz, SetDetail } from '../models/karte';

/** Öffentliche Pokémon-TCG-Datenbank, kein API-Key nötig. Sprache: Deutsch. */
const BASIS_URL = 'https://api.tcgdex.net/v2/de';
const MAX_TREFFER = 30;

/**
 * Liest Karten- und Set-Daten von TCGdex. Diese Daten werden nicht in Supabase gespeichert,
 * sondern bei Bedarf geladen; in Supabase liegt nur die eigene Sammlung.
 */
@Injectable({
  providedIn: 'root',
})
export class TcgdexService {
  private readonly setCache = new Map<string, Promise<SetDetail>>();

  /**
   * Sucht Karten nach Name (z.B. "Glumanda") oder Sammlernummer (z.B. "25" oder "025/185").
   */
  async kartenSuchen(suchbegriff: string): Promise<KarteKurz[]> {
    const begriff = suchbegriff.trim();
    if (begriff.length < 2 && !/^\d+$/.test(begriff)) {
      return [];
    }

    const nummer = begriff.match(/^0*(\d+)(\s*\/\s*\d+)?$/)?.[1];
    const filter = nummer ? `localId=${nummer}` : `name=like:${encodeURIComponent(begriff)}`;
    const karten = await this.abrufen<KarteKurz[]>(
      `/cards?${filter}&pagination:page=1&pagination:itemsPerPage=${MAX_TREFFER}`,
    );

    // Der Filter sucht "enthält"; bei einer Nummer nur exakte Treffer behalten (25, nicht 125)
    return nummer ? karten.filter((k) => Number(k.localId) === Number(nummer)) : karten;
  }

  /** Lädt eine einzelne Karte mit Set, Seltenheit und Varianten. */
  karteLaden(kartenId: string): Promise<KarteDetail> {
    return this.abrufen<KarteDetail>(`/cards/${encodeURIComponent(kartenId)}`);
  }

  /**
   * Lädt ein Set mit allen seinen Karten, für die Set-Ansicht und den Fortschritt.
   * Sets ändern sich nicht, darum merkt sich der Service das Ergebnis (Cache).
   */
  setLaden(setId: string): Promise<SetDetail> {
    let anfrage = this.setCache.get(setId);
    if (!anfrage) {
      anfrage = this.abrufen<SetDetail>(`/sets/${encodeURIComponent(setId)}`);
      anfrage.catch(() => this.setCache.delete(setId)); // Fehler nicht zwischenspeichern
      this.setCache.set(setId, anfrage);
    }
    return anfrage;
  }

  private async abrufen<T>(pfad: string): Promise<T> {
    let antwort: Response;
    try {
      antwort = await fetch(BASIS_URL + pfad);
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
