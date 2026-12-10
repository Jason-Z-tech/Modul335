import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonLabel,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeOutline } from 'ionicons/icons';

import { kartenBildUrl } from '../../models/karte';
import { SammlungEintrag } from '../../models/sammlung-eintrag';

export type ZoomAnsicht = 'offiziell' | 'foto';

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
const DOPPELTIPP_ZOOM = 2.5;

/**
 * Vollbild-Ansicht einer eigenen Karte zum genauen Anschauen.
 * Wird als Modal geöffnet (ModalController) und unterstützt:
 * - Zoomen mit zwei Fingern, Doppeltipp oder Mausrad
 * - Verschieben mit einem Finger, wenn vergrössert
 * - Umschalten zwischen offiziellem Bild und eigenem Foto
 */
@Component({
  selector: 'app-karten-zoom',
  templateUrl: './karten-zoom.component.html',
  styleUrls: ['./karten-zoom.component.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonSegment,
    IonSegmentButton,
    IonLabel,
  ],
})
export class KartenZoomComponent {
  private readonly modalController = inject(ModalController);

  // Werden beim Öffnen über componentProps übergeben
  readonly eintrag = input.required<SammlungEintrag>();
  readonly eigenesFotoUrl = input<string | null>(null);
  readonly startAnsicht = input<ZoomAnsicht>('offiziell');

  /** Startet mit der übergebenen Ansicht, lässt sich danach umschalten */
  readonly ansicht = linkedSignal<ZoomAnsicht>(() => this.startAnsicht());
  readonly zoom = signal(1);
  readonly verschiebungX = signal(0);
  readonly verschiebungY = signal(0);

  readonly bildUrl = computed(() =>
    this.ansicht() === 'foto' ? this.eigenesFotoUrl() : kartenBildUrl(this.eintrag().bild_url, 'high'),
  );
  readonly transform = computed(
    () => `translate(${this.verschiebungX()}px, ${this.verschiebungY()}px) scale(${this.zoom()})`,
  );

  // Aktive Finger bzw. Mauszeiger für die Gesten
  private readonly zeiger = new Map<number, { x: number; y: number }>();
  private startAbstand = 0;
  private startZoom = 1;
  private letzterTipp = 0;

  constructor() {
    addIcons({ closeOutline });
  }

  schliessen(): void {
    this.modalController.dismiss();
  }

  onAnsicht(event: Event): void {
    this.ansicht.set((event as CustomEvent).detail.value as ZoomAnsicht);
    this.zuruecksetzen();
  }

  onPointerDown(event: PointerEvent): void {
    (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    this.zeiger.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (this.zeiger.size === 2) {
      // Beginn einer Zwei-Finger-Geste
      this.startAbstand = this.abstand();
      this.startZoom = this.zoom();
    } else if (this.zeiger.size === 1) {
      this.doppeltippPruefen();
    }
  }

  onPointerMove(event: PointerEvent): void {
    const vorher = this.zeiger.get(event.pointerId);
    if (!vorher) return;
    this.zeiger.set(event.pointerId, { x: event.clientX, y: event.clientY });

    if (this.zeiger.size === 2 && this.startAbstand > 0) {
      // Zwei Finger: Abstand verändert die Vergrösserung
      this.zoomSetzen(this.startZoom * (this.abstand() / this.startAbstand));
    } else if (this.zeiger.size === 1 && this.zoom() > 1) {
      // Ein Finger bei vergrösserter Karte: verschieben
      this.verschieben(event.clientX - vorher.x, event.clientY - vorher.y);
    }
  }

  onPointerUp(event: PointerEvent): void {
    this.zeiger.delete(event.pointerId);
    if (this.zeiger.size < 2) this.startAbstand = 0;
  }

  /** Mausrad am PC */
  onWheel(event: WheelEvent): void {
    event.preventDefault();
    this.zoomSetzen(this.zoom() * (event.deltaY < 0 ? 1.15 : 1 / 1.15));
  }

  private doppeltippPruefen(): void {
    const jetzt = Date.now();
    if (jetzt - this.letzterTipp < 300) {
      if (this.zoom() > 1) {
        this.zuruecksetzen();
      } else {
        this.zoomSetzen(DOPPELTIPP_ZOOM);
      }
      this.letzterTipp = 0;
    } else {
      this.letzterTipp = jetzt;
    }
  }

  private zoomSetzen(wert: number): void {
    const neu = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, wert));
    this.zoom.set(neu);
    if (neu === 1) {
      this.verschiebungX.set(0);
      this.verschiebungY.set(0);
    } else {
      this.verschieben(0, 0); // Verschiebung an die neue Grösse anpassen
    }
  }

  /** Verschiebt die Karte, aber nur so weit, dass sie nicht aus dem Bild rutscht */
  private verschieben(dx: number, dy: number): void {
    const grenzeX = ((this.zoom() - 1) * window.innerWidth) / 2;
    const grenzeY = ((this.zoom() - 1) * window.innerHeight) / 2;
    this.verschiebungX.set(Math.min(grenzeX, Math.max(-grenzeX, this.verschiebungX() + dx)));
    this.verschiebungY.set(Math.min(grenzeY, Math.max(-grenzeY, this.verschiebungY() + dy)));
  }

  private zuruecksetzen(): void {
    this.zoom.set(1);
    this.verschiebungX.set(0);
    this.verschiebungY.set(0);
  }

  private abstand(): number {
    const [a, b] = [...this.zeiger.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
}
