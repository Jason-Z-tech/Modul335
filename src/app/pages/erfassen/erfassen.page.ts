import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTextarea,
  IonTitle,
  IonToggle,
  IonToolbar,
  ToastController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addOutline, heartOutline, removeOutline, searchOutline } from 'ionicons/icons';

import { OfflineHinweisComponent } from '../../components/offline-hinweis/offline-hinweis.component';
import { KarteDetail, KarteKurz, kartenBildUrl } from '../../models/karte';
import { SammlungEintrag, Variante, VARIANTEN, Zustand, ZUSTAENDE } from '../../models/sammlung-eintrag';
import { NetzwerkService } from '../../services/netzwerk.service';
import { SammlungService } from '../../services/sammlung.service';
import { TcgdexService } from '../../services/tcgdex.service';
import { WunschlisteService } from '../../services/wunschliste.service';
import { fehlermeldung } from '../../utils/fehlermeldung';

const MAX_ANZAHL = 99;
const MAX_NOTIZ = 200;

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
    IonSelect,
    IonSelectOption,
    IonInput,
    IonTextarea,
    IonToggle,
    OfflineHinweisComponent,
  ],
})
export class ErfassenPage {
  private readonly tcgdex = inject(TcgdexService);
  private readonly sammlungService = inject(SammlungService);
  private readonly wunschlisteService = inject(WunschlisteService);
  private readonly toastController = inject(ToastController);
  private readonly router = inject(Router);
  readonly netzwerk = inject(NetzwerkService);

  readonly bildUrl = kartenBildUrl;
  readonly zustaende = ZUSTAENDE;
  readonly maxAnzahl = MAX_ANZAHL;
  readonly maxNotiz = MAX_NOTIZ;

  // Suche
  readonly suchbegriff = signal('');
  readonly treffer = signal<KarteKurz[]>([]);
  readonly suchtGerade = signal(false);
  readonly suchFehler = signal('');
  private suchNummer = 0; // verhindert, dass eine ältere, langsamere Antwort eine neuere überschreibt

  // Gewählte Karte und Formular
  readonly gewaehlteKarte = signal<KarteDetail | null>(null);
  readonly laedtKarte = signal(false);
  readonly variante = signal<Variante>('Normal');
  readonly zustand = signal<Zustand>('Near Mint');
  readonly anzahl = signal(1);
  readonly zumTausch = signal(false);
  readonly notiz = signal('');
  readonly speichertGerade = signal(false);
  readonly abgeschickt = signal(false); // Fehler erst nach dem ersten Speicherversuch anzeigen

  /** Nur die Varianten, die es von dieser Karte laut TCGdex gibt */
  readonly moeglicheVarianten = computed<Variante[]>(() => {
    const v = this.gewaehlteKarte()?.variants;
    if (!v) return VARIANTEN;
    const liste: Variante[] = [];
    if (v.normal) liste.push('Normal');
    if (v.holo) liste.push('Holo');
    if (v.reverse) liste.push('Reverse Holo');
    return liste.length > 0 ? liste : VARIANTEN;
  });

  /** "025/185" aus lokaler Nummer und offizieller Anzahl Karten im Set */
  readonly sammlerNummer = computed(() => {
    const karte = this.gewaehlteKarte();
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
  readonly notizFehler = computed(() =>
    this.notiz().length > MAX_NOTIZ ? `Die Notiz darf höchstens ${MAX_NOTIZ} Zeichen haben.` : '',
  );
  readonly varianteFehler = computed(() =>
    this.moeglicheVarianten().includes(this.variante()) ? '' : 'Bitte eine Variante wählen.',
  );
  readonly formularGueltig = computed(() => !this.anzahlFehler() && !this.notizFehler() && !this.varianteFehler());

  constructor() {
    addIcons({ addOutline, removeOutline, heartOutline, searchOutline });
  }

  async onSuche(event: Event): Promise<void> {
    const begriff = (event.target as HTMLIonSearchbarElement).value ?? '';
    this.suchbegriff.set(begriff);
    this.suchFehler.set('');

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

  async karteWaehlen(karte: KarteKurz): Promise<void> {
    this.laedtKarte.set(true);
    try {
      const details = await this.tcgdex.karteLaden(karte.id);
      this.gewaehlteKarte.set(details);
      this.formularZuruecksetzen();
      this.variante.set(this.moeglicheVarianten()[0]);
    } catch (fehler) {
      await this.meldungZeigen(fehlermeldung(fehler), 'danger');
    } finally {
      this.laedtKarte.set(false);
    }
  }

  andereKarteWaehlen(): void {
    this.gewaehlteKarte.set(null);
  }

  // Formularfelder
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

  onZumTausch(event: Event): void {
    this.zumTausch.set((event as CustomEvent).detail.checked as boolean);
  }

  onNotiz(event: Event): void {
    this.notiz.set((event.target as HTMLIonTextareaElement).value ?? '');
  }

  // CREATE in der Sammlung
  async speichern(): Promise<void> {
    this.abgeschickt.set(true);
    const karte = this.gewaehlteKarte();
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
      zum_tausch: this.zumTausch(),
      foto_pfad: null,
      notiz: this.notiz().trim() || null,
    };

    this.speichertGerade.set(true);
    try {
      await this.sammlungService.karteHinzufuegen(eintrag);
      await this.meldungZeigen(`${karte.name} wurde zur Sammlung hinzugefügt.`, 'success');
      this.gewaehlteKarte.set(null);
      await this.router.navigateByUrl('/tabs/sammlung');
    } catch (fehler) {
      await this.meldungZeigen(fehlermeldung(fehler), 'danger');
    } finally {
      this.speichertGerade.set(false);
    }
  }

  // CREATE in der Wunschliste
  async aufWunschliste(): Promise<void> {
    const karte = this.gewaehlteKarte();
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
        prioritaet: 2,
        notiz: null,
      });
      await this.meldungZeigen(`${karte.name} steht jetzt auf deiner Wunschliste.`, 'success');
    } catch (fehler) {
      await this.meldungZeigen(fehlermeldung(fehler), 'danger');
    }
  }

  private formularZuruecksetzen(): void {
    this.zustand.set('Near Mint');
    this.anzahl.set(1);
    this.zumTausch.set(false);
    this.notiz.set('');
    this.abgeschickt.set(false);
  }

  private async meldungZeigen(text: string, farbe: 'success' | 'warning' | 'danger'): Promise<void> {
    const toast = await this.toastController.create({ message: text, color: farbe, duration: 2500, position: 'bottom' });
    await toast.present();
  }
}
