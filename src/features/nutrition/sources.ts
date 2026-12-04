import type { FoodSource } from './foodTypes';

export const SOURCE_LABEL: Record<FoodSource, string> = {
  bls: 'BLS 4.0',
  off: 'Open Food Facts',
  custom: 'Eigenes Lebensmittel',
  recipe: 'Rezept',
};

/** Pflichtangaben der Datenquellen (Lizenzen), angezeigt in Einstellungen und README. */
export const DATA_ATTRIBUTIONS = [
  {
    name: 'Bundeslebensmittelschlüssel (BLS) 4.0',
    text: 'Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0 – Deutsche Nährstoffdatenbank. Karlsruhe. DOI: 10.25826/Data20251217-134202-0',
    license: 'CC BY 4.0',
    url: 'https://blsdb.de',
  },
  {
    name: 'Open Food Facts',
    text: 'Produktdaten von Open Food Facts, https://world.openfoodfacts.org',
    license: 'ODbL 1.0 (Datenbank), DbCL 1.0 (Inhalte)',
    url: 'https://world.openfoodfacts.org',
  },
] as const;
