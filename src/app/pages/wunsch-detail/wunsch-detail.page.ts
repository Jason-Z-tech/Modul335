import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
  NavController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { checkmarkCircleOutline, trashOutline } from 'ionicons/icons';

import {
  HinzufuegenErgebnis,
  KarteHinzufuegenComponent,
} from '../../components/karte-hinzufuegen/karte-hinzufuegen.component';
import { KartenbildComponent } from '../../components/kartenbild/kartenbild.component';
import { KartenpreisComponent } from '../../components/kartenpreis/kartenpreis.component';
import { OfflineHinweisComponent } from '../../components/offline-hinweis/offline-hinweis.component';
import { KarteDetail } from '../../models/karte';
import { Variante } from '../../models/sammlung-eintrag';
import { Wunsch } from '../../models/wunsch';
import { NetzwerkService } from '../../services/netzwerk.service';
import { PreisService } from '../../services/preis.service';
import { TcgdexService } from '../../services/tcgdex.service';
import { WunschlisteService } from '../../services/wunschliste.service';
import { fehlermeldung } from '../../utils/fehlermeldung';

/**
 * Detailansicht einer gesuchten Karte: Bild, Kartendaten und Cardmarket-Preise.
 * "Gefunden" legt die Karte in die Sammlung und entfernt sie danach von der Wunschliste.
 */
@Component({
  selector: 'app-wunsch-detail',
  templateUrl: './wunsch-detail.page.html',
  styleUrls: ['./wunsch-detail.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonSpinner,
    IonSegment,
    IonSegmentButton,
    IonLabel,
    IonButton,
    IonIcon,
    DatePipe,
    KartenbildComponent,
    KartenpreisComponent,
    OfflineHinweisComponent,
  ],
})
export class WunschDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly navController = inject(NavController);
  private readonly modalController = inject(ModalController);
  private readonly alertController = inject(AlertController);
  private readonly toastController = inject(ToastController);
  private readonly wunschlisteService = inject(WunschlisteService);
  private readonly tcgdex = inject(TcgdexService);
  private readonly preisService = inject(PreisService);
  readonly netzwerk = inject(NetzwerkService);

  readonly wunsch = signal<Wunsch | null>(null);
  /** Vollständige Kartendaten von TCGdex (offline nicht verfügbar) */
  readonly karte = signal<KarteDetail | null>(null);
  readonly laedt = signal(true);
  readonly fehler = signal('');
  readonly variante = signal<Variante>('Normal');

  /** Varianten, die es von dieser Karte gibt (für die Preisauswahl) */
  readonly varianten = computed<Variante[]>(() => {
    const v = this.karte()?.variants;
    const liste: Variante[] = [];
    if (v?.normal) liste.push('Normal');
    if (v?.holo) liste.push('Holo');
    if (v?.reverse) liste.push('Reverse Holo');
    return liste.length > 0 ? liste : ['Normal'];
  });

  readonly preis = computed(() => {
    const w = this.wunsch();
    return w ? this.preisService.preisVon(w.karten_id, this.variante()) : null;
  });

  /** "025/185" – nur bekannt, wenn die Kartendaten geladen sind */
  readonly sammlerNummer = computed(() => {
    const k = this.karte();
    return k ? `${k.localId}/${k.set.cardCount.official}` : '';
  });

  constructor() {
    addIcons({ checkmarkCircleOutline, trashOutline });
  }

  async ngOnInit(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    try {
      // Wunsch aus der Wunschliste (online vom Server, sonst aus dem lokalen Speicher)
      let liste: Wunsch[];
      try {
        liste = await this.wunschlisteService.alleLaden();
      } catch {
        liste = (await this.wunschlisteService.ausZwischenspeicherLaden())?.daten ?? [];
      }
      const wunsch = liste.find((w) => w.id === id);
      if (!wunsch) {
        this.fehler.set('Diese Karte steht nicht mehr auf deiner Wunschliste.');
        return;
      }
      this.wunsch.set(wunsch);

      // Kartendaten und Preise von TCGdex; offline bleibt es bei den gespeicherten Angaben
      try {
        this.karte.set(await this.tcgdex.karteLaden(wunsch.karten_id));
        this.variante.set(this.varianten()[0]);
      } catch {
        // kein Problem: Name, Set und Bild stehen auch im Wunsch
      }
      for (const v of this.varianten()) {
        this.preisService.preisLaden(wunsch.karten_id, v); // im Hintergrund
      }
    } catch (fehler) {
      this.fehler.set(fehlermeldung(fehler));
    } finally {
      this.laedt.set(false);
    }
  }

  onVariante(event: Event): void {
    this.variante.set((event as CustomEvent).detail.value as Variante);
  }

  /** Karte gefunden: Formular für die Sammlung öffnen, danach von der Wunschliste entfernen */
  async gefunden(): Promise<void> {
    const wunsch = this.wunsch();
    if (!wunsch?.id || !(await this.onlinePruefen())) return;

    const modal = await this.modalController.create({
      component: KarteHinzufuegenComponent,
      componentProps: { kartenId: wunsch.karten_id, ausWunschliste: true },
    });
    await modal.present();
    const { role } = await modal.onDidDismiss();
    if ((role as HinzufuegenErgebnis) !== 'sammlung') return;

    try {
      await this.wunschlisteService.entfernen(wunsch.id);
      await this.meldungZeigen(
        `${wunsch.kartenname} ist jetzt in deiner Sammlung und wurde von der Wunschliste entfernt.`,
        'success',
      );
      this.navController.navigateBack('/tabs/wunschliste');
    } catch (fehler) {
      await this.meldungZeigen(
        `In der Sammlung gespeichert, aber nicht von der Wunschliste entfernt: ${fehlermeldung(fehler)}`,
        'danger',
      );
    }
  }

  // DELETE mit Bestätigung
  async entfernen(): Promise<void> {
    const wunsch = this.wunsch();
    if (!wunsch?.id || !(await this.onlinePruefen())) return;

    const alert = await this.alertController.create({
      header: 'Von Wunschliste entfernen?',
      message: `${wunsch.kartenname} wird von der Wunschliste entfernt.`,
      buttons: [
        { text: 'Abbrechen', role: 'cancel' },
        { text: 'Entfernen', role: 'destructive' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    if (role !== 'destructive') return;

    try {
      await this.wunschlisteService.entfernen(wunsch.id);
      await this.meldungZeigen(`${wunsch.kartenname} wurde entfernt.`, 'success');
      this.navController.navigateBack('/tabs/wunschliste');
    } catch (fehler) {
      await this.meldungZeigen(fehlermeldung(fehler), 'danger');
    }
  }

  private async onlinePruefen(): Promise<boolean> {
    if (this.netzwerk.online()) return true;
    await this.meldungZeigen('Ohne Internetverbindung kann nichts geändert werden.', 'danger');
    return false;
  }

  private async meldungZeigen(text: string, farbe: 'success' | 'danger'): Promise<void> {
    const toast = await this.toastController.create({ message: text, color: farbe, duration: 3000, position: 'bottom' });
    await toast.present();
  }
}
