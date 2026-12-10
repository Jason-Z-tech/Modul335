import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import {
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
  IonTitle,
  IonToolbar,
  ModalController,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, closeOutline, heartOutline, removeOutline } from 'ionicons/icons';

import { KarteDetail } from '../../models/karte';
import { SammlungEintrag, Variante, VARIANTEN, Zustand, ZUSTAENDE } from '../../models/sammlung-eintrag';
import { NetzwerkService } from '../../services/netzwerk.service';
import { PreisService } from '../../services/preis.service';
import { SammlungService } from '../../services/sammlung.service';
import { TcgdexService } from '../../services/tcgdex.service';
import { WunschlisteService } from '../../services/wunschliste.service';
import { fehlermeldung } from '../../utils/fehlermeldung';
import { KartenpreisComponent } from '../kartenpreis/kartenpreis.component';
import { KartenbildComponent } from '../kartenbild/kartenbild.component';

const MAX_ANZAHL = 99;

/** Rückgabe beim Schliessen des Modals: was wurde gemacht? */
export type HinzufuegenErgebnis = 'sammlung' | 'wunschliste';

/**
 * Formular zum Hinzufügen einer Karte in die Sammlung (Variante, Zustand, Anzahl).
 * Wird als Modal geöffnet, aus "Erfassen" (Suche und Scanner) und aus der Set-Ansicht im Katalog.
 */
@Component({
  selector: 'app-karte-hinzufuegen',
  templateUrl: './karte-hinzufuegen.component.html',
  styleUrls: ['./karte-hinzufuegen.component.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonList,
    IonItem,
    IonSelect,
    IonSelectOption,
    IonInput,
    IonNote,
    IonSpinner,
    KartenbildComponent,
    KartenpreisComponent,
  ],
})
export class KarteHinzufuegenComponent implements OnInit {
  private readonly modalController = inject(ModalController);
  private readonly toastController = inject(ToastController);
  private readonly tcgdex = inject(TcgdexService);
  private readonly sammlungService = inject(SammlungService);
  private readonly wunschlisteService = inject(WunschlisteService);
  private readonly preisService = inject(PreisService);
  readonly netzwerk = inject(NetzwerkService);

  /** TCGdex-ID der Karte, z.B. "swsh3-136" (über componentProps übergeben) */
  readonly kartenId = input.required<string>();
  /** true, wenn das Formular aus der Wunschliste kommt ("Gefunden"): dann ohne Wunschlisten-Knopf */
  readonly ausWunschliste = input(false);

  readonly zustaende = ZUSTAENDE;
  readonly maxAnzahl = MAX_ANZAHL;

  readonly karte = signal<KarteDetail | null>(null);
  readonly laedt = signal(true);
  readonly ladeFehler = signal('');
  readonly speichertGerade = signal(false);
  readonly abgeschickt = signal(false); // Fehler erst nach dem ersten Speicherversuch anzeigen

  // Formularfelder
  readonly variante = signal<Variante>('Normal');
  readonly zustand = signal<Zustand>('Near Mint');
  readonly anzahl = signal(1);

  /** Nur die Varianten, die es von dieser Karte laut TCGdex gibt */
  readonly moeglicheVarianten = computed<Variante[]>(() => {
    const v = this.karte()?.variants;
    if (!v) return VARIANTEN;
    const liste: Variante[] = [];
    if (v.normal) liste.push('Normal');
    if (v.holo) liste.push('Holo');
    if (v.reverse) liste.push('Reverse Holo');
    return liste.length > 0 ? liste : VARIANTEN;
  });

  /** Cardmarket-Preis der gewählten Variante */
  readonly preis = computed(() => {
    const karte = this.karte();
    return karte ? this.preisService.preisVon(karte.id, this.variante()) : null;
  });

  /** "025/185" aus lokaler Nummer und offizieller Anzahl Karten im Set */
  readonly sammlerNummer = computed(() => {
    const karte = this.karte();
    return karte ? `${karte.localId}/${karte.set.cardCount.official}` : '';
  });

