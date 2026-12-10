import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonLabel,
  IonProgressBar,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';

import {
  HinzufuegenErgebnis,
  KarteHinzufuegenComponent,
} from '../../components/karte-hinzufuegen/karte-hinzufuegen.component';
import { KartenbildComponent } from '../../components/kartenbild/kartenbild.component';
import { OfflineHinweisComponent } from '../../components/offline-hinweis/offline-hinweis.component';
import { KarteKurz, SetDetail } from '../../models/karte';
import { SammlungEintrag } from '../../models/sammlung-eintrag';
import { SammlungService } from '../../services/sammlung.service';
import { TcgdexService } from '../../services/tcgdex.service';
import { fehlermeldung } from '../../utils/fehlermeldung';

type Filter = 'alle' | 'habe' | 'fehlt';

@Component({
  selector: 'app-set-ansicht',
  templateUrl: './set-ansicht.page.html',
  styleUrls: ['./set-ansicht.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonProgressBar,
    IonSpinner,
    OfflineHinweisComponent,
    KartenbildComponent,
  ],
})
export class SetAnsichtPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly tcgdex = inject(TcgdexService);
  private readonly sammlungService = inject(SammlungService);
  private readonly modalController = inject(ModalController);


  readonly setDaten = signal<SetDetail | null>(null);
  readonly eigeneEintraege = signal<SammlungEintrag[]>([]);
  readonly laedt = signal(true);
  readonly fehler = signal('');
  readonly filter = signal<Filter>('alle');

  /** Pro Karte: wie viele Exemplare man besitzt (alle Varianten zusammen) */
  readonly besitz = computed(() => {
    const anzahlProKarte = new Map<string, number>();
    for (const e of this.eigeneEintraege()) {
      anzahlProKarte.set(e.karten_id, (anzahlProKarte.get(e.karten_id) ?? 0) + e.anzahl);
    }
    return anzahlProKarte;
  });

  readonly anzahlBesessen = computed(() => this.besitz().size);

  readonly angezeigteKarten = computed(() => {
    const karten = this.setDaten()?.cards ?? [];
    switch (this.filter()) {
      case 'habe':
        return karten.filter((k) => this.besitz().has(k.id));
      case 'fehlt':
        return karten.filter((k) => !this.besitz().has(k.id));
      default:
        return karten;
    }
  });

  ngOnInit(): void {
    this.laden();
  }

  async laden(): Promise<void> {
    const setId = this.route.snapshot.paramMap.get('setId') ?? '';
    this.laedt.set(true);
    try {
      // Set-Daten und eigene Sammlung gleichzeitig laden
      const [set, sammlung] = await Promise.all([this.tcgdex.setLaden(setId), this.sammlungService.alleLaden()]);
      this.setDaten.set(set);
      this.eigeneEintraege.set(sammlung.filter((e) => e.set_id === setId));
      this.fehler.set('');
    } catch (fehler) {
      this.fehler.set(fehlermeldung(fehler));
    } finally {
      this.laedt.set(false);
    }
  }

  onFilter(event: Event): void {
    this.filter.set((event as CustomEvent).detail.value as Filter);
  }

  /** Eigene Karte → Detailansicht; fehlende Karte → Formular zum Hinzufügen (Sammlung oder Wunschliste) */
  async karteAntippen(karte: KarteKurz): Promise<void> {
    const eintrag = this.eigeneEintraege().find((e) => e.karten_id === karte.id);
    if (eintrag) {
      await this.router.navigateByUrl(`/tabs/sammlung/karte/${eintrag.id}`);
      return;
    }

    const modal = await this.modalController.create({
      component: KarteHinzufuegenComponent,
      componentProps: { kartenId: karte.id },
    });
    await modal.present();
    const { role } = await modal.onDidDismiss();
    if ((role as HinzufuegenErgebnis) === 'sammlung') {
      await this.laden(); // neue Karte im Raster als "vorhanden" anzeigen
    }
  }
}
