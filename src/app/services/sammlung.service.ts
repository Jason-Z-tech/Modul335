import { inject, Injectable } from '@angular/core';

import { SammlungEintrag, SetFortschritt } from '../models/sammlung-eintrag';
import { SupabaseService } from './supabase.service';
import { Zwischengespeichert, ZwischenspeicherService } from './zwischenspeicher.service';

const TABELLE = 'sammlung_eintrag';
const FOTO_BUCKET = 'kartenfotos';
const ZWISCHENSPEICHER_SCHLUESSEL = 'sammlung';

/**
 * CRUD-Aktionen für die eigene Kartensammlung in Supabase, inklusive Kartenfotos.
 * Welche Zeilen sichtbar sind, regeln die RLS-Policies über die Benutzer-ID.
 */
@Injectable({
  providedIn: 'root',
})
export class SammlungService {
  private readonly supabase = inject(SupabaseService);
  private readonly zwischenspeicher = inject(ZwischenspeicherService);

  // READ: ganze Sammlung, neueste zuerst
  async alleLaden(): Promise<SammlungEintrag[]> {
    await this.supabase.benutzerId();
    const { data, error } = await this.supabase.client
      .from(TABELLE)
      .select('*')
      .order('erstellt_am', { ascending: false });
    if (error) throw error;

    // Kopie für den Offline-Betrieb lokal ablegen
    await this.zwischenspeicher.speichern(ZWISCHENSPEICHER_SCHLUESSEL, data);
    return data as SammlungEintrag[];
  }

  /** Zuletzt geladene Sammlung aus dem lokalen Speicher (für den Offline-Betrieb) */
  ausZwischenspeicherLaden(): Promise<Zwischengespeichert<SammlungEintrag[]> | null> {
    return this.zwischenspeicher.laden<SammlungEintrag[]>(ZWISCHENSPEICHER_SCHLUESSEL);
  }

  // READ: ein Eintrag für die Detailansicht
  async eintragLaden(id: string): Promise<SammlungEintrag> {
    await this.supabase.benutzerId();
    const { data, error } = await this.supabase.client.from(TABELLE).select('*').eq('id', id).single();
    if (error) throw error;
    return data as SammlungEintrag;
  }

  /**
   * CREATE: nimmt eine Karte in die Sammlung auf.
   * Gibt es dieselbe Karte in derselben Variante schon, wird nur die Anzahl erhöht.
   */
  async karteHinzufuegen(eintrag: SammlungEintrag): Promise<SammlungEintrag> {
    await this.supabase.benutzerId();

    const { data: vorhanden, error: suchFehler } = await this.supabase.client
      .from(TABELLE)
      .select('*')
      .eq('karten_id', eintrag.karten_id)
      .eq('variante', eintrag.variante)
      .maybeSingle();
    if (suchFehler) throw suchFehler;

    if (vorhanden) {
      return this.eintragAktualisieren(vorhanden.id, { anzahl: vorhanden.anzahl + eintrag.anzahl });
    }

    const { data, error } = await this.supabase.client.from(TABELLE).insert(eintrag).select().single();
    if (error) throw error;
    return data as SammlungEintrag;
  }

  // UPDATE: z.B. Anzahl, Zustand, Notiz oder "zum Tausch"
  async eintragAktualisieren(id: string, aenderungen: Partial<SammlungEintrag>): Promise<SammlungEintrag> {
    await this.supabase.benutzerId();
    const { data, error } = await this.supabase.client
      .from(TABELLE)
      .update(aenderungen)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data as SammlungEintrag;
  }

  // DELETE: entfernt den Eintrag und ein allfälliges eigenes Foto
  async eintragLoeschen(eintrag: SammlungEintrag): Promise<void> {
    await this.supabase.benutzerId();
    const { error } = await this.supabase.client.from(TABELLE).delete().eq('id', eintrag.id);
    if (error) throw error;

    if (eintrag.foto_pfad) {
      await this.supabase.client.storage.from(FOTO_BUCKET).remove([eintrag.foto_pfad]);
    }
  }

  /** Fasst die Sammlung pro Set zusammen, für die Übersicht mit Fortschritt. */
  fortschrittProSet(eintraege: SammlungEintrag[]): SetFortschritt[] {
    const proSet = new Map<string, { name: string; karten: Set<string> }>();
    for (const e of eintraege) {
      const set = proSet.get(e.set_id) ?? { name: e.set_name, karten: new Set<string>() };
      set.karten.add(e.karten_id); // Varianten derselben Karte zählen einmal
      proSet.set(e.set_id, set);
    }
    return [...proSet.entries()]
      .map(([setId, set]) => ({ setId, setName: set.name, verschiedeneKarten: set.karten.size }))
      .sort((a, b) => a.setName.localeCompare(b.setName, 'de'));
  }

  /** Lädt ein eigenes Foto hoch und speichert den Pfad beim Eintrag. */
  async fotoHochladen(eintragId: string, foto: Blob): Promise<SammlungEintrag> {
    const benutzerId = await this.supabase.benutzerId();
    // Der erste Ordner muss die Benutzer-ID sein, so verlangt es die Storage-Policy
    const pfad = `${benutzerId}/${eintragId}.jpg`;

    const { error } = await this.supabase.client.storage
      .from(FOTO_BUCKET)
      .upload(pfad, foto, { contentType: 'image/jpeg', upsert: true });
    if (error) throw error;

    return this.eintragAktualisieren(eintragId, { foto_pfad: pfad });
  }

  /** Entfernt das eigene Foto aus dem Speicher und beim Eintrag */
  async fotoEntfernen(eintrag: SammlungEintrag): Promise<SammlungEintrag> {
    await this.supabase.benutzerId();
    if (eintrag.foto_pfad) {
      const { error } = await this.supabase.client.storage.from(FOTO_BUCKET).remove([eintrag.foto_pfad]);
      if (error) throw error;
    }
    return this.eintragAktualisieren(eintrag.id!, { foto_pfad: null });
  }

  /** Der Bucket ist privat, darum gibt es nur eine zeitlich begrenzte Adresse (1 Stunde). */
  async fotoUrl(pfad: string): Promise<string | null> {
    const { data, error } = await this.supabase.client.storage.from(FOTO_BUCKET).createSignedUrl(pfad, 3600);
    return error ? null : data.signedUrl;
  }
}
