import { RING, LOBBY, worldToBlock, interiorAt, inUpperGallery, GALLERY_FLOOR, collegeEntryHeight, templeHeight } from './site.js';
import * as THREE from 'three';
import { move } from './collision.js';
import { middleCourtHeight } from './court-middle.js';

const KEYS = {
  KeyW: 'f', ArrowUp: 'f',
  KeyS: 'b', ArrowDown: 'b',
  KeyA: 'l', ArrowLeft: 'l',
  KeyD: 'r', ArrowRight: 'r',
};

const GRAVITY=9.81;
const TAKEOFF=Math.sqrt(2*GRAVITY*.53);

export function floorAt(x, z, upper = false) {
  const {u,v} = worldToBlock(x,z);
  let rise = upper ? GALLERY_FLOOR : 0;
  rise = Math.max(rise, collegeEntryHeight(u,v), templeHeight(x,z), upper ? 0 : middleCourtHeight(u,v));
  if (interiorAt(u, v)) rise = LOBBY.floor;
  for(let i=0;i<3;i++) {
    if(Math.abs(x)<7+i*.6 && z>=RING.rWall && z<RING.porch.z0+1.6+i*.6) {
      rise=.42-i*.14;
      break;
    }
  }
  return rise;
}

export class WalkControls {
  constructor(camera, dom, world, { stick, knob, eye = 1.65, radius = 0.35 }) {
    this.camera = camera;
    this.dom = dom;
    this.world = world;
    this.stick = stick;
    this.knob = knob;
    this.eye = eye;
    this.radius = radius;
    this.enabled = false;
    this.yaw = 0;
    this.pitch = 0;
    this.pos = { x: 0, z: 0 };
    this.held = new Set();
    this.run = false;
    this.joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    this.look = { id: null, x: 0, y: 0 };
    this.drag = false;
    this.bob = 0;
    this.room = null;
    this.flight = null;
    this.bind();
  }

