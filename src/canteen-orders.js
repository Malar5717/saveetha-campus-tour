import * as THREE from 'three';
import { SECTIONS, MENU_DATE, shopAt } from './menus.js';
import { buildMeal } from './meals.js';
import { surfaceHeightAt } from './collision.js';

export const BITES = 6;
export const BITE_TIME = 1.15;
// From the hips over the near edge of a table, where a plate is set down.
const TABLE_REACH = .44;

const smooth = (a, b, t) => THREE.MathUtils.smoothstep(t, a, b);

// Eating one meal: the hand goes to the mouth and back once for every bite.
export function eatStep(meal, dt) {
  const before = Math.floor(meal.t / BITE_TIME + .5);
  meal.t += dt;
  const phase = meal.t / BITE_TIME % 1;
  const taken = Math.min(BITES, Math.floor(meal.t / BITE_TIME + .5));
  meal.left = 1 - taken / BITES;
  meal.bite = smooth(.12, .42, phase) * (1 - smooth(.58, .92, phase));
  return { swallowed: taken > before, done: meal.t >= BITES * BITE_TIME };
}

// Height of a table top in front of a seated walker, or null.
export function tableAhead(walk) {
  const s = walk.seated;
  if (!s) return null;
  const x = walk.pos.x - Math.sin(s.yaw) * TABLE_REACH, z = walk.pos.z - Math.cos(s.yaw) * TABLE_REACH;
  const y = surfaceHeightAt({ x, z }, 0, walk.world, s.y + .5);
  return y > s.y + .15 ? { x, y, z } : null;
}

