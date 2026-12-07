import { Component, inject } from '@angular/core';
import {
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { contrastOutline, moonOutline, sunnyOutline } from 'ionicons/icons';

import { DarstellungService, Farbschema } from '../../services/darstellung.service';

@Component({
  selector: 'app-einstellungen',
  templateUrl: './einstellungen.page.html',
  styleUrls: ['./einstellungen.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonList,
    IonListHeader,
    IonItem,
    IonLabel,
    IonNote,
    IonSegment,
    IonSegmentButton,
    IonIcon,
  ],
})
export class EinstellungenPage {
  readonly darstellung = inject(DarstellungService);

  readonly appVersion = '1.0.0';

  constructor() {
    addIcons({ contrastOutline, sunnyOutline, moonOutline });
  }

  onFarbschema(event: Event): void {
    this.darstellung.farbschemaSetzen((event as CustomEvent).detail.value as Farbschema);
  }
}
