/**
 * Was die Foto-Erkennung unterscheiden kann: Anzeigename, englische
 * Beschreibung für das Bildmodell (CLIP versteht Englisch am besten), der
 * passende BLS-Eintrag für die Nährwerte und eine typische Portion.
 * Neue Klassen hier ergänzen und `npm run photo-labels` ausführen.
 */
export interface PhotoLabel {
  code: string;
  name: string;
  prompt: string;
  grams: number;
}

export const PHOTO_LABELS: PhotoLabel[] = [
  // Gerichte
  { code: 'X740433', name: 'Spaghetti Bolognese', prompt: 'spaghetti bolognese', grams: 400 },
  { code: 'X912033', name: 'Pizza', prompt: 'pizza', grams: 350 },
  { code: 'Y911060', name: 'Burger', prompt: 'hamburger', grams: 200 },
  { code: 'Y921062', name: 'Döner', prompt: 'doner kebab in flatbread', grams: 400 },
  { code: 'X654042', name: 'Pommes', prompt: 'french fries', grams: 150 },
  { code: 'Y944062', name: 'Currywurst mit Pommes', prompt: 'currywurst sausage with curry ketchup and fries', grams: 450 },
  { code: 'Y231322', name: 'Wiener Schnitzel', prompt: 'breaded schnitzel', grams: 180 },
  { code: 'X711412', name: 'Kässpatzen', prompt: 'cheese spaetzle with fried onions', grams: 350 },
  { code: 'X730033', name: 'Lasagne', prompt: 'lasagna', grams: 350 },
  { code: 'X469753', name: 'Chili con Carne', prompt: 'chili con carne', grams: 350 },
  { code: 'Y1A1000', name: 'Gulasch', prompt: 'goulash stew', grams: 300 },
  { code: 'Y352212', name: 'Schweinebraten', prompt: 'sliced roast pork', grams: 200 },
  { code: 'X416713', name: 'Gemüsesuppe', prompt: 'vegetable soup in a bowl', grams: 350 },
  { code: 'X4A1020', name: 'Hühnersuppe', prompt: 'chicken noodle soup', grams: 350 },
  { code: 'Y627112', name: 'Sushi', prompt: 'sushi rolls', grams: 200 },
  { code: 'Y569523', name: 'Hähnchen-Curry', prompt: 'chicken curry', grams: 300 },
  { code: 'X1A2020', name: 'Kartoffelsalat', prompt: 'potato salad', grams: 200 },
  { code: 'X651343', name: 'Bratkartoffeln', prompt: 'pan fried potatoes', grams: 250 },
  { code: 'Y695112', name: 'Fischstäbchen', prompt: 'fish fingers', grams: 150 },
  { code: 'Y036122', name: 'Frikadellen', prompt: 'meatballs', grams: 150 },
  { code: 'X518233', name: 'Gemüsepfanne', prompt: 'stir fried mixed vegetables', grams: 250 },
  { code: 'X070060', name: 'Sandwich', prompt: 'sandwich', grams: 200 },
  { code: 'Y599112', name: 'Wrap', prompt: 'wrap sandwich', grams: 250 },
  { code: 'Y720143', name: 'Rührei', prompt: 'scrambled eggs', grams: 150 },
  { code: 'Y710142', name: 'Spiegelei', prompt: 'fried egg sunny side up', grams: 60 },
  { code: 'X925012', name: 'Pfannkuchen', prompt: 'pancakes', grams: 200 },
  { code: 'X092410', name: 'Müsli mit Milch', prompt: 'muesli with milk in a bowl', grams: 300 },
  { code: 'C133032', name: 'Haferbrei', prompt: 'oatmeal porridge', grams: 300 },
  { code: 'Y881510', name: 'Quark mit Früchten', prompt: 'quark with berries in a bowl', grams: 250 },

  // Beilagen und Grundlagen
  { code: 'C352032', name: 'Reis', prompt: 'cooked white rice', grams: 200 },
  { code: 'E401032', name: 'Nudeln', prompt: 'plain cooked pasta', grams: 250 },
  { code: 'K110132', name: 'Kartoffeln', prompt: 'boiled potatoes', grams: 250 },
  { code: 'X634012', name: 'Kartoffelpüree', prompt: 'mashed potatoes', grams: 200 },
  { code: 'E606032', name: 'Knödel', prompt: 'bread dumplings', grams: 200 },
  { code: 'G105100', name: 'Salat', prompt: 'green salad', grams: 100 },
  { code: 'B101000', name: 'Vollkornbrot', prompt: 'slices of whole grain bread', grams: 100 },
  { code: 'B511000', name: 'Brötchen', prompt: 'bread roll', grams: 60 },
  { code: 'D064000', name: 'Brezel', prompt: 'soft pretzel', grams: 90 },
  { code: 'B254000', name: 'Toast', prompt: 'toast slices', grams: 50 },
  { code: 'D771600', name: 'Croissant', prompt: 'croissant', grams: 60 },

  // Fleisch, Fisch, Eiweiß
  { code: 'Y562032', name: 'Hähnchenbrust', prompt: 'grilled chicken breast', grams: 150 },
  { code: 'Y569122', name: 'Hähnchenschenkel', prompt: 'roasted chicken leg', grams: 200 },
  { code: 'Y134022', name: 'Steak', prompt: 'beef steak', grams: 200 },
  { code: 'Y640312', name: 'Lachs', prompt: 'salmon fillet', grams: 150 },
  { code: 'Y021312', name: 'Bratwurst', prompt: 'grilled bratwurst', grams: 120 },
  { code: 'W211200', name: 'Wiener Würstchen', prompt: 'boiled frankfurter sausages', grams: 100 },
  { code: 'W256100', name: 'Leberkäse', prompt: 'slice of leberkaese meatloaf', grams: 120 },
  { code: 'W424000', name: 'Schinken', prompt: 'sliced ham', grams: 50 },
  { code: 'E111132', name: 'Eier', prompt: 'boiled eggs', grams: 116 },
  { code: 'H861000', name: 'Tofu', prompt: 'tofu cubes', grams: 150 },
  { code: 'M402600', name: 'Käse', prompt: 'slices of cheese', grams: 50 },
  { code: 'M713100', name: 'Quark', prompt: 'quark in a bowl', grams: 250 },
  { code: 'M141300', name: 'Joghurt', prompt: 'yogurt in a bowl', grams: 150 },

  // Obst
  { code: 'F110100', name: 'Apfel', prompt: 'apple', grams: 150 },
  { code: 'F503100', name: 'Banane', prompt: 'banana', grams: 120 },
  { code: 'F130100', name: 'Birne', prompt: 'pear', grams: 160 },
  { code: 'F603100', name: 'Orange', prompt: 'orange fruit', grams: 180 },
  { code: 'F606100', name: 'Mandarine', prompt: 'mandarin oranges', grams: 140 },
  { code: 'F310100', name: 'Weintrauben', prompt: 'grapes', grams: 120 },
  { code: 'F301100', name: 'Erdbeeren', prompt: 'strawberries', grams: 150 },
  { code: 'F304100', name: 'Heidelbeeren', prompt: 'blueberries', grams: 100 },
  { code: 'F302100', name: 'Himbeeren', prompt: 'raspberries', grams: 100 },
  { code: 'F514100', name: 'Kiwi', prompt: 'kiwi fruit', grams: 75 },
  { code: 'F516100', name: 'Mango', prompt: 'mango', grams: 200 },
  { code: 'F501100', name: 'Ananas', prompt: 'pineapple', grams: 150 },
  { code: 'F502100', name: 'Avocado', prompt: 'avocado', grams: 150 },

  // Gemüse
  { code: 'G312132', name: 'Brokkoli', prompt: 'broccoli', grams: 200 },
  { code: 'G620100', name: 'Karotten', prompt: 'carrots', grams: 100 },
  { code: 'G561100', name: 'Tomaten', prompt: 'tomatoes', grams: 120 },
  { code: 'G520100', name: 'Gurke', prompt: 'sliced cucumber', grams: 100 },
  { code: 'G543100', name: 'Paprika', prompt: 'bell pepper', grams: 150 },
  { code: 'K701100', name: 'Champignons', prompt: 'mushrooms', grams: 100 },
  { code: 'G570132', name: 'Mais', prompt: 'sweet corn', grams: 100 },
  { code: 'G760100', name: 'Erbsen', prompt: 'green peas', grams: 100 },
  { code: 'X5A8000', name: 'Grüne Bohnen', prompt: 'green beans', grams: 150 },
  { code: 'G311100', name: 'Blumenkohl', prompt: 'cauliflower', grams: 200 },

  // Snacks, Süßes, Getränke
  { code: 'S530000', name: 'Schokolade', prompt: 'chocolate bar', grams: 50 },
  { code: 'S361000', name: 'Gummibärchen', prompt: 'gummy bears', grams: 50 },
  { code: 'K280100', name: 'Chips', prompt: 'potato chips', grams: 50 },
  { code: 'D630400', name: 'Kekse', prompt: 'cookies', grams: 40 },
  { code: 'D431100', name: 'Kuchen', prompt: 'slice of cake', grams: 100 },
  { code: 'D540200', name: 'Apfelstrudel', prompt: 'apple strudel', grams: 150 },
  { code: 'D741600', name: 'Donut', prompt: 'donut', grams: 70 },
  { code: 'D400800', name: 'Muffin', prompt: 'muffin', grams: 90 },
  { code: 'S241000', name: 'Eis', prompt: 'ice cream scoops', grams: 100 },
  { code: 'H210100', name: 'Nüsse', prompt: 'mixed nuts', grams: 30 },
  { code: 'S830000', name: 'Müsliriegel', prompt: 'granola bar', grams: 25 },
  { code: 'M2H7300', name: 'Shake', prompt: 'milkshake in a glass', grams: 300 },
  { code: 'N414000', name: 'Cappuccino', prompt: 'cappuccino', grams: 200 },
  { code: 'N330000', name: 'Cola', prompt: 'glass of cola', grams: 330 },
  { code: 'F603600', name: 'Orangensaft', prompt: 'glass of orange juice', grams: 200 },
  { code: 'P163000', name: 'Bier', prompt: 'glass of beer', grams: 500 },
];
