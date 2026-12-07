import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  ActionSheetController,
  AlertController,
  IonBadge,
  IonButton,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonList,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { add, heartOutline, trashOutline } from 'ionicons/icons';

import { kartenBildUrl } from '../../models/karte';
import { Prioritaet, PRIORITAET_LABEL, Wunsch } from '../../models/wunsch';
import { WunschlisteService } from '../../services/wunschliste.service';
import { fehlermeldung } from '../../utils/fehlermeldung';

/** Farbe pro Priorität, damit Wichtiges sofort auffällt */
const PRIORITAET_FARBE: Record<Prioritaet, string> = {
  1: 'danger',
  2: 'warning',
  3: 'medium',
};

@Component({
  selector: 'app-wunschliste',
  templateUrl: './wunschliste.page.html',
  styleUrls: ['./wunschliste.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonRefresher,
    IonRefresherContent,
    IonList,
    IonItemSliding,
    IonItem,
    IonItemOptions,
    IonItemOption,
    IonLabel,
    IonBadge,
    IonIcon,
    IonButton,
    IonFab,
    IonFabButton,
    IonSpinner,
  ],
})
export class WunschlistePage {
  private readonly wunschlisteService = inject(WunschlisteService);
  private readonly actionSheetController = inject(ActionSheetController);
  private readonly alertController = inject(AlertController);
  private readonly toastController = inject(ToastController);
  private readonly router = inject(Router);

  readonly bildUrl = kartenBildUrl;
  readonly prioritaetLabel = PRIORITAET_LABEL;
  readonly prioritaetFarbe = PRIORITAET_FARBE;

  readonly wuensche = signal<Wunsch[]>([]);
  readonly laedt = signal(false);
  readonly fehler = signal('');

  readonly anzahlHoch = computed(() => this.wuensche().filter((w) => w.prioritaet === 1).length);

  constructor() {
    addIcons({ add, heartOutline, trashOutline });
  }

  ionViewWillEnter(): void {
    this.laden();
  }

  async laden(): Promise<void> {
    this.laedt.set(true);
    try {
      this.wuensche.set(await this.wunschlisteService.alleLaden());
      this.fehler.set('');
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

  zumErfassen(): void {
    this.router.navigateByUrl('/tabs/erfassen');
  }

  /** Tippen auf einen Wunsch: Priorität ändern oder entfernen */
  async optionenZeigen(wunsch: Wunsch): Promise<void> {
    const prioritaeten: Prioritaet[] = [1, 2, 3];
    const sheet = await this.actionSheetController.create({
      header: wunsch.kartenname,
      subHeader: `Priorität: ${PRIORITAET_LABEL[wunsch.prioritaet]}`,
      buttons: [
        ...prioritaeten
          .filter((p) => p !== wunsch.prioritaet)
          .map((p) => ({
            text: `Priorität ${PRIORITAET_LABEL[p]}`,
            handler: () => {
              this.prioritaetAendern(wunsch, p);
            },
          })),
        {
          text: 'Von Wunschliste entfernen',
          role: 'destructive',
          handler: () => {
            this.entfernen(wunsch);
          },
        },
        { text: 'Abbrechen', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  // UPDATE
  async prioritaetAendern(wunsch: Wunsch, prioritaet: Prioritaet): Promise<void> {
    if (!wunsch.id) return;
    try {
      await this.wunschlisteService.aktualisieren(wunsch.id, { prioritaet });
      await this.laden(); // neu laden, damit die Sortierung stimmt
      await this.meldungZeigen(`Priorität auf ${PRIORITAET_LABEL[prioritaet]} gesetzt.`, 'success');
    } catch (fehler) {
      await this.meldungZeigen(fehlermeldung(fehler), 'danger');
    }
  }

  // DELETE mit Bestätigung
  async entfernen(wunsch: Wunsch, sliding?: IonItemSliding): Promise<void> {
    await sliding?.close();
    if (!wunsch.id) return;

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
      this.wuensche.update((liste) => liste.filter((w) => w.id !== wunsch.id));
      await this.meldungZeigen(`${wunsch.kartenname} wurde entfernt.`, 'success');
    } catch (fehler) {
      await this.meldungZeigen(fehlermeldung(fehler), 'danger');
    }
  }

  private async meldungZeigen(text: string, farbe: 'success' | 'danger'): Promise<void> {
    const toast = await this.toastController.create({ message: text, color: farbe, duration: 2500, position: 'bottom' });
    await toast.present();
  }
}
