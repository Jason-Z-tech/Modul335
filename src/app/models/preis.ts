/** Cardmarket-Preis einer Karte in einer Variante (Werte in EUR) */
export interface KartenPreis {
  trend: number | null; // Trendpreis von Cardmarket
  durchschnitt30: number | null; // Durchschnitt der letzten 30 Tage
  tiefstpreis: number | null; // günstigstes aktuelles Angebot
  aktualisiert: string | null; // ISO-Datum der letzten Aktualisierung bei Cardmarket
  hinweis: string | null; // z.B. wenn für Reverse Holo der Normalpreis gilt
}
