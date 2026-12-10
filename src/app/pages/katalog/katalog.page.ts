import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonRefresher,
  IonRefresherContent,
  IonSearchbar,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular';

import { OfflineHinweisComponent } from '../../components/offline-hinweis/offline-hinweis.component';
import { SetKurz, setLogoUrl } from '../../models/karte';
import { SammlungService } from '../../services/sammlung.service';
import { TcgdexService } from '../../services/tcgdex.service';
import { fehlermeldung } from '../../utils/fehlermeldung';

/** Liste aller deutschen Sets, mit eigenem Fortschritt */
@Component({
  selector: 'app-katalog',
  templateUrl: './katalog.page.html',
  styleUrls: ['./katalog.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonSearchbar,
    IonList,
    IonItem,
    IonLabel,
    IonNote,
    IonRefresher,
    IonRefresherContent,
    IonSpinner,
    OfflineHinweisComponent,
  ],
})
export class KatalogPage {
  private readonly tcgdex = inject(TcgdexService);
  private readonly sammlungService = inject(SammlungService);
  private readonly router = inject(Router);

  readonly logoUrl = setLogoUrl;

  readonly sets = signal<SetKurz[]>([]);
  readonly laedt = signal(false);
  readonly fehler = signal('');
  readonly suchbegriff = signal('');

  /** Pro Set: wie viele verschiedene Karten man besitzt */
  readonly besitzProSet = signal<Record<string, number>>({});

  readonly gefilterteSets = computed(() => {
    const begriff = this.suchbegriff().trim().toLowerCase();
    if (!begriff) return this.sets();
    return this.sets().filter((s) => s.name.toLowerCase().includes(begriff) || s.id.toLowerCase().includes(begriff));
  });

  constructor() {
    // Set-Liste einmal beim Öffnen laden
    this.laden();
  }

  ionViewWillEnter(): void {
    this.besitzLaden();
  }

  async laden(): Promise<void> {
    this.laedt.set(true);
    try {
      this.sets.set(await this.tcgdex.setsLaden());
      this.fehler.set('');
    } catch (fehler) {
      this.fehler.set(fehlermeldung(fehler));
    } finally {
      this.laedt.set(false);
    }
  }

  async neuLaden(event: Event): Promise<void> {
    await Promise.all([this.laden(), this.besitzLaden()]);
    await (event.target as HTMLIonRefresherElement).complete();
  }

  onSuche(event: Event): void {
    this.suchbegriff.set((event.target as HTMLIonSearchbarElement).value ?? '');
  }

  setOeffnen(set: SetKurz): void {
    this.router.navigateByUrl(`/tabs/katalog/set/${set.id}`);
  }

  /** Eigene Sammlung zusammenfassen, damit jedes Set "12/189" anzeigen kann */
  private async besitzLaden(): Promise<void> {
    try {
      const eintraege = await this.sammlungService.alleLaden();
      const fortschritt = this.sammlungService.fortschrittProSet(eintraege);
      this.besitzProSet.set(Object.fromEntries(fortschritt.map((f) => [f.setId, f.verschiedeneKarten])));
    } catch {
      // ohne Sammlung zeigt der Katalog nur die Kartenzahl
    }
  }
}