export function createOrders({ scene, camera, walk, avatar, dialog, button, hint }) {
  const label = button.querySelector('span');
  const heading = dialog.querySelector('h2'), list = dialog.querySelector('[data-menu="list"]');
  const search = dialog.querySelector('input'), back = dialog.querySelector('[data-menu="back"]');
  const none = dialog.querySelector('[data-menu="none"]');
  dialog.querySelector('[data-menu="date"]').textContent = MENU_DATE;
  let shop = null, meal = null, active = false, greeted = null;
  const hand = new THREE.Vector3(), spot = new THREE.Vector3();
  const morsel = new THREE.Mesh(new THREE.SphereGeometry(.014, 7, 5), new THREE.MeshStandardMaterial({ roughness: .7 }));
  morsel.visible = false;
  scene.add(morsel);

  function clear() {
    meal?.dish.dispose();
    meal = null;
    morsel.visible = false;
    walk.carry = null;
    walk.handsFull = false;
  }

  function serve(item) {
    clear();
    const dish = buildMeal(item);
    scene.add(dish.group);
    meal = { item, dish, t: 0, left: 1, bite: 0, eating: false, hold: 0, reach: 0, rest: 0, seated: false };
    morsel.material.color.setHex(item.color);
    walk.handsFull = true;
    walk.stopGesture();
    hint(`${item.name} in hand. Sit at a table to ${dish.drink ? 'drink' : 'eat'}.`, 6000);
  }

  function fill(at) {
    heading.textContent = at.name;
    search.value = '';
    list.replaceChildren(...SECTIONS.map(([title, kinds]) => {
      const items = at.items.filter((item) => kinds.includes(item.kind));
      if (!items.length) return null;
      const section = document.createElement('section'), h = document.createElement('h3'), grid = document.createElement('div');
      h.textContent = title;
      for (const item of items) {
        const b = document.createElement('button'), mark = document.createElement('i'), name = document.createElement('span'), price = document.createElement('b');
        b.type = 'button';
        b.dataset.name = item.name.toLowerCase();
        mark.className = item.veg ? 'veg' : 'nonveg';
        mark.setAttribute('role', 'img');
        mark.setAttribute('aria-label', item.veg ? 'Vegetarian' : 'Non-vegetarian');
        name.textContent = item.name;
        price.textContent = `\u20b9${item.price}`;
        b.append(mark, name, price);
        b.addEventListener('click', () => { dialog.close(); serve(item); });
        grid.append(b);
      }
      section.append(h, grid);
      return section;
    }).filter(Boolean));
    filter();
    list.scrollTop = 0;
  }

  function filter() {
    const wanted = search.value.trim().toLowerCase();
    let found = 0;
    for (const section of list.children) {
      let shown = 0;
      for (const b of section.querySelectorAll('button')) shown += !(b.hidden = !b.dataset.name.includes(wanted));
      section.hidden = !shown;
      found += shown;
    }
    none.hidden = found > 0;
  }

  function open() {
    if (dialog.open || !shop) return;
    if (document.pointerLockElement) document.exitPointerLock();
    walk.held.clear();
    walk.run = false;
    fill(shop);
    back.hidden = !meal;
    dialog.showModal();
  }

  function use() {
    if (!active) return;
    if (meal && walk.seated) {
      if (!meal.eating) { meal.eating = true; sync(); }
    } else if (shop && !walk.seated && !walk.ride) open();
    else if (meal) hint(`Sit on a bench first, then ${meal.dish.drink ? 'drink' : 'eat'} it there.`, 3500);
  }

  function sync() {
    const eat = Boolean(meal && (walk.seated || !shop));
    button.hidden = !active || Boolean(walk.ride) || !(meal ? !meal.eating : shop && !walk.seated);
    const text = eat ? (meal.dish.drink ? 'Drink' : 'Eat') : 'Menu';
    if (label.textContent !== text) {
      label.textContent = text;
      button.title = `${text} (O)`;
    }
  }

  button.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    use();
  });
  button.addEventListener('click', (e) => { if (e.detail === 0) use(); });
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyO' || e.repeat || e.altKey || e.ctrlKey || e.metaKey || !active) return;
    if (e.target.closest?.('input,select,textarea,dialog')) return;
    e.preventDefault();
    use();
  });
  // Letters typed into the search must not steer the walker behind the menu.
  dialog.addEventListener('keydown', (e) => e.stopPropagation());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  search.addEventListener('input', filter);
  back.addEventListener('click', () => { dialog.close(); clear(); });
  walk.onHandsFull = () => hint('Your hands are full. Finish the food or hand it back at the counter.', 3500);

  function place(dt) {
    const { dish } = meal, ease = dt > 0 ? 1 - Math.exp(-9 * dt) : 1;
    const table = dish.onPlate && walk.thirdPerson ? tableAhead(walk) : null;
    meal.rest += ((table ? 1 : 0) - meal.rest) * ease;
    meal.hold += (1 - meal.hold) * ease;
    meal.reach += ((dish.onPlate && meal.eating ? 1 : 0) - meal.reach) * ease;
    if (table) meal.table = table;
    // The avatar reads this on its next update.
    walk.carry = { side: dish.onPlate ? 'left' : 'right', hold: meal.hold * (1 - meal.rest), reach: meal.reach, bite: meal.bite };
    const { group } = dish;
    if (walk.thirdPerson) {
      const yaw = walk.avatarYaw;
      avatar.hand(dish.onPlate ? 'left' : 'right', spot);
      // A plate rests on the palm, and a drink stands clear in front of the fist.
      const ahead = dish.onPlate ? .07 : .055;
      spot.add(hand.set(-Math.sin(yaw) * ahead, dish.onPlate ? .03 : .035 - .02 * meal.bite, -Math.cos(yaw) * ahead));
      if (meal.table) spot.lerp(hand.set(meal.table.x, meal.table.y, meal.table.z), meal.rest);
      group.position.copy(spot);
      // A glass tips towards the face as it is emptied.
      group.rotation.set(dish.onPlate ? 0 : meal.bite * (dish.drink ? .75 : .35), yaw, 0, 'YXZ');
      morsel.visible = dish.onPlate && meal.eating && meal.t / BITE_TIME % 1 > .06 && meal.t / BITE_TIME % 1 < .5;
      if (morsel.visible) {
        avatar.hand('right', morsel.position);
        morsel.position.y += .03;
      }
    } else {
      // In first person the food stays at the lower edge of the view.
      const lift = dish.onPlate ? meal.bite * .03 : meal.bite;
      spot.set(.16 * Math.min(1, camera.aspect) * (1 - lift), -.25 + .13 * lift, (dish.onPlate ? -.66 : -.5) + .12 * lift).applyEuler(camera.rotation).add(camera.position);
      group.position.copy(spot);
      group.rotation.set(dish.onPlate ? .25 : lift * (dish.drink ? .75 : .35), camera.rotation.y, 0, 'YXZ');
      morsel.visible = false;
    }
  }

  return {
    get meal() { return meal; },
    serve,
    clear,
    update(dt, walking) {
      if (active !== walking) {
        active = walking;
        if (!active) { clear(); if (dialog.open) dialog.close(); greeted = null; }
      }
      shop = active ? shopAt(walk.pos) : null;
      if (shop && !meal && !walk.seated && !walk.ride && greeted !== shop) {
        greeted = shop;
        hint(`${shop.name}. Press O or tap Menu to order.`, 4000);
      }
      if (meal) {
        if (walk.seated && !meal.seated) hint(`Press O or tap ${meal.dish.drink ? 'Drink' : 'Eat'}.`, 4000);
        meal.seated = Boolean(walk.seated);
        if (!walk.seated) {
          meal.eating = false;
          meal.t = Math.round(meal.t / BITE_TIME) * BITE_TIME;
          meal.bite += (0 - meal.bite) * (1 - Math.exp(-9 * dt));
        }
        if (meal.eating) {
          const { swallowed, done } = eatStep(meal, dt);
          if (swallowed) meal.dish.show(meal.left);
          if (done) {
            hint(`Finished the ${meal.item.name}.`, 3500);
            clear();
          }
        }
        if (meal) place(dt);
      }
      sync();
    },
  };
}
