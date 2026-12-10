import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSearchbar,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { scanOutline, searchOutline } from 'ionicons/icons';

import {
  HinzufuegenErgebnis,
  KarteHinzufuegenComponent,
} from '../../components/karte-hinzufuegen/karte-hinzufuegen.component';
import { KartenbildComponent } from '../../components/kartenbild/kartenbild.component';
import { OfflineHinweisComponent } from '../../components/offline-hinweis/offline-hinweis.component';
import { KarteKurz } from '../../models/karte';
import { KameraService } from '../../services/kamera.service';
import { KartenScannerService, ScanErgebnis } from '../../services/karten-scanner.service';
import { NetzwerkService } from '../../services/netzwerk.service';
import { TcgdexService } from '../../services/tcgdex.service';
import { fehlermeldung } from '../../utils/fehlermeldung';

/**
 * Karte finden: per Scanner (Kamera + Texterkennung) oder per Suche nach Name/Nummer.
 * Ein Treffer öffnet das Formular "Karte hinzufügen" als Modal.
 */
@Component({
  selector: 'app-erfassen',
  templateUrl: './erfassen.page.html',
  styleUrls: ['./erfassen.page.scss'],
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
    IonSpinner,
    IonButton,
    IonIcon,
    OfflineHinweisComponent,
    KartenbildComponent,
  ],
})
export class ErfassenPage {
  private readonly tcgdex = inject(TcgdexService);
  private readonly kameraService = inject(KameraService);
  private readonly scanner = inject(KartenScannerService);
  private readonly modalController = inject(ModalController);
  private readonly toastController = inject(ToastController);
  private readonly router = inject(Router);
  readonly netzwerk = inject(NetzwerkService);

  // Suche
  readonly suchbegriff = signal('');
  readonly treffer = signal<KarteKurz[]>([]);
  readonly suchtGerade = signal(false);
  readonly suchFehler = signal('');
  private suchNummer = 0; // verhindert, dass eine ältere, langsamere Antwort eine neuere überschreibt

  // Scanner
  readonly scanntGerade = signal(false);
  readonly scanStatus = signal('');
  readonly scanErgebnis = signal<ScanErgebnis | null>(null);

  /** Kurze Zusammenfassung, was der Scanner gelesen hat */
  readonly scanBeschreibung = computed(() => {
    const scan = this.scanErgebnis();
    if (!scan) return '';
    const teile: string[] = [];
    if (scan.nummer !== null) teile.push(`Nr. ${scan.nummer}${scan.setGroesse ? '/' + scan.setGroesse : ''}`);
    if (scan.namensWoerter.length > 0) teile.push(scan.namensWoerter.slice(0, 3).join(' '));
    return teile.length > 0 ? `Erkannt: ${teile.join(' · ')}` : 'Auf dem Foto wurde kein lesbarer Text gefunden.';
  });

  constructor() {
    addIcons({ searchOutline, scanOutline });
  }

  async onSuche(event: Event): Promise<void> {
    const begriff = (event.target as HTMLIonSearchbarElement).value ?? '';
    this.suchbegriff.set(begriff);
    this.suchFehler.set('');
    this.scanErgebnis.set(null);

    if (begriff.trim().length < 2) {
      this.treffer.set([]);
      return;
    }

    const nummer = ++this.suchNummer;
    this.suchtGerade.set(true);
    try {
      const ergebnis = await this.tcgdex.kartenSuchen(begriff);
      if (nummer === this.suchNummer) this.treffer.set(ergebnis);
    } catch (fehler) {
      if (nummer === this.suchNummer) this.suchFehler.set(fehlermeldung(fehler));
    } finally {
      if (nummer === this.suchNummer) this.suchtGerade.set(false);
    }
  }

  /** Foto aufnehmen, Text erkennen lassen und passende Karten als Vorschläge anzeigen */
  async karteScannen(): Promise<void> {
    if (!this.netzwerk.online()) {
      await this.meldungZeigen('Der Scanner braucht eine Internetverbindung.');
      return;
    }

    let foto: Blob | null;
    try {
      foto = await this.kameraService.fotoAufnehmen();
    } catch (fehler) {
      await this.meldungZeigen(fehlermeldung(fehler));
      return;
    }
    if (!foto) return; // abgebrochen

    this.scanntGerade.set(true);
    this.scanErgebnis.set(null);
    this.suchFehler.set('');
    this.suchbegriff.set('');
    this.treffer.set([]);
    try {
      const ergebnis = await this.scanner.scannen(foto, (text) => this.scanStatus.set(text));
      this.scanErgebnis.set(ergebnis);
      this.treffer.set(ergebnis.kandidaten);
    } catch (fehler) {
      this.suchFehler.set('Die Karte konnte nicht gescannt werden. ' + fehlermeldung(fehler));
    } finally {
      this.scanntGerade.set(false);
    }
  }

  /** Öffnet das Formular; nach dem Speichern in die Sammlung geht es dorthin */
  async karteWaehlen(karte: KarteKurz): Promise<void> {
    const modal = await this.modalController.create({
      component: KarteHinzufuegenComponent,
      componentProps: { kartenId: karte.id },
    });
    await modal.present();
    const { role } = await modal.onDidDismiss();
    if ((role as HinzufuegenErgebnis) === 'sammlung') {
      await this.router.navigateByUrl('/tabs/sammlung');
    }
  }

  private async meldungZeigen(text: string): Promise<void> {
    const toast = await this.toastController.create({ message: text, color: 'danger', duration: 2500, position: 'bottom' });
    await toast.present();
  }
}
