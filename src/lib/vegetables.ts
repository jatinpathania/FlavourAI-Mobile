/**
 * Vegetables and pantry staples the week planner offers. Copied from the web's
 * `lib/kitchen/vegetables.js` (same ids, so a synced pantry matches). The server
 * checks the plan against the same catalogue, so names must stay identical.
 */

export type VegetableGroup = 'everyday' | 'leafy' | 'gourds' | 'pods' | 'roots' | 'other';
export type Vegetable = { id: string; name: string; hindi: string; emoji: string; group: VegetableGroup; aliases: string[] };
export type Staple = { id: string; name: string; emoji: string; default: boolean };

export const VEGETABLE_GROUPS: { id: VegetableGroup; label: string }[] = [
  { id: 'everyday', label: 'Everyday basics' },
  { id: 'leafy', label: 'Leafy greens & herbs' },
  { id: 'gourds', label: 'Gourds & squashes' },
  { id: 'pods', label: 'Beans & pods' },
  { id: 'roots', label: 'Roots & tubers' },
  { id: 'other', label: 'More vegetables' },
];

export const VEGETABLES: Vegetable[] = [
  { id: 'onion', name: 'Onion', hindi: 'Pyaz', emoji: '🧅', group: 'everyday', aliases: ['onion', 'onions', 'pyaz', 'pyaaz', 'kanda', 'do pyaza'] },
  { id: 'tomato', name: 'Tomato', hindi: 'Tamatar', emoji: '🍅', group: 'everyday', aliases: ['tomato', 'tomatoes', 'tamatar', 'tamater'] },
  { id: 'potato', name: 'Potato', hindi: 'Aloo', emoji: '🥔', group: 'everyday', aliases: ['potato', 'potatoes', 'aloo', 'alu', 'batata'] },
  { id: 'garlic', name: 'Garlic', hindi: 'Lehsun', emoji: '🧄', group: 'everyday', aliases: ['garlic', 'lehsun', 'lahsun', 'lasun'] },
  { id: 'ginger', name: 'Ginger', hindi: 'Adrak', emoji: '🫚', group: 'everyday', aliases: ['ginger', 'adrak'] },
  { id: 'green-chilli', name: 'Green chilli', hindi: 'Hari mirch', emoji: '🌶️', group: 'everyday', aliases: ['green chilli', 'green chillies', 'green chili', 'green chilies', 'hari mirch', 'mirchi'] },
  { id: 'lemon', name: 'Lemon', hindi: 'Nimbu', emoji: '🍋', group: 'everyday', aliases: ['lemon', 'lemons', 'nimbu', 'lime'] },
  { id: 'spinach', name: 'Spinach', hindi: 'Palak', emoji: '🥬', group: 'leafy', aliases: ['spinach', 'palak'] },
  { id: 'fenugreek', name: 'Fenugreek leaves', hindi: 'Methi', emoji: '🌿', group: 'leafy', aliases: ['methi', 'fenugreek leaves', 'fresh fenugreek'] },
  { id: 'coriander', name: 'Coriander leaves', hindi: 'Dhaniya patta', emoji: '🌿', group: 'leafy', aliases: ['coriander leaves', 'fresh coriander', 'cilantro', 'dhaniya patta', 'hara dhaniya'] },
  { id: 'mint', name: 'Mint', hindi: 'Pudina', emoji: '🌱', group: 'leafy', aliases: ['mint', 'pudina'] },
  { id: 'mustard-greens', name: 'Mustard greens', hindi: 'Sarson', emoji: '🥬', group: 'leafy', aliases: ['sarson', 'mustard greens', 'sarson ka saag'] },
  { id: 'bathua', name: 'Bathua', hindi: 'Bathua', emoji: '🌿', group: 'leafy', aliases: ['bathua'] },
  { id: 'spring-onion', name: 'Spring onion', hindi: 'Hara pyaz', emoji: '🌱', group: 'leafy', aliases: ['spring onion', 'spring onions', 'scallion', 'scallions', 'hara pyaz'] },
  { id: 'curry-leaves', name: 'Curry leaves', hindi: 'Kadi patta', emoji: '🍃', group: 'leafy', aliases: ['curry leaves', 'kadi patta', 'kadhi patta'] },
  { id: 'lettuce', name: 'Lettuce', hindi: 'Salad patta', emoji: '🥬', group: 'leafy', aliases: ['lettuce'] },
  { id: 'bottle-gourd', name: 'Bottle gourd', hindi: 'Lauki', emoji: '🥒', group: 'gourds', aliases: ['bottle gourd', 'lauki', 'ghiya', 'dudhi'] },
  { id: 'ridge-gourd', name: 'Ridge gourd', hindi: 'Turai', emoji: '🥒', group: 'gourds', aliases: ['ridge gourd', 'turai', 'tori', 'turiya'] },
  { id: 'bitter-gourd', name: 'Bitter gourd', hindi: 'Karela', emoji: '🥒', group: 'gourds', aliases: ['bitter gourd', 'karela', 'bitter melon'] },
  { id: 'pumpkin', name: 'Pumpkin', hindi: 'Kaddu', emoji: '🎃', group: 'gourds', aliases: ['pumpkin', 'kaddu', 'sitaphal'] },
  { id: 'cucumber', name: 'Cucumber', hindi: 'Kheera', emoji: '🥒', group: 'gourds', aliases: ['cucumber', 'cucumbers', 'kheera', 'khira'] },
  { id: 'tinda', name: 'Round gourd', hindi: 'Tinda', emoji: '🟢', group: 'gourds', aliases: ['tinda', 'round gourd', 'apple gourd'] },
  { id: 'parwal', name: 'Pointed gourd', hindi: 'Parwal', emoji: '🥒', group: 'gourds', aliases: ['parwal', 'pointed gourd', 'parval'] },
  { id: 'zucchini', name: 'Zucchini', hindi: 'Zucchini', emoji: '🥒', group: 'gourds', aliases: ['zucchini', 'courgette', 'courgettes'] },
  { id: 'peas', name: 'Green peas', hindi: 'Matar', emoji: '🫛', group: 'pods', aliases: ['peas', 'green peas', 'matar', 'mattar', 'mutter'] },
  { id: 'green-beans', name: 'Green beans', hindi: 'Phaliyan', emoji: '🫛', group: 'pods', aliases: ['green beans', 'french beans', 'beans sabzi', 'phaliyan', 'beans poriyal'] },
  { id: 'okra', name: 'Okra', hindi: 'Bhindi', emoji: '🫛', group: 'pods', aliases: ['okra', 'bhindi', 'ladyfinger', 'lady finger', "lady's finger", 'ladies finger'] },
  { id: 'cluster-beans', name: 'Cluster beans', hindi: 'Gawar', emoji: '🫛', group: 'pods', aliases: ['gawar', 'guar', 'cluster beans'] },
  { id: 'broad-beans', name: 'Broad beans', hindi: 'Sem', emoji: '🫛', group: 'pods', aliases: ['broad beans', 'sem phali'] },
  { id: 'drumstick', name: 'Drumstick', hindi: 'Sahjan', emoji: '🥢', group: 'pods', aliases: ['drumstick', 'drumsticks', 'sahjan', 'moringa', 'murungakkai'] },
  { id: 'carrot', name: 'Carrot', hindi: 'Gajar', emoji: '🥕', group: 'roots', aliases: ['carrot', 'carrots', 'gajar'] },
  { id: 'radish', name: 'Radish', hindi: 'Mooli', emoji: '🥕', group: 'roots', aliases: ['radish', 'mooli', 'muli'] },
  { id: 'beetroot', name: 'Beetroot', hindi: 'Chukandar', emoji: '🫜', group: 'roots', aliases: ['beetroot', 'beet', 'beets', 'chukandar'] },
  { id: 'sweet-potato', name: 'Sweet potato', hindi: 'Shakarkandi', emoji: '🍠', group: 'roots', aliases: ['sweet potato', 'sweet potatoes', 'shakarkandi'] },
  { id: 'colocasia', name: 'Colocasia', hindi: 'Arbi', emoji: '🟤', group: 'roots', aliases: ['arbi', 'colocasia', 'taro'] },
  { id: 'yam', name: 'Yam', hindi: 'Suran / Jimikand', emoji: '🟤', group: 'roots', aliases: ['yam', 'suran', 'jimikand', 'elephant foot yam'] },
  { id: 'raw-banana', name: 'Raw banana', hindi: 'Kachcha kela', emoji: '🍌', group: 'roots', aliases: ['raw banana', 'kachcha kela', 'kacha kela', 'plantain'] },
  { id: 'cauliflower', name: 'Cauliflower', hindi: 'Phool gobi', emoji: '🥦', group: 'other', aliases: ['cauliflower', 'gobi', 'gobhi', 'phool gobi', 'phool gobhi'] },
  { id: 'cabbage', name: 'Cabbage', hindi: 'Patta gobi', emoji: '🥬', group: 'other', aliases: ['cabbage', 'patta gobi', 'patta gobhi', 'band gobhi', 'bandh gobi'] },
  { id: 'brinjal', name: 'Brinjal', hindi: 'Baingan', emoji: '🍆', group: 'other', aliases: ['brinjal', 'eggplant', 'aubergine', 'baingan', 'baigan', 'bharwan baingan'] },
  { id: 'capsicum', name: 'Capsicum', hindi: 'Shimla mirch', emoji: '🫑', group: 'other', aliases: ['capsicum', 'bell pepper', 'bell peppers', 'shimla mirch'] },
  { id: 'mushroom', name: 'Mushroom', hindi: 'Khumb', emoji: '🍄', group: 'other', aliases: ['mushroom', 'mushrooms', 'khumb'] },
  { id: 'corn', name: 'Sweet corn', hindi: 'Makka / Bhutta', emoji: '🌽', group: 'other', aliases: ['sweet corn', 'corn', 'bhutta', 'makai', 'makka'] },
  { id: 'broccoli', name: 'Broccoli', hindi: 'Broccoli', emoji: '🥦', group: 'other', aliases: ['broccoli'] },
  { id: 'jackfruit', name: 'Raw jackfruit', hindi: 'Kathal', emoji: '🟢', group: 'other', aliases: ['jackfruit', 'kathal', 'kathhal'] },
  { id: 'baby-corn', name: 'Baby corn', hindi: 'Baby corn', emoji: '🌽', group: 'other', aliases: ['baby corn'] },
];

