import * as THREE from 'three';
import { bakeGeometry, bakeInPlace, batchStatics, InstanceSystem, kit, SignAtlas, toyMaterial, uTime } from './batch.js';
import { Fx } from './fx.js';
import { buildFarSights, buildOcean } from './sky.js';
import { WorldExpansion, getExpandedTerrainY, getZoneLabel, hasExpandedWaterAt } from './world_expansion.js';

const _up = new THREE.Vector3(0, 1, 0);
const _lu = new THREE.Vector3();
const TIPPABLE = new Set(['cup', 'chair', 'trash', 'cone', 'umbrella', 'pin']);
const rnd = (n) => (Math.random() - 0.5) * n;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const WATER_LEVEL = -0.15;
export class BoardwalkWorld {
    props = [];
    colliderToProp = new Map();
    colliderToCar = new Map();
    thinColliders = new Set(); // lamp posts & palm trunks: the camera ignores these
    arcadePos = V(6.0, 0.6, -4.6);
    vendingPos = V(-26.0, 0.6, -4.6);
    hatStandPos = V(18.0, 0.6, -3.1);
    comboCount = 0;
    comboTimer = 0;
    swimRingsPassedCount = 0;
    arcadeColliderHandle = -1;
    vendingColliderHandle = -1;
    tokens = [];
    tokenRespawns = [];
    bouncePads = [];
    goals = [];
    swimGates = [];
    seagulls = [];
    crabs = [];
    visitors = [];
    breakables = [];
    parkedCars = [];
    lights = [];
    cullables = [];
    cans = [];
    swimResetTimer = 0;
    vendingBasePos = V(0, 0, 0);
    arcadeBasePos = V(0, 0, 0);
    arcadeCooldown = 0;
    arcadeShakeTimer = 0;
    vendingCooldown = 0;
    vendingShakeTimer = 0;
    sparkTimer = 0;
    slowTick = 0;
    time = 0;
    partyTimer = 0;
    partyPos = V(0, 0, 0);
    constructor(scene, RAPIER, world, events) {
        this.scene = scene;
        this.RAPIER = RAPIER;
        this.world = world;
        this.events = events;
        this.fx = new Fx(scene);
        this.inst = new InstanceSystem(scene);
        this.signs = new SignAtlas();
    }
    static async create(scene, loader, texLoader, RAPIER, world, events, onProgress) {
        const bw = new BoardwalkWorld(scene, RAPIER, world, events);
        await bw.buildEnvironment(loader, texLoader, onProgress);
        return bw;
    }
    getZoneName(pos) {
        return getZoneLabel(pos.x, pos.y, pos.z);
    }
    getWaterQuery() {
        return {
            waterLevel: WATER_LEVEL,
            getSeabedY: (x, z) => this.getSeabedY(x, z),
            isOverWalkableDeck: (x, feetY, z) => this.isOverWalkableDeck(x, feetY, z),
            hasWaterAt: (x, z) => hasExpandedWaterAt(x, z),
        };
    }
    getSeabedY(x, z) {
        return getExpandedTerrainY(x, z);
    }
    isOverWalkableDeck(x, feetY, z) {
        if (feetY < 0.25) {
            // Check floating sun rafts at water level!
            const onWestRaft = x >= -23.2 && x <= -16.8 && z >= 22.8 && z <= 28.2 && feetY >= -0.15;
            const onEastRaft = x >= 16.8 && x <= 23.2 && z >= 23.2 && z <= 28.8 && feetY >= -0.15;
            return onWestRaft || onEastRaft;
        }
        // Extended Main boardwalk promenade (152m long!)
        if (x >= -76.6 && x <= 76.6 && z >= -8.5 && z <= 6.5)
            return true;
        // Ocean pier stem + tip plaza
        if (x >= -4.8 && x <= 4.8 && z >= 5.5 && z <= 26.5)
            return true;
        if (x >= -8.8 && x <= 8.8 && z >= 25.5 && z <= 32.5)
            return true;
        // Front beach ramps
        for (const rx of [-64, -50, -34, -18, 18, 34, 50, 64]) {
            if (Math.abs(x - rx) <= 1.75 && z >= 5.8 && z <= 8.8)
                return true;
        }
        // Back parking lot ramps
        for (const rx of [-54, -31, -11, 12, 37, 61]) {
            if (Math.abs(x - rx) <= 1.75 && z >= -10.8 && z <= -7.8)
                return true;
        }
        // Side end ramps
        if ((Math.abs(x + 77.4) <= 1.6 || Math.abs(x - 77.4) <= 1.6) && Math.abs(z) <= 2.2)
            return true;
        // Pier water swim ramps
        if (z >= 17.6 && z <= 21.4 && (Math.abs(x + 6.0) <= 1.8 || Math.abs(x - 6.0) <= 1.8))
            return true;
        return false;
    }
    getFloorYAt(x, z, refY = 0) {
        if (refY < -0.8 && x >= -133 && x <= -111 && z >= -103 && z <= -73)
            return -4.2;
        if (x >= -76 && x <= 76 && z >= -8 && z <= 6)
            return 0.6;
        if (x >= -4.5 && x <= 4.5 && z >= 6 && z <= 26)
            return 0.6;
        if (x >= -8.5 && x <= 8.5 && z >= 26 && z <= 32)
            return 0.6;
        if (x >= -72 && x <= 72 && z >= -10.8 && z < -8)
            return 0.16;
        if (x >= -72 && x <= 72 && z >= -31.0 && z < -10.8)
            return 0.02;
        if (x >= -44 && x <= 44 && z >= -116 && z <= -54)
            return 0.14;
        if (x >= -23 && x <= -17 && z >= 23 && z <= 28)
            return 0.08;
        if (x >= 17 && x <= 23 && z >= 23.5 && z <= 28.5)
            return 0.08;
        if (hasExpandedWaterAt(x, z))
            return Math.max(WATER_LEVEL, getExpandedTerrainY(x, z));
        return getExpandedTerrainY(x, z);
    }
    /** Every naughty thing goes through here: it feeds combos, score, sounds and quests. */
    mischief(type, pos, extra) {
        this.comboCount += 1;
        this.comboTimer = 4.5;
        this.events.onMischief(type, pos, this.comboCount, extra);
    }
    defineKinds(m) {
        const box = (g) => new THREE.Box3().setFromObject(g);
        const T = THREE;
        const def = (kind, geo, o) => this.inst.define(kind, geo, o);
        this.baseOffset = { sandcastle: -box(m.sandcastle).min.y * 1.05, cooler: -box(m.cooler).min.y * 1.05 };
        def('chair', bakeGeometry(m.chair), {});
        def('umbrella', bakeGeometry(m.umb), { range: 100, radius: 1.8 });
        def('cup', bakeGeometry(m.cup, { tint: ['CupPink'] }), { range: 55, radius: 0.5, tinted: true });
        def('swim_ring', bakeGeometry(m.swimRing), { radius: 1 });
        def('sandcastle', bakeGeometry(m.sandcastle), { radius: 1.6 });
        def('cooler', bakeGeometry(m.cooler, { tint: ['CoolerBody'] }), { tinted: true });
        const lid = m.cooler.getObjectByName('CoolerLid');
        if (lid) lid.rotation.x = -2.15;
        def('cooler_open', bakeGeometry(m.cooler, { tint: ['CoolerBody'] }), { tinted: true });
        if (lid) lid.rotation.x = 0;

        const metal = 0xd8e2ea;
        const rack = [
            [new T.CylinderGeometry(0.28, 0.32, 0.08, 12), metal, [0, 0.04, 0], { rough: 0.3 }],
            [new T.CylinderGeometry(0.045, 0.045, 1.38, 8), metal, [0, 0.72, 0], { rough: 0.3 }],
        ];
        const shades = [0xff5d8f, 0x00bbf9, 0xffbe0b, 0x06d6a0, 0x9b5de5, 0xff5d57];
        for (let t = 0; t < 3; t++) {
            const y = 0.55 + t * 0.32;
            const ry = t * 0.9;
            rack.push([new T.BoxGeometry(0.62, 0.03, 0.03), metal, [0, y, 0], { rot: [0, ry, 0] }]);
            for (const s of [-0.22, 0.22]) {
                rack.push([new T.SphereGeometry(0.075, 10, 8), shades[(t * 2 + (s > 0 ? 1 : 0)) % 6], [s - 0.07, y - 0.05, 0.05], { rough: 0.2, scale: [1, 1, 0.35] }]);
                rack.push([new T.SphereGeometry(0.075, 10, 8), shades[(t * 2 + (s > 0 ? 1 : 0)) % 6], [s + 0.07, y - 0.05, 0.05], { rough: 0.2, scale: [1, 1, 0.35] }]);
            }
        }
        def('sunglasses_rack', kit(rack), { radius: 1.5 });
        def('souvenir_jar', kit([
            [new T.SphereGeometry(0.32, 16, 12), 0xffffff, [0, 0.38, 0], { rough: 0.14, scale: [1, 1.25, 1], tint: 1 }],
            [new T.TorusGeometry(0.3, 0.035, 6, 20), 0xfff8e6, [0, 0.42, 0], { rough: 0.25, rot: [Math.PI / 2, 0, 0] }],
            [new T.CylinderGeometry(0.16, 0.2, 0.22, 14), 0xfff8e6, [0, 0.78, 0], { rough: 0.25 }],
            [new T.TorusGeometry(0.17, 0.035, 8, 16), 0xffffff, [0, 0.89, 0], { rough: 0.14, rot: [Math.PI / 2, 0, 0], tint: 1 }],
        ]), { tinted: true });
        const nut = new T.SphereGeometry(0.18, 10, 8);
        def('coconut_stack', kit([
            [new T.BoxGeometry(0.95, 0.14, 0.95), 0xc98a4b, [0, 0.07, 0]],
            ...[[-0.22, 0.28, -0.2], [0.22, 0.28, -0.2], [-0.22, 0.28, 0.2], [0.22, 0.28, 0.2], [-0.12, 0.56, 0], [0.14, 0.56, 0.02], [0, 0.82, 0]].map((p) => [nut, 0x7a4a24, p, { rough: 0.8 }]),
            [new T.ConeGeometry(0.24, 0.34, 5), 0x38b000, [0, 1.06, 0]],
        ]), { radius: 1.4 });

        // Beach ball with proper stripes
        const ball = new T.SphereGeometry(0.36, 24, 16);
        const bp = ball.attributes.position;
        const bc = new Float32Array(bp.count * 3);
        const c = new T.Color();
        const stripes = [0xff595e, 0xffffff, 0xffca3a, 0xffffff, 0x1982c4, 0xffffff, 0x8ac926, 0xffffff];
        for (let i = 0; i < bp.count; i++) {
            const a = (Math.atan2(bp.getZ(i), bp.getX(i)) + Math.PI + 0.01) / (Math.PI * 2);
            c.set(Math.abs(bp.getY(i)) > 0.335 ? 0xffffff : stripes[Math.floor(a * 8) % 8]).toArray(bc, i * 3);
        }
        ball.setAttribute('color', new T.BufferAttribute(bc, 3));
        def('ball', kit([[ball, 0xffffff, [0, 0, 0], { rough: 0.25 }]]), { range: 110, radius: 0.5 });
        def('soda_can', kit([
            [new T.CylinderGeometry(0.09, 0.09, 0.24, 12), 0xffffff, [0, 0, 0], { rough: 0.25, tint: 1 }],
            [new T.CylinderGeometry(0.08, 0.08, 0.02, 12), 0xe6ecf0, [0, 0.125, 0], { rough: 0.2 }],
        ]), { range: 45, radius: 0.3, tinted: true });
        def('trash', kit([
            [new T.CylinderGeometry(0.28, 0.24, 0.68, 14), 0x3b8ea5, [0, 0, 0], { rough: 0.45 }],
            [new T.CylinderGeometry(0.3, 0.3, 0.08, 14), 0xd9e4ec, [0, 0.36, 0], { rough: 0.35 }],
            [new T.SphereGeometry(0.06, 8, 6), 0xd9e4ec, [0, 0.43, 0]],
        ]), {});
        const slat = [];
        for (const y of [-0.27, 0, 0.27]) slat.push([new T.BoxGeometry(0.86, 0.23, 0.86), 0xc8884a, [0, y, 0], { rough: 0.8 }]);
        for (const [x, z] of [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]]) slat.push([new T.BoxGeometry(0.13, 0.86, 0.13), 0x8d5524, [x, 0, z], { rough: 0.85 }]);
        slat.push([new T.BoxGeometry(0.8, 0.82, 0.8), 0x6f4321, [0, 0, 0]]);
        def('crate', kit(slat), { radius: 1 });
        def('cone', kit([
            [new T.BoxGeometry(0.44, 0.06, 0.44), 0xff6b2b, [0, -0.25, 0], { rough: 0.45 }],
            [new T.ConeGeometry(0.18, 0.56, 14), 0xff6b2b, [0, 0.04, 0], { rough: 0.45 }],
            [new T.CylinderGeometry(0.088, 0.13, 0.13, 14), 0xffffff, [0, 0.06, 0], { rough: 0.4 }],
        ]), {});
        // Chunky gold star-coin
        const star = new T.Shape();
        for (let i = 0; i < 10; i++) {
            const r = i % 2 ? 0.085 : 0.19;
            const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
            star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
        }
        const starGeo = new T.ExtrudeGeometry(star, { depth: 0.13, bevelEnabled: false }).translate(0, 0, -0.065);
        def('token', kit([
            [new T.CylinderGeometry(0.29, 0.29, 0.07, 22).rotateX(Math.PI / 2), 0xffb01f, [0, 0, 0], { rough: 0.2, glow: 0.35 }],
            [new T.TorusGeometry(0.28, 0.035, 6, 22), 0xffdf5e, [0, 0, 0], { rough: 0.2, glow: 0.5 }],
            [starGeo, 0xfff0a0, [0, 0, 0], { rough: 0.2, glow: 0.7 }],
        ]), { range: 75, radius: 0.5 });
        def('pin', kit([
            [new T.LatheGeometry([[0, -0.75], [0.2, -0.75], [0.27, -0.45], [0.25, -0.15], [0.13, 0.25], [0.12, 0.4], [0.18, 0.58], [0.13, 0.72], [0, 0.76]].map(([x, y]) => new T.Vector2(x, y)), 16), 0xffffff, [0, 0, 0], { rough: 0.2 }],
            [new T.TorusGeometry(0.135, 0.03, 6, 16), 0xff3b3b, [0, 0.27, 0], { rot: [Math.PI / 2, 0, 0] }],
            [new T.TorusGeometry(0.128, 0.03, 6, 16), 0xff3b3b, [0, 0.37, 0], { rot: [Math.PI / 2, 0, 0] }],
        ]), { radius: 1, range: 95 });
    }
    loadTiledTex(texLoader, name, rx, ry, isColor) {
        const t = texLoader.load(`assets/textures/${name}.webp`);
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(rx, ry);
        if (isColor) t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 4;
        return t;
    }
    async buildEnvironment(loader, texLoader, onProgress) {
        // Start all GLB downloads immediately in background while building base terrain/boardwalk/ocean synchronously!
        const files = ['arcade_machine', 'vending_machine', 'palm_tree', 'beach_chair', 'beach_umbrella', 'smoothie_cup', 'hats', 'seagull', 'crab', 'swim_ring', 'visitor', 'car', 'sandcastle', 'beach_cooler', 'food_truck', 'bounce_mushroom', 'crystal_cluster', 'campfire'];
        let loaded = 0;
        const modelsPromise = Promise.all(files.map((f) => loader.loadAsync(`assets/models/${f}.glb`).then((g) => {
            onProgress?.(++loaded / files.length);
            return g;
        })));
        // Signs are painted with the game font, so give it a moment to arrive
        await Promise.race([document.fonts.load('40px LilitaOne'), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
        // 1. Textures
        const tex = (name, rx, ry, color) => this.loadTiledTex(texLoader, name, rx, ry, color);
        const planksColor = tex('boardwalk_planks', 48, 5, true);
        const planksNormal = tex('boardwalk_planks_normal', 48, 5, false);
        const sandColor = tex('beach_sand', 96, 72, true);
        const sandNormal = tex('beach_sand_normal', 96, 72, false);
        const asphaltColor = tex('parking_asphalt', 32, 6, true);
        const plazaColor = tex('plaza_tiles', 16, 12, true);
        const cliffColor = tex('cliff_rock', 4, 3, true);
        const waterNoise = tex('ocean_water_normal', 1, 1, false);
        // Initialize WorldExpansion host so terrain & zones share helpers cleanly
        this.expansion = new WorldExpansion({
            scene: this.scene,
            RAPIER: this.RAPIER,
            world: this.world,
            waterLevel: WATER_LEVEL,
            mischief: (type, pos, extra) => this.mischief(type, pos, extra),
            fx: this.fx,
            addLight: (x, y, z, color, power, range) => this.lights.push({ pos: V(x, y, z), color, power, range }),
            cull: (obj, range) => this.cullables.push({ obj, range }),
            markThin: (col) => this.thinColliders.add(col.handle),
            addStaticBox: (x, y, z, hx, hy, hz) => this.addStaticBox(x, y, z, hx, hy, hz),
            addStaticCylinder: (x, y, z, hh, r) => this.addStaticCylinder(x, y, z, hh, r),
            addBouncePadAt: (x, y, z, velY, radius = 1.15, customMesh, tag) => {
                if (customMesh) {
                    this.bouncePads.push({ pos: V(x, y, z), radius, velY, padMesh: null, animMesh: customMesh, baseScaleY: customMesh.scale.y, animTimer: 0, cooldown: 0, tag });
                }
                else {
                    this.buildBouncePad(x, y, z, velY, tag);
                }
            },
            spawnToken: (pos, vel, dyn) => this.spawnToken(pos, vel, dyn),
            spawnBurst: (pos, col, count, spd) => this.spawnBurst(pos, col, count, spd),
            spawnWaterSplash: (pos, str) => this.spawnWaterSplash(pos, str),
            makeStallSign: (txt, bg, fg) => this.makeStallSign(txt, bg, fg),
            buildLamp: (x, y, z) => this.buildBoardwalkLamp(x, y, z),
            buildBench: (x, y, z) => this.buildBench(x, y, z),
            spawnChair: (x, y, z, ry) => this.spawnChair(x, y, z, ry),
            spawnUmbrella: (x, y, z) => this.spawnUmbrella(x, y, z),
            spawnCup: (x, y, z, col) => this.spawnCup(x, y, z, col),
            spawnCupPyramid: (cx, by, cz, cols) => this.spawnCupPyramid(cx, by, cz, cols),
            spawnBeachBall: (x, y, z) => this.spawnBeachBall(x, y, z),
            spawnTrashCan: (x, y, z) => this.spawnTrashCan(x, y, z),
            spawnCrate: (x, y, z) => this.spawnCrate(x, y, z),
            spawnCone: (x, y, z) => this.spawnCone(x, y, z),
            spawnBreakable: (kind, x, y, z, extra) => {
                if (kind === 'sandcastle')
                    this.spawnSandcastle(x, z);
                else if (kind === 'cooler')
                    this.spawnBeachCooler(x, y, z, extra ?? 0);
                else if (kind === 'sunglasses_rack')
                    this.spawnSunglassesRack(x, y, z);
                else if (kind === 'souvenir_jar')
                    this.spawnSouvenirJar(x, y, z, extra ?? 0x00bbf9);
                else if (kind === 'coconut_stack')
                    this.spawnCoconutStack(x, y, z);
            },
            spawnVisitorRoute: (wps, seed) => this.spawnVisitor(this.visitorTpl, wps, seed),
            spawnSeagull: (home, alt) => this.spawnSeagull(this.seagullTpl, home, alt),
            spawnCrab: (x, z) => this.spawnCrab(this.crabTpl, x, z),
            isHatUnlocked: (hatId) => this.events.isHatUnlocked(hatId),
            onUnlockHiddenOutfit: (hatId, name, caveName, pos) => this.events.onUnlockHiddenOutfit(hatId, name, caveName, pos),
        });
        // 2. Unified 11x Expanded Terrain (Dunes, Plaza, Cliffs, Ridge, Shore & Burrow Hole Cutout)
        this.expansion.buildTerrain(sandColor, sandNormal);
        // 3. Expanded Ocean Water & Gentle Animated Shore Foam
        const { mat: waterMat } = buildOcean(this.scene, waterNoise, WATER_LEVEL);
        this.farSights = buildFarSights(this.scene);
        // 4. Extended Wooden Boardwalk Deck (152m long!) + Ocean Pier!
        const deckMat = new THREE.MeshStandardMaterial({
            map: planksColor,
            normalMap: planksNormal,
            roughness: 0.72,
            metalness: 0.04,
        });
        // Main boardwalk promenade: x [-76, 76], z [-8, 6], top at y = 0.6
        const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(152, 0.6, 14), deckMat);
        deckMesh.position.set(0, 0.3, -1);
        deckMesh.receiveShadow = true;
        deckMesh.castShadow = true;
        this.scene.add(deckMesh);
        this.addStaticBox(0, 0.3, -1, 76, 0.3, 7);
        // Ocean Pier stem: x [-4.5, 4.5], z [6, 26], top at y = 0.6
        const pierTex = planksColor.clone();
        pierTex.needsUpdate = true;
        pierTex.repeat.set(3, 7);
        const pierMat = new THREE.MeshStandardMaterial({
            map: pierTex,
            normalMap: planksNormal,
            roughness: 0.72,
            metalness: 0.04,
        });
        const pierStem = new THREE.Mesh(new THREE.BoxGeometry(9, 0.6, 20), pierMat);
        pierStem.position.set(0, 0.3, 16);
        pierStem.receiveShadow = true;
        pierStem.castShadow = true;
        this.scene.add(pierStem);
        this.addStaticBox(0, 0.3, 16, 4.5, 0.3, 10);
        // Pier Tip Sun Deck: x [-8.5, 8.5], z [26, 32], top at y = 0.6
        const pierTipTex = planksColor.clone();
        pierTipTex.needsUpdate = true;
        pierTipTex.repeat.set(5.5, 2);
        const pierTipMat = new THREE.MeshStandardMaterial({
            map: pierTipTex,
            normalMap: planksNormal,
            roughness: 0.72,
        });
        const pierTip = new THREE.Mesh(new THREE.BoxGeometry(17, 0.6, 6), pierTipMat);
        pierTip.position.set(0, 0.3, 29);
        pierTip.receiveShadow = true;
        pierTip.castShadow = true;
        this.scene.add(pierTip);
        this.addStaticBox(0, 0.3, 29, 8.5, 0.3, 3);
        // Wooden pilings beneath the ocean pier
        const postMat = new THREE.MeshStandardMaterial({ color: 0x6f4321, roughness: 0.85 });
        const railMat = new THREE.MeshStandardMaterial({ color: 0x9b663a, roughness: 0.75 });
        for (let pz = 8; pz <= 31; pz += 4.5) {
            for (const px of [-4.2, 4.2]) {
                const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 2.8, 10), postMat);
                piling.position.set(px, -0.8, pz);
                piling.castShadow = true;
                this.scene.add(piling);
                this.addStaticCylinder(px, -0.8, pz, 1.4, 0.24);
            }
        }
        for (const px of [-8.0, 8.0]) {
            for (const pz of [26.4, 31.6]) {
                const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 2.8, 10), postMat);
                piling.position.set(px, -0.8, pz);
                piling.castShadow = true;
                this.scene.add(piling);
            }
        }
        // Ramps down to sand, parking lot & water
        const rampTex = planksColor.clone();
        rampTex.needsUpdate = true;
        rampTex.repeat.set(1.2, 1.2);
        const rampMat = new THREE.MeshStandardMaterial({
            map: rampTex,
            normalMap: planksNormal,
            roughness: 0.75,
            metalness: 0.04,
        });
        // 8 front boardwalk ramps down to sand
        for (const rx of [-64, -50, -34, -18, 18, 34, 50, 64]) {
            this.buildRampZ(rx, 6.0, 2.8, 3.0, 0.6, 0.0, rampMat);
        }
        // 6 back boardwalk ramps down to the Parking Lot sidewalk (placed cleanly in stall gaps!)
        for (const rx of [-54, -31, -11, 12, 37, 61]) {
            this.buildRampZ(rx, -10.4, 2.4, 3.2, 0.16, 0.6, rampMat);
        }
        // 2 side end ramps (West x = -76, East x = +76)
        this.buildRampX(-76.0, 0, -1, 2.8, 3.4, 0.6, 0.0, rampMat);
        this.buildRampX(76.0, 0, 1, 2.8, 3.4, 0.6, 0.0, rampMat);
        // 2 Pier water swim ramps so pets can swim right back onto the pier!
        this.buildRampX(-4.5, 19.5, -1, 3.2, 3.4, 0.6, -0.45, rampMat);
        this.buildRampX(4.5, 19.5, 1, 3.2, 3.4, 0.6, -0.45, rampMat);
        // Front boardwalk railings (with open gaps for ramps & pier entrance)
        const frontRails = [
            [-75.5, -65.8],
            [-62.2, -51.8],
            [-48.2, -35.8],
            [-32.2, -19.8],
            [-16.2, -4.7],
            [4.7, 16.2],
            [19.8, 32.2],
            [35.8, 48.2],
            [51.8, 62.2],
            [65.8, 75.5],
        ];
        for (const [x0, x1] of frontRails) {
            this.buildRailingX(x0, x1, 5.88, postMat, railMat);
        }
        // Pier side railings (with openings for swim ramps at z = [17.8, 21.2])
        for (const px of [-4.38, 4.38]) {
            this.buildRailingZ(px, 6.2, 17.6, postMat, railMat);
            this.buildRailingZ(px, 21.4, 25.8, postMat, railMat);
        }
        // Pier tip side railings
        this.buildRailingX(-8.3, -4.6, 26.12, postMat, railMat);
        this.buildRailingX(4.6, 8.3, 26.12, postMat, railMat);
        // Decorative colorful bunting flags & boardwalk lamps along 152m promenade
        this.buildBunting(-74, -7.2, 74, -7.2, 4.4);
        for (const lx of [-70, -56, -42, -28, -11, -5.2, 5.2, 12, 26, 42, 56, 70]) {
            this.buildBoardwalkLamp(lx, 0.6, 5.3);
        }
        // Cozy wooden boardwalk benches
        for (const bx of [-68, -44, -29, -12, 12, 26, 44, 68]) {
            this.buildBench(bx, 0.6, 4.3);
        }
        // 5. Colorful Boardwalk Stalls & Interactive Machines across 152m promenade
        this.buildCustomStall(-69.0, 0.6, -5.2, 'GELATO BAR', 0xff99c8, 0xfff3b0, 0xff5d8f, '#c93b6b');
        this.buildCustomStall(-59.5, 0.6, -5.2, 'SOUVENIRS', 0x4cc9f0, 0xffbe0b, 0xffffff, '#1a5e8a');
        this.buildCustomStall(-48.0, 0.6, -5.2, 'TACO HUT', 0xff9f1c, 0x2ec4b6, 0xffe66d, '#b84a00');
        this.buildSurfShack(-36.0, 0.6, -5.2);
        this.buildIceCreamStand(-16.5, 0.6, -5.2);
        this.buildSmoothieBar(-6.0, 0.6, -5.2);
        this.buildSnackCart(31.0, 0.6, -5.2);
        this.buildCustomStall(43.5, 0.6, -5.2, 'COCONUT BAR', 0x52b788, 0xffd166, 0xfff8e6, '#1b6b48');
        this.buildCustomStall(55.0, 0.6, -5.2, 'BEACH GIFTS', 0x9b5de5, 0x00bbf9, 0xfff8f0, '#5a189a');
        this.buildCustomStall(67.5, 0.6, -5.2, 'JUICE SHACK', 0xffbe0b, 0xff5d57, 0xfff7e6, '#b34700');
        const [arcadeGltf, vendingGltf, palmGltf, chairGltf, umbGltf, cupGltf, hatsGltf, seagullGltf, crabGltf, swimRingGltf, visitorGltf, carGltf, sandcastleGltf, coolerGltf, foodTruckGltf, mushroomGltf, crystalGltf, campfireGltf,] = await modelsPromise;
        this.defineKinds({
            chair: chairGltf.scene, umb: umbGltf.scene, cup: cupGltf.scene, swimRing: swimRingGltf.scene,
            sandcastle: sandcastleGltf.scene, cooler: coolerGltf.scene,
        });
        // Palms are baked once, with sway painted in by height
        const palmGeo = bakeGeometry(palmGltf.scene);
        const pp = palmGeo.attributes.position;
        for (let i = 0; i < pp.count; i++) palmGeo.attributes.aFx.setY(i, Math.min(1, Math.max(0, (pp.getY(i) - 0.6) / 4.6) ** 2));
        this.palmMesh = new THREE.Mesh(palmGeo, toyMaterial);
        this.palmMesh.castShadow = true;
        this.visitorTpl = visitorGltf.scene;
        this.seagullTpl = seagullGltf.scene;
        this.crabTpl = crabGltf.scene;
        await this.expansion.buildZones({
            palm: this.palmMesh,
            hats: hatsGltf.scene,
            foodTruck: foodTruckGltf.scene,
            mushroom: mushroomGltf.scene,
            crystal: crystalGltf.scene,
            campfire: campfireGltf.scene,
        }, {
            plazaColor,
            cliffColor,
            waterMat,
            deckMat,
        });
        this.buildVendingBooth(-26.0, 0.6, -5.2, vendingGltf.scene);
        this.buildArcadeBooth(6.0, 0.6, -5.2, arcadeGltf.scene);
        this.buildHatStand(18.0, 0.6, -5.2, hatsGltf.scene);
        // 5b. Inland Parking Lot with Painted Spaces, Sidewalk, Curbs, Lampposts & Interactive Parked Cars!
        this.buildParkingLot(asphaltColor, carGltf.scene);
        // 6. Floating Sun Rafts out in the Ocean Bay!
        this.buildFloatingRaft(-20.0, 25.5, deckMat);
        this.buildFloatingRaft(20.0, 26.0, deckMat);
        // 7. Bounce Trampolines (Pier Tip + East Sand Beach + West Sand Beach!)
        this.buildBouncePad(0, 0.62, 29.5, 14.8);
        this.buildBouncePad(28.0, 0.04, 9.5, 13.5);
        this.buildBouncePad(-52.0, 0.04, 9.4, 13.5);
        // 8. Beach Ball Goals (1 on Sand, 1 Floating in Water!)
        this.buildBallGoal(24.0, 0.0, 9.8, false);
        this.buildBallGoal(-14.0, WATER_LEVEL, 20.5, true);
        // 9. Ocean Swim-Ring Gates (5 glowing gates to swim/hop through!)
        const gateCoords = [
            [-9.5, 0.18, 17.5, 0.3],
            [-13.5, 0.18, 25.5, -0.2],
            [0.0, 0.18, 35.8, Math.PI / 2],
            [13.5, 0.18, 26.5, 0.25],
            [9.5, 0.18, 18.0, -0.35],
        ];
        for (const [gx, gy, gz, ry] of gateCoords) {
            this.buildSwimGate(gx, gy, gz, ry);
        }
        // 10. Palm Trees along expanded beach & flanking parking-lot exits
        const palmSpots = [
            [-78.5, 0.1, -2.5, 1.20],
            [-69.0, 0.05, 9.8, 1.12],
            [-55.0, 0.05, 10.0, 1.08],
            [-39.0, 0.05, 9.6, 1.08],
            [-26.0, 0.05, 10.2, 1.12],
            [-11.5, 0.05, 10.0, 1.05],
            [11.5, 0.05, 10.0, 1.08],
            [33.5, 0.05, 9.6, 1.18],
            [54.0, 0.05, 9.9, 1.10],
            [69.0, 0.05, 9.7, 1.15],
            [78.5, 0.1, -2.5, 1.18],
            // Inland palm border flanking parking-lot exits (clear of x = -46, 0, +46!)
            [-64.0, 0.05, -33.5, 1.25],
            [-36.0, 0.05, -33.5, 1.22],
            [-22.0, 0.05, -33.5, 1.28],
            [-11.0, 0.05, -33.5, 1.24],
            [11.0, 0.05, -33.5, 1.24],
            [22.0, 0.05, -33.5, 1.26],
            [36.0, 0.05, -33.5, 1.22],
            [64.0, 0.05, -33.5, 1.25],
        ];
        for (const [px, py, pz, s] of palmSpots) {
            const palm = this.palmMesh.clone();
            palm.scale.setScalar(s);
            palm.position.set(px, py, pz);
            palm.rotation.y = (px * 0.7) % (Math.PI * 2);
            this.scene.add(palm);
            this.thinColliders.add(this.addStaticCylinder(px, py + 1.8, pz, 1.8, 0.28 * s).handle);
        }
        // 11. Interactive Physics Playground Props!
        const chairSpots = [
            [-60.0, 0.45, 8.6, 0.15],
            [-44.5, 0.45, 8.4, -0.2],
            [-30.5, 0.45, 8.2, 0.2],
            [-27.5, 0.45, 8.8, -0.15],
            [-14.5, 0.45, 8.4, 0.2],
            [-11.2, 0.45, 8.9, -0.15],
            [11.5, 0.45, 8.6, 0.15],
            [14.8, 0.45, 8.8, -0.22],
            [37.0, 0.45, 8.4, 0.18],
            [45.5, 0.45, 8.7, -0.18],
            [60.5, 0.45, 8.5, 0.22],
            [-51.0, 1.15, 0.2, 0.3],
            [-9.5, 1.15, -0.5, 0.4],
            [11.2, 1.15, 0.4, -0.3],
            [48.5, 1.15, 0.2, -0.35],
            [-5.5, 1.15, 28.5, 0.25],
            [5.5, 1.15, 28.5, -0.25],
        ];
        for (const [x, y, z, ry] of chairSpots) {
            this.spawnChair(x, y, z, ry);
        }
        const umbSpots = [
            [-58.5, 1.05, 9.2],
            [-43.0, 1.05, 9.3],
            [-29.0, 1.05, 9.4],
            [-12.8, 1.05, 9.5],
            [13.0, 1.05, 9.4],
            [38.5, 1.05, 8.2],
            [47.0, 1.05, 9.2],
            [62.0, 1.05, 9.3],
            [-6.5, 1.65, 29.8],
            [6.5, 1.65, 29.8],
        ];
        for (const [x, y, z] of umbSpots) {
            this.spawnUmbrella(x, y, z);
        }
        // Smoothie Cup Pyramids & Stall Drinks (expanded along the full 152m boardwalk!)
        const cupColors = [0xff4d6d, 0x2ec4b6, 0xffbe0b, 0x9b5de5, 0x00bbf9];
        const singleCups = [
            [-69.8, 1.78, -4.1],
            [-68.5, 1.78, -4.05],
            [-48.8, 1.78, -4.1],
            [-47.3, 1.78, -4.08],
            [-17.6, 1.78, -4.1],
            [-16.5, 1.78, -4.05],
            [-15.5, 1.78, -4.12],
            [-7.1, 1.78, -4.1],
            [-6.0, 1.78, -4.05],
            [-5.0, 1.78, -4.1],
            [30.0, 1.78, -4.1],
            [31.0, 1.78, -4.05],
            [32.0, 1.78, -4.1],
            [42.8, 1.78, -4.1],
            [44.2, 1.78, -4.08],
            [66.8, 1.78, -4.1],
            [68.2, 1.78, -4.06],
            [-20.0, 0.35, 25.5],
            [20.0, 0.35, 26.0],
        ];
        singleCups.forEach(([x, y, z], i) => {
            this.spawnCup(x, y, z, cupColors[i % cupColors.length]);
        });
        // Cup pyramids across the boardwalk & pier!
        this.spawnCupPyramid(-63.0, 0.78, 1.0, cupColors);
        this.spawnCupPyramid(-39.5, 0.78, 1.1, cupColors);
        this.spawnCupPyramid(-11.5, 0.78, 1.2, cupColors);
        this.spawnCupPyramid(12.5, 0.78, 1.0, cupColors);
        this.spawnCupPyramid(37.5, 0.78, 1.1, cupColors);
        this.spawnCupPyramid(62.5, 0.78, 1.0, cupColors);
        this.spawnCupPyramid(0.0, 0.78, 13.5, cupColors);
        // 11b. NEW SATISFYING BREAKABLES!
        // Sandcastles on the beach
        const castleSpots = [
            [-62.0, 9.6],
            [-46.5, 9.8],
            [-32.0, 9.9],
            [-16.5, 9.7],
            [16.5, 9.7],
            [35.5, 9.8],
            [48.5, 9.9],
            [63.5, 9.6],
        ];
        for (const [cx, cz] of castleSpots) {
            this.spawnSandcastle(cx, cz);
        }
        // Beach Coolers (pop open & spill ice + soda cans!)
        const coolerSpots = [
            [-22.0, 0.0, 9.0, 0.3],
            [19.0, 0.0, 8.9, -0.4],
            [-54.0, 0.0, 9.2, 0.2],
            [56.0, 0.0, 9.0, -0.25],
            [4.5, 0.6, 28.0, -0.5],
            [-18.0, 0.02, -13.5, 0.1], // parking lot tailgate!
            [28.0, 0.02, -26.0, Math.PI], // parking lot tailgate!
        ];
        for (const [cx, cy, cz, ry] of coolerSpots) {
            this.spawnBeachCooler(cx, cy, cz, ry);
        }
        // Souvenir Sunglasses Display Racks (shatter & fling bright shades!)
        const rackSpots = [
            [-56.5, 0.6, -2.5],
            [-33.0, 0.6, -2.6],
            [-13.5, 0.6, -2.5],
            [21.2, 0.6, -2.5],
            [52.0, 0.6, -2.5],
            [64.5, 0.6, -2.5],
        ];
        for (const [rx, ry, rz] of rackSpots) {
            this.spawnSunglassesRack(rx, ry, rz);
        }
        // Glossy Ceramic Souvenir Jars (crisp shatter + glossy shards!)
        const jarSpots = [
            [-60.5, 0.6, -2.0, 0x00bbf9],
            [-45.0, 0.6, -2.2, 0xff5d8f],
            [-20.5, 0.6, -2.1, 0x06d6a0],
            [-2.5, 0.6, -2.4, 0xffbe0b],
            [14.5, 0.6, -2.2, 0x9b5de5],
            [34.2, 0.6, -2.2, 0xff5d57],
            [56.8, 0.6, -2.1, 0x00f5d4],
            [2.8, 0.6, 27.6, 0xff9f1c],
        ];
        for (const [jx, jy, jz, col] of jarSpots) {
            this.spawnSouvenirJar(jx, jy, jz, col);
        }
        // Tropical Coconut / Piñata Stacks (crumble & burst into coconut chunks!)
        const cocoSpots = [
            [-66.5, 0.6, 2.2],
            [-46.0, 0.6, 2.4],
            [-23.5, 0.6, 2.1],
            [28.5, 0.6, 2.2],
            [44.5, 0.6, 2.3],
            [67.5, 0.6, 2.1],
        ];
        for (const [kx, ky, kz] of cocoSpots) {
            this.spawnCoconutStack(kx, ky, kz);
        }
        // Bouncy Beach Balls
        const ballSpots = [
            [-55.0, 1.2, 1.5],
            [-20.0, 1.2, 1.4],
            [-2.0, 1.2, 2.5],
            [46.0, 1.2, 1.5],
            [19.5, 0.9, 8.2],
            [21.8, 0.9, 9.6],
            [-10.2, 0.9, 7.2],
            [-10.5, 0.3, 18.5],
            [-16.0, 0.3, 21.0],
            [10.0, 0.3, 22.0],
            [-20.0, 0.6, 25.8],
            [20.0, 0.6, 26.2],
            [0.0, 1.2, 20.0],
        ];
        for (const [x, y, z] of ballSpots) {
            this.spawnBeachBall(x, y, z);
        }
        // Floating Inflatable Swim Rings in the Ocean!
        const ringSpots = [
            [-6.5, 16.5],
            [7.2, 17.0],
            [-16.0, 28.0],
            [15.5, 28.5],
            [2.5, 34.0],
        ];
        for (const [rx, rz] of ringSpots) {
            this.spawnSwimRingProp(rx, WATER_LEVEL + 0.05, rz);
        }
        // Trash Cans (boardwalk, pier, and parking lot)
        const trashSpots = [
            [-65.0, 1.15, -3.5],
            [-51.5, 1.15, -3.5],
            [-31.0, 1.15, -3.5],
            [-21.0, 1.15, -3.5],
            [-11.0, 1.15, -3.5],
            [1.0, 1.15, -3.5],
            [12.0, 1.15, -3.5],
            [24.5, 1.15, -3.5],
            [37.5, 1.15, -3.5],
            [50.0, 1.15, -3.5],
            [63.0, 1.15, -3.5],
            [-3.2, 1.15, 15.0],
            [3.2, 1.15, 22.0],
            [-32.0, 0.52, -9.8],
            [4.0, 0.52, -9.8],
            [38.0, 0.52, -9.8],
        ];
        for (const [x, y, z] of trashSpots) {
            this.spawnTrashCan(x, y, z);
        }
        // Heavy Wooden Crates
        const crateSpots = [
            [-72.5, 1.05, -1.8],
            [-71.5, 1.05, -1.6],
            [-72.0, 1.90, -1.7],
            [-40.5, 1.05, -1.8],
            [-39.5, 1.05, -1.6],
            [39.5, 1.05, -1.6],
            [40.5, 1.05, -1.4],
            [71.5, 1.05, -1.6],
            [72.5, 1.05, -1.4],
            [72.0, 1.90, -1.5],
            [-2.8, 1.05, 10.5],
            [2.8, 1.05, 10.5],
        ];
        for (const [x, y, z] of crateSpots) {
            this.spawnCrate(x, y, z);
        }
        // Traffic / Beach Cones (boardwalk ramps & parking lot!)
        const coneSpots = [
            [-65.4, 1.0, 4.4],
            [-62.6, 1.0, 4.4],
            [-35.4, 1.0, 4.4],
            [-32.6, 1.0, 4.4],
            [-19.4, 1.0, 4.4],
            [-16.6, 1.0, 4.4],
            [16.6, 1.0, 4.4],
            [19.4, 1.0, 4.4],
            [32.6, 1.0, 4.4],
            [35.4, 1.0, 4.4],
            [62.6, 1.0, 4.4],
            [65.4, 1.0, 4.4],
            // Parking lot cones
            [-48.0, 0.35, -19.5],
            [-20.0, 0.35, -19.5],
            [-2.0, 0.35, -19.5],
            [22.0, 0.35, -19.5],
            [48.0, 0.35, -19.5],
        ];
        for (const [x, y, z] of coneSpots) {
            this.spawnCone(x, y, z);
        }
        // 12. Living Beach Critters: Seagulls & Sand Crabs!
        const seagullSpots = [
            [new THREE.Vector3(-55.0, 1.40, 5.88), new THREE.Vector3(-42.0, 1.40, 5.88)],
            [new THREE.Vector3(-23.0, 1.40, 5.88), new THREE.Vector3(-28.0, 1.40, 5.88)],
            [new THREE.Vector3(-8.5, 1.40, 5.88), new THREE.Vector3(-14.0, 1.40, 5.88)],
            [new THREE.Vector3(8.5, 1.40, 5.88), new THREE.Vector3(14.5, 1.40, 5.88)],
            [new THREE.Vector3(42.0, 1.40, 5.88), new THREE.Vector3(55.0, 1.40, 5.88)],
            [new THREE.Vector3(-4.38, 1.40, 14.0), new THREE.Vector3(4.38, 1.40, 14.0)],
            [new THREE.Vector3(4.38, 1.40, 24.5), new THREE.Vector3(-4.38, 1.40, 24.5)],
            [new THREE.Vector3(-19.5, 0.22, 24.5), new THREE.Vector3(19.5, 0.22, 25.0)],
        ];
        for (const [home, alt] of seagullSpots) {
            this.spawnSeagull(seagullGltf.scene, home, alt);
        }
        const crabSpots = [
            [-60.0, 10.1],
            [-45.0, 10.3],
            [-31.0, 10.0],
            [-21.0, 10.4],
            [-9.0, 9.8],
            [9.5, 10.1],
            [20.5, 10.6],
            [34.0, 10.2],
            [50.0, 10.3],
            [64.0, 10.0],
        ];
        for (const [cx, cz] of crabSpots) {
            this.spawnCrab(crabGltf.scene, cx, cz);
        }
        // 12b. Strolling Boardwalk, Pier & Parking Lot Visitors (Knockable Beachgoers!)
        const visitorRoutes = [
            // Main boardwalk strollers
            [new THREE.Vector3(-68, 0.6, 0.5), new THREE.Vector3(-46, 0.6, 1.2)],
            [new THREE.Vector3(-56, 0.6, 2.8), new THREE.Vector3(-34, 0.6, 2.2)],
            [new THREE.Vector3(-42, 0.6, -1.2), new THREE.Vector3(-22, 0.6, -0.4)],
            [new THREE.Vector3(-28, 0.6, 2.4), new THREE.Vector3(-10, 0.6, 1.8)],
            [new THREE.Vector3(-15, 0.6, -1.0), new THREE.Vector3(-2, 0.6, -1.4)],
            [new THREE.Vector3(-6, 0.6, 2.8), new THREE.Vector3(8, 0.6, 2.5)],
            [new THREE.Vector3(4, 0.6, -0.6), new THREE.Vector3(18, 0.6, 0.4)],
            [new THREE.Vector3(15, 0.6, 2.6), new THREE.Vector3(32, 0.6, 2.0)],
            [new THREE.Vector3(26, 0.6, -1.0), new THREE.Vector3(44, 0.6, -0.6)],
            [new THREE.Vector3(38, 0.6, 2.2), new THREE.Vector3(58, 0.6, 1.6)],
            [new THREE.Vector3(52, 0.6, -0.8), new THREE.Vector3(70, 0.6, 0.4)],
            // Ocean pier strollers
            [new THREE.Vector3(-1.8, 0.6, 8.5), new THREE.Vector3(-1.8, 0.6, 25.0)],
            [new THREE.Vector3(1.8, 0.6, 27.5), new THREE.Vector3(1.8, 0.6, 11.0)],
            // Parking lot sidewalk & driving lane strollers
            [new THREE.Vector3(-46, 0.16, -9.6), new THREE.Vector3(-24, 0.16, -9.6)],
            [new THREE.Vector3(-16, 0.16, -9.6), new THREE.Vector3(8, 0.16, -9.6)],
            [new THREE.Vector3(16, 0.16, -9.6), new THREE.Vector3(42, 0.16, -9.6)],
            [new THREE.Vector3(-30, 0.02, -20.5), new THREE.Vector3(-4, 0.02, -20.5)],
            [new THREE.Vector3(12, 0.02, -20.5), new THREE.Vector3(38, 0.02, -20.5)],
        ];
        visitorRoutes.forEach((route, idx) => {
            this.spawnVisitor(visitorGltf.scene, route, idx);
        });
        // 13. Collectible Tokens across Boardwalk, Parking Lot, Pier, Trampoline Arcs & Ocean!
        const staticTokens = [
            // Extended boardwalk
            [-69.0, 1.05, -1.2],
            [-59.5, 1.05, -1.2],
            [-48.0, 1.05, -1.2],
            [-36.0, 1.05, -1.5],
            [-26.0, 1.05, -1.2],
            [-16.5, 1.05, -1.5],
            [-6.0, 1.05, -1.5],
            [6.0, 1.05, -1.5],
            [18.0, 1.05, -1.0],
            [31.0, 1.05, -1.5],
            [43.5, 1.05, -1.2],
            [55.0, 1.05, -1.2],
            [67.5, 1.05, -1.2],
            [-72.0, 2.75, -1.7],
            [72.0, 2.75, -1.5],
            // Parking lot tokens
            [-42.0, 0.55, -20.5],
            [-22.0, 0.55, -20.5],
            [0.0, 0.55, -20.5],
            [22.0, 0.55, -20.5],
            [42.0, 0.55, -20.5],
            // Ramps & sand
            [-64.0, 0.85, 7.2],
            [-50.0, 0.85, 7.2],
            [-34.0, 0.85, 7.2],
            [-18.0, 0.85, 7.2],
            [18.0, 0.85, 7.2],
            [34.0, 0.85, 7.2],
            [50.0, 0.85, 7.2],
            [64.0, 0.85, 7.2],
            [-24.0, 0.55, 10.0],
            [15.0, 0.55, 10.0],
            // Ocean Pier
            [0.0, 1.05, 10.0],
            [0.0, 1.05, 16.0],
            [0.0, 1.05, 22.0],
            [-6.0, 1.05, 29.0],
            [6.0, 1.05, 29.0],
            // Aerial arcs above Bounce Pads!
            [0.0, 3.6, 30.8],
            [0.0, 4.8, 32.2],
            [0.0, 3.5, 33.8],
            [28.0, 3.2, 9.5],
            [28.0, 4.4, 9.5],
            [-52.0, 3.2, 9.4],
            [-52.0, 4.4, 9.4],
            // Floating on water & rafts!
            [-20.0, 0.65, 25.5],
            [20.0, 0.65, 26.0],
            [-8.0, 0.25, 22.5],
            [8.0, 0.25, 22.5],
            [-18.0, 0.25, 17.5],
            [18.0, 0.25, 17.5],
        ];
        for (const [tx, ty, tz] of staticTokens) {
            this.spawnToken(new THREE.Vector3(tx, ty, tz), new THREE.Vector3(), false);
        }
        this.lights.push({ pos: V(6, 2.1, -4), color: 0x36f5ff, power: 5, range: 7 });
        // One roaming point light stands in for every lantern: only the nearest matters
        this.zoneLight = new THREE.PointLight(0xffffff, 0, 20, 1.4);
        this.scene.add(this.zoneLight);
    }
    /** Call once everything (including the toys) is placed. */
    finish() {
        batchStatics(this.scene);
    }
    addStaticBox(x, y, z, hx, hy, hz) {
        const rb = this.world.createRigidBody(this.RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
        return this.world.createCollider(this.RAPIER.ColliderDesc.cuboid(hx, hy, hz).setFriction(0.75), rb);
    }
    addStaticCylinder(x, y, z, hh, r) {
        const rb = this.world.createRigidBody(this.RAPIER.RigidBodyDesc.fixed().setTranslation(x, y, z));
        return this.world.createCollider(this.RAPIER.ColliderDesc.cylinder(hh, r).setFriction(0.6), rb);
    }
    buildRampZ(cx, startZ, len, width, topY, botY, mat) {
        const dy = topY - botY;
        const slopeLen = Math.hypot(len, dy);
        const angle = Math.atan2(dy, len);
        const midY = (topY + botY) * 0.5 - 0.11;
        const midZ = startZ + len * 0.5;
        const ramp = new THREE.Mesh(new THREE.BoxGeometry(width, 0.22, slopeLen), mat);
        ramp.position.set(cx, midY, midZ);
        ramp.rotation.x = angle;
        ramp.receiveShadow = true;
        ramp.castShadow = true;
        this.scene.add(ramp);
        const rb = this.world.createRigidBody(this.RAPIER.RigidBodyDesc.fixed().setTranslation(cx, midY, midZ));
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(angle, 0, 0));
        rb.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
        this.world.createCollider(this.RAPIER.ColliderDesc.cuboid(width * 0.5, 0.11, slopeLen * 0.5), rb);
    }
    buildRampX(startX, cz, dirX, widthZ, lenX, topY, botY, mat) {
        const dy = topY - botY;
        const slopeLen = Math.hypot(lenX, dy);
        const angle = -dirX * Math.atan2(dy, lenX);
        const midY = (topY + botY) * 0.5 - 0.11;
        const midX = startX + dirX * lenX * 0.5;
        const ramp = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.22, widthZ), mat);
        ramp.position.set(midX, midY, cz);
        ramp.rotation.z = angle;
        ramp.receiveShadow = true;
        ramp.castShadow = true;
        this.scene.add(ramp);
        const rb = this.world.createRigidBody(this.RAPIER.RigidBodyDesc.fixed().setTranslation(midX, midY, cz));
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, angle));
        rb.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
        this.world.createCollider(this.RAPIER.ColliderDesc.cuboid(slopeLen * 0.5, 0.11, widthZ * 0.5), rb);
    }
    buildRailingX(x0, x1, z, postMat, railMat) {
        const len = x1 - x0;
        const cx = (x0 + x1) * 0.5;
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.1, 0.12), railMat);
        topRail.position.set(cx, 1.35, z);
        topRail.castShadow = true;
        this.scene.add(topRail);
        this.addStaticBox(cx, 1.05, z, len * 0.5, 0.45, 0.12);
        const count = Math.max(2, Math.round(len / 3));
        for (let i = 0; i <= count; i++) {
            const px = x0 + (len * i) / count;
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 0.16), postMat);
            post.position.set(px, 1.02, z);
            post.castShadow = true;
            this.scene.add(post);
        }
    }
    buildRailingZ(x, z0, z1, postMat, railMat) {
        const len = z1 - z0;
        const cz = (z0 + z1) * 0.5;
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, len), railMat);
        topRail.position.set(x, 1.35, cz);
        topRail.castShadow = true;
        this.scene.add(topRail);
        this.addStaticBox(x, 1.05, cz, 0.12, 0.45, len * 0.5);
        const count = Math.max(2, Math.round(len / 3));
        for (let i = 0; i <= count; i++) {
            const pz = z0 + (len * i) / count;
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 0.16), postMat);
            post.position.set(x, 1.02, pz);
            post.castShadow = true;
            this.scene.add(post);
        }
    }
    buildBoardwalkLamp(x, y, z) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a3548, roughness: 0.4, metalness: 0.5 });
        const glowMat = new THREE.MeshStandardMaterial({
            color: 0xfff3b0,
            emissive: 0xffd166,
            emissiveIntensity: 1.1,
            roughness: 0.2,
        });
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.5, 8), poleMat);
        pole.position.y = 1.25;
        pole.castShadow = true;
        const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 10), glowMat);
        lantern.position.y = 2.6;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 8), poleMat);
        cap.position.y = 2.78;
        g.add(pole, lantern, cap);
        this.scene.add(g);
        this.thinColliders.add(this.addStaticCylinder(x, y + 1.2, z, 1.2, 0.12).handle);
    }
    buildBench(x, y, z) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const wood = new THREE.MeshStandardMaterial({ color: 0xb0723b, roughness: 0.72 });
        const iron = new THREE.MeshStandardMaterial({ color: 0x2d3540, roughness: 0.5, metalness: 0.4 });
        const seat = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.08, 0.65), wood);
        seat.position.y = 0.45;
        seat.castShadow = true;
        const back = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.5, 0.08), wood);
        back.position.set(0, 0.78, 0.28);
        back.rotation.x = 0.15;
        back.castShadow = true;
        g.add(seat, back);
        for (const lx of [-0.82, 0.82]) {
            const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.45, 0.56), iron);
            leg.position.set(lx, 0.22, 0);
            g.add(leg);
        }
        this.scene.add(g);
        this.addStaticBox(x, y + 0.42, z, 1.0, 0.42, 0.35);
    }
    buildBunting(x0, z0, x1, z1, y) {
        const colors = [0xff5d57, 0xffd447, 0x18b7b4, 0xff7eb9, 0x70e000];
        const flagGeo = new THREE.ConeGeometry(0.18, 0.34, 3);
        flagGeo.rotateX(Math.PI);
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x6f4321, roughness: 0.8 });
        const poleGeo = new THREE.CylinderGeometry(0.08, 0.1, y, 8);
        const poleCount = 8;
        for (let p = 0; p <= poleCount; p++) {
            const px = THREE.MathUtils.lerp(x0, x1, p / poleCount);
            const pole = new THREE.Mesh(poleGeo, poleMat);
            pole.position.set(px, y * 0.5 + 0.5, z0);
            pole.castShadow = true;
            this.scene.add(pole);
        }
        const steps = 88;
        const flagMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
        const flagInst = new THREE.InstancedMesh(flagGeo, flagMat, steps - 1);
        const dummy = new THREE.Object3D();
        const c = new THREE.Color();
        for (let i = 1; i < steps; i++) {
            const t = i / steps;
            const fx = THREE.MathUtils.lerp(x0, x1, t);
            const fz = THREE.MathUtils.lerp(z0, z1, t);
            const sag = Math.sin(t * Math.PI * poleCount) * 0.26;
            dummy.position.set(fx, y - Math.abs(sag) + 0.25, fz);
            dummy.updateMatrix();
            flagInst.setMatrixAt(i - 1, dummy.matrix);
            c.setHex(colors[i % colors.length]);
            flagInst.setColorAt(i - 1, c);
        }
        flagInst.instanceMatrix.needsUpdate = true;
        if (flagInst.instanceColor)
            flagInst.instanceColor.needsUpdate = true;
        this.scene.add(flagInst);
    }
    buildStallBase(x, y, z, wallColor, stripeColorA, stripeColorB) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const counterMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.65 });
        const trimMat = new THREE.MeshStandardMaterial({ color: 0xfff7e6, roughness: 0.5 });
        const postMat = new THREE.MeshStandardMaterial({ color: 0x804f2c, roughness: 0.75 });
        const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.02, 1.8), counterMat);
        counter.position.set(0, 0.51, 0.2);
        counter.castShadow = true;
        counter.receiveShadow = true;
        g.add(counter);
        const top = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.14, 2.0), trimMat);
        top.position.set(0, 1.07, 0.25);
        top.castShadow = true;
        top.receiveShadow = true;
        g.add(top);
        const back = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.6, 0.25), counterMat);
        back.position.set(0, 1.3, -0.65);
        back.castShadow = true;
        g.add(back);
        for (const px of [-1.75, 1.75]) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.7, 8), postMat);
            post.position.set(px, 1.35, 1.0);
            post.castShadow = true;
            g.add(post);
        }
        const stripes = 8;
        const sw = 4.2 / stripes;
        for (let i = 0; i < stripes; i++) {
            const sm = new THREE.MeshStandardMaterial({
                color: i % 2 === 0 ? stripeColorA : stripeColorB,
                roughness: 0.55,
            });
            const slat = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.01, 0.12, 2.35), sm);
            slat.position.set(-2.1 + sw * (i + 0.5), 2.75, 0.25);
            slat.rotation.x = 0.22;
            slat.castShadow = true;
            g.add(slat);
        }
        this.scene.add(g);
        this.addStaticBox(x, y + 0.56, z + 0.24, 1.95, 0.58, 0.98);
        this.addStaticBox(x, y + 1.4, z - 0.65, 1.9, 1.3, 0.2);
        return g;
    }
    makeStallSign(text, bgHex, fgHex) {
        return this.signs.make(text, bgHex, fgHex);
    }
    buildSurfShack(x, y, z) {
        const g = this.buildStallBase(x, y, z, 0x3ec1d3, 0xff5964, 0xffe74c);
        const sign = this.makeStallSign('SURF SHACK', '#fff7e6', '#0e8280');
        sign.position.set(0, 2.18, 1.04);
        g.add(sign);
        // Leaning colorful surfboards beside the shack
        const boardColors = [0xff5964, 0xffd166, 0x06d6a0];
        boardColors.forEach((col, i) => {
            const board = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 1.5, 6, 12), new THREE.MeshStandardMaterial({ color: col, roughness: 0.3 }));
            board.scale.set(1, 1, 0.22);
            board.position.set(-2.35 - i * 0.45, 1.0, 0.25);
            board.rotation.z = 0.14;
            board.rotation.x = -0.15;
            board.castShadow = true;
            g.add(board);
        });
    }
    buildVendingBooth(x, y, z, vendingTemplate) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const awning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 1.6), new THREE.MeshStandardMaterial({ color: 0xff5d57, roughness: 0.5 }));
        awning.position.set(0, 2.55, 0.35);
        awning.rotation.x = 0.18;
        awning.castShadow = true;
        g.add(awning);
        const sign = this.makeStallSign('FIZZ POP', '#fff7e6', '#ff5d57');
        sign.position.set(0, 2.9, 0.7);
        g.add(sign);
        this.scene.add(g);
        this.vendingPos.set(x, y, z + 0.5);
        this.vendingBasePos.copy(this.vendingPos);
        this.vendingMesh = this.placeMachine(vendingTemplate, 1.08, this.vendingPos);
        const col = this.addStaticBox(this.vendingPos.x, this.vendingPos.y + 1.0, this.vendingPos.z, 0.62, 1.05, 0.46);
        this.vendingColliderHandle = col.handle;
    }
    buildIceCreamStand(x, y, z) {
        const g = this.buildStallBase(x, y, z, 0xffb5c2, 0xff5d8f, 0xfff8f0);
        const sign = this.makeStallSign('ICE CREAM', '#fff7e6', '#e6396b');
        sign.position.set(0, 2.18, 1.04);
        g.add(sign);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 14), new THREE.MeshStandardMaterial({ color: 0xe6a15c, roughness: 0.7 }));
        cone.rotation.x = Math.PI;
        cone.position.set(0, 3.25, 0.45);
        cone.castShadow = true;
        g.add(cone);
        const scoop1 = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), new THREE.MeshStandardMaterial({ color: 0xff70a6, roughness: 0.45 }));
        scoop1.position.set(0, 3.72, 0.45);
        g.add(scoop1);
        const scoop2 = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), new THREE.MeshStandardMaterial({ color: 0x70e0b8, roughness: 0.45 }));
        scoop2.position.set(0.1, 4.18, 0.45);
        g.add(scoop2);
    }
    buildSmoothieBar(x, y, z) {
        const g = this.buildStallBase(x, y, z, 0x18b7b4, 0xffbe0b, 0x18b7b4);
        const sign = this.makeStallSign('SMOOTHIES', '#fff7e6', '#0e8280');
        sign.position.set(0, 2.18, 1.04);
        g.add(sign);
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffc300, roughness: 0.48 }));
        fruit.scale.set(1, 1.25, 1);
        fruit.position.set(0, 3.45, 0.45);
        fruit.castShadow = true;
        g.add(fruit);
        const leaves = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.55, 6), new THREE.MeshStandardMaterial({ color: 0x2ec44d, roughness: 0.6 }));
        leaves.position.set(0, 4.05, 0.45);
        g.add(leaves);
    }
    buildArcadeBooth(x, y, z, arcadeTemplate) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const boothMat = new THREE.MeshStandardMaterial({ color: 0x2d325a, roughness: 0.6 });
        const neonMat = new THREE.MeshStandardMaterial({
            color: 0x00f5d4,
            emissive: 0x00f5d4,
            emissiveIntensity: 0.85,
            roughness: 0.3,
        });
        const coralMat = new THREE.MeshStandardMaterial({ color: 0xff5d57, roughness: 0.5 });
        const back = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.7, 0.3), boothMat);
        back.position.set(0, 1.35, -0.9);
        back.castShadow = true;
        g.add(back);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.28, 2.2), coralMat);
        roof.position.set(0, 2.8, -0.05);
        roof.castShadow = true;
        g.add(roof);
        const neonTrim = new THREE.Mesh(new THREE.BoxGeometry(3.95, 0.14, 0.14), neonMat);
        neonTrim.position.set(0, 2.68, 1.05);
        g.add(neonTrim);
        const sign = this.makeStallSign('ARCADE', '#1a1f3d', '#00f5d4');
        sign.position.set(0, 3.16, 0.82);
        g.add(sign);
        this.scene.add(g);
        this.addStaticBox(x, y + 1.35, z - 0.9, 1.8, 1.35, 0.2);
        this.arcadePos.set(x, y, z + 0.5);
        this.arcadeBasePos.copy(this.arcadePos);
        this.arcadeMesh = this.placeMachine(arcadeTemplate, 1.05, this.arcadePos);
        const col = this.addStaticBox(this.arcadePos.x, this.arcadePos.y + 1.0, this.arcadePos.z, 0.55, 1.05, 0.48);
        this.arcadeColliderHandle = col.handle;
    }
    placeMachine(tpl, scale, pos) {
        const minY = new THREE.Box3().setFromObject(tpl).min.y * scale;
        const mesh = new THREE.Mesh(bakeGeometry(tpl), toyMaterial);
        mesh.scale.setScalar(scale);
        mesh.position.set(pos.x, pos.y - minY, pos.z);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.userData.dyn = true;
        this.scene.add(mesh);
        this.cullables.push({ obj: mesh, range: 110 });
        return mesh;
    }
    buildHatStand(x, y, z, hatsGltf) {
        const g = this.buildStallBase(x, y, z, 0xffd166, 0x06d6a0, 0xfff8e6);
        const sign = this.makeStallSign('HAT STAND', '#fff7e6', '#5e3920');
        sign.position.set(0, 2.18, 1.04);
        g.add(sign);
        const hat = hatsGltf.getObjectByName('hat_sunhat');
        this.hatDisplay = new THREE.Mesh(bakeGeometry(hat), toyMaterial);
        this.hatDisplay.scale.setScalar(4.2);
        this.hatDisplay.position.set(x, y + 3.35, z + 0.2);
        this.hatDisplay.castShadow = true;
        this.hatDisplay.userData.dyn = true;
        this.scene.add(this.hatDisplay);
        const pad = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.12, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd166 }));
        pad.position.set(x, y + 0.02, this.hatStandPos.z);
        this.scene.add(pad);
    }
    buildSnackCart(x, y, z) {
        const g = this.buildStallBase(x, y, z, 0xff9f1c, 0xff5d57, 0xfff7e6);
        const sign = this.makeStallSign('BEACH SNACKS', '#fff7e6', '#c93b37');
        sign.position.set(0, 2.18, 1.04);
        g.add(sign);
    }
    buildCustomStall(x, y, z, title, wallColor, stripeA, stripeB, signTextHex) {
        const g = this.buildStallBase(x, y, z, wallColor, stripeA, stripeB);
        const sign = this.makeStallSign(title, '#fff7e6', signTextHex);
        sign.position.set(0, 2.18, 1.04);
        g.add(sign);
    }
    buildParkingLot(asphaltTex, carTemplate) {
        // Concrete sidewalk & curb transition along the inland edge of the boardwalk (z: -8.2 to -10.8)
        const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.85 });
        const curbMat = new THREE.MeshStandardMaterial({ color: 0xd0c7b8, roughness: 0.88 });
        const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(148, 0.16, 2.6), concreteMat);
        sidewalk.position.set(0, 0.08, -9.5);
        sidewalk.receiveShadow = true;
        this.scene.add(sidewalk);
        this.addStaticBox(0, 0.08, -9.5, 74, 0.08, 1.3);
        const curb = new THREE.Mesh(new THREE.BoxGeometry(148, 0.18, 0.22), curbMat);
        curb.position.set(0, 0.09, -10.82);
        curb.receiveShadow = true;
        this.scene.add(curb);
        // Main paved asphalt lot (x: [-72, 72], z: [-31.0, -10.8], top at y = 0.02)
        const asphaltMat = new THREE.MeshStandardMaterial({
            map: asphaltTex,
            roughness: 0.88,
            metalness: 0.04,
        });
        const lotMesh = new THREE.Mesh(new THREE.BoxGeometry(144, 0.04, 20.2), asphaltMat);
        lotMesh.position.set(0, 0.0, -20.9);
        lotMesh.receiveShadow = true;
        this.scene.add(lotMesh);
        // Back curb along z = -31.0 with 3 wide openings at x = -46, x = 0, and x = +46 into the Town Plaza!
        for (const [cx0, cx1] of [
            [-72, -51],
            [-41, -7],
            [7, 41],
            [51, 72],
        ]) {
            const len = cx1 - cx0;
            const curbSeg = new THREE.Mesh(new THREE.BoxGeometry(len, 0.20, 0.30), curbMat);
            curbSeg.position.set((cx0 + cx1) * 0.5, 0.10, -31.0);
            curbSeg.receiveShadow = true;
            this.scene.add(curbSeg);
        }
        // Painted parking lines (instanced white stall dividers, concrete wheel stops & yellow lane dashes!)
        const whiteLineMat = new THREE.MeshBasicMaterial({ color: 0xf7f7f2 });
        const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xffd166 });
        const wheelStopMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.85 });
        const stallWidth = 4.2;
        const dummy = new THREE.Object3D();
        const lineGeo = new THREE.PlaneGeometry(0.14, 5.0);
        lineGeo.rotateX(-Math.PI / 2);
        const lineXs = [];
        for (let sx = -63; sx <= 63; sx += stallWidth)
            lineXs.push(sx);
        const lineInst = new THREE.InstancedMesh(lineGeo, whiteLineMat, lineXs.length * 2);
        let idx = 0;
        for (const sx of lineXs) {
            dummy.position.set(sx, 0.032, -13.9);
            dummy.updateMatrix();
            lineInst.setMatrixAt(idx++, dummy.matrix);
            dummy.position.set(sx, 0.032, -27.1);
            dummy.updateMatrix();
            lineInst.setMatrixAt(idx++, dummy.matrix);
        }
        lineInst.instanceMatrix.needsUpdate = true;
        this.scene.add(lineInst);
        const stopGeo = new THREE.BoxGeometry(2.1, 0.14, 0.22);
        const stopXs = [];
        for (let sx = -60.9; sx <= 60.9; sx += stallWidth)
            stopXs.push(sx);
        const stopInst = new THREE.InstancedMesh(stopGeo, wheelStopMat, stopXs.length * 2);
        stopInst.receiveShadow = true;
        idx = 0;
        for (const sx of stopXs) {
            dummy.position.set(sx, 0.08, -11.9);
            dummy.updateMatrix();
            stopInst.setMatrixAt(idx++, dummy.matrix);
            dummy.position.set(sx, 0.08, -29.2);
            dummy.updateMatrix();
            stopInst.setMatrixAt(idx++, dummy.matrix);
        }
        stopInst.instanceMatrix.needsUpdate = true;
        this.scene.add(stopInst);
        const dashGeo = new THREE.PlaneGeometry(2.2, 0.18);
        dashGeo.rotateX(-Math.PI / 2);
        const dashXs = [];
        for (let dx = -66; dx <= 66; dx += 4.5)
            dashXs.push(dx);
        const dashInst = new THREE.InstancedMesh(dashGeo, yellowLineMat, dashXs.length);
        dashXs.forEach((dx, i) => {
            dummy.position.set(dx, 0.033, -20.5);
            dummy.updateMatrix();
            dashInst.setMatrixAt(i, dummy.matrix);
        });
        dashInst.instanceMatrix.needsUpdate = true;
        this.scene.add(dashInst);
        // Parking lot lampposts along sidewalk & back edge
        for (const lx of [-58, -34, -10, 14, 38, 60]) {
            this.buildBoardwalkLamp(lx, 0.16, -10.3);
            this.buildBoardwalkLamp(lx, 0.02, -30.5);
        }
        // Boardwalk Parking sign beside the central parking ramp (clear of bunting poles)
        const signPostMat = new THREE.MeshStandardMaterial({ color: 0x3b4859, roughness: 0.5, metalness: 0.4 });
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.8, 8), signPostMat);
        post.position.set(-11, 1.5, -10.5);
        post.castShadow = true;
        this.scene.add(post);
        const lotSign = this.makeStallSign('BEACH PARKING', '#1d3557', '#ffd166');
        lotSign.position.set(-11, 2.75, -10.5);
        this.scene.add(lotSign);
        // Colorful interactive parked cars across both rows!
        const carConfigs = [
            // Front row (parked facing boardwalk +Z or backed in -Z)
            { x: -56.7, z: -14.2, yaw: 0, color: 0xff5d57, surfboard: true },
            { x: -44.1, z: -14.2, yaw: Math.PI, color: 0x00bbf9, surfboard: false },
            { x: -31.5, z: -14.2, yaw: 0, color: 0xffd166, surfboard: true },
            { x: -14.7, z: -14.2, yaw: 0, color: 0x06d6a0, surfboard: false },
            { x: -2.1, z: -14.2, yaw: Math.PI, color: 0xff7eb9, surfboard: true },
            { x: 14.7, z: -14.2, yaw: 0, color: 0xff9f1c, surfboard: false },
            { x: 31.5, z: -14.2, yaw: 0, color: 0x9b5de5, surfboard: true },
            { x: 48.3, z: -14.2, yaw: Math.PI, color: 0x2ec4b6, surfboard: false },
            // Back row (facing driving lane +Z)
            { x: -52.5, z: -26.8, yaw: 0, color: 0x4cc9f0, surfboard: false },
            { x: -27.3, z: -26.8, yaw: 0, color: 0xff5964, surfboard: true },
            { x: -6.3, z: -26.8, yaw: 0, color: 0xffe74c, surfboard: false },
            { x: 18.9, z: -26.8, yaw: 0, color: 0x52b788, surfboard: true },
            { x: 44.1, z: -26.8, yaw: 0, color: 0xf72585, surfboard: false },
            { x: 56.7, z: -26.8, yaw: Math.PI, color: 0x3a86ff, surfboard: true },
        ];
        for (const cfg of carConfigs) {
            this.spawnParkedCar(carTemplate, cfg.x, 0.02, cfg.z, cfg.yaw, cfg.color, cfg.surfboard);
        }
    }
    spawnParkedCar(tpl, x, y, z, yaw, paintHex, showSurfboard) {
        const board = tpl.getObjectByName('RoofSurfboard');
        if (board) board.visible = showSurfboard;
        const g = tpl.clone(true);
        const minY = (this.carMinY ??= new THREE.Box3().setFromObject(tpl).min.y);
        bakeInPlace(g, ['CarBodyGroup'], { colors: { CarBody: paintHex } });
        g.position.set(x, y - minY, z);
        g.rotation.y = yaw;
        g.userData.dyn = true;
        const bodyGroup = g.getObjectByName('CarBodyGroup');
        const flash = new THREE.Mesh((this.carFlashGeo ??= kit([-0.6, 0.6].flatMap((lx) => [
            [new THREE.SphereGeometry(0.17, 10, 8), 0xfff6b8, [lx, 0.68, 1.98], { glow: 2 }],
            [new THREE.SphereGeometry(0.14, 10, 8), 0xff3030, [lx, 0.68, -1.98], { glow: 2 }],
        ]))), toyMaterial);
        flash.visible = false;
        bodyGroup.add(flash);
        this.scene.add(g);
        this.cullables.push({ obj: g, range: 120 });
        const col = this.addStaticBox(x, y + 0.72, z, 0.96, 0.72, 2.02);
        const car = {
            group: g, bodyGroup, flash, pos: V(x, y, z), yaw, collider: col, minY,
            home: { x, y, z, yaw }, bounceTimer: 0, flashTimer: 0, cooldown: 0, driven: false, baseBodyY: bodyGroup.position.y, accentColor: paintHex,
        };
        this.parkedCars.push(car);
        this.colliderToCar.set(col.handle, car);
    }
    triggerCarHonk(car) {
        if (car.cooldown > 0 || car.driven) return;
        car.cooldown = 1.6;
        car.bounceTimer = 0.65;
        car.flashTimer = 1.5;
        const top = car.pos.clone();
        top.y += 1.55;
        this.mischief('car', top);
        this.fx.burst(top, 0xffd166, 10, 4.4);
        this.fx.burst(top, car.accentColor, 8, 3.8);
        this.spill(top, 2, 3.8);
    }
    /** Pop shiny tokens out of something. */
    spill(pos, count, spread = 3.4) {
        for (let i = 0; i < count; i++) this.spawnToken(pos.clone(), V(rnd(spread), 4.6 + Math.random() * 1.6, rnd(spread)), true);
    }
    spawnVisitor(tpl, waypoints, seed) {
        const g = tpl.clone(true);
        const footOffset = (this.footOffset ??= -new THREE.Box3().setFromObject(tpl).min.y);
        const at = (list, i) => list[i % list.length];
        const drinkCol = at([0xff4d6d, 0x2ec4b6, 0xffbe0b, 0x00bbf9], seed);
        const hasDrink = seed % 2 === 1;
        g.getObjectByName('SunhatProp').visible = seed % 2 === 0;
        g.getObjectByName('ShadesProp').visible = seed % 3 !== 0;
        g.getObjectByName('DrinkProp').visible = hasDrink;
        bakeInPlace(g, ['BodyPivot', 'HeadPivot', 'Arm_L', 'Arm_R', 'Leg_L', 'Leg_R'], {
            colors: {
                VisitorSkin: at([0xf4c7a1, 0xe8b48a, 0xc68652, 0x8d5524, 0xffdbb8], seed),
                VisitorShirt: at([0xff5d57, 0x18b7b4, 0xffbe0b, 0x9b5de5, 0x00bbf9, 0x52b788, 0xff7eb9, 0xff9f1c], seed * 3 + 1),
                VisitorShorts: at([0x264653, 0x2a9d8f, 0xe76f51, 0x3a86ff, 0xf4a261, 0x457b9d], seed * 5 + 2),
                VisitorHair: at([0x3b2416, 0x1e1a18, 0xc9923e, 0x8c3b20, 0x5c4033], seed * 2 + 1),
                VisitorCup: drinkCol,
            },
        });
        g.userData.dyn = true;
        // Some visitors are kids, some are tall
        const size = at([1, 0.72, 1.08, 0.95, 0.78, 1.02], seed);
        g.scale.setScalar(size);
        const startPos = waypoints[0].clone().lerp(waypoints[waypoints.length - 1], (seed * 0.29) % 1);
        startPos.y += footOffset;
        g.position.copy(startPos);
        this.scene.add(g);
        const nextWp = waypoints[waypoints.length > 1 ? 1 : 0];
        const initYaw = Math.atan2(nextWp.x - startPos.x, nextWp.z - startPos.z);
        g.rotation.y = initYaw;
        this.visitors.push({
            group: g,
            bodyPivot: g.getObjectByName('BodyPivot') ?? null,
            headPivot: g.getObjectByName('HeadPivot') ?? null,
            armL: g.getObjectByName('Arm_L') ?? null,
            armR: g.getObjectByName('Arm_R') ?? null,
            legL: g.getObjectByName('Leg_L') ?? null,
            legR: g.getObjectByName('Leg_R') ?? null,
            hasDrink,
            drinkColor: drinkCol,
            waypoints: waypoints.map((w) => new THREE.Vector3(w.x, w.y + footOffset, w.z)),
            wpIndex: waypoints.length > 1 ? 1 : 0,
            wpDir: 1,
            pos: startPos,
            vel: new THREE.Vector3(),
            yaw: initYaw,
            walkSpeed: 1.55 + (seed % 4) * 0.25,
            state: 'stroll',
            timer: 2.0 + (seed % 5) * 0.7,
            phase: seed * 1.4,
            spinVel: new THREE.Vector3(),
            tumbleRot: new THREE.Euler(),
            knockCooldown: 0,
            calm: 0,
            petCooldown: 0,
            size,
        });
        this.cullables.push({ obj: g, range: 64 });
    }
    knockOverVisitor(v, sourcePos, extraPower = 1.0) {
        if (v.state === 'knocked' || v.state === 'held' || v.knockCooldown > 0) return;
        const dir = v.pos.clone().sub(sourcePos).setY(0);
        if (dir.lengthSq() < 0.01) dir.set(1, 0, 0);
        dir.normalize();
        const h = (6.2 + Math.random() * 2.2) * extraPower;
        this.flingVisitor(v, V(dir.x * h, (5.8 + Math.random() * 1.6) * extraPower, dir.z * h));
        const at = v.pos.clone();
        at.y += 1.0;
        this.mischief('visitor', at);
        this.fx.burst(at, 0xffd166, 10, 4.6);
        this.fx.burst(at, 0xff5d8f, 8, 4.2);
        if (v.hasDrink) this.fx.burst(at, v.drinkColor, 10, 3.8);
        this.spill(at, 2);
    }
    flingVisitor(v, vel) {
        v.state = 'knocked';
        v.timer = 3.2;
        v.knockCooldown = 1.0;
        v.splashed = false;
        v.vel.copy(vel);
        v.spinVel.set((Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 5), rnd(9), (Math.random() > 0.5 ? 1 : -1) * (7 + Math.random() * 5));
        v.tumbleRot.set(0, v.yaw, 0);
    }
    addBreakable(kind, x, y, z, { scale = 1, ry = 0, hy = 0.5, radius = 0.95, color = 0xffffff, tint = null, offset = 0 } = {}) {
        const obj = new THREE.Object3D();
        obj.position.set(x, y + offset, z);
        obj.rotation.y = ry;
        obj.scale.setScalar(scale);
        this.inst.add(kind, obj, tint);
        this.breakables.push({ kind, group: obj, scale, pos: V(x, y + hy, z), radius, accentColor: color, broken: false, respawnTimer: 0, popIn: 0 });
        return obj;
    }
    spawnSandcastle(x, z) {
        this.addBreakable('sandcastle', x, this.getSeabedY(x, z), z, { scale: 1.05, ry: Math.random() * 6.28, hy: 0.55, radius: 1.05, color: 0xeec983, offset: this.baseOffset.sandcastle });
    }
    spawnBeachCooler(x, y, z, ry) {
        const pick = [0x1ea3f0, 0xff5d57, 0x06d6a0, 0xff9f1c][Math.abs(Math.round(x)) % 4];
        this.addBreakable('cooler', x, y, z, { scale: 1.05, ry, hy: 0.35, color: pick, tint: pick, offset: this.baseOffset.cooler });
    }
    spawnSunglassesRack(x, y, z) {
        this.addBreakable('sunglasses_rack', x, y, z, { hy: 0.65, radius: 0.85, color: 0x00bbf9 });
    }
    spawnSouvenirJar(x, y, z, color) {
        this.addBreakable('souvenir_jar', x, y, z, { hy: 0.45, radius: 0.8, color, tint: color });
    }
    spawnCoconutStack(x, y, z) {
        this.addBreakable('coconut_stack', x, y, z, { color: 0x6b3f1d });
    }
    smashBreakable(b, sourcePos) {
        if (b.broken) return;
        b.broken = true;
        b.respawnTimer = 22.0;
        const dir = b.pos.clone().sub(sourcePos).setY(0);
        if (dir.lengthSq() < 0.01) dir.set(1, 0, 0);
        dir.normalize();
        this.mischief('smash', b.pos, b.kind);
        const floor = this.getFloorYAt(b.pos.x, b.pos.z, b.pos.y) + 0.08;
        const scatter = (colors, n, size) => {
            for (let i = 0; i < n; i++) {
                const a = Math.random() * 6.283;
                const v = 2.4 + Math.random() * 4;
                this.fx.chunk(b.pos, colors[i % colors.length], Math.cos(a) * v + dir.x * 2.2, 3.6 + Math.random() * 3.4, Math.sin(a) * v + dir.z * 2.2, size * (0.6 + Math.random() * 0.7), floor);
            }
        };
        if (b.kind === 'cooler') {
            // The cooler stays, lid flung open, and spits ice and soda
            this.inst.remove('cooler', b.group);
            this.inst.add('cooler_open', b.group, b.accentColor);
            this.fx.burst(b.pos, 0xb8f2ff, 14, 4.6);
            scatter([0xcaf4ff, 0xffffff], 12, 0.7);
            for (const col of [0xff5d57, 0x06d6a0, 0xffd166]) this.spawnSodaCan(b.pos.x, b.pos.y + 0.45, b.pos.z, col, V(rnd(3.8) + dir.x * 1.8, 4.2 + Math.random() * 1.8, rnd(3.8) + dir.z * 1.8));
        }
        else {
            b.group.visible = false;
            this.fx.ring(b.pos.x, floor, b.pos.z, 0.3, 2.4, 0.4, 0xffffff, 0.6);
            if (b.kind === 'sandcastle') {
                this.fx.dust(b.pos, 10, 1.7, 0xf2d08b);
                scatter([0xf2d08b, 0xe2bd78, 0xf2d08b, 0xff5d57], 16, 1.3);
            }
            else if (b.kind === 'sunglasses_rack') {
                this.fx.burst(b.pos, 0xffe66d, 14, 4.8);
                scatter([0xff5d8f, 0x00bbf9, 0xffbe0b, 0x06d6a0, 0x9b5de5], 14, 0.75);
            }
            else if (b.kind === 'souvenir_jar') {
                this.fx.burst(b.pos, 0xffffff, 12, 4.8);
                scatter([b.accentColor, b.accentColor, 0xfff8e6], 16, 0.95);
            }
            else {
                this.fx.burst(b.pos, 0xfff8e6, 12, 4.6);
                scatter([0x7a4a24, 0xfff8e6, 0x7a4a24, 0x38b000], 14, 1.1);
            }
        }
        this.spill(b.pos, 2, 3.2);
    }
    buildFloatingRaft(x, z, deckMat) {
        const g = new THREE.Group();
        g.position.set(x, WATER_LEVEL + 0.04, z);
        const raft = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.32, 4.6), deckMat);
        raft.castShadow = true;
        raft.receiveShadow = true;
        const bumperMat = new THREE.MeshStandardMaterial({ color: 0xff5d57, roughness: 0.4 });
        const bumper = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.18, 4.9), bumperMat);
        bumper.position.y = -0.05;
        g.add(bumper, raft);
        this.scene.add(g);
        this.addStaticBox(x, WATER_LEVEL + 0.04, z, 2.8, 0.16, 2.3);
    }
    buildBouncePad(x, y, z, velY, tag) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        g.userData.dyn = false;
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.22, 20), new THREE.MeshStandardMaterial({ color: 0x18b7b4, roughness: 0.45 }));
        rim.position.y = 0.11;
        rim.castShadow = true;
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.12, 20), new THREE.MeshStandardMaterial({
            color: 0xffd166,
            emissive: 0xff9f1c,
            emissiveIntensity: 0.28,
            roughness: 0.3,
        }));
        pad.position.y = 0.22;
        pad.castShadow = true;
        pad.userData.dyn = true;
        g.add(rim, pad);
        this.scene.add(g);
        this.bouncePads.push({
            pos: new THREE.Vector3(x, y, z),
            radius: 1.15,
            velY,
            padMesh: pad,
            tag,
            baseScaleY: 1,
            animTimer: 0,
            cooldown: 0,
        });
    }
    buildBallGoal(x, y, z, isWater) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
        const accentMat = new THREE.MeshStandardMaterial({
            color: isWater ? 0x06d6a0 : 0xff5d57,
            emissive: isWater ? 0x06d6a0 : 0xff5d57,
            emissiveIntensity: 0.22,
            roughness: 0.35,
        });
        const w = 3.2;
        const h = 2.1;
        for (const sx of [-w * 0.5, w * 0.5]) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, h, 10), postMat);
            post.position.set(sx, h * 0.5, 0);
            post.castShadow = true;
            g.add(post);
            const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.35, 10), accentMat);
            collar.position.set(sx, 0.35, 0);
            g.add(collar);
        }
        const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, w + 0.22, 10), accentMat);
        crossbar.rotation.z = Math.PI / 2;
        crossbar.position.set(0, h, 0);
        crossbar.castShadow = true;
        g.add(crossbar);
        // Crisp wireframe net behind & sides of the goal
        const netMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            wireframe: true,
            transparent: true,
            opacity: 0.65,
        });
        const netBack = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 8, 5), netMat);
        netBack.position.set(0, h * 0.5, 0.9);
        g.add(netBack);
        for (const sx of [-w * 0.5, w * 0.5]) {
            const sideNet = new THREE.Mesh(new THREE.PlaneGeometry(0.9, h, 3, 5), netMat);
            sideNet.rotation.y = Math.PI / 2;
            sideNet.position.set(sx, h * 0.5, 0.45);
            g.add(sideNet);
        }
        if (isWater) {
            for (const sx of [-w * 0.5, w * 0.5]) {
                const buoy = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), accentMat);
                buoy.position.set(sx, 0.05, 0);
                g.add(buoy);
            }
        }
        const sign = this.makeStallSign('GOAL!', '#fff7e6', isWater ? '#0e8280' : '#c93b37');
        sign.scale.set(0.65, 0.65, 0.65);
        sign.position.set(0, h + 0.42, 0);
        g.add(sign);
        this.scene.add(g);
        this.goals.push({
            center: new THREE.Vector3(x, y + h * 0.5, z + 0.25),
            halfW: w * 0.5,
            halfH: h * 0.55,
            halfD: 1.0,
            isWater,
            cooldown: 0,
        });
    }
    buildSwimGate(x, y, z, ry) {
        const mat = new THREE.MeshStandardMaterial({
            color: 0x00f5d4,
            emissive: 0x00bbf9,
            emissiveIntensity: 0.65,
            roughness: 0.25,
        });
        const torus = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.12, 12, 28), mat);
        torus.position.set(x, y + 0.95, z);
        torus.rotation.y = ry;
        torus.castShadow = true;
        torus.userData.dyn = true;
        this.scene.add(torus);
        this.cullables.push({ obj: torus, range: 90 });
        this.swimGates.push({
            pos: torus.position.clone(),
            mesh: torus,
            cleared: false,
            cooldown: 0,
        });
    }
    spawnSeagull(tpl, homePos, altPos) {
        const g = this.spawnCritter(tpl, (this.gullTpl ??= bakeInPlace(tpl.clone(true), ['Wing_L', 'Wing_R'])), 1.05);
        g.position.copy(homePos);
        g.rotation.y = Math.random() * Math.PI * 2;
        this.seagulls.push({
            group: g, wingL: g.getObjectByName('Wing_L'), wingR: g.getObjectByName('Wing_R'),
            homePos: homePos.clone(), altPos: altPos.clone(), pos: homePos.clone(), vel: V(0, 0, 0), state: 'perched', timer: 0, phase: Math.random() * 6,
        });
    }
    spawnCritter(_tpl, baked, scale) {
        const g = baked.clone(true); // geometry is shared, only the pose is per-critter
        g.scale.setScalar(scale);
        g.userData.dyn = true;
        this.scene.add(g);
        this.cullables.push({ obj: g, range: 65 });
        return g;
    }
    spawnCrab(tpl, x, z) {
        const g = this.spawnCritter(tpl, (this.crabTplBaked ??= bakeInPlace(tpl.clone(true), ['Claw_L', 'Claw_R'])), 1.35);
        const y = this.getSeabedY(x, z);
        g.position.set(x, y, z);
        this.crabs.push({
            group: g, clawL: g.getObjectByName('Claw_L'), clawR: g.getObjectByName('Claw_R'), anchorPos: V(x, y, z), pos: V(x, y, z), vel: V(0, 0, 0),
            patrolDir: Math.random() > 0.5 ? 1 : -1, patrolOffset: 0, state: 'scuttle', timer: 0, phase: Math.random() * 6,
        });
    }
    createDynamicProp(kind, colliderDesc, x, y, z, ry, mass, linDamp = 0.65, angDamp = 0.85, spillColor, buoyancyRadius = 0) {
        const mesh = new THREE.Object3D(); // just a transform: drawn by InstanceSystem
        mesh.position.set(x, y, z);
        mesh.rotation.y = ry;
        this.inst.add(kind, mesh, spillColor ?? null);
        const q = mesh.quaternion;
        const rb = this.world.createRigidBody(this.RAPIER.RigidBodyDesc.dynamic()
            .setTranslation(x, y, z)
            .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
            .setLinearDamping(linDamp)
            .setAngularDamping(angDamp));
        const col = this.world.createCollider(colliderDesc.setMass(mass), rb);
        const prop = {
            kind, mesh, body: rb, collider: col, mass, tipped: false, spillColor, spawnPos: V(x, y, z), spawnQuat: q.clone(),
            hasBonusToken: kind === 'cup' || kind === 'trash' || kind === 'chair' || kind === 'umbrella',
            inWater: false, buoyancyRadius, goalCooldown: 0, held: false, thrown: 0, away: 0,
        };
        this.props.push(prop);
        this.colliderToProp.set(col.handle, prop);
        return prop;
    }
    resetProp(prop) {
        const { spawnPos: p, spawnQuat: q } = prop;
        prop.body.setTranslation({ x: p.x, y: p.y + 0.03, z: p.z }, true);
        prop.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
        prop.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
        prop.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
        prop.tipped = false;
        prop.inWater = false;
        prop.away = 0;
        prop.hasBonusToken = prop.kind === 'cup' || prop.kind === 'trash' || prop.kind === 'chair' || prop.kind === 'umbrella';
    }
    removeProp(prop) {
        this.colliderToProp.delete(prop.collider.handle);
        this.world.removeRigidBody(prop.body);
        this.inst.remove(prop.kind, prop.mesh);
        this.props.splice(this.props.indexOf(prop), 1);
    }
    spawnChair(x, y, z, ry) {
        const col = this.RAPIER.ColliderDesc.cuboid(0.38, 0.40, 0.56).setFriction(0.5).setRestitution(0.2);
        this.createDynamicProp('chair', col, x, y, z, ry, 2.2, 0.85, 0.9);
    }
    spawnUmbrella(x, y, z) {
        const col = this.RAPIER.ColliderDesc.cylinder(0.92, 0.22).setFriction(0.55).setRestitution(0.15);
        this.createDynamicProp('umbrella', col, x, y, z, Math.random() * 6, 3.0, 0.9, 1.1);
    }
    spawnCup(x, y, z, color) {
        const col = this.RAPIER.ColliderDesc.cylinder(0.17, 0.13).setFriction(0.45).setRestitution(0.25);
        const prop = this.createDynamicProp('cup', col, x, y, z, Math.random() * 6, 0.45, 0.6, 0.7, color);
        prop.mesh.scale.setScalar(1.05);
    }
    spawnCupPyramid(cx, baseY, cz, colors) {
        const rows = [
            { y: baseY, offsets: [-0.32, 0, 0.32] },
            { y: baseY + 0.36, offsets: [-0.16, 0.16] },
            { y: baseY + 0.72, offsets: [0] },
        ];
        let idx = 0;
        for (const row of rows) {
            for (const ox of row.offsets) {
                this.spawnCup(cx + ox, row.y, cz, colors[idx % colors.length]);
                idx++;
            }
        }
    }
    spawnBeachBall(x, y, z) {
        const col = this.RAPIER.ColliderDesc.ball(0.36).setFriction(0.3).setRestitution(0.86);
        this.createDynamicProp('ball', col, x, y, z, 0, 0.4, 0.25, 0.35, undefined, 0.36);
    }
    spawnSwimRingProp(x, y, z) {
        const col = this.RAPIER.ColliderDesc.cylinder(0.18, 0.65).setFriction(0.35).setRestitution(0.5);
        this.createDynamicProp('swim_ring', col, x, y, z, Math.random() * 6, 0.65, 0.9, 0.9, undefined, 0.22);
    }
    spawnSodaCan(x, y, z, color, vel) {
        // Only the newest cans stay, so a long play session never slows down
        if (this.cans.length >= 15) {
            const old = this.cans.findIndex((c) => !c.held);
            if (old >= 0) this.removeProp(this.cans.splice(old, 1)[0]);
        }
        const col = this.RAPIER.ColliderDesc.cylinder(0.12, 0.09).setFriction(0.4).setRestitution(0.45);
        const prop = this.createDynamicProp('soda_can', col, x, y, z, Math.random() * 6, 0.28, 0.4, 0.5, color);
        prop.body.setLinvel({ x: vel.x, y: vel.y, z: vel.z }, true);
        prop.body.setAngvel({ x: rnd(8), y: 0, z: rnd(8) }, true);
        this.cans.push(prop);
    }
    spawnTrashCan(x, y, z) {
        const col = this.RAPIER.ColliderDesc.cylinder(0.36, 0.28).setFriction(0.55).setRestitution(0.25);
        this.createDynamicProp('trash', col, x, y, z, 0, 1.5, 0.7, 0.8);
    }
    spawnCrate(x, y, z) {
        const col = this.RAPIER.ColliderDesc.cuboid(0.42, 0.42, 0.42).setFriction(0.42).setRestitution(0.15);
        this.createDynamicProp('crate', col, x, y, z, 0.15, 5.5, 0.9, 1.2, undefined, 0.42);
    }
    spawnCone(x, y, z) {
        const col = this.RAPIER.ColliderDesc.cylinder(0.28, 0.20).setFriction(0.45).setRestitution(0.3);
        this.createDynamicProp('cone', col, x, y, z, 0, 0.5, 0.65, 0.75);
    }
    spawnToken(pos, vel, dynamic) {
        const mesh = new THREE.Object3D();
        mesh.position.copy(pos);
        mesh.rotation.y = Math.random() * 6;
        this.inst.add('token', mesh);
        this.tokens.push({ mesh, pos: pos.clone(), vel: vel.clone(), dynamic, home: dynamic ? null : pos.clone(), age: 0 });
    }
    spawnBurst(pos, color, count = 10, speed = 4.2) {
        this.fx.burst(pos, color, count, speed);
    }
    spawnWaterSplash(pos, strength = 1.0) {
        const at = V(pos.x, WATER_LEVEL + 0.04, pos.z);
        this.fx.burst(at, 0xd8f8ff, Math.round(10 * strength), 3.6 * strength);
        this.fx.burst(at, 0xffffff, Math.round(5 * strength), 2.4 * strength);
        this.fx.ring(at.x, at.y, at.z, 0.2, 1.4 * strength, 0.75, 0xffffff, 0.8);
        this.fx.ring(at.x, at.y, at.z, 0.1, 0.8 * strength, 0.6, 0xffffff, 0.6);
    }
    spawnWaterRipple(x, z, startScale = 0.4, endScale = 1.6, maxAge = 0.65) {
        this.fx.ring(x, WATER_LEVEL + 0.05, z, startScale * 0.45, endScale * 0.6, maxAge);
    }
    applyImpulseToHandle(handle, impulse, point) {
        if (handle === this.arcadeColliderHandle) {
            this.triggerArcadeMachine();
            return;
        }
        if (handle === this.vendingColliderHandle) {
            this.triggerVendingMachine();
            return;
        }
        const car = this.colliderToCar.get(handle);
        if (car) {
            this.triggerCarHonk(car);
            return;
        }
        const truck = this.expansion.colliderToTruck.get(handle);
        if (truck) {
            this.expansion.triggerFoodTruckHonk(truck);
            return;
        }
        if (handle === this.expansion.foghornColliderHandle) {
            this.expansion.triggerFoghorn();
            return;
        }
        if (handle === this.expansion.strikerColliderHandle) {
            this.expansion.triggerStrikerBell();
            return;
        }
        const prop = this.colliderToProp.get(handle);
        if (!prop || prop.held)
            return;
        // Light things fly, but never so fast that you miss it
        impulse.clampLength(0, prop.mass * 11);
        prop.body.applyImpulseAtPoint({ x: impulse.x, y: impulse.y, z: impulse.z }, { x: point.x, y: point.y, z: point.z }, true);
        this.events.onBumpSound();
    }
    applyAreaImpulse(center, forward, radius, strength, upLift, coneOnly) {
        let hitCount = 0;
        const toProp = new THREE.Vector3();
        if (center.distanceTo(this.arcadePos) <= radius + 0.95) {
            this.triggerArcadeMachine();
            hitCount++;
        }
        if (center.distanceTo(this.vendingPos) <= radius + 0.95) {
            this.triggerVendingMachine();
            hitCount++;
        }
        if (this.expansion.handleAreaImpulse(center, radius)) {
            hitCount++;
        }
        // Knock over nearby boardwalk visitors!
        for (const v of this.visitors) {
            if (v.state === 'knocked' || v.state === 'held')
                continue;
            const distXZ = Math.hypot(v.pos.x - center.x, v.pos.z - center.z);
            if (distXZ <= radius + 0.85 && Math.abs(v.pos.y - center.y) < 1.8) {
                this.knockOverVisitor(v, center, 1.15);
                hitCount++;
            }
        }
        // Smash nearby breakables!
        for (const b of this.breakables) {
            if (b.broken)
                continue;
            const distXZ = Math.hypot(b.pos.x - center.x, b.pos.z - center.z);
            if (distXZ <= radius + b.radius * 0.7 && Math.abs(b.pos.y - center.y) < 1.8) {
                this.smashBreakable(b, center);
                hitCount++;
            }
        }
        // Honk & bounce nearby parked cars!
        for (const car of this.parkedCars) {
            const distXZ = Math.hypot(car.pos.x - center.x, car.pos.z - center.z);
            if (distXZ <= radius + 2.15 && Math.abs(car.pos.y - center.y) < 2.2) {
                this.triggerCarHonk(car);
                hitCount++;
            }
        }
        // Scare nearby seagulls & boop nearby crabs!
        for (const gull of this.seagulls) {
            if (gull.state === 'perched' && gull.pos.distanceTo(center) <= radius + 1.1) {
                this.scareSeagull(gull);
                hitCount++;
            }
        }
        for (const crab of this.crabs) {
            if (crab.state === 'scuttle' && crab.pos.distanceTo(center) <= radius + 0.6) {
                this.boopCrab(crab, center);
                hitCount++;
            }
        }
        for (const prop of this.props) {
            const t = prop.body.translation();
            toProp.set(t.x - center.x, t.y - center.y, t.z - center.z);
            const dist = Math.hypot(toProp.x, toProp.z);
            if (dist > radius || Math.abs(toProp.y) > 2.6 || prop.held)
                continue;
            if (coneOnly && dist > 0.25) {
                const dirXZ = new THREE.Vector3(toProp.x, 0, toProp.z).normalize();
                if (dirXZ.dot(forward) < 0.15)
                    continue;
            }
            const dir = dist > 0.08 ? new THREE.Vector3(toProp.x, 0, toProp.z).normalize() : forward.clone();
            const falloff = 1 - (dist / radius) * 0.45;
            const scale = Math.min(strength, prop.mass * 11) * falloff;
            const lift = Math.min(upLift, prop.mass * 7.5) * falloff;
            prop.body.applyImpulseAtPoint({ x: dir.x * scale, y: lift, z: dir.z * scale }, { x: t.x, y: t.y + 0.15, z: t.z }, true);
            hitCount++;
        }
        if (hitCount > 0) {
            this.events.onBumpSound();
        }
        return hitCount;
    }
    triggerArcadeMachine() {
        if (this.arcadeCooldown > 0)
            return;
        this.arcadeCooldown = 1.4;
        this.arcadeShakeTimer = 0.65;
        this.mischief('arcade', this.arcadePos.clone().setY(2.6));
        const origin = this.arcadePos.clone().add(new THREE.Vector3(0, 1.15, 0.55));
        this.spawnBurst(origin, 0x00f5d4, 14, 5.2);
        this.spawnBurst(origin, 0xffd23f, 12, 4.8);
        for (let i = 0; i < 5; i++) {
            const spread = -0.8 + (i / 4) * 1.6;
            const vel = new THREE.Vector3(spread * 2.8 + (Math.random() - 0.5) * 0.8, 5.2 + Math.random() * 2.0, 2.8 + Math.random() * 1.8);
            this.spawnToken(origin.clone(), vel, true);
        }
    }
    triggerVendingMachine() {
        if (this.vendingCooldown > 0)
            return;
        this.vendingCooldown = 1.6;
        this.vendingShakeTimer = 0.55;
        this.mischief('vending', this.vendingPos.clone().setY(2.6));
        const origin = this.vendingPos.clone().add(new THREE.Vector3(0, 0.7, 0.6));
        this.spawnBurst(origin, 0xff5d57, 10, 4.4);
        const canColors = [0xff5d57, 0x06d6a0, 0xffd166];
        for (let i = 0; i < 3; i++) {
            const vel = new THREE.Vector3((i - 1) * 1.8, 3.6 + Math.random() * 1.4, 3.0 + Math.random() * 1.2);
            this.spawnSodaCan(origin.x + (i - 1) * 0.16, origin.y, origin.z, canColors[i], vel);
        }
        for (let i = 0; i < 3; i++) {
            const vel = new THREE.Vector3((i - 1) * 1.6, 4.8 + Math.random() * 1.2, 2.6);
            this.spawnToken(origin.clone(), vel, true);
        }
    }
    scareSeagull(gull) {
        if (gull.state !== 'perched')
            return;
        gull.state = 'fleeing';
        gull.timer = 2.6;
        const awayAngle = Math.random() * Math.PI * 2;
        gull.vel.set(Math.cos(awayAngle) * 5.2, 6.2, Math.sin(awayAngle) * 5.2);
        this.mischief('gull', gull.pos);
        this.spawnBurst(gull.pos.clone(), 0xffffff, 8, 3.5);
        this.spawnToken(gull.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), new THREE.Vector3((Math.random() - 0.5) * 2.0, 4.2, (Math.random() - 0.5) * 2.0), true);
    }
    boopCrab(crab, sourcePos) {
        if (crab.state !== 'scuttle')
            return;
        crab.state = 'booped';
        crab.timer = 5.5;
        const dir = crab.pos.clone().sub(sourcePos);
        dir.y = 0;
        if (dir.lengthSq() < 0.01)
            dir.set(1, 0, 0);
        dir.normalize();
        crab.vel.set(dir.x * 5.8, 6.2, dir.z * 5.8);
        this.mischief('crab', crab.pos);
        this.spawnBurst(crab.pos.clone().add(new THREE.Vector3(0, 0.2, 0)), 0xffe4a0, 10, 3.8);
        this.spawnToken(crab.pos.clone().add(new THREE.Vector3(0, 0.35, 0)), new THREE.Vector3((Math.random() - 0.5) * 2.2, 4.5, (Math.random() - 0.5) * 2.2), true);
    }
    checkBouncePads(playerPos) {
        const fountainVel = this.expansion.checkSplashFountain(playerPos);
        if (fountainVel !== null)
            return fountainVel;
        for (const pad of this.bouncePads) {
            if (pad.cooldown > 0)
                continue;
            const distXZ = Math.hypot(playerPos.x - pad.pos.x, playerPos.z - pad.pos.z);
            if (distXZ <= pad.radius + 0.1 && Math.abs(playerPos.y - pad.pos.y) <= 0.78) {
                pad.cooldown = 0.45;
                pad.animTimer = 0.35;
                this.spawnBurst(pad.pos.clone().add(new THREE.Vector3(0, 0.3, 0)), 0xffd166, 12, 4.8);
                this.events.onBouncePad(pad.tag, pad.pos);
                return pad.velY;
            }
        }
        return null;
    }
    /** Fixed-step simulation. ctx = { reach, scary, slow } describes the player's current size and mood. */
    update(dt, playerPos, playerSpeed, ctx = {}) {
        const reach = ctx.reach ?? 0;
        this.time += dt;
        if (this.comboTimer > 0) {
            this.comboTimer -= dt;
            if (this.comboTimer <= 0) this.comboCount = 0;
        }
        this.slowTick += dt;
        const slow = this.slowTick >= 1;
        if (slow) this.slowTick = 0;
        this.expansion.update(dt, playerPos);
        this.updateMachines(dt, playerPos);
        this.updateGates(dt, playerPos);
        this.updateCritters(dt, playerPos, playerSpeed, reach);
        this.updateProps(dt, playerPos, slow);
        this.updateVisitors(dt, playerPos, playerSpeed, ctx);
        this.updateBreakables(dt, playerPos, playerSpeed, reach);
        this.updateCars(dt);
        this.updateTokens(dt, playerPos, reach);
        this.updateLight(dt, playerPos);
        if (this.partyTimer > 0) this.partyTimer -= dt;
        if (slow) {
            for (const { obj, range } of this.cullables) {
                obj.userData.far = Math.hypot(obj.position.x - playerPos.x, obj.position.z - playerPos.z) > range;
                obj.visible = !obj.userData.far;
            }
        }
    }
    /** Once per rendered frame. */
    render(dt, camera, focus) {
        uTime.value += dt;
        this.farSights?.(uTime.value);
        this.fx.update(dt);
        this.inst.update(camera, focus);
    }
    updateLight(dt, playerPos) {
        let best = null;
        let bestD = 1e9;
        for (const l of this.lights) {
            const d = l.pos.distanceTo(playerPos) - l.range;
            if (d < bestD) {
                bestD = d;
                best = l;
            }
        }
        const z = this.zoneLight;
        const want = best && bestD < 4 ? best : null;
        const k = 1 - Math.exp(-7 * dt);
        if (want !== this.litBy) {
            z.intensity += (0 - z.intensity) * k * 2;
            if (z.intensity < 0.1) {
                this.litBy = want;
                if (want) {
                    z.position.copy(want.pos);
                    z.color.set(want.color);
                    z.distance = want.range;
                }
            }
        }
        else z.intensity += ((want ? want.power : 0) - z.intensity) * k;
    }
    updateMachines(dt, playerPos) {
        if (this.hatDisplay) {
            this.hatDisplay.rotation.y += dt * 1.3;
            this.hatDisplay.position.y = 3.95 + Math.sin(this.time * 2) * 0.12;
        }
        for (const pad of this.bouncePads) {
            if (pad.cooldown > 0) pad.cooldown -= dt;
            if (pad.animTimer <= 0) continue;
            pad.animTimer = Math.max(0, pad.animTimer - dt);
            const t = 1 - pad.animTimer / 0.35;
            const w = Math.sin(t * Math.PI * 2) * (1 - t);
            if (pad.padMesh) pad.padMesh.position.y = (pad.padY ??= pad.padMesh.position.y) + w * 0.2;
            if (pad.animMesh) {
                pad.animMesh.scale.y = pad.baseScaleY * (1 - w * 0.4);
                pad.animMesh.scale.x = pad.animMesh.scale.z = pad.baseScaleY * (1 + w * 0.22);
            }
        }
        if (this.arcadeCooldown > 0) this.arcadeCooldown -= dt;
        if (this.vendingCooldown > 0) this.vendingCooldown -= dt;
        this.sparkTimer -= dt;
        if (this.sparkTimer <= 0) {
            this.sparkTimer = 0.75 + Math.random() * 1.1;
            if (this.arcadePos.distanceTo(playerPos) < 40) this.fx.burst(V(this.arcadePos.x + rnd(0.6), this.arcadePos.y + 1.3, this.arcadePos.z + 0.48), Math.random() > 0.5 ? 0x00f5d4 : 0xffe66d, 4, 2.5);
        }
        const shake = (key, mesh, base, max, amp) => {
            if (this[key] <= 0) return;
            this[key] = Math.max(0, this[key] - dt);
            const a = (this[key] / max) * amp;
            mesh.position.x = base.x + rnd(a);
            mesh.position.z = base.z + rnd(a);
            mesh.rotation.z = rnd(a * 0.8);
            if (this[key] <= 0) mesh.rotation.z = 0;
        };
        shake('arcadeShakeTimer', this.arcadeMesh, this.arcadeBasePos, 0.65, 0.16);
        shake('vendingShakeTimer', this.vendingMesh, this.vendingBasePos, 0.55, 0.15);
    }
    updateGates(dt, playerPos) {
        if (this.swimResetTimer > 0) {
            this.swimResetTimer -= dt;
            if (this.swimResetTimer <= 0) {
                this.swimRingsPassedCount = 0;
                for (const gate of this.swimGates) {
                    gate.cleared = false;
                    gate.mesh.material.color.setHex(0x00f5d4);
                    gate.mesh.material.emissive.setHex(0x00bbf9);
                }
            }
        }
        for (const gate of this.swimGates) {
            if (gate.cooldown > 0) gate.cooldown -= dt;
            gate.mesh.position.y = 0.8 + Math.sin(this.time * 2 + gate.pos.x) * 0.12;
            if (gate.cleared || gate.cooldown > 0 || playerPos.distanceTo(gate.mesh.position) >= 1.65) continue;
            gate.cleared = true;
            gate.cooldown = 1.0;
            gate.mesh.material.color.setHex(0xffd23f);
            gate.mesh.material.emissive.setHex(0xff9f1c);
            this.fx.confetti(gate.mesh.position, 18, 5);
            this.swimRingsPassedCount = this.swimGates.filter((g) => g.cleared).length;
            const all = this.swimRingsPassedCount === this.swimGates.length;
            if (all) this.swimResetTimer = 8.0;
            this.events.onSwimGate(gate.mesh.position, this.swimRingsPassedCount, this.swimGates.length, all);
        }
    }
    updateCritters(dt, playerPos, playerSpeed, reach) {
        for (const gull of this.seagulls) {
            gull.phase += dt * 4.5;
            const flapTo = (f) => {
                gull.wingL.rotation.z = f;
                gull.wingR.rotation.z = -f;
            };
            if (gull.state === 'perched') {
                if (gull.group.userData.far) continue;
                gull.group.position.y = gull.pos.y + Math.sin(gull.phase * 0.5) * 0.025;
                flapTo(0);
                if (gull.pos.distanceTo(playerPos) < 2.1 + reach && playerSpeed > 2.8) this.scareSeagull(gull);
            }
            else if (gull.state === 'fleeing') {
                gull.timer -= dt;
                gull.pos.addScaledVector(gull.vel, dt);
                gull.vel.y = Math.max(-0.5, gull.vel.y - 2.2 * dt);
                gull.group.position.copy(gull.pos);
                gull.group.rotation.y = Math.atan2(gull.vel.x, gull.vel.z);
                flapTo(Math.sin(gull.phase * 3.8) * 0.72);
                if (gull.timer <= 0) {
                    gull.state = 'returning';
                    [gull.homePos, gull.altPos] = [gull.altPos, gull.homePos]; // land somewhere new
                }
            }
            else {
                const to = gull.homePos.clone().sub(gull.pos);
                const dist = to.length();
                flapTo(Math.sin(gull.phase * 3.0) * 0.55);
                if (dist < 0.25) {
                    gull.pos.copy(gull.homePos);
                    gull.state = 'perched';
                }
                else {
                    to.normalize();
                    gull.pos.addScaledVector(to, Math.min(dist, 7.5 * dt));
                    gull.group.rotation.y = Math.atan2(to.x, to.z);
                }
                gull.group.position.copy(gull.pos);
            }
        }
        for (const crab of this.crabs) {
            if (crab.group.userData.far) continue;
            crab.phase += dt * 7.0;
            if (crab.state === 'scuttle') {
                crab.patrolOffset += crab.patrolDir * 1.45 * dt;
                if (Math.abs(crab.patrolOffset) > 2.6) {
                    crab.patrolDir *= -1;
                    crab.patrolOffset = THREE.MathUtils.clamp(crab.patrolOffset, -2.6, 2.6);
                }
                const x = crab.anchorPos.x + crab.patrolOffset;
                crab.pos.set(x, this.getSeabedY(x, crab.anchorPos.z), crab.anchorPos.z + Math.sin(crab.phase * 0.4) * 0.25);
                crab.group.position.copy(crab.pos);
                crab.group.rotation.set(0, Math.sin(crab.phase * 0.2) * 0.2, Math.sin(crab.phase * 1.5) * 0.08);
                crab.clawL.rotation.z = Math.sin(crab.phase * 1.6) * 0.3;
                crab.clawR.rotation.z = -Math.sin(crab.phase * 1.6) * 0.3;
                if (crab.pos.distanceTo(playerPos) < 1.1 + reach) this.boopCrab(crab, playerPos);
            }
            else {
                crab.timer -= dt;
                crab.vel.y -= 16 * dt;
                crab.pos.addScaledVector(crab.vel, dt);
                const floorY = this.getSeabedY(crab.pos.x, crab.pos.z);
                if (crab.pos.y <= floorY) {
                    crab.pos.y = floorY;
                    crab.vel.multiplyScalar(0.5);
                    crab.vel.y = 0;
                }
                crab.group.position.copy(crab.pos);
                if (crab.pos.y > floorY + 0.05) {
                    crab.group.rotation.x += dt * 9;
                    crab.group.rotation.z += dt * 7;
                }
                if (crab.timer <= 0) {
                    crab.state = 'scuttle';
                    crab.group.rotation.set(0, 0, 0);
                }
            }
        }
    }
    updateProps(dt, playerPos, slow) {
        const up = _up;
        for (const goal of this.goals) if (goal.cooldown > 0) goal.cooldown -= dt;
        for (const prop of this.props) {
            if (prop.goalCooldown > 0) prop.goalCooldown -= dt;
            if (prop.thrown > 0) prop.thrown -= dt;
            if (slow) this.tidyProp(prop, playerPos);
            if (prop.held) continue;
            if (prop.body.isSleeping()) continue; // nothing moved, nothing to do
            const t = prop.body.translation();
            const r = prop.body.rotation();
            prop.mesh.position.set(t.x, t.y, t.z);
            prop.mesh.quaternion.set(r.x, r.y, r.z, r.w);
            if (t.y < -7.5 || Math.abs(t.x) > 224 || t.z < -258 || t.z > 56) {
                this.resetProp(prop);
                continue;
            }
            if (prop.buoyancyRadius > 0) {
                const deep = hasExpandedWaterAt(t.x, t.z) && !this.isOverWalkableDeck(t.x, t.y, t.z) && WATER_LEVEL - this.getSeabedY(t.x, t.z) > 0.25;
                if (deep && t.y < WATER_LEVEL + prop.buoyancyRadius * 0.4) {
                    if (!prop.inWater) {
                        prop.inWater = true;
                        if (Math.hypot(t.x - playerPos.x, t.z - playerPos.z) < 60) this.spawnWaterSplash(prop.mesh.position, 0.7);
                    }
                    const sub = WATER_LEVEL - (t.y - prop.buoyancyRadius * 0.25);
                    if (sub > 0) {
                        const v = prop.body.linvel();
                        const m = prop.body.mass();
                        prop.body.applyImpulse({ x: -v.x * m * 1.4 * dt, y: m * (sub * 32.0 - v.y * 4.5) * dt, z: -v.z * m * 1.4 * dt }, true);
                    }
                }
                else prop.inWater = false;
            }
            if (prop.kind === 'ball' && prop.goalCooldown <= 0) this.checkGoal(prop, t);
            // A flying prop is a projectile: it bowls people over and smashes things
            if (prop.thrown > 0) this.checkThrown(prop);
            if (!prop.tipped && TIPPABLE.has(prop.kind)) {
                _lu.copy(up).applyQuaternion(prop.mesh.quaternion);
                if (_lu.y < 0.62) this.tipProp(prop, t);
            }
        }
    }
    checkGoal(prop, t) {
        for (const goal of this.goals) {
            if (goal.cooldown > 0) continue;
            if (Math.abs(t.x - goal.center.x) > goal.halfW || Math.abs(t.y - goal.center.y) > goal.halfH || Math.abs(t.z - goal.center.z) > goal.halfD) continue;
            goal.cooldown = 2.0;
            prop.goalCooldown = 2.5;
            this.mischief('goal', goal.center);
            this.fx.confetti(goal.center, 60, 8);
            this.spill(goal.center, 5, 4);
            this.resetProp(prop); // ball pops back so the goal can be scored again and again
        }
    }
    checkThrown(prop) {
        const v = prop.body.linvel();
        if (Math.hypot(v.x, v.y, v.z) < 4.5) return;
        const p = prop.mesh.position;
        for (const vis of this.visitors) {
            if (vis.state === 'knocked' || vis.state === 'held') continue;
            if (Math.hypot(vis.pos.x - p.x, vis.pos.z - p.z) < 0.85 && p.y > vis.pos.y - 0.4 && p.y < vis.pos.y + 2) this.knockOverVisitor(vis, V(p.x - v.x, 0, p.z - v.z), 0.9);
        }
        for (const b of this.breakables) if (!b.broken && b.pos.distanceTo(p) < b.radius + 0.35) this.smashBreakable(b, p);
    }
    tipProp(prop, t) {
        prop.tipped = true;
        this.mischief('tip', prop.mesh.position, prop.kind);
        if (prop.kind === 'cup') {
            const color = prop.spillColor ?? 0xff4d6d;
            this.fx.burst(prop.mesh.position, color, 10, 3.2);
            this.fx.puddle(t.x, this.getFloorYAt(t.x, t.z, t.y) + 0.025, t.z, color);
        }
        if (prop.hasBonusToken) {
            prop.hasBonusToken = false;
            this.spawnToken(V(t.x, t.y + 0.4, t.z), V(rnd(2.2), 4, rnd(2.2)), true);
        }
    }
    /** Once you've wandered off, the town quietly tidies up so there is always more mess to make. */
    tidyProp(prop, playerPos) {
        const p = prop.mesh.position;
        const s = prop.spawnPos;
        if (prop.kind === 'soda_can' || prop.held || (!prop.tipped && p.distanceToSquared(s) < 4)) return;
        const near = Math.hypot(p.x - playerPos.x, p.z - playerPos.z) < 42 || Math.hypot(s.x - playerPos.x, s.z - playerPos.z) < 42;
        prop.away = near ? 0 : prop.away + 1;
        if (prop.away > 8) this.resetProp(prop);
    }
    updateVisitors(dt, playerPos, playerSpeed, ctx) {
        const reach = ctx.reach ?? 0;
        for (const v of this.visitors) {
            if (v.knockCooldown > 0) v.knockCooldown -= dt;
            if (v.petCooldown > 0) v.petCooldown -= dt;
            if (v.group.userData.far && v.state !== 'stroll') v.state = 'stroll';
            v.phase += dt * 6.5;
            const px = playerPos.x - v.pos.x;
            const pz = playerPos.z - v.pos.z;
            const pd = Math.hypot(px, pz);
            const sameLevel = Math.abs(v.pos.y - playerPos.y) < 1.4 + reach;
            const upright = v.state !== 'knocked' && v.state !== 'getup' && v.state !== 'held';
            const limb = (al, ar, ll, lr) => {
                const k = 1 - Math.exp(-14 * dt);
                v.armL.rotation.x += (al - v.armL.rotation.x) * k;
                v.armR.rotation.x += (ar - v.armR.rotation.x) * k;
                v.legL.rotation.x += (ll - v.legL.rotation.x) * k;
                v.legR.rotation.x += (lr - v.legR.rotation.x) * k;
            };
            const turnTo = (yaw, rate = 8) => {
                let d = yaw - v.yaw;
                while (d > Math.PI) d -= Math.PI * 2;
                while (d < -Math.PI) d += Math.PI * 2;
                v.yaw += d * (1 - Math.exp(-rate * dt));
            };

            if (upright && sameLevel && pd < 1.05 + reach && playerSpeed > 4.0) {
                this.knockOverVisitor(v, playerPos, Math.min(1.7, 0.8 + playerSpeed * 0.05 + reach * 0.15));
            }
            else if (upright && ctx.scary && pd < 10 && sameLevel && v.state !== 'panic') {
                v.state = 'panic';
                v.timer = 2.2;
                this.events.onReact(v, ['😱', '🏃', '😨', '🙀'][(Math.random() * 4) | 0]);
            }
            else if (this.partyTimer > 0 && (v.state === 'stroll' || v.state === 'idle') && v.pos.distanceTo(this.partyPos) < 45) {
                v.state = 'dance';
                if (pd < 22 && Math.random() < 0.3) this.events.onReact(v, ['🎵', '🕺', '💃', '🎶'][(Math.random() * 4) | 0]);
            }
            // Sit calmly beside someone and they will stop to pet you
            if ((v.state === 'stroll' || v.state === 'idle') && ctx.calm && pd < 2.1 && sameLevel && playerSpeed < 0.6 && v.petCooldown <= 0) {
                v.calm += dt;
                if (v.calm > 0.35) {
                    v.state = 'petting';
                    v.timer = 2.4;
                    v.calm = 0;
                    this.events.onPetted(v);
                }
            }
            else v.calm = 0;

            const over = v.pos.y <= WATER_LEVEL + 0.02 && hasExpandedWaterAt(v.pos.x, v.pos.z) ? 0.95 * v.size : 0; // wading home
            const place = (hop = 0, ry = v.yaw, rz = 0) => {
                v.group.position.set(v.pos.x, v.pos.y - over + hop, v.pos.z);
                v.group.rotation.set(0, ry, rz);
            };
            v.bodyPivot.rotation.x += ((v.state === 'petting' ? 0.75 : 0) - v.bodyPivot.rotation.x) * (1 - Math.exp(-9 * dt));

            if (v.state === 'stroll') {
                const target = v.waypoints[v.wpIndex];
                const dx = target.x - v.pos.x;
                const dz = target.z - v.pos.z;
                const dist = Math.hypot(dx, dz);
                if (dist < 0.45) {
                    v.state = 'idle';
                    v.timer = 1.6 + Math.random() * 2.4;
                    if (v.wpIndex + v.wpDir >= v.waypoints.length || v.wpIndex + v.wpDir < 0) v.wpDir *= -1;
                    v.wpIndex = Math.max(0, Math.min(v.waypoints.length - 1, v.wpIndex + v.wpDir));
                }
                else {
                    const step = Math.min(dist, v.walkSpeed * dt);
                    v.pos.x += (dx / dist) * step;
                    v.pos.z += (dz / dist) * step;
                    v.pos.y = this.getFloorYAt(v.pos.x, v.pos.z, v.pos.y);
                    turnTo(Math.atan2(dx, dz));
                }
                place();
                const swing = Math.sin(v.phase) * 0.45;
                limb(-swing * 0.7, v.hasDrink ? -0.75 : swing * 0.7, swing, -swing);
                v.headPivot.rotation.y = Math.sin(v.phase * 0.25) * 0.14;
            }
            else if (v.state === 'idle') {
                v.timer -= dt;
                place();
                limb(0, v.hasDrink ? -1.1 + Math.sin(v.phase * 0.4) * 0.35 : 0, 0, 0);
                v.headPivot.rotation.y = Math.sin(v.phase * 0.35) * 0.35;
                if (v.timer <= 0) v.state = 'stroll';
            }
            else if (v.state === 'petting') {
                v.timer -= dt;
                turnTo(Math.atan2(px, pz), 10);
                place();
                limb(0, -1.3 + Math.sin(v.phase * 1.6) * 0.3, 0, 0);
                if (Math.random() < dt * 5) this.fx.burst(V(playerPos.x + rnd(0.6), playerPos.y + 1, playerPos.z + rnd(0.6)), 0xff5d8f, 1, 1.2);
                if (v.timer <= 0 || pd > 3.2) {
                    v.state = 'idle';
                    v.timer = 0.8;
                    v.petCooldown = 14;
                }
            }
            else if (v.state === 'panic') {
                v.timer -= dt;
                const sp = 5.4 * dt;
                const away = pd > 0.05 ? Math.atan2(-px, -pz) + Math.sin(v.phase * 0.8) * 0.5 : v.yaw;
                turnTo(away, 9);
                v.pos.x += Math.sin(v.yaw) * sp;
                v.pos.z += Math.cos(v.yaw) * sp;
                v.pos.y = this.getFloorYAt(v.pos.x, v.pos.z, v.pos.y);
                place(Math.abs(Math.sin(v.phase * 1.7)) * 0.1);
                const run = Math.sin(v.phase * 2.4);
                limb(-2.9 + run * 0.3, -2.9 - run * 0.3, run, -run);
                if (v.timer <= 0) v.state = 'stroll';
            }
            else if (v.state === 'dance') {
                const beat = v.phase * 1.35;
                place(Math.abs(Math.sin(beat)) * 0.28, v.yaw + Math.sin(beat * 0.5) * 1.2, Math.sin(beat) * 0.14);
                limb(-2.6 + Math.sin(beat * 2) * 0.6, -2.6 - Math.sin(beat * 2) * 0.6, Math.sin(beat) * 0.5, -Math.sin(beat) * 0.5);
                if (this.partyTimer <= 0) v.state = 'stroll';
            }
            else if (v.state === 'held') {
                // The grabber positions them; they just flail
                const f = Math.sin(v.phase * 2.6);
                limb(-2.4 + f * 0.5, -2.4 - f * 0.5, f * 0.5, -f * 0.5);
            }
            else if (v.state === 'knocked') this.tumbleVisitor(v, dt);
            else {
                v.timer -= dt;
                const floorY = this.getFloorYAt(v.pos.x, v.pos.z, v.pos.y);
                v.pos.y += (floorY - v.pos.y) * (1 - Math.exp(-10 * dt));
                v.tumbleRot.x *= Math.exp(-9 * dt);
                v.tumbleRot.z *= Math.exp(-9 * dt);
                v.group.position.set(v.pos.x, v.pos.y - over, v.pos.z);
                v.group.rotation.copy(v.tumbleRot);
                limb(0, 0, 0, 0);
                if (v.timer <= 0) {
                    v.pos.y = floorY;
                    v.yaw = v.tumbleRot.y;
                    v.state = 'stroll';
                }
            }
        }
    }
    tumbleVisitor(v, dt) {
        v.timer -= dt;
        v.vel.y -= 18.0 * dt;
        v.pos.addScaledVector(v.vel, dt);
        v.pos.x = THREE.MathUtils.clamp(v.pos.x, -215, 215);
        v.pos.z = THREE.MathUtils.clamp(v.pos.z, -245, 50);
        const floorY = this.getFloorYAt(v.pos.x, v.pos.z, v.pos.y);
        if (v.pos.y <= floorY + 0.18) {
            v.pos.y = floorY + 0.18;
            if (floorY <= WATER_LEVEL + 0.01 && !v.splashed) {
                v.splashed = true;
                this.spawnWaterSplash(v.pos, 1.5);
                this.events.onReact(v, '💦');
                this.events.onSplash(v.pos);
            }
            if (Math.abs(v.vel.y) > 2.2) {
                v.vel.y *= -0.35;
                v.vel.x *= 0.55;
                v.vel.z *= 0.55;
                v.spinVel.multiplyScalar(0.5);
                this.fx.dust(v.pos, 4, 1);
            }
            else {
                v.vel.x *= Math.exp(-7 * dt);
                v.vel.z *= Math.exp(-7 * dt);
                v.vel.y = 0;
                v.spinVel.multiplyScalar(Math.exp(-8 * dt));
                v.tumbleRot.x += (Math.PI * 0.5 - v.tumbleRot.x) * (1 - Math.exp(-6 * dt)); // flat on their back
                v.tumbleRot.z *= Math.exp(-6 * dt);
            }
        }
        else {
            v.tumbleRot.x += v.spinVel.x * dt;
            v.tumbleRot.y += v.spinVel.y * dt;
            v.tumbleRot.z += v.spinVel.z * dt;
        }
        const flail = Math.sin(v.phase * 3.5) * 0.9;
        v.armL.rotation.x = -2.0 + flail * 0.5;
        v.armR.rotation.x = -2.0 - flail * 0.5;
        v.legL.rotation.x = flail * 0.6;
        v.legR.rotation.x = -flail * 0.6;
        v.group.position.copy(v.pos);
        v.group.rotation.copy(v.tumbleRot);
        if (v.timer <= 0) {
            v.state = 'getup';
            v.timer = 0.65;
            v.tumbleRot.x = Math.atan2(Math.sin(v.tumbleRot.x), Math.cos(v.tumbleRot.x));
            v.tumbleRot.z = Math.atan2(Math.sin(v.tumbleRot.z), Math.cos(v.tumbleRot.z));
            this.fx.dust(v.pos, 6, 1);
            if (Math.random() < 0.6) this.events.onReact(v, ['😵', '😂', '🤪', '❓'][(Math.random() * 4) | 0]);
        }
    }
    updateBreakables(dt, playerPos, playerSpeed, reach) {
        for (const b of this.breakables) {
            if (b.popIn > 0) {
                b.popIn = Math.max(0, b.popIn - dt * 2.5);
                const t = 1 - b.popIn;
                b.group.scale.setScalar(b.scale * (1 + Math.sin(t * 9) * 0.25 * (1 - t)) * Math.min(1, t * 3));
            }
            if (!b.broken) {
                if (playerSpeed > 2.2 && Math.abs(b.pos.y - playerPos.y) < 1.35 + reach && Math.hypot(b.pos.x - playerPos.x, b.pos.z - playerPos.z) < b.radius + 0.32 + reach) this.smashBreakable(b, playerPos);
            }
            else {
                b.respawnTimer -= dt;
                if (b.respawnTimer <= 0 && b.pos.distanceTo(playerPos) > 9) {
                    b.broken = false;
                    b.popIn = 1;
                    b.group.visible = true;
                    b.group.scale.setScalar(0.01);
                    if (b.kind === 'cooler') {
                        this.inst.remove('cooler_open', b.group);
                        this.inst.add('cooler', b.group, b.accentColor);
                    }
                }
            }
        }
    }
    updateCars(dt) {
        for (const car of this.parkedCars) {
            if (car.cooldown > 0) car.cooldown -= dt;
            if (car.bounceTimer > 0) {
                car.bounceTimer = Math.max(0, car.bounceTimer - dt);
                const t = 1 - car.bounceTimer / 0.65;
                car.bodyGroup.position.y = car.baseBodyY + Math.abs(Math.sin(t * Math.PI * 3.5) * 0.18 * (1 - t));
                car.bodyGroup.rotation.z = Math.sin(t * Math.PI * 2.5) * 0.08 * (1 - t);
            }
            if (car.flashTimer > 0) {
                car.flashTimer -= dt;
                car.flash.visible = car.flashTimer > 0 && Math.floor(car.flashTimer * 10) % 2 === 0;
            }
        }
    }
    updateTokens(dt, playerPos, reach) {
        const pull = 2.6 + reach;
        for (let i = this.tokens.length - 1; i >= 0; i--) {
            const tok = this.tokens[i];
            tok.age += dt;
            if (tok.dynamic) {
                tok.vel.y -= 14.0 * dt;
                tok.pos.addScaledVector(tok.vel, dt);
                const floorY = this.getFloorYAt(tok.pos.x, tok.pos.z, tok.pos.y) + 0.34;
                if (tok.pos.y <= floorY) {
                    tok.pos.y = floorY;
                    if (Math.abs(tok.vel.y) > 1.2) {
                        tok.vel.y *= -0.45;
                        tok.vel.x *= 0.72;
                        tok.vel.z *= 0.72;
                    }
                    else tok.dynamic = false;
                }
            }
            const dx = playerPos.x - tok.pos.x;
            const dy = playerPos.y + 0.4 - tok.pos.y;
            const dz = playerPos.z - tok.pos.z;
            const dist = Math.hypot(dx, dy, dz);
            // Tokens zip to you like a magnet
            if (dist < pull && tok.age > 0.55) {
                const step = Math.min(dist, 15 * dt) / (dist || 1);
                tok.pos.x += dx * step;
                tok.pos.y += dy * step;
                tok.pos.z += dz * step;
                tok.dynamic = false;
            }
            tok.mesh.position.set(tok.pos.x, tok.pos.y + Math.sin(tok.age * 3.5) * 0.08, tok.pos.z);
            tok.mesh.rotation.y += dt * 3.2;
            const got = dist < 0.9 + reach && tok.age > 0.4;
            if (got || (!tok.home && tok.age > 45)) {
                this.tokens.splice(i, 1);
                this.inst.remove('token', tok.mesh);
                if (tok.home) this.tokenRespawns.push({ pos: tok.home, t: 75 });
                if (got) {
                    this.fx.burst(tok.mesh.position, 0xffe27a, 7, 3.0);
                    this.events.onTokenCollect(tok.pos);
                }
            }
        }
        for (let i = this.tokenRespawns.length - 1; i >= 0; i--) {
            const r = this.tokenRespawns[i];
            r.t -= dt;
            if (r.t <= 0 && r.pos.distanceTo(playerPos) > 14) {
                this.tokenRespawns.splice(i, 1);
                this.spawnToken(r.pos, V(0, 0, 0), false);
            }
        }
    }
}
