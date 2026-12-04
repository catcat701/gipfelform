/**
 * Alltagsnamen und übliche Portionen für häufige Lebensmittel.
 * Der BLS benennt sachlich („Teigwaren eifrei, roh", „Broccoli roh"); hier
 * steht, wie man im Alltag sucht und isst. Codes verweisen auf den BLS 4.0.
 */
import type { Portion } from './foodTypes';

export interface Alias {
  code: string;
  /** Suchbegriffe – der erste ist der Anzeigename. */
  names: string[];
  portions?: Portion[];
  liquid?: boolean;
}

const p = (label: string, grams: number): Portion => ({ label, grams });

export const ALIASES: Alias[] = [
  // Frühstück, Brot, Aufstriche
  { code: 'C133000', names: ['Haferflocken', 'Hafer'], portions: [p('1 EL', 10), p('1 Portion', 50), p('1 Handvoll', 30)] },
  { code: 'C133032', names: ['Haferbrei', 'Porridge (mit Wasser)'], portions: [p('1 Schüssel', 300)] },
  { code: 'C515400', names: ['Cornflakes'], portions: [p('1 Portion', 40)] },
  { code: 'C514200', names: ['Knuspermüsli', 'Müsli'], portions: [p('1 Portion', 50)] },
  { code: 'B101000', names: ['Vollkornbrot'], portions: [p('1 Scheibe', 50)] },
  { code: 'B254000', names: ['Toastbrot', 'Toast'], portions: [p('1 Scheibe', 25)] },
  { code: 'B511000', names: ['Brötchen', 'Semmel', 'Weizenbrötchen'], portions: [p('1 Stück', 60)] },
  { code: 'D064000', names: ['Salzbrezel', 'Salzstangen'], portions: [p('1 Handvoll', 30)] },
  { code: 'X061410', names: ['Laugenbrezel mit Butter', 'Butterbrezel'], portions: [p('1 Stück', 100)] },
  { code: 'B783012', names: ['Wrap', 'Tortilla'], portions: [p('1 Fladen', 60)] },
  { code: 'Q630000', names: ['Butter'], portions: [p('1 TL', 5), p('1 EL', 10), p('1 Portion (aufs Brot)', 10)] },
  { code: 'Q400000', names: ['Margarine'], portions: [p('1 TL', 5), p('1 EL', 10)] },
  { code: 'S132000', names: ['Marmelade', 'Konfitüre'], portions: [p('1 TL', 8), p('1 EL', 20)] },
  { code: 'S120000', names: ['Honig'], portions: [p('1 TL', 8), p('1 EL', 20)] },
  { code: 'S145000', names: ['Nutella', 'Nuss-Nougat-Creme', 'Schokocreme'], portions: [p('1 TL', 8), p('1 EL', 20)] },
  { code: 'H880200', names: ['Erdnussbutter', 'Erdnusscreme'], portions: [p('1 TL', 8), p('1 EL', 16)] },

  // Milchprodukte, Eier
  { code: 'M402600', names: ['Gouda', 'Käse'], portions: [p('1 Scheibe', 25)] },
  { code: 'M304600', names: ['Emmentaler'], portions: [p('1 Scheibe', 25)] },
  { code: 'M302600', names: ['Bergkäse', 'Allgäuer Bergkäse'], portions: [p('1 Scheibe', 25), p('1 Stück (Daumen)', 25)] },
  { code: 'M710700', names: ['Frischkäse'], portions: [p('1 EL', 20)] },
  { code: 'M032100', names: ['Mozzarella'], portions: [p('1 Kugel', 125)] },
  { code: 'M012200', names: ['Feta', 'Schafskäse'], portions: [p('1 Packung', 200), p('1 Portion', 50)] },
  { code: 'M713100', names: ['Magerquark', 'Quark'], portions: [p('1 Becher', 250), p('1 EL', 30)] },
  { code: 'M710100', names: ['Skyr'], portions: [p('1 Becher', 450), p('1 Portion', 150)] },
  { code: 'M141200', names: ['Joghurt 1,5 %', 'Naturjoghurt fettarm', 'Joghurt'], portions: [p('1 Becher', 150), p('1 EL', 20)] },
  { code: 'M141300', names: ['Joghurt 3,5 %', 'Naturjoghurt'], portions: [p('1 Becher', 150), p('1 EL', 20)] },
  { code: 'M141500', names: ['Griechischer Joghurt', 'Sahnejoghurt 10 %'], portions: [p('1 Portion', 150)] },
  { code: 'M111200', names: ['Milch 1,5 %', 'fettarme Milch', 'Milch'], portions: [p('1 Glas', 200), p('1 Schuss', 30)], liquid: true },
  { code: 'M111300', names: ['Vollmilch', 'Milch 3,5 %'], portions: [p('1 Glas', 200), p('1 Schuss', 30)], liquid: true },
  { code: 'M173800', names: ['Sahne', 'Schlagsahne'], portions: [p('1 EL', 15), p('1 Becher', 200)], liquid: true },
  { code: 'E111100', names: ['Ei', 'Eier', 'Hühnerei'], portions: [p('1 Stück (M)', 58), p('1 Stück (L)', 68)] },
  { code: 'E111132', names: ['Ei gekocht', 'gekochtes Ei'], portions: [p('1 Stück (M)', 58)] },

  // Wurst
  { code: 'W424000', names: ['Kochschinken', 'Schinken'], portions: [p('1 Scheibe', 20)] },
  { code: 'W140000', names: ['Salami'], portions: [p('1 Scheibe', 10)] },
  { code: 'W256100', names: ['Leberkäse', 'Fleischkäse'], portions: [p('1 Scheibe', 100), p('1 Leberkässemmel (nur Leberkäse)', 100)] },
  { code: 'W211200', names: ['Wiener Würstchen', 'Wiener'], portions: [p('1 Paar', 100), p('1 Stück', 50)] },
  { code: 'Y021312', names: ['Bratwurst'], portions: [p('1 Stück', 120)] },

  // Obst
  { code: 'F110100', names: ['Apfel'], portions: [p('1 Stück (mittel)', 150), p('1 Stück (groß)', 200)] },
  { code: 'F503100', names: ['Banane'], portions: [p('1 Stück (ohne Schale)', 120)] },
  { code: 'F130100', names: ['Birne'], portions: [p('1 Stück', 160)] },
  { code: 'F603100', names: ['Orange', 'Apfelsine'], portions: [p('1 Stück', 180)] },
  { code: 'F606100', names: ['Mandarine', 'Clementine'], portions: [p('1 Stück', 70)] },
  { code: 'F310100', names: ['Weintrauben', 'Trauben'], portions: [p('1 Handvoll', 80)] },
  { code: 'F301100', names: ['Erdbeeren'], portions: [p('1 Handvoll', 80), p('1 Schale', 250)] },
  { code: 'F304100', names: ['Heidelbeeren', 'Blaubeeren'], portions: [p('1 Handvoll', 70), p('1 Schale', 125)] },
  { code: 'F302100', names: ['Himbeeren'], portions: [p('1 Handvoll', 70), p('1 Schale', 125)] },
  { code: 'F514100', names: ['Kiwi'], portions: [p('1 Stück', 75)] },
  { code: 'F516100', names: ['Mango'], portions: [p('1 Stück (Fruchtfleisch)', 300)] },
  { code: 'F501100', names: ['Ananas'], portions: [p('1 Scheibe', 80)] },
  { code: 'F203100', names: ['Pfirsich'], portions: [p('1 Stück', 150)] },
  { code: 'F840100', names: ['Rosinen', 'Sultaninen'], portions: [p('1 Handvoll', 30)] },
  { code: 'F504400', names: ['Datteln (getrocknet)', 'Datteln'], portions: [p('1 Stück', 8)] },
  { code: 'F502100', names: ['Avocado'], portions: [p('1 Stück (ohne Kern)', 150), p('1 Hälfte', 75)] },

  // Gemüse, Hülsenfrüchte
  { code: 'G561100', names: ['Tomate', 'Tomaten'], portions: [p('1 Stück', 80), p('1 Handvoll Cherrytomaten', 80)] },
  { code: 'G520100', names: ['Gurke', 'Salatgurke'], portions: [p('1 Stück', 400), p('1 Handvoll Scheiben', 60)] },
  { code: 'G543100', names: ['Paprika'], portions: [p('1 Stück', 150)] },
  { code: 'G620100', names: ['Karotte', 'Möhre', 'Karotten'], portions: [p('1 Stück', 80)] },
  { code: 'G312100', names: ['Brokkoli', 'Broccoli'], portions: [p('1 Handvoll', 80), p('1 Portion', 200)] },
  { code: 'G312132', names: ['Brokkoli gekocht', 'Broccoli gekocht'], portions: [p('1 Portion', 200)] },
  { code: 'G311100', names: ['Blumenkohl'], portions: [p('1 Portion', 200)] },
  { code: 'G211100', names: ['Spinat'], portions: [p('1 Portion', 150)] },
  { code: 'G105100', names: ['Salat', 'Kopfsalat', 'Blattsalat'], portions: [p('1 Schüssel', 80)] },
  { code: 'G103100', names: ['Eisbergsalat'], portions: [p('1 Schüssel', 80)] },
  { code: 'G480100', names: ['Zwiebel', 'Zwiebeln'], portions: [p('1 Stück', 80)] },
  { code: 'G582100', names: ['Zucchini'], portions: [p('1 Stück', 250)] },
  { code: 'K701100', names: ['Champignons', 'Pilze'], portions: [p('1 Handvoll', 60)] },
  { code: 'G570132', names: ['Mais', 'Zuckermais'], portions: [p('1 Dose (abgetropft)', 140), p('1 EL', 20)] },
  { code: 'G760100', names: ['Erbsen'], portions: [p('1 Portion', 150)] },
  { code: 'X5A8000', names: ['Grüne Bohnen'], portions: [p('1 Portion', 150)] },
  { code: 'H742902', names: ['Kidneybohnen'], portions: [p('1 Dose (abgetropft)', 250)] },
  { code: 'G770432', names: ['Kichererbsen'], portions: [p('1 Dose (abgetropft)', 240)] },
  { code: 'H730132', names: ['Linsen gekocht', 'Linsen'], portions: [p('1 Portion', 200)] },
  { code: 'K420132', names: ['Süßkartoffel'], portions: [p('1 Stück', 200), p('1 Faust', 150)] },

  // Kartoffeln, Getreide, Nudeln
  { code: 'K110132', names: ['Kartoffeln', 'Kartoffeln gekocht', 'Salzkartoffeln'], portions: [p('1 Stück', 80), p('1 Faust', 150)] },
  { code: 'K110100', names: ['Kartoffeln roh'], portions: [p('1 Stück', 90)] },
  { code: 'X654042', names: ['Pommes', 'Pommes frites'], portions: [p('1 Portion (klein)', 100), p('1 Portion (groß)', 150)] },
  { code: 'X634012', names: ['Kartoffelpüree', 'Kartoffelbrei'], portions: [p('1 Portion', 200)] },
  { code: 'C352000', names: ['Reis roh', 'Reis (ungekocht)'], portions: [p('1 Portion', 75)] },
  { code: 'C352032', names: ['Reis', 'Reis gekocht', 'Basmatireis'], portions: [p('1 Faust', 150), p('1 Portion', 200)] },
  { code: 'E401000', names: ['Nudeln roh', 'Pasta (ungekocht)', 'Spaghetti roh'], portions: [p('1 Portion', 100)] },
  { code: 'E401032', names: ['Nudeln', 'Nudeln gekocht', 'Pasta', 'Spaghetti'], portions: [p('1 Faust', 150), p('1 Teller', 250)] },
  { code: 'E510000', names: ['Vollkornnudeln roh'], portions: [p('1 Portion', 100)] },
  { code: 'E500032', names: ['Vollkornnudeln', 'Vollkornnudeln gekocht'], portions: [p('1 Teller', 250)] },
  { code: 'X711512', names: ['Spätzle'], portions: [p('1 Portion', 250)] },
  { code: 'X711412', names: ['Kässpatzen', 'Käsespätzle'], portions: [p('1 Teller', 350)] },
  { code: 'C119200', names: ['Couscous roh'], portions: [p('1 Portion', 75)] },
  { code: 'C119132', names: ['Bulgur', 'Bulgur gekocht'], portions: [p('1 Faust', 150)] },
  { code: 'C118032', names: ['Quinoa', 'Quinoa gekocht'], portions: [p('1 Faust', 150)] },
  { code: 'E606032', names: ['Semmelknödel', 'Knödel'], portions: [p('1 Stück', 120)] },

  // Fleisch, Fisch, Tofu
  { code: 'V416100', names: ['Hähnchenbrust', 'Hähnchenbrust roh', 'Hühnerbrust'], portions: [p('1 Stück', 150), p('1 Handfläche', 120)] },
  { code: 'Y562032', names: ['Hähnchenbrust gebraten', 'Hähnchen gebraten'], portions: [p('1 Stück', 120), p('1 Handfläche', 100)] },
  { code: 'V486100', names: ['Putenbrust', 'Pute'], portions: [p('1 Stück', 150)] },
  { code: 'U010100', names: ['Rinderhack', 'Hackfleisch', 'Rinderhackfleisch'], portions: [p('1 Packung', 500), p('1 Portion', 125)] },
  { code: 'U216100', names: ['Rindersteak', 'Steak'], portions: [p('1 Stück', 200), p('1 Handfläche', 120)] },
  { code: 'U611100', names: ['Schweinefilet'], portions: [p('1 Portion', 150)] },
  { code: 'Y231322', names: ['Wiener Schnitzel', 'Schnitzel'], portions: [p('1 Stück', 150)] },
  { code: 'T410100', names: ['Lachs'], portions: [p('1 Filet', 125)] },
  { code: 'T121100', names: ['Thunfisch'], portions: [p('1 Dose (abgetropft)', 150)] },
  { code: 'T422100', names: ['Forelle'], portions: [p('1 Filet', 125)] },
  { code: 'T753132', names: ['Garnelen', 'Shrimps'], portions: [p('1 Portion', 100)] },
  { code: 'H861000', names: ['Tofu'], portions: [p('1 Packung', 200), p('1 Portion', 100)] },

  // Fette, Nüsse, Samen
  { code: 'Q120000', names: ['Olivenöl', 'Öl'], portions: [p('1 TL', 5), p('1 EL', 10)], liquid: true },
  { code: 'Q180000', names: ['Rapsöl'], portions: [p('1 TL', 5), p('1 EL', 10)], liquid: true },
  { code: 'Q320000', names: ['Sonnenblumenöl'], portions: [p('1 EL', 10)], liquid: true },
  { code: 'H210100', names: ['Mandeln'], portions: [p('1 Handvoll', 30)] },
  { code: 'H120100', names: ['Walnüsse'], portions: [p('1 Handvoll', 30)] },
  { code: 'H130100', names: ['Haselnüsse'], portions: [p('1 Handvoll', 30)] },
  { code: 'H170100', names: ['Cashews', 'Cashewkerne'], portions: [p('1 Handvoll', 30)] },
  { code: 'H110700', names: ['Erdnüsse', 'Erdnüsse gesalzen'], portions: [p('1 Handvoll', 30)] },
  { code: 'H480100', names: ['Chiasamen'], portions: [p('1 EL', 12)] },
  { code: 'H410400', names: ['Leinsamen'], portions: [p('1 EL', 10)] },
  { code: 'H430100', names: ['Sonnenblumenkerne'], portions: [p('1 EL', 10)] },

  // Süßes, Snacks
  { code: 'S530000', names: ['Milchschokolade', 'Schokolade'], portions: [p('1 Riegel/Reihe', 20), p('1 Tafel', 100)] },
  { code: 'S560000', names: ['Zartbitterschokolade'], portions: [p('1 Reihe', 20), p('1 Tafel', 100)] },
  { code: 'S361000', names: ['Gummibärchen', 'Fruchtgummi'], portions: [p('1 Handvoll', 25), p('1 Tüte', 200)] },
  { code: 'K280100', names: ['Chips', 'Kartoffelchips'], portions: [p('1 Handvoll', 25), p('1 Tüte', 175)] },
  { code: 'D630400', names: ['Butterkekse', 'Kekse'], portions: [p('1 Stück', 5)] },
  { code: 'S241000', names: ['Vanilleeis', 'Eis'], portions: [p('1 Kugel', 50)] },
  { code: 'S830000', names: ['Müsliriegel'], portions: [p('1 Riegel', 25)] },
  { code: 'S111000', names: ['Zucker'], portions: [p('1 TL', 5), p('1 Stück Würfelzucker', 3)] },
  { code: 'R141100', names: ['Ketchup'], portions: [p('1 EL', 15)] },
  { code: 'Q991000', names: ['Mayonnaise', 'Mayo'], portions: [p('1 EL', 15)] },

  // Getränke
  { code: 'N120000', names: ['Wasser', 'Mineralwasser'], portions: [p('1 Glas', 250), p('1 Flasche', 500)], liquid: true },
  { code: 'N410100', names: ['Kaffee'], portions: [p('1 Tasse', 150)], liquid: true },
  { code: 'N414000', names: ['Cappuccino'], portions: [p('1 Tasse', 200)], liquid: true },
  { code: 'N330000', names: ['Cola'], portions: [p('1 Glas', 250), p('1 Flasche (0,5 l)', 500)], liquid: true },
  { code: 'F603600', names: ['Orangensaft', 'O-Saft'], portions: [p('1 Glas', 200)], liquid: true },
  { code: 'F110600', names: ['Apfelsaft'], portions: [p('1 Glas', 200)], liquid: true },
  { code: 'P163000', names: ['Bier', 'Pils'], portions: [p('1 Flasche (0,5 l)', 500), p('1 Maß', 1000)], liquid: true },

  // Gerichte
  { code: 'X912033', names: ['Pizza Margherita', 'Pizza'], portions: [p('1 Pizza', 400), p('1 Stück', 100)] },
  { code: 'Y921062', names: ['Döner', 'Döner Kebab'], portions: [p('1 Stück', 400)] },
  { code: 'Y911060', names: ['Hamburger', 'Burger'], portions: [p('1 Stück', 200)] },
  { code: 'Y911160', names: ['Cheeseburger'], portions: [p('1 Stück', 120)] },
  { code: 'X730033', names: ['Lasagne'], portions: [p('1 Portion', 350)] },
  { code: 'X740433', names: ['Spaghetti Bolognese', 'Nudeln mit Bolognese'], portions: [p('1 Teller', 400)] },
  { code: 'Y943032', names: ['Currywurst'], portions: [p('1 Portion', 200)] },
  { code: 'Y944062', names: ['Currywurst mit Pommes'], portions: [p('1 Portion', 450)] },
  { code: 'Y1A1000', names: ['Gulasch'], portions: [p('1 Portion', 300)] },
  { code: 'X7A3000', names: ['Maultaschen'], portions: [p('1 Stück', 70)] },
];

/** Allgemeine Portionen je BLS-Hauptgruppe (erster Buchstabe des Codes). */
export const GROUP_PORTIONS: Record<string, Portion[]> = {
  F: [p('1 Handvoll', 80)],
  G: [p('1 Handvoll', 80), p('1 Portion', 150)],
  Q: [p('1 TL', 5), p('1 EL', 10), p('1 Daumen', 10)],
  H: [p('1 Handvoll', 30)],
  M: [p('1 Daumen (Käse)', 25)],
  N: [p('1 Glas', 200)],
  P: [p('1 Glas', 200)],
  U: [p('1 Handfläche', 120)],
  V: [p('1 Handfläche', 120)],
  T: [p('1 Handfläche', 120)],
  C: [p('1 Faust (gekocht)', 150)],
  E: [p('1 Faust (gekocht)', 150)],
  K: [p('1 Faust', 150)],
  X: [p('1 Portion', 300)],
  Y: [p('1 Portion', 300)],
};

/** Getränke-Gruppen: Mengen in ml statt g. */
export const LIQUID_GROUPS = new Set(['N', 'P']);
