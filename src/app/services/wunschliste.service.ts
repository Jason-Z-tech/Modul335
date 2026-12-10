import { inject, Injectable } from '@angular/core';

import { Wunsch } from '../models/wunsch';
import { SupabaseService } from './supabase.service';
import { Zwischengespeichert, ZwischenspeicherService } from './zwischenspeicher.service';

const TABELLE = 'wunschliste';
const ZWISCHENSPEICHER_SCHLUESSEL = 'wunschliste';

/** CRUD-Aktionen für die Wunschliste in Supabase. */
@Injectable({
  providedIn: 'root',
})
export class WunschlisteService {
  private readonly supabase = inject(SupabaseService);
  private readonly zwischenspeicher = inject(ZwischenspeicherService);

  // READ: sortiert nach Priorität (1 = hoch zuerst), dann neueste zuerst
  async alleLaden(): Promise<Wunsch[]> {
    await this.supabase.benutzerId();
    const { data, error } = await this.supabase.client
      .from(TABELLE)
      .select('*')
      .order('prioritaet', { ascending: true })
      .order('erstellt_am', { ascending: false });
    if (error) throw error;

    // Kopie für den Offline-Betrieb lokal ablegen
    await this.zwischenspeicher.speichern(ZWISCHENSPEICHER_SCHLUESSEL, data);
    return data as Wunsch[];
  }

  /** Zuletzt geladene Wunschliste aus dem lokalen Speicher (für den Offline-Betrieb) */
  ausZwischenspeicherLaden(): Promise<Zwischengespeichert<Wunsch[]> | null> {
    return this.zwischenspeicher.laden<Wunsch[]>(ZWISCHENSPEICHER_SCHLUESSEL);
  }

  // CREATE
  async hinzufuegen(wunsch: Wunsch): Promise<Wunsch> {
    await this.supabase.benutzerId();
    const { data, error } = await this.supabase.client.from(TABELLE).insert(wunsch).select().single();
    if (error) {
      // 23505 = die Karte steht schon auf der Wunschliste (unique-Constraint)
      if (error.code === '23505') throw new Error('Diese Karte steht schon auf deiner Wunschliste.');
      throw error;
    }
    return data as Wunsch;
  }

  // UPDATE: z.B. Priorität oder Notiz
  async aktualisieren(id: string, aenderungen: Partial<Wunsch>): Promise<Wunsch> {
    await this.supabase.benutzerId();
    const { data, error } = await this.supabase.client
      .from(TABELLE)
      .update(aenderungen)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data as Wunsch;
  }

  // DELETE
  async entfernen(id: string): Promise<void> {
    await this.supabase.benutzerId();
    const { error } = await this.supabase.client.from(TABELLE).delete().eq('id', id);
    if (error) throw error;
  }
}
