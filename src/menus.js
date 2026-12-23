import { FOOD_FOOTPRINTS } from './food-sites.js';

// Names and prices as each shop lists them in the campus ordering app on this
// date. Stationery, plate and parcel charges are left out, repeats are listed
// once and plain spelling slips are corrected.
export const MENU_DATE = '23 December 2026';

const readMenu = (list) => list.trim().split(/\s*[|\n]\s*/).map((entry) => {
  const [, name, price] = entry.match(/^(.+) (\d+)$/);
  return { name, price: Number(price), veg: !MEAT.test(name), ...dishFor(name) };
});

// The app marks some egg and chicken dishes as vegetarian, so the name decides.
const MEAT = /chicken|\begg\b|omelette|kadai|plain biriyani/i;

const JUICE = /juice|soda|^(melon combo|beetroot|carrot|abc|guava|kiwi|amla|cucumber|mango|mosambi|(yellow|red) banana|sapota|grapes|papaya|orange|pineapple|fig|avocado|water ?melon|musk melon|pomegranate|apple|fresh lime|lime others)$/i;

// The first match decides how a dish looks in the hand.
const DISHES = [
  [/water bottle/i, 'bottle', 0xcfe6ee], [/^coke/i, 'bottle', 0x3a1410], [/badam milk$/i, 'bottle', 0xf0dfa6], [/bounce/i, 'bottle', 0xe59a2c],
  [/^ice cream/i, 'cone', 0x7a5138], [/brownie|cake/i, 'cake', 0x4a2a1c], [/chips/i, 'packet', 0x5aa53a], [/^chocolate$/i, 'packet', 0x5b2d83],
  [/biscuit/i, 'biscuit', 0xc9924e], [/shake|mojito|lassi|falooda|buttermilk|^cold /i, 'glass'], [JUICE, 'glass'],
  [/\btea\b|coffee|hot (chocolate|boost|horlicks)|^milk$/i, 'cup'],
  [/popcorn|sweetcorn|corn soup/i, 'bowl', 0xf0c23c], [/fruit salad/i, 'bowl', 0xe0663a], [/tomato soup|hot and sour/i, 'bowl', 0xb23a1c], [/soup/i, 'bowl', 0xb79a56],
  [/(pani|bhel|masala|thai) poori|samosa chat/i, 'bowl', 0xc68a35],
  [/noodles|maggi|pasta|macaroni/i, 'noodles', 0xdca64a],
  [/curd rice|pongal/i, 'rice', 0xf1ead6], [/biriyani|biryani|sambar/i, 'rice', 0xd08a35], [/rice|pulao/i, 'rice', 0xe6cf98],
  [/dosa|ghee roast/i, 'dosa', 0xd19a4c], [/frankie|roll/i, 'dosa', 0xb9793a],
  [/omelette/i, 'round', 0xf0c14a], [/poori|parotta|chapathi/i, 'round', 0xdcae6a],
  [/sandwich/i, 'sandwich', 0xc58a45], [/burger/i, 'burger', 0xc07a35],
  [/momos/i, 'bites', 0xf3ead8], [/chilli chicken/i, 'bites', 0xa63a1c], [/samosa|puff|cutlet|nuggets|fries|vadai/i, 'bites', 0xc98338],
];
const LIQUIDS = [
  [/white chocolate/i, 0xf2e6cc],
  [/chocolate|boost|snickers|bourbon|oreo/i, 0x5f3a27], [/coffee/i, 0x9a6a43], [/black tea/i, 0x8a3318], [/green tea/i, 0xa9b23f], [/\btea\b/i, 0xb77c4a],
  [/horlicks|caramel|butterscotch|dates|fig|chikku|sapota/i, 0xcfa374], [/blueberry|blackcurrant|grape/i, 0x6d4a8c],
  [/rose|strawberry|dragon red/i, 0xe58aa8], [/water ?melon|beetroot|abc|pomegranate/i, 0xc42f3a], [/kiwi|green apple|avocado|pista|guava|cucumber|amla/i, 0x9cc06a],
  [/mango|orange|papaya|carrot|musk ?melon|melon combo|mixed fruit|special falooda/i, 0xf0a13a], [/pineapple|mosambi|banana|sharjah|custard/i, 0xf0dc8a],
  [/lemon|lime|litchi/i, 0xe9efc4], [/cocktail/i, 0x3f9fc4], [/apple/i, 0xe4c98f],
];