export const STAPLES: Staple[] = [
  { id: 'rice', name: 'Rice', emoji: '🍚', default: true },
  { id: 'atta', name: 'Wheat flour (atta)', emoji: '🌾', default: true },
  { id: 'dal', name: 'Dal / lentils', emoji: '🫘', default: true },
  { id: 'besan', name: 'Besan (gram flour)', emoji: '🟡', default: true },
  { id: 'suji', name: 'Suji (semolina)', emoji: '🥣', default: true },
  { id: 'poha', name: 'Poha', emoji: '🍚', default: true },
  { id: 'curd', name: 'Curd / yogurt', emoji: '🥛', default: true },
  { id: 'milk', name: 'Milk', emoji: '🥛', default: true },
  { id: 'chana', name: 'Chickpeas / rajma', emoji: '🫘', default: false },
  { id: 'paneer', name: 'Paneer', emoji: '🧀', default: false },
  { id: 'eggs', name: 'Eggs', emoji: '🥚', default: false },
  { id: 'bread', name: 'Bread', emoji: '🍞', default: false },
  { id: 'oats', name: 'Oats', emoji: '🥣', default: false },
  { id: 'pasta', name: 'Pasta / noodles', emoji: '🍝', default: false },
  { id: 'peanuts', name: 'Peanuts', emoji: '🥜', default: false },
  { id: 'coconut', name: 'Coconut', emoji: '🥥', default: false },
  { id: 'chicken', name: 'Chicken', emoji: '🍗', default: false },
];

export const DEFAULT_STAPLES = STAPLES.filter((s) => s.default).map((s) => s.id);

const names = (v: Vegetable) => [v.name, v.hindi, ...v.aliases].map((s) => s.toLowerCase());

/** Vegetables whose English, Hindi or other name contains the query ("aloo", "palak"). */
export function searchVegetables(query: string): Vegetable[] {
  const q = query.trim().toLowerCase();
  return q ? VEGETABLES.filter((v) => names(v).some((s) => s.includes(q))) : VEGETABLES;
}

/** The catalogue entry a typed name refers to, if any ("Aloo" → potato). */
export function findVegetable(name: string): Vegetable | null {
  const n = name.trim().toLowerCase();
  return n ? (VEGETABLES.find((v) => names(v).includes(n)) ?? null) : null;
}
