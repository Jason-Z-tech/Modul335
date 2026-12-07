import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

import { environment } from '../../environments/environment';

/**
 * Stellt den Supabase-Client für die ganze App bereit und sorgt für eine Anmeldung.
 *
 * Die App hat keinen Login. Beim ersten Zugriff meldet sie sich anonym an; Supabase
 * vergibt dabei eine Benutzer-ID (auth.uid()), über die die RLS-Policies jede Sammlung
 * dem richtigen Gerät zuordnen. Die Sitzung bleibt im lokalen Speicher erhalten.
 */
@Injectable({
  providedIn: 'root',
})
export class SupabaseService {
  readonly client: SupabaseClient = createClient(environment.supabaseUrl, environment.supabaseKey);

  private laufendeAnmeldung: Promise<string> | null = null;

  /** Liefert die Benutzer-ID und meldet sich bei Bedarf zuerst anonym an. */
  async benutzerId(): Promise<string> {
    // Mehrere gleichzeitige Aufrufe teilen sich dieselbe Anmeldung
    this.laufendeAnmeldung ??= this.anmelden();
    try {
      return await this.laufendeAnmeldung;
    } catch (fehler) {
      this.laufendeAnmeldung = null; // beim nächsten Aufruf erneut versuchen
      throw fehler;
    }
  }

  private async anmelden(): Promise<string> {
    const { data } = await this.client.auth.getSession();
    if (data.session) {
      return data.session.user.id;
    }

    const { data: anmeldung, error } = await this.client.auth.signInAnonymously();
    if (error || !anmeldung.user) {
      throw error ?? new Error('Anmeldung bei Supabase fehlgeschlagen.');
    }
    return anmeldung.user.id;
  }
}
