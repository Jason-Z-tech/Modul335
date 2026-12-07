import { inject, Injectable } from '@angular/core';

import { Wunsch } from '../models/wunsch';
import { SupabaseService } from './supabase.service';

const TABELLE = 'wunschliste';

/** CRUD-Aktionen für die Wunschliste in Supabase. */
@Injectable({
  providedIn: 'root',
})
export class WunschlisteService {
  private readonly supabase = inject(SupabaseService);

  // READ: sortiert nach Priorität (1 = hoch zuerst), dann neueste zuerst
  async alleLaden(): Promise<Wunsch[]> {
    await this.supabase.benutzerId();
    const { data, error } = await this.supabase.client
      .from(TABELLE)
      .select('*')
      .order('prioritaet', { ascending: true })
      .order('erstellt_am', { ascending: false });
    if (error) throw error;
    return data as Wunsch[];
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
