import { Injectable } from '@angular/core';
import { Camera, CameraErrorCode, MediaResult, MediaTypeSelection } from '@capacitor/camera';

/** Grösse und Qualität: genug für ein Kartenfoto, aber klein genug für einen schnellen Upload */
const FOTO_OPTIONEN = {
  quality: 80,
  targetWidth: 900,
  targetHeight: 1240,
  correctOrientation: true,
};

/** Fehlercodes, bei denen die Person bewusst abgebrochen hat (kein Fehler, nur nichts tun) */
const ABBRUCH_CODES: string[] = [CameraErrorCode.TakePhotoCancelled, CameraErrorCode.ChooseMediaCancelled];

/**
 * Fotos mit dem Capacitor-Plugin Camera aufnehmen oder aus der Galerie wählen.
 * Liefert das Bild als Blob, damit es direkt in Supabase Storage hochgeladen werden kann.
 */
@Injectable({
  providedIn: 'root',
})
export class KameraService {
  /** Öffnet die Kamera. Gibt null zurück, wenn die Person abbricht. */
  async fotoAufnehmen(): Promise<Blob | null> {
    try {
      // webUseInput: im Browser einfach die Dateiauswahl öffnen (keine Zusatzbibliothek nötig)
      const ergebnis = await Camera.takePhoto({ ...FOTO_OPTIONEN, webUseInput: true });
      return this.alsBlob(ergebnis);
    } catch (fehler) {
      return this.fehlerBehandeln(fehler);
    }
  }

  /** Öffnet die Galerie zur Auswahl eines Bildes. Gibt null zurück, wenn die Person abbricht. */
  async fotoAusGalerie(): Promise<Blob | null> {
    try {
      const { results } = await Camera.chooseFromGallery({
        ...FOTO_OPTIONEN,
        mediaType: MediaTypeSelection.Photo,
        allowMultipleSelection: false,
        webUseInput: true,
      });
      return results.length > 0 ? this.alsBlob(results[0]) : null;
    } catch (fehler) {
      return this.fehlerBehandeln(fehler);
    }
  }

  /** webPath ist eine lokale Adresse des Bildes; fetch() liest es als Blob ein */
  private async alsBlob(ergebnis: MediaResult): Promise<Blob> {
    if (!ergebnis.webPath) {
      throw new Error('Das Foto konnte nicht gelesen werden.');
    }
    const antwort = await fetch(ergebnis.webPath);
    return antwort.blob();
  }

  /** Abbrechen ist kein Fehler; alle anderen Fehler bekommen eine verständliche Meldung */
  private fehlerBehandeln(fehler: unknown): null {
    const { code, message } = (fehler ?? {}) as { code?: string; message?: string };

    if ((code && ABBRUCH_CODES.includes(code)) || message?.toLowerCase().includes('cancel')) {
      return null;
    }
    if (code === CameraErrorCode.CameraPermissionDenied) {
      throw new Error('Kein Zugriff auf die Kamera. Bitte in den Android-Einstellungen erlauben.');
    }
    if (code === CameraErrorCode.GalleryPermissionDenied) {
      throw new Error('Kein Zugriff auf die Fotos. Bitte in den Android-Einstellungen erlauben.');
    }
    if (code === CameraErrorCode.NoCameraAvailable) {
      throw new Error('Auf diesem Gerät ist keine Kamera verfügbar.');
    }
    throw new Error('Das Foto konnte nicht aufgenommen werden.');
  }
}
