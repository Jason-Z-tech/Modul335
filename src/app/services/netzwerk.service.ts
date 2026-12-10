import { computed, Injectable, signal } from '@angular/core';
import { ConnectionType, Network } from '@capacitor/network';

/**
 * Überwacht die Internetverbindung mit dem Capacitor-Plugin Network.
 *
 * Die Seiten lesen "online" als Signal: Ändert sich die Verbindung, aktualisieren sich
 * Offline-Hinweis und gesperrte Buttons automatisch.
 */
@Injectable({
  providedIn: 'root',
})
export class NetzwerkService {
  readonly online = signal(true);
  readonly verbindungsart = signal<ConnectionType>('unknown');

  /** Verbindungsart als Text für die Anzeige */
  readonly verbindungsText = computed(() => {
    if (!this.online()) return 'Offline';
    switch (this.verbindungsart()) {
      case 'wifi':
        return 'Online (WLAN)';
      case 'cellular':
        return 'Online (Mobilfunk)';
      default:
        return 'Online';
    }
  });

  private gestartet = false;

  /** Beim Start der App einmal aufrufen: aktuellen Stand lesen und auf Änderungen hören */
  async starten(): Promise<void> {
    if (this.gestartet) return;
    this.gestartet = true;

    const status = await Network.getStatus();
    this.online.set(status.connected);
    this.verbindungsart.set(status.connectionType);

    await Network.addListener('networkStatusChange', (neuerStatus) => {
      this.online.set(neuerStatus.connected);
      this.verbindungsart.set(neuerStatus.connectionType);
    });
  }
}
