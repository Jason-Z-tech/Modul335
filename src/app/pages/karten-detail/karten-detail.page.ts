import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import {
  ActionSheetController,
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonList,
  IonNote,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToggle,
  IonToolbar,
  NavController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, cameraOutline, removeOutline, trashOutline } from 'ionicons/icons';

import { OfflineHinweisComponent } from '../../components/offline-hinweis/offline-hinweis.component';
import { kartenBildUrl } from '../../models/karte';
import { SammlungEintrag, Zustand, ZUSTAENDE } from '../../models/sammlung-eintrag';
import { KameraService } from '../../services/kamera.service';
import { NetzwerkService } from '../../services/netzwerk.service';
import { SammlungService } from '../../services/sammlung.service';
import { fehlermeldung } from '../../utils/fehlermeldung';

const MAX_ANZAHL = 99;
const MAX_NOTIZ = 200;

@Component({
  selector: 'app-karten-detail',
  templateUrl: './karten-detail.page.html',
  styleUrls: ['./karten-detail.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonButtons,
    IonBackButton,
    IonTitle,
    IonContent,
    IonList,
    IonItem,
    IonNote,
    IonSelect,
    IonSelectOption,
    IonInput,
    IonTextarea,
    IonToggle,
    IonButton,
    IonIcon,
    IonSpinner,
    OfflineHinweisComponent,
  ],
})
export class KartenDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly navController = inject(NavController);
  private readonly sammlungService = inject(SammlungService);
  private readonly alertController = inject(AlertController);
  private readonly toastController = inject(ToastController);
  private readonly actionSheetController = inject(ActionSheetController);
  private readonly kameraService = inject(KameraService);
  readonly netzwerk = inject(NetzwerkService);

  readonly bildUrl = kartenBildUrl;
  readonly zustaende = ZUSTAENDE;
  readonly maxAnzahl = MAX_ANZAHL;
  readonly maxNotiz = MAX_NOTIZ;

  readonly eintrag = signal<SammlungEintrag | null>(null);
  readonly eigenesFotoUrl = signal<string | null>(null);
  readonly laedt = signal(true);
  readonly ladeFehler = signal('');
  readonly speichertGerade = signal(false);
  readonly fotoWirdHochgeladen = signal(false);

  // Bearbeitbare Felder
  readonly zustand = signal<Zustand>('Near Mint');
  readonly anzahl = signal(1);
  readonly zumTausch = signal(false);
  readonly notiz = signal('');

  // Formularprüfung
  readonly anzahlFehler = computed(() => {
    const a = this.anzahl();
    if (!Number.isInteger(a)) return 'Bitte eine ganze Zahl eingeben.';
    if (a < 1) return 'Mindestens 1 Exemplar. Zum Entfernen „Aus Sammlung löschen“ verwenden.';
    if (a > MAX_ANZAHL) return `Höchstens ${MAX_ANZAHL} Exemplare.`;
    return '';
  });
  readonly notizFehler = computed(() =>
    this.notiz().length > MAX_NOTIZ ? `Die Notiz darf höchstens ${MAX_NOTIZ} Zeichen haben.` : '',
  );
  readonly formularGueltig = computed(() => !this.anzahlFehler() && !this.notizFehler());

  /** Wurde gegenüber dem gespeicherten Stand etwas geändert? Sonst ist "Speichern" gesperrt. */
  readonly geaendert = computed(() => {
    const e = this.eintrag();
    if (!e) return false;
    return (
      e.zustand !== this.zustand() ||
      e.anzahl !== this.anzahl() ||
      e.zum_tausch !== this.zumTausch() ||
      (e.notiz ?? '') !== this.notiz().trim()
    );
  });

  constructor() {
    addIcons({ addOutline, removeOutline, trashOutline, cameraOutline });
  }

  ngOnInit(): void {
    this.laden();
  }

  async laden(): Promise<void> {
    const id = this.route.snapshot.paramMap.get('id') ?? '';
    this.laedt.set(true);
    try {
      const eintrag = await this.sammlungService.eintragLaden(id);
      this.formularFuellen(eintrag);
      this.ladeFehler.set('');
      if (eintrag.foto_pfad) {
        this.eigenesFotoUrl.set(await this.sammlungService.fotoUrl(eintrag.foto_pfad));
      }
    } catch (fehler) {
      // Ohne Verbindung: Eintrag aus der lokal gespeicherten Sammlung anzeigen (nur lesen)
      const gespeichert = await this.sammlungService.ausZwischenspeicherLaden();
      const ausSpeicher = gespeichert?.daten.find((e) => e.id === id);
      if (ausSpeicher) {
        this.formularFuellen(ausSpeicher);
        this.ladeFehler.set('');
      } else {
        this.ladeFehler.set(fehlermeldung(fehler));
      }
    } finally {
      this.laedt.set(false);
    }
  }

  onZustand(event: Event): void {
    this.zustand.set((event as CustomEvent).detail.value as Zustand);
  }

  onAnzahl(event: Event): void {
    const wert = (event.target as HTMLIonInputElement).value;
    this.anzahl.set(wert === '' || wert === null || wert === undefined ? NaN : Number(wert));
  }

  anzahlAendern(schritt: number): void {
    const neu = (Number.isInteger(this.anzahl()) ? this.anzahl() : 1) + schritt;
    this.anzahl.set(Math.min(MAX_ANZAHL, Math.max(1, neu)));
  }

  onZumTausch(event: Event): void {
    this.zumTausch.set((event as CustomEvent).detail.checked as boolean);
  }

  onNotiz(event: Event): void {
    this.notiz.set((event.target as HTMLIonTextareaElement).value ?? '');
  }

  // UPDATE
  async speichern(): Promise<void> {
    const eintrag = this.eintrag();
    if (!eintrag?.id) return;
    if (!this.formularGueltig()) {
      await this.meldungZeigen('Bitte die markierten Felder korrigieren.', 'warning');
      return;
    }

    this.speichertGerade.set(true);
    try {
      const gespeichert = await this.sammlungService.eintragAktualisieren(eintrag.id, {
        zustand: this.zustand(),
        anzahl: this.anzahl(),
        zum_tausch: this.zumTausch(),
        notiz: this.notiz().trim() || null,
      });
      this.formularFuellen(gespeichert);
      await this.meldungZeigen('Änderungen gespeichert.', 'success');
    } catch (fehler) {
      await this.meldungZeigen(fehlermeldung(fehler), 'danger');
    } finally {
      this.speichertGerade.set(false);
    }
  }

  // DELETE mit Bestätigung (Fehlertoleranz nach ISO 9241-110)
  async loeschen(): Promise<void> {
    const eintrag = this.eintrag();
    if (!eintrag) return;

    const alert = await this.alertController.create({
      header: 'Aus Sammlung löschen?',
      message: `${eintrag.kartenname} (${eintrag.variante}, ${eintrag.anzahl}×) wird endgültig entfernt.`,
      buttons: [
        { text: 'Abbrechen', role: 'cancel' },
        { text: 'Löschen', role: 'destructive' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    if (role !== 'destructive') return;

    try {
      await this.sammlungService.eintragLoeschen(eintrag);
      await this.meldungZeigen(`${eintrag.kartenname} wurde gelöscht.`, 'success');
      this.navController.navigateBack('/tabs/sammlung');
    } catch (fehler) {
      await this.meldungZeigen(fehlermeldung(fehler), 'danger');
    }
  }

  /** Eigenes Foto: Kamera oder Galerie wählen, bei vorhandenem Foto auch entfernen */
  async fotoOptionenZeigen(): Promise<void> {
    const eintrag = this.eintrag();
    if (!eintrag?.id) return;

    const sheet = await this.actionSheetController.create({
      header: eintrag.foto_pfad ? 'Foto ändern' : 'Foto hinzufügen',
      buttons: [
        { text: 'Foto aufnehmen', handler: () => void this.fotoHochladen('kamera') },
        { text: 'Aus Galerie wählen', handler: () => void this.fotoHochladen('galerie') },
        ...(eintrag.foto_pfad
          ? [{ text: 'Foto entfernen', role: 'destructive', handler: () => void this.fotoEntfernen() }]
          : []),
        { text: 'Abbrechen', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  private async fotoHochladen(quelle: 'kamera' | 'galerie'): Promise<void> {
    const eintrag = this.eintrag();
    if (!eintrag?.id) return;

    try {
      const foto =
        quelle === 'kamera' ? await this.kameraService.fotoAufnehmen() : await this.kameraService.fotoAusGalerie();
      if (!foto) return; // abgebrochen

      this.fotoWirdHochgeladen.set(true);
      const gespeichert = await this.sammlungService.fotoHochladen(eintrag.id, foto);
      this.eintrag.set(gespeichert);
      this.eigenesFotoUrl.set(gespeichert.foto_pfad ? await this.sammlungService.fotoUrl(gespeichert.foto_pfad) : null);
      await this.meldungZeigen('Foto gespeichert.', 'success');
    } catch (fehler) {
      await this.meldungZeigen(fehlermeldung(fehler), 'danger');
    } finally {
      this.fotoWirdHochgeladen.set(false);
    }
  }

  private async fotoEntfernen(): Promise<void> {
    const eintrag = this.eintrag();
    if (!eintrag) return;
    try {
      this.eintrag.set(await this.sammlungService.fotoEntfernen(eintrag));
      this.eigenesFotoUrl.set(null);
      await this.meldungZeigen('Foto entfernt.', 'success');
    } catch (fehler) {
      await this.meldungZeigen(fehlermeldung(fehler), 'danger');
    }
  }

  private formularFuellen(eintrag: SammlungEintrag): void {
    this.eintrag.set(eintrag);
    this.zustand.set(eintrag.zustand);
    this.anzahl.set(eintrag.anzahl);
    this.zumTausch.set(eintrag.zum_tausch);
    this.notiz.set(eintrag.notiz ?? '');
  }

  private async meldungZeigen(text: string, farbe: 'success' | 'warning' | 'danger'): Promise<void> {
    const toast = await this.toastController.create({ message: text, color: farbe, duration: 2500, position: 'bottom' });
    await toast.present();
  }
}
