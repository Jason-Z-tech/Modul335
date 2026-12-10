const EURO = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });

/** Formatiert einen Betrag als Euro, z.B. 12.5 → "12,50 €"; ohne Wert "–" */
export function euro(betrag: number | null | undefined): string {
  return betrag === null || betrag === undefined ? '–' : EURO.format(betrag);
}
