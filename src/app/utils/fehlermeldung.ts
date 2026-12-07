/**
 * Wandelt einen Fehler in einen verständlichen Text für die Benutzeroberfläche um.
 * Supabase liefert Fehler als Objekte mit "message" und "code", nicht immer als Error.
 */
export function fehlermeldung(fehler: unknown): string {
  if (typeof fehler === 'object' && fehler !== null) {
    const { code, message } = fehler as { code?: string; message?: string };

    // Postgres-Fehlercodes: 23505 = Eintrag existiert schon, 23514 = Check-Constraint verletzt
    if (code === '23505') return 'Diese Karte ist bereits vorhanden.';
    if (code === '23514') return 'Ein Wert ist ungültig. Bitte die Eingaben prüfen.';

    if (message?.includes('Failed to fetch')) {
      return 'Keine Verbindung zum Server. Bitte die Internetverbindung prüfen.';
    }
    if (message) return message;
  }
  return 'Unbekannter Fehler. Bitte später erneut versuchen.';
}
