// Datentyp für die Supabase-Tabelle "wunschliste" (siehe supabase/schema.sql)

export type Prioritaet = 1 | 2 | 3;

export const PRIORITAET_LABEL: Record<Prioritaet, string> = {
  1: 'Hoch',
  2: 'Mittel',
  3: 'Tief',
};

export interface Wunsch {
  id?: string;
  user_id?: string;
  karten_id: string;
  kartenname: string;
  set_name: string | null;
  bild_url: string | null;
  prioritaet: Prioritaet;
  notiz: string | null;
  erstellt_am?: string;
}
