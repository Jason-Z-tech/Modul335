// Datentypen für die Kartendaten aus der TCGdex-API (https://tcgdex.dev)

/** Kurzform einer Karte, wie sie Suche und Set-Liste liefern */
export interface KarteKurz {
  id: string; // z.B. "swsh3-136"
  localId: string; // Nummer innerhalb des Sets, z.B. "136"
  name: string;
  image?: string; // Basis-URL ohne Qualität und Endung
}

/** Kurzform eines Sets */
export interface SetKurz {
  id: string;
  name: string;
  logo?: string;
  symbol?: string;
  cardCount: {
    official: number; // gedruckte Nummer, z.B. 189 bei "025/189"
    total: number; // inklusive Secret Rares
  };
}

/** Vollständige Karte mit Set, Seltenheit und Varianten */
export interface KarteDetail extends KarteKurz {
  category: string; // "Pokemon", "Trainer" oder "Energy"
  rarity?: string;
  set: SetKurz;
  variants?: {
    normal?: boolean;
    reverse?: boolean;
    holo?: boolean;
    firstEdition?: boolean;
  };
}

/** Set mit allen Karten, für die Set-Ansicht */
export interface SetDetail extends SetKurz {
  cards: KarteKurz[];
}

export type BildQualitaet = 'low' | 'high';

/**
 * TCGdex liefert die Bild-URL ohne Endung. Qualität und Format hängt man selbst an:
 * low = 245 × 337 px (für Listen), high = 600 × 825 px (für die Detailansicht).
 */
export function kartenBildUrl(image: string | undefined | null, qualitaet: BildQualitaet = 'low'): string | null {
  return image ? `${image}/${qualitaet}.webp` : null;
}
