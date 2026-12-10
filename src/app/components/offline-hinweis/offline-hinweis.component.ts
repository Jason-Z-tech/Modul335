import { Component, inject, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cloudOfflineOutline } from 'ionicons/icons';

import { NetzwerkService } from '../../services/netzwerk.service';

/**
 * Wiederverwendbarer Hinweis, der nur ohne Internetverbindung erscheint.
 * Verwendung: <app-offline-hinweis text="..."></app-offline-hinweis>
 */
@Component({
  selector: 'app-offline-hinweis',
  templateUrl: './offline-hinweis.component.html',
  styleUrls: ['./offline-hinweis.component.scss'],
  imports: [IonIcon],
})
export class OfflineHinweisComponent {
  readonly netzwerk = inject(NetzwerkService);

  /** Seitenspezifische Erklärung, was offline nicht geht */
  readonly text = input('Ohne Internetverbindung kannst du nichts ändern.');

  constructor() {
    addIcons({ cloudOfflineOutline });
  }
}
