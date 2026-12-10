import { Component, computed, input, signal } from '@angular/core';

import { BildQualitaet, kartenBildUrl } from '../../models/karte';

/**
 * Zeigt ein Kartenbild von TCGdex. Fehlt das Bild oder lädt es nicht,
 * erscheint ein Platzhalter mit dem Kartennamen statt eines kaputten Bildes.
 *
 * Verwendung: <app-kartenbild [bild]="karte.image" [name]="karte.name" qualitaet="high" />
 */
@Component({
  selector: 'app-kartenbild',
  templateUrl: './kartenbild.component.html',
  styleUrls: ['./kartenbild.component.scss'],
})
export class KartenbildComponent {
  /** TCGdex-Basis-URL des Bildes (ohne Qualität und Endung) */
  readonly bild = input<string | null | undefined>(null);
  readonly name = input('');
  readonly qualitaet = input<BildQualitaet>('low');

  readonly ladeFehler = signal(false);
  readonly url = computed(() => kartenBildUrl(this.bild(), this.qualitaet()));
}
