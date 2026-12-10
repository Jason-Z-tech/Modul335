import { Component, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular';

import { DarstellungService } from './services/darstellung.service';
import { NetzwerkService } from './services/netzwerk.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent {
  private readonly darstellungService = inject(DarstellungService);
  private readonly netzwerkService = inject(NetzwerkService);

  constructor() {
    // Gespeichertes Farbschema gleich beim Start anwenden
    this.darstellungService.initialisieren();
    // Internetverbindung überwachen (Offline-Hinweis, gesperrte Aktionen)
    this.netzwerkService.starten();
  }
}
