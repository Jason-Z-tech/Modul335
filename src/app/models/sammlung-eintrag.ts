// Datentyp für die Supabase-Tabelle "sammlung_eintrag" (siehe supabase/schema.sql)

export type Variante = 'Normal' | 'Holo' | 'Reverse Holo';
export type Zustand = 'Mint' | 'Near Mint' | 'Excellent' | 'Played';

export const VARIANTEN: Variante[] = ['Normal', 'Holo', 'Reverse Holo'];
export const ZUSTAENDE: Zustand[] = ['Mint', 'Near Mint', 'Excellent', 'Played'];

export interface SammlungEintrag {
  id?: string; // von Supabase vergeben
  user_id?: string; // setzt Supabase automatisch über auth.uid()
  karten_id: string;
  kartenname: string;
  set_id: string;
  set_name: string;
  nummer: string | null; // z.B. "025/185"
  seltenheit: string | null;
  bild_url: string | null; // TCGdex-Basis-URL ohne Endung
  variante: Variante;
  zustand: Zustand;
  anzahl: number;
  zum_tausch: boolean;
  foto_pfad: string | null; // Pfad im Storage-Bucket "kartenfotos"
  notiz: string | null;
  erstellt_am?: string;
}

/** Fortschritt eines Sets für die Sammlungsübersicht, z.B. 12 von 203 */
export interface SetFortschritt {
  setId: string;
  setName: string;
  verschiedeneKarten: number; // Anzahl unterschiedlicher Karten, die man besitzt
}
