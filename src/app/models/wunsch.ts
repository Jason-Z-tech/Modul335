// Datentyp für die Supabase-Tabelle "wunschliste" (siehe supabase/schema.sql)

export interface Wunsch {
  id?: string;
  user_id?: string;
  karten_id: string;
  kartenname: string;
  set_name: string | null;
  bild_url: string | null;
  notiz: string | null;
  erstellt_am?: string;
}
