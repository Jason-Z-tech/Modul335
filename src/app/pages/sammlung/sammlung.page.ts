import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonBadge,
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonProgressBar,
  IonRefresher,
  IonRefresherContent,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { albumsOutline, swapHorizontalOutline } from 'ionicons/icons';

import { kartenBildUrl } from '../../models/karte';
import { SammlungEintrag } from '../../models/sammlung-eintrag';
import { SammlungService } from '../../services/sammlung.service';
import { TcgdexService } from '../../services/tcgdex.service';
import { fehlermeldung } from '../../utils/fehlermeldung';

type Ansicht = 'sets' | 'karten';

@Component({
  selector: 'app-sammlung',
  templateUrl: './sammlung.page.html',
  styleUrls: ['./sammlung.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonSearchbar,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonList,
    IonItem,
    IonNote,
    IonBadge,
    IonIcon,
    IonButton,
    IonProgressBar,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
  ],
})
export class SammlungPage {
  private readonly sammlungService = inject(SammlungService);
  private readonly tcgdex = inject(TcgdexService);
  private readonly router = inject(Router);

  readonly bildUrl = kartenBildUrl;

  readonly eintraege = signal<SammlungEintrag[]>([]);
  readonly laedt = signal(false);
  readonly fehler = signal('');
  readonly suchbegriff = signal('');
  readonly ansicht = signal<Ansicht>('sets');

  /** Offizielle Kartenanzahl pro Set (von TCGdex), z.B. "swsh3" → 189 */
  readonly setGroessen = signal<Record<string, number>>({});

  readonly gesamtAnzahl = computed(() => this.eintraege().reduce((summe, e) => summe + e.anzahl, 0));

  /** Sets mit Fortschritt, gefiltert nach Set- oder Kartenname */
  readonly gefilterteSets = computed(() => {
    const begriff = this.suchbegriff().trim().toLowerCase();
    const sets = this.sammlungService.fortschrittProSet(this.eintraege());
    if (!begriff) return sets;
    return sets.filter(
      (s) =>
        s.setName.toLowerCase().includes(begriff) ||
        this.eintraege().some((e) => e.set_id === s.setId && e.kartenname.toLowerCase().includes(begriff)),
    );
  });

  /** Alle Einträge, gefiltert nach Karten- oder Setname */
  readonly gefilterteKarten = computed(() => {
    const begriff = this.suchbegriff().trim().toLowerCase();
    if (!begriff) return this.eintraege();
    return this.eintraege().filter(
      (e) => e.kartenname.toLowerCase().includes(begriff) || e.set_name.toLowerCase().includes(begriff),
    );
  });

  constructor() {
    addIcons({ albumsOutline, swapHorizontalOutline });
  }

  // Ionic ruft das bei jedem Öffnen des Tabs auf, also auch nach dem Erfassen einer Karte
  ionViewWillEnter(): void {
    this.laden();
  }

  async laden(): Promise<void> {
    this.laedt.set(true);
    try {
      const eintraege = await this.sammlungService.alleLaden();
      this.eintraege.set(eintraege);
      this.fehler.set('');
      this.setGroessenLaden(eintraege);
    } catch (fehler) {
      this.fehler.set(fehlermeldung(fehler));
    } finally {
      this.laedt.set(false);
    }
  }

  async neuLaden(event: Event): Promise<void> {
    await this.laden();
    await (event.target as HTMLIonRefresherElement).complete();
  }

  onSuche(event: Event): void {
    this.suchbegriff.set((event.target as HTMLIonSearchbarElement).value ?? '');
  }

  onAnsicht(event: Event): void {
    this.ansicht.set((event as CustomEvent).detail.value as Ansicht);
  }

  /** Anteil für den Fortschrittsbalken (0 bis 1); ohne bekannte Set-Grösse 0 */
  fortschritt(setId: string, besessen: number): number {
    const groesse = this.setGroessen()[setId];
    return groesse ? Math.min(1, besessen / groesse) : 0;
  }

  setOeffnen(setId: string): void {
    this.router.navigateByUrl(`/tabs/sammlung/set/${setId}`);
  }

  karteOeffnen(eintrag: SammlungEintrag): void {
    this.router.navigateByUrl(`/tabs/sammlung/karte/${eintrag.id}`);
  }

  zumErfassen(): void {
    this.router.navigateByUrl('/tabs/erfassen');
  }

  /** Lädt die Kartenanzahl der Sets im Hintergrund; die Liste erscheint schon vorher */
  private setGroessenLaden(eintraege: SammlungEintrag[]): void {
    const setIds = new Set(eintraege.map((e) => e.set_id));
    for (const setId of setIds) {
      if (this.setGroessen()[setId]) continue;
      this.tcgdex
        .setLaden(setId)
        .then((set) => this.setGroessen.update((groessen) => ({ ...groessen, [setId]: set.cardCount.official })))
        .catch(() => undefined); // ohne Set-Grösse zeigt die Liste nur die Anzahl
    }
  }
}
