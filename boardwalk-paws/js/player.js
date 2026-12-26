import * as THREE from 'three';
import { bakeGeometry, bakeInPlace, kit, toyMaterial } from './batch.js';
import { FURS, HATS, PETS } from './config.js';

const PIVOTS = ['BodyPivot', 'HeadPivot', 'TailPivot', 'Leg_FL', 'Leg_FR', 'Leg_BL', 'Leg_BR', 'Ear_L', 'Ear_R'];
const SOCKETS = ['HatSocket', 'EyeSocket', 'NeckSocket'];
const _d = new THREE.Vector3();
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/** The pet: movement, swimming, driving, flying out of cannons, growing huge, and all the animation. */
export class Player {
    group = new THREE.Group();
    spin = new THREE.Group(); // somersaults turn around the tummy
    pet = 'cat';
    pos = new THREE.Vector3();
    prev = new THREE.Vector3();
    vx = 0;
    vy = 0;
    vz = 0;
    yaw = Math.PI;
    grounded = true;
    swimming = false;
    size = 1;
    sizeGoal = 1;
    car = null;
    flight = null; // {from, to, t, time, height}
    lift = null; // being beamed up
    boost = 1;
    floaty = false;
    airJumps = 0;
    flip = 0;
    flipDir = 1;
    actionCooldown = 0;
    pounceTimer = 0;
    animClock = 0;
    gaitPhase = 0;
    swimPhase = 0;
    walkBlend = 0;
    sprintBlend = 0;
    /** How it handles (the ⚙️ sliders) */
    feel = { run: 1, turn: 1 };
    swimBlend = 0;
    airBlend = 0;
    turnTilt = 0;
    landingSquash = 0;
    wasGrounded = true;
    paddleTimer = 0;
    wadeTimer = 0;
    swimHopLock = 0;
    chomp = 0;
    equipped = {};
    shapeSize = 0;