  // Formularprüfung
  readonly anzahlFehler = computed(() => {
    const a = this.anzahl();
    if (!Number.isInteger(a)) return 'Bitte eine ganze Zahl eingeben.';
    if (a < 1) return 'Mindestens 1 Exemplar.';
    if (a > MAX_ANZAHL) return `Höchstens ${MAX_ANZAHL} Exemplare.`;
    return '';
  });
  readonly varianteFehler = computed(() =>
    this.moeglicheVarianten().includes(this.variante()) ? '' : 'Bitte eine Variante wählen.',
  );
  readonly formularGueltig = computed(() => !this.anzahlFehler() && !this.varianteFehler());

  constructor() {
    addIcons({ addOutline, removeOutline, heartOutline, closeOutline });
  }

  async ngOnInit(): Promise<void> {
    try {
      const karte = await this.tcgdex.karteLaden(this.kartenId());
      this.karte.set(karte);
      this.variante.set(this.moeglicheVarianten()[0]);
      this.preisService.preisLaden(karte.id, this.variante()); // im Hintergrund
    } catch (fehler) {
      this.ladeFehler.set(fehlermeldung(fehler));
    } finally {
      this.laedt.set(false);
    }
  }

  abbrechen(): void {
    this.modalController.dismiss(null, 'cancel');
  }

  onVariante(event: Event): void {
    this.variante.set((event as CustomEvent).detail.value as Variante);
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

  // CREATE in der Sammlung
  async speichern(): Promise<void> {
    this.abgeschickt.set(true);
    const karte = this.karte();
    if (!this.netzwerk.online()) {
      await this.meldungZeigen('Ohne Internetverbindung kann nichts gespeichert werden.', 'danger');
      return;
    }
    if (!karte || !this.formularGueltig()) {
      await this.meldungZeigen('Bitte die markierten Felder korrigieren.', 'warning');
      return;
    }

    const eintrag: SammlungEintrag = {
      karten_id: karte.id,
      kartenname: karte.name,
      set_id: karte.set.id,
      set_name: karte.set.name,
      nummer: this.sammlerNummer(),
      seltenheit: karte.rarity ?? null,
      bild_url: karte.image ?? null,
      variante: this.variante(),
      zustand: this.zustand(),
      anzahl: this.anzahl(),
      foto_pfad: null,
    };

    this.speichertGerade.set(true);
    try {
      await this.sammlungService.karteHinzufuegen(eintrag);
      if (!this.ausWunschliste()) {
        await this.meldungZeigen(`${karte.name} wurde zur Sammlung hinzugefügt.`, 'success');
      }
      await this.modalController.dismiss(null, 'sammlung' satisfies HinzufuegenErgebnis);
    } catch (fehler) {
      await this.meldungZeigen(fehlermeldung(fehler), 'danger');
    } finally {
      this.speichertGerade.set(false);
    }
  }

  // CREATE in der Wunschliste
  async aufWunschliste(): Promise<void> {
    const karte = this.karte();
    if (!karte) return;
    if (!this.netzwerk.online()) {
      await this.meldungZeigen('Ohne Internetverbindung kann nichts gespeichert werden.', 'danger');
      return;
    }
    try {
      await this.wunschlisteService.hinzufuegen({
        karten_id: karte.id,
        kartenname: karte.name,
        set_name: karte.set.name,
        bild_url: karte.image ?? null,
        notiz: null,
      });
      await this.meldungZeigen(`${karte.name} steht jetzt auf deiner Wunschliste.`, 'success');
      await this.modalController.dismiss(null, 'wunschliste' satisfies HinzufuegenErgebnis);
    } catch (fehler) {
      await this.meldungZeigen(fehlermeldung(fehler), 'danger');
    }
  }

  private async meldungZeigen(text: string, farbe: 'success' | 'warning' | 'danger'): Promise<void> {
    const toast = await this.toastController.create({ message: text, color: farbe, duration: 2500, position: 'bottom' });
    await toast.present();
  }
}
