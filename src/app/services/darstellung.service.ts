import { Injectable, signal } from '@angular/core';
import { Preferences } from '@capacitor/preferences';

export type Farbschema = 'system' | 'hell' | 'dunkel';

const SPEICHER_SCHLUESSEL = 'farbschema';
const DUNKEL_KLASSE = 'ion-palette-dark';

/**
 * Manueller Dark Mode.
 *
 * Ionic schaltet seine dunkle Farbpalette ein, sobald <html> die Klasse "ion-palette-dark" hat
 * (dark.class.css in global.scss). Die Wahl wird mit dem Capacitor-Plugin Preferences lokal
 * auf dem Gerät gespeichert und bleibt so auch nach einem Neustart der App erhalten.
 */
@Injectable({
  providedIn: 'root',
})
export class DarstellungService {
  readonly farbschema = signal<Farbschema>('system');

  private readonly systemDunkel = window.matchMedia('(prefers-color-scheme: dark)');

  constructor() {
    // Folgt die App dem System, reagiert sie, wenn das Handy auf Dunkel umstellt
    this.systemDunkel.addEventListener('change', () => this.anwenden());
  }

  /** Beim Start der App: gespeicherte Wahl lesen und anwenden */
  async initialisieren(): Promise<void> {
    const { value } = await Preferences.get({ key: SPEICHER_SCHLUESSEL });
    if (value === 'system' || value === 'hell' || value === 'dunkel') {
      this.farbschema.set(value);
    }
    this.anwenden();
  }

  /** Vom Benutzer in den Einstellungen gewählt: anwenden und speichern */
  async farbschemaSetzen(schema: Farbschema): Promise<void> {
    this.farbschema.set(schema);
    this.anwenden();
    await Preferences.set({ key: SPEICHER_SCHLUESSEL, value: schema });
  }

  private anwenden(): void {
    const dunkel =
      this.farbschema() === 'dunkel' || (this.farbschema() === 'system' && this.systemDunkel.matches);
    document.documentElement.classList.toggle(DUNKEL_KLASSE, dunkel);
  }
}