export function dishFor(name) {
  const [, kind, color] = DISHES.find(([test]) => test.test(name)) || [];
  if (!kind) return { kind: null, color: null };
  return { kind, color: color ?? (LIQUIDS.find(([test]) => test.test(name))?.[1] ?? 0xf4efe2) };
}

export const SECTIONS = [
  ['Meals', ['rice', 'noodles', 'dosa', 'round']], ['Snacks and soups', ['bites', 'bowl', 'sandwich', 'burger']],
  ['Hot drinks', ['cup']], ['Juices, shakes and cold drinks', ['glass', 'bottle']], ['Sweets and packets', ['cone', 'cake', 'packet', 'biscuit']],
];

// Local x of each bay in the canteen row, and of the nearest table in the front
// row. buildFoodCourts draws the signs and tables there.
export const SHOPS = [
  { id: 'cassandra', name: 'Cassandra', x: -12, table: -12.6, items: readMenu(`
    Filter Coffee 18 | Milk 15 | Hot Chocolate 25 | Tea Parcel 250 ml 50 | Filter Coffee Parcel 250 ml 55
    Cold Coffee 50 | Cold Boost 50 | Rose Milk Shake 40 | Chocolate Milk Shake 60
    Lemon Juice 25 | Lemon Soda 30 | Watermelon Juice 35 | Pineapple Juice 35 | Mosambi Juice 40 | Water Bottle 1 L 20
    Mini Samosa 15 | Samosa Onion 15 | Samosa Chat 25 | Pani Poori 25 | Bhel Poori 30 | Masala Poori 30 | Thai Poori 30 | Popcorn Cheese 40`) },
  { id: 'cafe', name: 'Engineer\u2019s Cafe\u2019s Corner', x: -6, table: -7.4, items: readMenu(`
    Dosa 2 pcs 40 | Poori 4 pcs 50 | Chapathi 3 pcs 50 | Egg Omelette Single 25 | Egg Omelette Double 50 | Bread Omelette 50
    Plain Maggi 50 | Egg Maggi 60 | Cheese Maggi 70 | Chicken Maggi 90
    Cheese Macaroni Pasta 80 | Mushroom Penne Pasta 80 | Indian Masala Penne Pasta 80 | Cheese Tomato Pasta 80
    Frankie Paneer 70 | Frankie Chicken 100 | Veg Roll 40 | Chicken Roll 50
    Veg Sandwich Single 60 | Veg Sandwich Club 90 | Corn Sandwich Single 65 | Corn Sandwich Club 100
    Paneer Sandwich Single 75 | Paneer Sandwich Club 110 | Chicken Sandwich Single 100 | Chicken Sandwich Club 150
    Burger Paneer 110 | Burger Chicken 120 | French Fries 70 | Chicken Nuggets 90 | Momos Veg 80 | Momos Chicken 100
    Veg Puff 25 | Egg Puff 30 | Samosa 20 | Samosa Mini 15 | Chicken Samosa Mini 25 | Veg Cutlet 15 | Sweetcorn 40
    Tomato Soup 40 | Vegetable Soup 40 | Mushroom Soup 50 | Broccoli Soup 50 | Sweet Corn Soup 50 | Hot and Sour Soup 50 | Fruit Salad 70
    Coffee 20 | Black Tea 15 | Green Tea 20 | Milk 18 | Hot Boost 25 | Hot Horlicks 25 | Tea or Coffee Parcel 65 | Hot Boost or Horlicks Parcel 70
    Fresh Lime 40 | Lime Others 50 | Buttermilk 25 | Cold Coffee 55 | Cold Boost 55 | Cold Horlicks 55
    Watermelon 50 | Amla 60 | Beetroot 60 | Cucumber 60 | Papaya 60 | Yellow Banana 60 | Apple 70 | Carrot 70 | Fig 70 | Grapes 70 | Guava 70
    Mosambi 70 | Pineapple 70 | Sapota 70 | Mango 80 | Melon Combo 80 | Orange 80 | Pomegranate 80 | Red Banana 80 | ABC 100 | Avocado 100 | Kiwi 100
    Lassi Plain 50 | Lassi Flavoured 60 | Fruit Lassi 80 | Lassi with Icecream 90 | Dry Fruit Lassi 100
    Mango Falooda 130 | Fruit Falooda 140 | Special Falooda 150 | Dry Fruit Falooda 170
    Grape Mojito 80 | Green Apple Mojito 80 | Kiwi Mojito 80 | Litchi Mojito 80 | Orange Mojito 80 | Pineapple Mojito 80 | Strawberry Mojito 80 | Special Cocktail Mojito 80
    Papaya Milkshake 60 | Apple Milkshake 70 | Banana Milkshake 70 | Chikku Milkshake 70 | Fig Milkshake 70 | Guava Milkshake 70 | Muskmelon Milkshake 70 | Rose Milkshake 70
    Caramel Milkshake 80 | Custard Apple Milkshake 80 | Dragon White Milkshake 80 | Mango Milkshake 80 | Red Banana Milkshake 80
    Badam Milkshake 90 | Dragon Red Milkshake 90 | Mixed Fruit Milkshake 90 | Sharjah Milkshake 90 | Vanilla Creamshake 90
    Avocado Milkshake 100 | Blackcurrant Milkshake 100 | Blueberry Milkshake 100 | Bourbon Milkshake 100 | Butterscotch Milkshake 100 | Chocolate Milkshake 100
    Dates Milkshake 100 | Oreo Milkshake 100 | Pista Milkshake 100 | Snickers Milkshake 100 | Strawberry Milkshake 100 | White Chocolate Milkshake 100
    Dark Chocolate Milkshake 110 | Dry Fruit Milkshake 120 | Milkshake 130
    Bounce Juice 12 | Coke, Fanta, Sprite or Thums Up 20 | Water Bottle 500 ml 10 | Water Bottle 1 L 20 | Water Bottle 2 L 35 | Water Bottle 5 L 70
    Ice Cream 20 | Ice Cream 25 | Ice Cream 30 | Ice Cream 35 | Ice Cream 40 | Ice Cream 45 | Ice Cream 50
    Brownie 50 | Brownie with Ice Cream 100 | Cake 15 | Biscuit 7 | Chocolate 2 | Chocolate 5`) },
  { id: 'sankar', name: 'Sankar Catering', x: 0, table: 2.6, items: readMenu(`
    Pongal 50 | Poori 50 | Medhu Vadai 12 | Egg Dosa 60 | Karam Dosa 60 | Podi Dosa 60 | Ghee Roast 65 | Double Egg Dosa 70 | Ghee Podi Dosa 75
    Parotta 2 pcs 50 | Variety Rice 50 | Veg Pulao 100 | Chicken Biryani 120 | Chilli Chicken 120
    Gobi Fried Rice 90 | Egg Fried Rice 90 | Chicken Fried Rice 105
    Veg Noodles 80 | Gobi Noodles 90 | Egg Noodles 90 | Mushroom Noodles 100 | Chicken Noodles 105 | Water Bottle 20`) },
  { id: 'gg', name: 'GG Restaurant', x: 6, table: 7.4, items: readMenu(`
    Curd Rice 50 | Sambar Rice 50 | Variety Rice 50 | Plain Biriyani 90 | Veg Biriyani 90 | Egg Biriyani 110 | Chicken Biriyani 120 | Chicken 65 Biriyani 130 | Kadai Biriyani 140
    Veg Fried Rice 90 | Gobi Fried Rice 100 | Egg Fried Rice 100 | Mushroom Rice 120 | Paneer Fried Rice 120 | Chicken Fried Rice 120
    Veg Noodles 90 | Gobi Noodles 100 | Egg Noodles 100 | Mushroom Noodles 120 | Paneer Noodles 120 | Chicken Noodles 120
    Tea 15 | Coffee 20 | Lemon Juice 30 | Lemon Soda 40 | Grape Juice 50 | Mosambi 50 | Musk Melon 50 | Pineapple 50 | Water Melon 50
    Badam Milk 35 | Coke 20 | Water Bottle 20 | Butter Biscuits 6 | Winkies Cake 50 | Too Yumm Chips 50`) },
];

const court = FOOD_FOOTPRINTS.find((f) => f.id === 'secFood');

// The shop whose counter the walker stands at, in the aisle before the row.
export function shopAt({ x, z }) {
  const dx = x - court.x, dz = z - court.z;
  const along = dx * court.ux + dz * court.uz, out = -dx * court.uz + dz * court.ux;
  if (out < 5.9 || out > 7.6) return null;
  return SHOPS.find((shop) => Math.abs(along - shop.x) < 2.95) || null;
}