    constructor(models, scene, RAPIER, world, spawn, onBump) {
        this.models = models;
        this.world = world;
        this.onBump = onBump;
        this.group.add(this.spin);
        this.group.userData.dyn = true;
        scene.add(this.group);
        this.hatGeo = new Map();
        for (const h of HATS) {
            const node = h.mesh && models.hats.getObjectByName(h.mesh);
            if (node) this.hatGeo.set(h.id, bakeGeometry(node));
        }
        const spring = (x) => [new THREE.CylinderGeometry(0.018, 0.018, 0.3, 6), 0x3df08a, [x, 0.14, 0], { rot: [0, 0, x > 0 ? -0.35 : 0.35] }];
        const bob = (x) => [new THREE.SphereGeometry(0.075, 12, 10), 0x8dff5a, [x, 0.3, 0], { glow: 0.9, rough: 0.3 }];
        this.hatGeo.set('antenna', kit([[new THREE.TorusGeometry(0.17, 0.025, 6, 20), 0x7b4dff, [0, 0, 0], { rot: [Math.PI / 2, 0, 0] }], spring(-0.1), spring(0.1), bob(-0.16), bob(0.16)]));

        this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x, spawn.y + 0.5, spawn.z));
        this.collider = world.createCollider(RAPIER.ColliderDesc.capsule(0.2, 0.3).setFriction(0), this.body);
        this.controller = world.createCharacterController(0.03);
        this.controller.setUp({ x: 0, y: 1, z: 0 });
        this.controller.setApplyImpulsesToDynamicBodies(true);
        this.controller.setMaxSlopeClimbAngle((56 * Math.PI) / 180);
        this.controller.setMinSlopeSlideAngle((62 * Math.PI) / 180);
        this.pos.copy(spawn);
        this.prev.copy(spawn);
        this.fitShape();
        this.rigs = {};
    }

    static async load(loader) {
        const [cat, dog, hats] = await Promise.all(['cat', 'dog', 'hats'].map((n) => loader.loadAsync(`assets/models/${n}.glb`)));
        return { cat: cat.scene, dog: dog.scene, hats: hats.scene };
    }

    /** Bake the model down to a handful of meshes, in whatever fur colour was picked. */
    buildRig(kind, furId) {
        const fur = FURS.find((f) => f.id === furId) ?? FURS[0];
        const root = this.models[kind].clone(true);
        const colors = {};
        if (fur.main !== null) {
            colors[kind === 'cat' ? 'CatOrange' : 'DogGold'] = fur.main;
            colors[kind === 'cat' ? 'CatStripe' : 'DogEar'] = fur.dark;
        }
        bakeInPlace(root, PIVOTS, { colors, keep: SOCKETS, glow: fur.prize ? { CatOrange: 0.35, DogGold: 0.35 } : undefined });
        root.scale.setScalar(kind === 'cat' ? 1.15 : 1.18);
        root.updateMatrixWorld(true);
        root.position.y -= new THREE.Box3().setFromObject(root).min.y;
        const get = (n) => root.getObjectByName(n) ?? null;
        const bodyPivot = get('BodyPivot');
        this.rigs[kind]?.root.removeFromParent();
        const inner = new THREE.Group();
        inner.position.y = -0.5;
        inner.add(root);
        this.spin.add(inner);
        this.rigs[kind] = {
            root: inner, bodyPivot, headPivot: get('HeadPivot'), tailPivot: get('TailPivot'), legFL: get('Leg_FL'), legFR: get('Leg_FR'), legBL: get('Leg_BL'), legBR: get('Leg_BR'),
            earL: get('Ear_L'), earR: get('Ear_R'), sockets: { head: get('HatSocket'), eyes: get('EyeSocket'), neck: get('NeckSocket') }, baseBodyY: bodyPivot.position.y, hats: [],
        };
        this.wearHats(this.equipped);
        inner.visible = kind === this.pet;
    }

    setPet(kind) {
        this.pet = kind;
        for (const k in this.rigs) this.rigs[k].root.visible = k === kind;
        this.controller.setCharacterMass(PETS[kind].mass);
    }

    wearHats(equipped) {
        this.equipped = { ...equipped };
        for (const kind in this.rigs) {
            const rig = this.rigs[kind];
            for (const m of rig.hats) m.removeFromParent();
            rig.hats = [];
            for (const slot of ['head', 'eyes', 'neck']) {
                const geo = this.hatGeo.get(equipped[slot]);
                const socket = rig.sockets[slot];
                if (!geo || !socket) continue;
                const m = new THREE.Mesh(geo, toyMaterial);
                m.castShadow = true;
                m.scale.setScalar(kind === 'cat' ? 0.92 : slot === 'eyes' ? 1.16 : slot === 'neck' ? 1.22 : 1.08);
                if (slot === 'eyes' && kind === 'dog') m.position.set(0, 0.01, 0.015);
                socket.add(m);
                rig.hats.push(m);
            }
        }
    }

    get halfHeight() {
        return this.car ? 1.0 : 0.5 * this.size;
    }
    get speed() {
        return Math.hypot(this.vx, this.vz);
    }
    forward(out = new THREE.Vector3()) {
        return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    }
    mouth(out = new THREE.Vector3()) {
        this.rigs[this.pet].sockets.eyes.getWorldPosition(out);
        out.y -= 0.1 * this.size;
        out.x += Math.sin(this.yaw) * 0.12 * this.size;
        out.z += Math.cos(this.yaw) * 0.12 * this.size;
        return out;
    }

    /** Match the collision capsule to the current size (or to the car). */
    fitShape() {
        const key = this.car ? -1 : this.size;
        if (Math.abs(key - this.shapeSize) < 0.02) return;
        this.shapeSize = key;
        const r = this.car ? 0.95 : 0.3 * this.size;
        this.collider.setRadius(r);
        this.collider.setHalfHeight(this.car ? 0.05 : 0.2 * this.size);
        const climb = this.car ? 0.75 : 0.45 * Math.min(2, this.size);
        this.controller.enableAutostep(climb, 0.18, false);
        this.snap = this.car ? 0.5 : 0.32 * Math.min(1.6, this.size);
        this.body.setTranslation({ x: this.pos.x, y: this.pos.y + this.halfHeight, z: this.pos.z }, true);
    }

    teleport(x, y, z) {
        this.pos.set(x, y, z);
        this.prev.copy(this.pos);
        this.body.setTranslation({ x, y: y + this.halfHeight, z }, true);
        this.body.setNextKinematicTranslation({ x, y: y + this.halfHeight, z });
        this.vx = this.vy = this.vz = 0;
        this.swimming = false;
    }

    launch(vy) {
        this.vy = vy;
        this.grounded = false;
        this.swimming = false;
        this.swimHopLock = 0.28;
        this.landingSquash = -0.2;
        this.airJumps = 0;
        this.startFlip();
    }
    startFlip() {
        this.flip = 1;
        this.flipDir = this.speed > 1.5 ? 1 : -1;
    }

    pounce() {
        const f = this.forward();
        const cat = this.pet === 'cat';
        const dash = (cat ? 12.4 : 8.6) * (this.swimming ? 0.78 : 1) * (0.7 + 0.3 * this.size);
        this.vx = f.x * dash;
        this.vz = f.z * dash;
        if (this.grounded) {
            this.vy = cat ? 5.4 : 3.6;
            this.grounded = false;
        }
        else if (this.swimming) this.vy = 3.2;
        this.pounceTimer = 0.28;
        this.actionCooldown = 0.4;
        this.chomp = 1;
    }

    /** One fixed 60 Hz step. Returns what just happened so main can add sound and sparkle. */
    step(dt, input, water) {
        const out = { jumped: false, airJump: false, landed: 0, enteredWater: false, paddle: false, wade: false, flightDone: false };
        this.prev.copy(this.pos);
        const spec = PETS[this.pet];
        this.actionCooldown = Math.max(0, this.actionCooldown - dt);
        this.pounceTimer = Math.max(0, this.pounceTimer - dt);
        this.swimHopLock = Math.max(0, this.swimHopLock - dt);
        if (this.size !== this.sizeGoal) {
            this.size += (this.sizeGoal - this.size) * (1 - Math.exp(-7 * dt));
            if (Math.abs(this.size - this.sizeGoal) < 0.015) this.size = this.sizeGoal;
        }
        this.fitShape();

        if (this.flight) {
            const f = this.flight;
            f.t = Math.min(1, f.t + dt / f.time);
            this.pos.lerpVectors(f.from, f.to, f.t);
            this.pos.y += Math.sin(f.t * Math.PI) * f.height;
            this.body.setTranslation({ x: this.pos.x, y: this.pos.y + this.halfHeight, z: this.pos.z }, true);
            this.grounded = this.swimming = false;
            this.vx = (f.to.x - f.from.x) / f.time;
            this.vz = (f.to.z - f.from.z) / f.time;
            this.yaw = Math.atan2(this.vx, this.vz);
            if (f.t >= 1) {
                this.flight = null;
                this.vy = -6;
                this.vx *= 0.25;
                this.vz *= 0.25;
                out.flightDone = true;
            }
            return out;
        }
        if (this.lift) {
            this.pos.lerp(this.lift, 1 - Math.exp(-2.2 * dt));
            this.body.setTranslation({ x: this.pos.x, y: this.pos.y + this.halfHeight, z: this.pos.z }, true);
            this.grounded = false;
            this.vx = this.vy = this.vz = 0;
            this.yaw += dt * 7;
            return out;
        }

        const len = Math.hypot(input.x, input.z);
        const dirX = len > 0.01 ? input.x / Math.max(1, len) : 0;
        const dirZ = len > 0.01 ? input.z / Math.max(1, len) : 0;
        const big = 1 + (this.size - 1) * 0.28;

        const wet = water.hasWaterAt(this.pos.x, this.pos.z);
        const depth = water.waterLevel - water.getSeabedY(this.pos.x, this.pos.z);
        const deck = water.isOverWalkableDeck(this.pos.x, this.pos.y, this.pos.z);
        const deep = wet && !deck && depth > 0.38 * this.size;
        const wasSwimming = this.swimming;
        if (this.car) this.swimming = false;
        else if (!this.swimming && deep && this.swimHopLock <= 0 && this.pos.y <= water.waterLevel - 0.22 * this.size) this.swimming = true;
        else if (this.swimming && (!wet || deck || depth <= 0.24 * this.size)) this.swimming = false;
        if (this.swimming && !wasSwimming) {
            out.enteredWater = true;
            out.splash = Math.min(2, 0.6 + Math.abs(this.vy) * 0.12) * Math.sqrt(this.size);
            this.airJumps = 0;
        }

        if (this.car) this.steerCar(dt, dirX, dirZ, len, input.sprint);
        else {
            const max = (this.swimming ? (input.sprint ? spec.swimDash : spec.swim) : input.sprint ? spec.sprint : spec.walk) * this.boost * big * this.feel.run;
            if (this.pounceTimer <= 0.05) {
                // Stopping is always crisp, only speeding up and turning get gentler
                const k = 1 - Math.exp(-(this.swimming ? 7.5 : this.grounded ? 14.5 : 6.8) * (len > 0.08 ? this.feel.turn : 1) * dt);
                this.vx += (dirX * max - this.vx) * k;
                this.vz += (dirZ * max - this.vz) * k;
            }
        }

        if (this.swimming) {
            const target = water.waterLevel - 0.34 * this.size + Math.sin(this.animClock * 3) * 0.032;
            if (input.jump && this.pos.y > water.waterLevel - 0.68 * this.size) {
                this.vy = 7.2;
                this.swimHopLock = 0.22;
                out.jumped = out.waterHop = true;
                this.vx += dirX * 1.4;
                this.vz += dirZ * 1.4;
            }
            else {
                const sub = target - this.pos.y;
                if (sub > 0) this.vy += (sub * 28 - this.vy * 6.8) * dt;
                else {
                    this.vy -= 16.5 * dt;
                    this.vy *= Math.exp(-1.5 * dt);
                }
            }
            this.vy = THREE.MathUtils.clamp(this.vy, -14, 15);
            this.controller.disableSnapToGround();
        }
        else {
            if (input.jump) {
                if (this.grounded) {
                    this.vy = spec.jump * (this.car ? 0.85 : 1) * (0.82 + 0.18 * this.size);
                    this.grounded = false;
                    out.jumped = true;
                }
                else if (!this.car && (this.floaty || this.airJumps < 1)) {
                    this.vy = this.floaty ? 6.4 : spec.jump * 0.92;
                    this.airJumps++;
                    this.startFlip();
                    out.jumped = out.airJump = true;
                }
            }
            this.vy -= spec.gravity * (this.floaty && this.vy < 2 ? 0.22 : 1) * dt;
            if (this.floaty) this.vy = Math.max(this.vy, -4.2);
            this.vy = Math.max(this.vy, -28);
            if (this.vy > 0.1) this.controller.disableSnapToGround();
            else this.controller.enableSnapToGround(this.snap);
        }

        const fall = this.vy;
        this.controller.computeColliderMovement(this.collider, {
            x: this.vx * dt,
            y: this.vy * dt + (!this.swimming && this.grounded && this.vy <= 0 ? -0.04 : 0),
            z: this.vz * dt,
        });
        const mv = this.controller.computedMovement();
        let nx = THREE.MathUtils.clamp(this.pos.x + mv.x, -222, 222);
        let ny = this.pos.y + mv.y;
        let nz = THREE.MathUtils.clamp(this.pos.z + mv.z, -256, 54);
        if (ny < -7.5) {
            ny = 1;
            this.vy = 0;
        }
        this.grounded = this.swimming ? false : this.controller.computedGrounded();
        // Cars are also boats. Obviously.
        out.boating = false;
        if (this.car && water.hasWaterAt(nx, nz) && !water.isOverWalkableDeck(nx, ny, nz) && water.waterLevel - water.getSeabedY(nx, nz) > 0.3 && ny < water.waterLevel - 0.28) {
            ny = water.waterLevel - 0.28;
            this.grounded = true;
            this.vy = 0;
            out.boating = true;
        }
        this.body.setNextKinematicTranslation({ x: nx, y: ny + this.halfHeight, z: nz });
        // Bumping a wall in a car should cost speed, not grind
        if (this.car) {
            const want = this.speed * dt;
            const got = Math.hypot(nx - this.pos.x, nz - this.pos.z);
            if (want > 0.05 && got < want * 0.4) {
                out.crash = this.speed;
                this.vx *= 0.5;
                this.vz *= 0.5;
            }
        }
        this.pos.set(nx, ny, nz);
        if (this.grounded) {
            if (this.vy < 0) this.vy = 0;
            if (!this.wasGrounded) {
                out.landed = -fall;
                this.landingSquash = Math.min(0.42, 0.12 + Math.abs(fall) * 0.014);
            }
            this.airJumps = 0;
        }
        this.wasGrounded = this.grounded;

        const hs = this.speed;
        if (this.swimming) {
            this.paddleTimer -= dt * (0.7 + hs * 0.22);
            if (this.paddleTimer <= 0 && hs > 0.45) {
                this.paddleTimer = 0.28;
                out.paddle = true;
            }
        }
        else if (out.boating || (this.grounded && wet && !deck && depth > 0.03 && ny < water.waterLevel + 0.08)) {
            this.wadeTimer -= dt * (0.6 + hs * 0.25);
            if (this.wadeTimer <= 0 && hs > 0.6) {
                this.wadeTimer = 0.26;
                out.wade = true;
            }
        }

        // Shove whatever we ran into
        const push = spec.push * (this.car ? 3 : input.sprint ? 1.55 : 1) * this.size * this.boost;
        const n = this.controller.numComputedCollisions();
        for (let i = 0; i < n; i++) {
            const col = this.controller.computedCollision(i);
            if (!col?.collider) continue;
            const body = col.collider.parent();
            if (!body?.isDynamic() && !(hs > 1.8 || !this.grounded)) continue;
            _d.set(this.vx, 0, this.vz);
            if (_d.lengthSq() < 0.05) _d.set(-col.normal1.x, 0, -col.normal1.z);
            _d.normalize();
            const f = push * (0.35 + hs * 0.08);
            this.onBump(col.collider.handle, new THREE.Vector3(_d.x * f, Math.min(2.6, 0.6 + hs * 0.14) * (this.car ? 2 : 1), _d.z * f), new THREE.Vector3(col.witness1.x, col.witness1.y, col.witness1.z));
        }

        if (!this.car) {
            let tilt = 0;
            if (len > 0.08) {
                const diff = wrap(Math.atan2(input.x, input.z) - this.yaw);
                this.yaw += diff * (1 - Math.exp(-(this.swimming ? 8.5 : 14) * this.feel.turn * dt));
                tilt = THREE.MathUtils.clamp(diff * 0.22, -0.22, 0.22) * Math.min(1, hs / 4);
            }
            this.turnTilt += (tilt - this.turnTilt) * (1 - Math.exp(-10 * dt));
        }
        return out;
    }

    /** Point the stick where you want to go; the car swings round to face it. */
    steerCar(dt, dx, dz, len, sprint) {
        const cur = this.vx * Math.sin(this.yaw) + this.vz * Math.cos(this.yaw);
        let goal = 0;
        if (len > 0.08) {
            const diff = wrap(Math.atan2(dx, dz) - this.yaw);
            const turn = THREE.MathUtils.clamp(diff * 5, -3.1, 3.1) * (0.4 + 0.6 * this.feel.turn) * Math.min(1, 0.35 + Math.abs(cur) / 7);
            this.yaw += turn * dt;
            this.turnTilt += (THREE.MathUtils.clamp(-turn * 0.05, -0.14, 0.14) - this.turnTilt) * (1 - Math.exp(-6 * dt));
            goal = (sprint ? 21 : 15) * Math.min(1, len) * (Math.abs(diff) > 2 ? 0.45 : 1) * this.boost * this.feel.run;
        }
        else this.turnTilt *= Math.exp(-6 * dt);
        const v = cur + (goal - cur) * (1 - Math.exp(-(goal > cur ? 1.9 : 3.2) * dt));
        // A little drift makes corners fun
        const side = (this.vx * Math.cos(this.yaw) - this.vz * Math.sin(this.yaw)) * Math.exp(-5.5 * dt);
        this.vx = Math.sin(this.yaw) * v + Math.cos(this.yaw) * side;
        this.vz = Math.cos(this.yaw) * v - Math.sin(this.yaw) * side;
        this.drift = Math.abs(side);
    }

    /** Called once per rendered frame; alpha blends between the last two physics steps. */
    animate(dt, alpha, sprinting) {
        this.group.position.lerpVectors(this.prev, this.pos, alpha);
        this.animClock += dt;
        const rig = this.rigs[this.pet];
        const spec = PETS[this.pet];
        const riding = Boolean(this.car);
        const horizSpeed = riding ? 0 : this.speed / (1 + (this.size - 1) * 0.6);
        const normSpeed = THREE.MathUtils.clamp(horizSpeed / spec.sprint, 0, 1.15);
        const airborne = !riding && !this.swimming && !this.grounded;
        this.group.rotation.y = this.yaw;
        this.group.scale.setScalar(this.size);
        this.spin.position.y = 0.5;
        if (this.flight || this.flip > 0) {
            if (this.flight) this.spin.rotation.x += dt * 9;
            else {
                this.flip = Math.max(0, this.flip - dt * 2.1);
                const t = 1 - this.flip;
                this.spin.rotation.x = this.flipDir * Math.PI * 2 * t * t * (3 - 2 * t);
            }
        }
        else this.spin.rotation.x = 0;
        if (riding) {
            const c = this.car;
            c.group.position.copy(this.group.position);
            c.group.position.y -= c.minY;
            c.group.rotation.set(0, this.yaw, 0);
            c.bodyGroup.rotation.z = this.turnTilt;
            c.bodyGroup.position.y = c.baseBodyY + Math.sin(this.animClock * 26) * 0.012 * Math.min(1, this.speed / 5);
            this.group.position.y += 1.62 + c.bodyGroup.position.y - c.baseBodyY;
        }
        // Smoothly blend state weights so transitions never snap!
        const targetWalk = !riding && !this.swimming && this.grounded ? THREE.MathUtils.clamp(horizSpeed / 1.8, 0, 1) : 0;
        const targetSwim = this.swimming ? 1 : 0;
        const targetAir = airborne ? 1 : 0;
        const targetSprint = sprinting && horizSpeed > spec.walk * 0.85 ? 1 : 0;
        const blendRate = 1 - Math.exp(-11 * dt);
        this.walkBlend += (targetWalk - this.walkBlend) * blendRate;
        this.swimBlend += (targetSwim - this.swimBlend) * (1 - Math.exp(-10 * dt));
        this.airBlend += (targetAir - this.airBlend) * (1 - Math.exp(-12 * dt));
        this.sprintBlend += (targetSprint - this.sprintBlend) * (1 - Math.exp(-7 * dt));
        // Decay landing squash smoothly
        this.landingSquash *= Math.exp(-14 * dt);
        // Continuous phase accumulation (no frequency jumps!)
        const landFreq = THREE.MathUtils.lerp(4.2, 15.2, THREE.MathUtils.clamp(normSpeed, 0, 1));
        this.gaitPhase += dt * landFreq * (0.25 + 0.75 * this.walkBlend);
        const swimFreq = 7.5 + horizSpeed * 1.15;
        this.swimPhase += dt * swimFreq;
        // 1. Land Trot -> Gallop Leg Kinematics
        const strideAmp = (0.38 + 0.34 * normSpeed) * this.walkBlend;
        // Slight phase stagger between front and rear at trot, widening into bounding gallop when sprinting
        const rearLag = THREE.MathUtils.lerp(0.24, 0.72, this.sprintBlend);
        const gallopSync = THREE.MathUtils.lerp(0, Math.PI * 0.65, this.sprintBlend);
        const trotFL = Math.sin(this.gaitPhase) * strideAmp;
        const trotFR = Math.sin(this.gaitPhase + Math.PI - gallopSync * 0.55) * strideAmp;
        const trotBL = Math.sin(this.gaitPhase + Math.PI - rearLag) * strideAmp;
        const trotBR = Math.sin(this.gaitPhase - rearLag - gallopSync * 0.45) * strideAmp;
        // 2. Swimming Paddle Kinematics
        const swimAmp = 0.48 + Math.min(0.28, horizSpeed * 0.045);
        const swimFL = Math.sin(this.swimPhase) * swimAmp - 0.18;
        const swimFR = Math.sin(this.swimPhase + Math.PI) * swimAmp - 0.18;
        const swimBL = Math.sin(this.swimPhase + Math.PI * 0.85) * swimAmp + 0.14;
        const swimBR = Math.sin(this.swimPhase - Math.PI * 0.15) * swimAmp + 0.14;
        // 3. Airborne Leap Pose
        const airFront = -0.44 * this.airBlend;
        const airBack = 0.48 * this.airBlend;
        // Blend all 3 locomotion modes per leg!
        const idleWeight = Math.max(0, 1 - this.walkBlend - this.swimBlend - this.airBlend);
        const blendLeg = (walkVal, swimVal, airVal) => walkVal * this.walkBlend + swimVal * this.swimBlend + airVal * this.airBlend + 0 * idleWeight;
        if (rig.legFL) {
            rig.legFL.rotation.x = blendLeg(trotFL, swimFL, airFront);
            rig.legFL.rotation.z = -0.16 * this.swimBlend;
        }
        if (rig.legFR) {
            rig.legFR.rotation.x = blendLeg(trotFR, swimFR, airFront);
            rig.legFR.rotation.z = 0.16 * this.swimBlend;
        }
        if (rig.legBL) {
            rig.legBL.rotation.x = blendLeg(trotBL, swimBL, airBack);
            rig.legBL.rotation.z = -0.14 * this.swimBlend;
        }
        if (rig.legBR) {
            rig.legBR.rotation.x = blendLeg(trotBR, swimBR, airBack);
            rig.legBR.rotation.z = 0.14 * this.swimBlend;
        }
        // Body bounce, spinal pitch, and turn roll
        if (rig.bodyPivot) {
            const idleBreath = Math.sin(this.animClock * 2.8) * 0.011 * (1 - this.walkBlend) * (1 - this.swimBlend);
            const strideBounce = Math.abs(Math.sin(this.gaitPhase)) * 0.048 * this.walkBlend;
            const gallopBound = Math.sin(this.gaitPhase * 2.0) * 0.055 * this.sprintBlend * this.walkBlend;
            const swimBob = Math.sin(this.animClock * 3.4) * 0.025 * this.swimBlend;
            rig.bodyPivot.position.y =
                rig.baseBodyY + idleBreath + strideBounce + swimBob - this.landingSquash * 0.18;
            const squashScale = THREE.MathUtils.clamp(1 - this.landingSquash * 0.55, 0.84, 1.15);
            const spreadScale = 1 / Math.sqrt(squashScale);
            rig.bodyPivot.scale.set(spreadScale, squashScale, spreadScale);
            const walkPitch = (gallopBound - 0.03 * this.sprintBlend) * this.walkBlend;
            const swimPitch = (-0.16 + Math.sin(this.swimPhase * 0.5) * 0.04) * this.swimBlend;
            const airPitch = THREE.MathUtils.clamp(-this.vy * 0.042, -0.34, 0.34) * this.airBlend;
            rig.bodyPivot.rotation.x = walkPitch + swimPitch + airPitch;
            const strideSway = Math.cos(this.gaitPhase) * 0.045 * this.walkBlend;
            const swimRoll = Math.sin(this.swimPhase) * 0.065 * this.swimBlend;
            rig.bodyPivot.rotation.z = strideSway + swimRoll + this.turnTilt;
        }
        // Tail sway / excited wag (faster when sprinting or swimming!)
        if (rig.tailPivot) {
            const baseWag = this.pet === 'dog' ? 10.5 : 3.0;
            const wagSpeed = baseWag + normSpeed * 5.0 + this.swimBlend * 3.5;
            const wagAmp = (this.pet === 'dog' ? 0.52 : 0.28) + this.walkBlend * 0.12;
            rig.tailPivot.rotation.y = Math.sin(this.animClock * wagSpeed) * wagAmp;
            rig.tailPivot.rotation.x =
                Math.cos(this.animClock * wagSpeed * 0.5) * 0.08 - 0.18 * this.swimBlend;
        }
        // Head stabilization, turn look, and happy ear bounce
        if (rig.headPivot) {
            const headBob = Math.sin(this.animClock * 2.8 + 0.5) * 0.03 * (1 - this.walkBlend) -
                Math.sin(this.gaitPhase * 2) * 0.035 * this.walkBlend +
                0.10 * this.swimBlend;
            rig.headPivot.rotation.x = headBob;
            rig.headPivot.rotation.y = Math.sin(this.animClock * 1.3) * 0.05 - this.turnTilt * 1.5;
            rig.headPivot.rotation.z = -this.turnTilt * 0.45;
        }
        if (rig.earL && rig.earR) {
            const bounce = Math.sin(this.gaitPhase * 2 - 0.4) * 0.16 * this.walkBlend +
                Math.sin(this.swimPhase) * 0.09 * this.swimBlend;
            rig.earL.rotation.z = bounce;
            rig.earR.rotation.z = -bounce;
        }
        this.chomp = Math.max(0, this.chomp - dt * 4);
        if (rig.headPivot && this.chomp > 0) rig.headPivot.rotation.x += Math.sin(this.chomp * Math.PI) * 0.45;
        if (riding && rig.earL) {
            rig.earL.rotation.z = 0.3 + Math.sin(this.animClock * 20) * 0.12;
            rig.earR.rotation.z = -rig.earL.rotation.z;
        }
    }
}