  bind() {
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.code === 'Space') {
        if (e.target.closest?.('button,select,input,textarea,[contenteditable]') || e.altKey || e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        if (!e.repeat) this.jump();
        return;
      }
      if (KEYS[e.code]) {
        this.held.add(KEYS[e.code]);
        e.preventDefault();
      }
      if (e.key === 'Shift') this.run = true;
    });
    window.addEventListener('keyup', (e) => {
      if (KEYS[e.code]) this.held.delete(KEYS[e.code]);
      if (e.key === 'Shift') this.run = false;
    });
    window.addEventListener('blur', () => {
      this.held.clear();
      this.run = false;
    });

    this.dom.addEventListener('mousedown', (e) => {
      if (!this.enabled || e.button !== 0) return;
      this.dom.focus({preventScroll:true});
      this.drag = true;
      if (document.pointerLockElement !== this.dom && this.dom.requestPointerLock) {
        try {
          const p = this.dom.requestPointerLock();
          if (p && p.catch) p.catch(() => {});
        } catch {}
      }
    });
    window.addEventListener('mouseup', () => (this.drag = false));
    document.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (document.pointerLockElement === this.dom || this.drag) this.turn(e.movementX, e.movementY, 0.0022);
    });

    const opts = { passive: false };
    this.dom.addEventListener('touchstart', (e) => this.touchStart(e), opts);
    this.dom.addEventListener('touchmove', (e) => this.touchMove(e), opts);
    this.dom.addEventListener('touchend', (e) => this.touchEnd(e), opts);
    this.dom.addEventListener('touchcancel', (e) => this.touchEnd(e), opts);
  }

  turn(dx, dy, k) {
    this.yaw -= dx * k;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * k, -1.2, 1.25);
  }

  touchStart(e) {
    if (!this.enabled) return;
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.clientX < window.innerWidth / 2 && this.joy.id === null) {
        Object.assign(this.joy, { id: t.identifier, ox: t.clientX, oy: t.clientY, x: 0, y: 0 });
        this.stick.style.transform = `translate(${t.clientX - 60}px, ${t.clientY - 60}px)`;
        this.stick.classList.add('on');
        this.knob.style.transform = 'translate(0px, 0px)';
      } else if (this.look.id === null) {
        Object.assign(this.look, { id: t.identifier, x: t.clientX, y: t.clientY });
      }
    }
  }

  touchMove(e) {
    if (!this.enabled) return;
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === this.joy.id) {
        let dx = t.clientX - this.joy.ox;
        let dy = t.clientY - this.joy.oy;
        const len = Math.hypot(dx, dy);
        const max = 48;
        if (len > max) {
          dx = (dx / len) * max;
          dy = (dy / len) * max;
        }
        this.joy.x = dx / max;
        this.joy.y = dy / max;
        this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      } else if (t.identifier === this.look.id) {
        this.turn(t.clientX - this.look.x, t.clientY - this.look.y, 0.005);
        this.look.x = t.clientX;
        this.look.y = t.clientY;
      }
    }
  }

  touchEnd(e) {
    for (const t of e.changedTouches) {
      if (t.identifier === this.joy.id) {
        Object.assign(this.joy, { id: null, x: 0, y: 0 });
        this.stick.classList.remove('on');
      } else if (t.identifier === this.look.id) {
        this.look.id = null;
      }
    }
  }

  enable() {
    const e = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
    this.yaw = e.y;
    this.pitch = e.x;
    this.pos.x = this.camera.position.x;
    this.pos.z = this.camera.position.z;
    this.flight = null;
    this.ground = this.camera.position.y - this.eye;
    const {u,v} = worldToBlock(this.pos.x,this.pos.z);
    this.upperGallery = inUpperGallery(u,v) && Math.abs(this.ground-GALLERY_FLOOR)<0.1;
    this.enabled = true;
  }

  jump() {
    if (!this.enabled || this.flight) return false;
    this.flight = {height:this.ground, speed:TAKEOFF};
    return true;
  }

  disable() {
    this.enabled = false;
    this.flight = null;
    this.run = false;
    this.held.clear();
    this.drag = false;
    Object.assign(this.joy, {id:null,x:0,y:0});
    this.look.id = null;
    this.stick.classList.remove('on');
    const doc=this.dom?.ownerDocument;
    if (doc && doc.pointerLockElement === this.dom) doc.exitPointerLock();
  }

  update(dt) {
    if (!this.enabled) return;
    let f = (this.held.has('f') ? 1 : 0) - (this.held.has('b') ? 1 : 0) - this.joy.y;
    let s = (this.held.has('r') ? 1 : 0) - (this.held.has('l') ? 1 : 0) + this.joy.x;
    const mag = Math.hypot(f, s);
    if (mag > 1) {
      f /= mag;
      s /= mag;
    }
    const speed = this.run || Math.hypot(this.joy.x, this.joy.y) > 0.95 ? 6.5 : 3.2;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const dx = (-sin * f + cos * s) * speed * dt;
    const dz = (-cos * f - sin * s) * speed * dt;
    if (dx || dz) {
      move(this.pos, dx, dz, this.radius, this.world);
      this.bob += Math.hypot(dx, dz) * 2.2;
    }
    const bobY = Math.sin(this.bob) * 0.035 * Math.min(1, Math.hypot(f, s));
    const {x,z} = this.pos;
    const {u,v} = worldToBlock(x,z);
    this.room = interiorAt(u, v);
    const rise = floorAt(x, z, this.upperGallery);
    // Use world height so floor changes do not lift the player in midair.
    this.ground = rise;
    if (this.flight && dt > 0) {
      const f = this.flight;
      f.height += (f.speed - .5 * GRAVITY * dt) * dt;
      f.speed -= GRAVITY * dt;
      if (f.height <= rise) this.flight = null;
    }
    this.camera.position.set(x, this.eye + (this.flight?.height ?? rise + bobY), z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
}
