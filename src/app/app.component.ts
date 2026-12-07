import { Component, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular';

import { DarstellungService } from './services/darstellung.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent {
  private readonly darstellungService = inject(DarstellungService);

  constructor() {
    // Gespeichertes Farbschema gleich beim Start anwenden
    this.darstellungService.initialisieren();
  }
}
