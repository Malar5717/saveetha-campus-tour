import * as THREE from 'three';
import { FOOD_FOOTPRINTS, diningPoint } from './food-sites.js';
import { SECTIONS, MENU_DATE, shopAt } from './menus.js';
import { buildMeal } from './meals.js';
import { surfaceHeightAt } from './collision.js';
import { viewFov } from './views.js';
import { GREETINGS, clipsFor, lineSeconds } from './canteen-talk.js';
import { CUSTOMER_YAW, addFace, createKeepers } from './canteen-keeper.js';
import { CUSTOMER_Z, SEAT_Z, scenePlan, shotAt } from './canteen-scene.js';

export const BITES = 6;
export const BITE_TIME = 1.15;
// From the hips over the near edge of a table, where a plate is set down.
const TABLE_REACH = .44;
const CROSSFADE = .9;

const smooth = (a, b, t) => THREE.MathUtils.smoothstep(t, a, b);
const canteen = FOOD_FOOTPRINTS.find((f) => f.id === 'secFood');
const localOf = ({ x, z }) => {
  const dx = x - canteen.x, dz = z - canteen.z;
  return { x: dx * canteen.ux + dz * canteen.uz, z: -dx * canteen.uz + dz * canteen.ux };
};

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

export function createOrders({ scene, camera, walk, avatar, sounds, dialog, button, stage, soundButton, hint, reduceMotion }) {
  const label = button.querySelector('span');
  const heading = dialog.querySelector('h2'), list = dialog.querySelector('[data-menu="list"]');
  const search = dialog.querySelector('input'), back = dialog.querySelector('[data-menu="back"]');
  const none = dialog.querySelector('[data-menu="none"]');
  const [skip, mute] = stage.querySelectorAll('button');
  const caption = Object.fromEntries(['who', 'ta', 'say'].map((key) => [key, stage.querySelector(`[data-line="${key}"]`)]));
  dialog.querySelector('[data-menu="date"]').textContent = MENU_DATE;
  let shop = null, meal = null, active = false, greeted = null, film = null, fade = null, clock = 0;
  const speaking = { anna: 0, you: 0 };
  const hand = new THREE.Vector3(), spot = new THREE.Vector3(), eye = new THREE.Vector3(), look = new THREE.Vector3();
  const aim = new THREE.Matrix4(), turn = new THREE.Quaternion();
  const morsel = new THREE.Mesh(new THREE.SphereGeometry(.014, 7, 5), new THREE.MeshStandardMaterial({ roughness: .7 }));
  morsel.visible = false;
  scene.add(morsel);
  const keepers = createKeepers(scene);
  const face = addFace(avatar.head);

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
    meal = { item, dish, t: 0, left: 1, bite: 0, eating: false, hold: 0, reach: 0, rest: 0, seated: false, given: 1 };
    morsel.material.color.setHex(item.color);
    walk.handsFull = true;
    walk.stopGesture();
    if (!film) hint(`${item.name} in hand. Sit at a table to ${dish.drink ? 'drink' : 'eat'}.`, 6000);
  }

  function speak(line) {
    speaking[line.who] = lineSeconds(line) - .1;
    sounds.talk(clipsFor(line, avatar.gender));
  }

  function subtitle(line) {
    caption.who.textContent = line ? (line.who === 'anna' ? 'Anna' : 'You') : '';
    caption.ta.textContent = line ? line.ta : '';
    caption.say.textContent = line ? `${line.say} (${line.en})` : '';
    stage.classList.toggle('talking', Boolean(line));
  }

  const filmFov = () => camera.aspect < 1 ? 66 : 42;

  function zoom(fov) {
    if (camera.fov === fov) return;
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  const labelMute = () => { mute.textContent = sounds.muted ? 'Sound on' : 'Mute'; };

  function roll(at, item) {
    clear();
    fade = null;
    film = { shop: at, item, plan: scenePlan(item, BITES, BITE_TIME), i: -1, t: 0, wasThird: walk.thirdPerson, cooked: 0 };
    walk.stopGesture();
    if (walk.seated) walk.stand();
    walk.setThirdPerson(true);
    walk.autopilot = { yaw: walk.yaw, move: false };
    zoom(filmFov());
    labelMute();
    stage.hidden = false;
    document.body.classList.add('filming');
    sounds.load(film.plan.flatMap(({ line }) => line ? clipsFor(line, avatar.gender) : []));
    next();
  }

  function next() {
    film.i++;
    film.t = 0;
    const step = film.plan[film.i];
    if (!step) return cut(true);
    if (step.prep !== film.plan[film.i - 1]?.prep) sounds.prepare(step.prep);
    if (step.line) speak(step.line);
    subtitle(step.line);
    if (step.give) {
      serve(film.item);
      meal.given = 0;
    }
    if (step.eating && meal) meal.eating = true;
  }

  // Ends the film. The food stays in hand, or on the table if it was being eaten.
  function cut(finished = false) {
    const { item, wasThird } = film, before = film.plan.findIndex((step) => step.give);
    const served = film.i >= before;
    film = null;
    walk.autopilot = null;
    if (!finished) sounds.hush();
    speaking.anna = speaking.you = 0;
    subtitle(null);
    stage.hidden = true;
    document.body.classList.remove('filming');
    if (walk.seated) walk.yaw = walk.seated.yaw;
    walk.pitch = 0;
    zoom(viewFov(camera.aspect));
    if (!active) { walk.setThirdPerson(wasThird); return; }
    if (!served) serve(item);
    else if (meal) meal.given = 1;
    fade = { t: reduceMotion ? CROSSFADE : 0, from: camera.position.clone(), turn: camera.quaternion.clone(), wasThird };
    if (finished) hint(`Finished the ${item.name}. Press E to stand up.`, 4500);
  }

  // Walks to a local spot, then faces one way. Gives up gently if something is in the way.
  function goTo(x, z, yaw) {
    const p = diningPoint(x, z), dx = p.x - walk.pos.x, dz = p.z - walk.pos.z, far = Math.hypot(dx, dz);
    if (far > .1 && film.t > 3) walk.glideTo(p.x, walk.ground, p.z);
    const there = far <= .1 || film.t > 3;
    walk.autopilot.move = !there;
    walk.autopilot.yaw = there ? yaw : Math.atan2(-dx, -dz);
    return there;
  }

  function direct(dt) {
    const step = film.plan[film.i];
    film.t += dt;
    let there = false;
    if (step.walkTo === 'counter') goTo(film.shop.x, CUSTOMER_Z, CUSTOMER_YAW);
    else if (step.walkTo === 'table') there = goTo(film.shop.table, SEAT_Z, CUSTOMER_YAW + Math.PI);
    else walk.autopilot.move = false;
    if (step.sit && !walk.seated && film.t > .15) walk.sit();
    if (step.sit && walk.seated && film.t > .55 && !tableAhead(walk) && !walk.swivel && !film.turned) film.turned = walk.turnSeat();
    if (step.give) meal.given = smooth(.75, 1.35, film.t);
    if (step.give && !film.clinked && film.t > 1.2) { film.clinked = true; sounds.plate(meal.dish.drink); }
    if (film.t >= step.seconds || (step.until && there)) next();
  }

  function shoot() {
    const step = film.plan[film.i], k = reduceMotion ? .5 : Math.min(1, film.t / Math.max(step.seconds, .1));
    const shot = shotAt(step.shot, k, film.shop.x, film.shop.table, localOf(walk.pos));
    const p = diningPoint(shot.eye[0], shot.eye[2]), q = diningPoint(shot.look[0], shot.look[2]);
    eye.set(p.x, shot.eye[1], p.z);
    look.set(q.x, shot.look[1], q.z);
    if (camera.aspect < 1) eye.sub(look).multiplyScalar(shot.tall).add(look);
    // Turning a phone resets the zoom, so keep it here.
    zoom(filmFov());
    camera.position.copy(eye);
    camera.quaternion.setFromRotationMatrix(aim.lookAt(eye, look, camera.up));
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
        b.addEventListener('click', () => { dialog.close(); roll(at, item); });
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
    // The sounds arrive while the visitor picks a dish.
    sounds.load();
  }

  function use() {
    if (!active || film) return;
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
  // While filming, the walker acts alone: only the skip keys get through.
  window.addEventListener('keydown', (e) => {
    if (!film || e.ctrlKey || e.metaKey || e.altKey || e.code === 'Tab') return;
    const onSkip = e.target.closest?.('#canteen-scene button') && ['Enter', 'Space'].includes(e.code);
    if (onSkip) return;
    e.stopPropagation();
    e.preventDefault();
    if (!e.repeat && e.code === 'Escape') cut();
  }, true);
  skip.addEventListener('click', () => { if (film) cut(); });
  mute.addEventListener('click', () => {
    soundButton.click();
    labelMute();
  });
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
    const side = dish.onPlate ? 'left' : 'right';
    walk.carry = { side, hold: meal.hold * (1 - meal.rest), reach: meal.reach, bite: meal.bite };
    const { group } = dish;
    if (walk.thirdPerson) {
      const yaw = walk.avatarYaw;
      if (meal.given < 1) {
        // Both hold the food for a moment, then the student draws it in.
        const { x, y, z } = keepers.hand(hand);
        avatar.reach(side, spot.set(x, y, z), smooth(.25, .75, film?.t ?? 1) * (1 - meal.given));
      }
      avatar.hand(side, spot);
      // A plate rests on the palm, and a drink stands clear in front of the fist.
      const ahead = dish.onPlate ? .07 : .055;
      spot.add(hand.set(-Math.sin(yaw) * ahead, dish.onPlate ? .03 : .035 - .02 * meal.bite, -Math.cos(yaw) * ahead));
      if (meal.table) spot.lerp(hand.set(meal.table.x, meal.table.y, meal.table.z), meal.rest);
      if (meal.given < 1) spot.lerp(keepers.hand(hand).setY(hand.y + .035), 1 - meal.given);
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

  const crisp = (kind) => ['dosa', 'bites', 'packet', 'biscuit', 'cone', 'sandwich'].includes(kind);

  return {
    get meal() { return meal; },
    get filming() { return film ? film.plan[film.i].id : null; },
    serve,
    clear,
    update(dt, walking) {
      if (active !== walking) {
        active = walking;
        if (!active) {
          if (film) cut();
          if (fade) { walk.setThirdPerson(fade.wasThird); fade = null; }
          clear();
          if (dialog.open) dialog.close();
          greeted = null;
        }
      }
      clock += dt;
      if (film) direct(dt);
      shop = active ? shopAt(walk.pos) : null;
      const flap = (who) => {
        speaking[who] = Math.max(0, speaking[who] - dt);
        return speaking[who] > 0 ? .25 + .75 * Math.abs(Math.sin(clock * 13)) : 0;
      };
      const step = film?.plan[film.i], here = localOf(walk.pos);
      if (film) film.cooked += ((step.prep ? 1 : 0) - film.cooked) * (1 - Math.exp(-10 * dt));
      keepers.update(dt, film ? film.shop : shop, active && Math.hypot(here.x, here.z) < 60, {
        prep: step?.prep,
        work: film?.cooked,
        offer: step?.give ? smooth(0, .6, film.t) * (1 - smooth(1.4, 2, film.t)) : 0,
        talk: flap('anna'),
        item: film?.item,
      });
      if (shop && !meal && !film && !walk.seated && !walk.ride && greeted !== shop) {
        greeted = shop;
        speak(GREETINGS[shop.id]);
        hint(`${shop.name} anna: \u201c${GREETINGS[shop.id].say}\u201d Press O or tap Menu.`, 5000);
      }
      if (meal) {
        if (walk.seated && !meal.seated && !film) hint(`Press O or tap ${meal.dish.drink ? 'Drink' : 'Eat'}.`, 4000);
        meal.seated = Boolean(walk.seated);
        if (!walk.seated) {
          meal.eating = false;
          meal.t = Math.round(meal.t / BITE_TIME) * BITE_TIME;
          meal.bite += (0 - meal.bite) * (1 - Math.exp(-9 * dt));
        }
        if (meal.eating) {
          const { swallowed, done } = eatStep(meal, dt);
          if (swallowed) {
            meal.dish.show(meal.left);
            sounds.bite(meal.dish.drink ? (meal.item.kind === 'glass' ? 'straw' : 'sip') : crisp(meal.item.kind) ? 'crunch' : 'soft', Math.round(meal.left * BITES));
            meal.chewing = .8;
          }
          if (done) {
            if (!film) hint(`Finished the ${meal.item.name}.`, 3500);
            clear();
          }
        }
        if (meal) place(dt);
      }
      let mouth = flap('you');
      if (meal?.eating) {
        meal.chewing = Math.max(0, (meal.chewing || 0) - dt);
        mouth = Math.max(mouth, meal.chewing && !meal.dish.drink ? .45 * Math.abs(Math.sin(clock * 11)) : 0, meal.bite > .7 ? .6 : 0);
      }
      face.open(mouth);
      if (film) shoot();
      else if (fade) {
        fade.t += dt;
        const k = smooth(0, CROSSFADE, fade.t);
        turn.copy(camera.quaternion);
        camera.position.lerpVectors(fade.from, spot.copy(camera.position), k);
        camera.quaternion.slerpQuaternions(fade.turn, turn, k);
        if (fade.t >= CROSSFADE) {
          walk.setThirdPerson(fade.wasThird);
          fade = null;
        }
      }
      sync();
    },
  };
}
