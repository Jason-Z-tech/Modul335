import { Injectable } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

/** Daten aus dem lokalen Speicher, mit dem Zeitpunkt, zu dem sie gespeichert wurden */
export interface Zwischengespeichert<T> {
  daten: T;
  gespeichertAm: string; // ISO-Datum
}

/**
 * Offline-Speicher mit dem Capacitor-Plugin Preferences.
 *
 * Nach jedem erfolgreichen Laden aus Supabase wird eine Kopie lokal abgelegt.
 * Ohne Internet zeigt die App diese Kopie an (nur lesen).
 */
@Injectable({
  providedIn: 'root',
})
export class ZwischenspeicherService {
  async speichern<T>(schluessel: string, daten: T): Promise<void> {
    const eintrag: Zwischengespeichert<T> = { daten, gespeichertAm: new Date().toISOString() };
    await Preferences.set({ key: schluessel, value: JSON.stringify(eintrag) });
  }

  async laden<T>(schluessel: string): Promise<Zwischengespeichert<T> | null> {
    const { value } = await Preferences.get({ key: schluessel });
    if (!value) return null;
    try {
      return JSON.parse(value) as Zwischengespeichert<T>;
    } catch {
      return null; // beschädigte Daten ignorieren
    }
  }
}
