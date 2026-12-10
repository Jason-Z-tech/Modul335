import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';

import { KartenPreis } from '../../models/preis';
import { Variante } from '../../models/sammlung-eintrag';
import { euro } from '../../utils/format';

/**
 * Zeigt den Cardmarket-Preis einer Karte: Trend, Durchschnitt 30 Tage und Tiefstpreis.
 * Verwendung: <app-kartenpreis [preis]="preis()" [variante]="variante()" />
 */
@Component({
  selector: 'app-kartenpreis',
  templateUrl: './kartenpreis.component.html',
  styleUrls: ['./kartenpreis.component.scss'],
  imports: [DatePipe],
})
export class KartenpreisComponent {
  readonly preis = input<KartenPreis | null>(null);
  readonly variante = input<Variante | null>(null);

  readonly euro = euro;
}
