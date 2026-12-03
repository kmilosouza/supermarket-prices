// "Produtos principais": common products the user can tick in "A minha lista". Each one has tuned
// matching rules and a fixed pack size (like the cabaz básico items), so every store is compared
// on the same product. Anything else is added through the search.

import { BASKET_ITEMS, type BasketItem } from "./basket";

const EXTRA_ITEMS: BasketItem[] = [
  {
    id: "leite-magro",
    label: "Leite UHT magro 1 L",
    query: "leite uht magro",
    include: ["leite", "magro"],
    exclude: ["lactose", "chocolate", "achocolatado", "vegetal", "bebida", "po", "proteina", "biologico", "bio", "meio"],
    size: { min: 1, max: 1, unit: "L" },
  },
  {
    id: "cotovelinhos",
    label: "Massa cotovelinhos 500 g",
    query: "massa cotovelinhos 500g",
    include: ["cotovelinhos"],
    exclude: ["integral", "sem gluten", "biologico", "bio", "fresca"],
    size: { min: 0.5, max: 0.5, unit: "kg" },
  },
  {
    id: "iogurte",
    label: "Iogurte natural (pack 4)",
    query: "iogurte natural",
    include: ["iogurte", "natural"],
    exclude: ["grego", "acucar", "acucarado", "acucarados", "liquido", "magro", "biologico", "bio", "vegetal", "soja", "lactose", "kefir"],
    // 4 × 120 g or 4 × 125 g
    size: { min: 0.48, max: 0.5, unit: "kg" },
  },
  {
    id: "queijo",
    label: "Queijo flamengo fatiado 200 g",
    query: "queijo flamengo fatiado",
    include: ["queijo", "flamengo"],
    exclude: ["light", "magro", "barra", "bola", "ralado", "cubos", "lactose"],
    size: { min: 0.2, max: 0.2, unit: "kg" },
  },
  {
    id: "fiambre",
    label: "Fiambre fatiado 200 g",
    query: "fiambre fatiado",
    include: ["fiambre"],
    exclude: ["peru", "frango", "pizza", "tosta", "sandes", "croissant", "folhado", "vegetal"],
    size: { min: 0.2, max: 0.2, unit: "kg" },
  },
  {
    id: "polpa",
    label: "Polpa de tomate 500 g",
    query: "polpa de tomate",
    include: ["polpa", "tomate"],
    exclude: ["biologico", "bio", "manjericao", "alho", "cebola", "ervas", "picante"],
    size: { min: 0.5, max: 0.5, unit: "kg" },
  },
  {
    id: "detergente",
    label: "Detergente da loiça 1 L",
    query: "detergente loiça",
    include: ["detergente", "loica"],
    exclude: ["maquina", "pastilhas", "capsulas", "po", "gel maquina", "abrilhantador", "sal"],
    size: { min: 1, max: 1, unit: "L" },
  },
  {
    id: "pasta-dentes",
    label: "Pasta de dentes 75 ml",
    query: "pasta de dentes",
    include: ["pasta", "dentes"],
    exclude: ["infantil", "kids", "junior", "escova", "pack", "duplo"],
    size: { min: 0.075, max: 0.075, unit: "L" },
  },
];

const ORDER = [
  "leite", "leite-magro", "arroz", "esparguete", "cotovelinhos", "azeite", "oleo", "acucar", "farinha", "sal",
  "cafe", "manteiga", "iogurte", "queijo", "fiambre", "atum", "polpa", "bolacha", "detergente", "pasta-dentes",
];

const byId = new Map([...BASKET_ITEMS, ...EXTRA_ITEMS].map((i) => [i.id, i]));

/** The products shown in the "Produtos principais" panel, in display order. */
export const MAIN_PRODUCTS: BasketItem[] = ORDER.map((id) => byId.get(id)!);

/** A main product by id (only those shown in the panel). */
export const mainProduct = (id: string): BasketItem | undefined => (ORDER.includes(id) ? byId.get(id) : undefined);
