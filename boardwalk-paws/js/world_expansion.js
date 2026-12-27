import * as THREE from 'three';
import { bakeGeometry, bakeInPlace, toyMaterial } from './batch.js';
import { addDepth } from './sky.js';
export const EXPANSION_WATER_LEVEL = -0.15;
function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
}
function smoothstep(edge0, edge1, x) {
    const t = clamp01((x - edge0) / (edge1 - edge0));
    return t * t * (3 - 2 * t);
}
function distToSegment2D(px, pz, ax, az, bx, bz) {
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz;
    if (lenSq <= 1e-6)
        return Math.hypot(px - ax, pz - az);
    const t = clamp01(((px - ax) * dx + (pz - az) * dz) / lenSq);
    return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}
// The Dune Burrow: an open-topped sloping trench (ramp wall to wall) into a chamber.
// The hole matches the 3 m terrain grid exactly, so no sand pokes over the ramp.
const BURROW = { x: -122, half: 3, south: -73, mouth: -88, north: -102, rim: 1.6, floor: -4.2, rampEnd: -85.8 };
export function isBurrowHoleOpening(x, z) {
    return x > -126 && x < -117 && z > BURROW.mouth && z < BURROW.south;
}
/** Height of the burrow's own ground when (x, y, z) is down inside it, else null. */
export function burrowFloorY(x, y, z) {
    const b = BURROW;
    if (z > b.south || z < b.north || Math.abs(x - b.x) > (z > b.mouth ? b.half : 10))
        return null;
    const t = clamp01((z - b.rampEnd) / (b.south - b.rampEnd));
    const ground = b.floor + t * (b.rim - b.floor);
    return y < b.rim + (z > b.mouth ? 0.4 : -1.4) ? ground : null;
}
export function hasExpandedWaterAt(x, z) {
    // Palm Oasis lagoon in the West Dunes
    if (Math.hypot(x + 135, z + 135) < 16.5)
        return true;
    // Smuggler's Cove inlet on the East Coast
    if (x >= 100 && x <= 210 && z >= -18 && z <= 55)
        return true;
    // Main ocean bay (exclude lighthouse headland peninsula x < -128, z < 16)
    if (z > 10.5) {
        if (x < -120 && z < 18)
            return false;
        return true;
    }
    return false;
}
export function getExpandedTerrainY(x, z) {
    // 1. Core Boardwalk + Beach + Parking flat band (x: [-78, 78], z: [-32, 11]) -> y = 0
    // 2. Town Plaza & Park flat band (x: [-70, 70], z: [-138, -32]) -> y = 0.05
    // 3. Ocean Bay slope (z > 11)
    let baseH = 0.0;
    // North Crystal Ridge (z < -138, x: [-110, 110])
    if (z < -138) {
        const ridgeT = smoothstep(-138, -172, z);
        baseH = 0.05 + ridgeT * 4.45;
        // Mountain flanks around the Crystal Cavern (|x| > 24 or behind z < -246)
        const flankX = smoothstep(22, 56, Math.abs(x));
        const flankZ = smoothstep(-178, -205, z);
        const backWall = smoothstep(-242, -262, z);
        baseH += Math.max(flankX * flankZ, backWall) * 7.5;
    }
    else if (z <= -32) {
        baseH = 0.05;
    }
    // West Sandy Dunes, Palm Oasis, Dune Burrow & Lighthouse Headland (x < -74)
    if (x < -74) {
        const westMask = smoothstep(-74, -98, x) * (1 - smoothstep(4, 15, z));
        const duneNoise = Math.sin(x * 0.048) * Math.cos(z * 0.052) * 1.9 +
            Math.cos(x * 0.032 - z * 0.041) * 1.3 +
            2.3;
        let westH = baseH + duneNoise * westMask;
        // Flatten Lighthouse Point headland around (-175, -15) to y = 2.6
        const distLH = Math.hypot(x + 175, z + 15);
        const lhBlend = 1 - smoothstep(14, 28, distLH);
        westH = THREE.MathUtils.lerp(westH, 2.6, lhBlend);
        // Flatten Dune Burrow Rim around (-122, -78) to y = 1.6
        const distBurrow = Math.hypot(x + 122, z + 80.5);
        const burrowRimBlend = 1 - smoothstep(12, 20, distBurrow);
        westH = THREE.MathUtils.lerp(westH, 1.6, burrowRimBlend);
        // Sculpt Palm Oasis basin around (-135, -135): beach rim y = 0.15, pool bowl y = -1.15
        const distOasis = Math.hypot(x + 135, z + 135);
        if (distOasis < 29) {
            const rimBlend = 1 - smoothstep(20, 29, distOasis);
            westH = THREE.MathUtils.lerp(westH, 0.15, rimBlend);
            if (distOasis < 20) {
                const poolBlend = 1 - smoothstep(15.5, 20, distOasis);
                westH = THREE.MathUtils.lerp(westH, -1.15, poolBlend);
            }
        }
        baseH = westH;
    }
    // East Rocky Cliffs, Smuggler's Cove & Smuggler's Tunnel (x > 74)
    if (x > 74) {
        const eastMask = smoothstep(74, 98, x) * (1 - smoothstep(2, 14, z));
        const cliffNoise = (Math.sin(x * 0.055 + 1.2) * Math.cos(z * 0.048) * 1.6 + 4.4) * eastMask;
        let eastH = Math.max(baseH, cliffNoise);
        // Smuggler's Cove & Cliffside Sea Cave flat floor opening onto East Bay (x: [115, 178], z: [-75, 8])
        const coveX = smoothstep(95, 118, x) * (1 - smoothstep(172, 195, x));
        const coveZ = smoothstep(-84, -74, z) * (1 - smoothstep(6, 16, z));
        const coveBlend = coveX * coveZ;
        eastH = THREE.MathUtils.lerp(eastH, 0.06, coveBlend);
        // Flatten Smuggler's Tunnel corridor from (110, -125) to (175, -145) at y = 1.4
        const dTunnel = distToSegment2D(x, z, 108, -124, 178, -146);
        if (dTunnel < 16) {
            const tunBlend = 1 - smoothstep(7.5, 16, dTunnel);
            eastH = THREE.MathUtils.lerp(eastH, 1.4, tunBlend);
        }
        baseH = eastH;
    }
    // Ocean shoreline dropoff (z > 10.5)
    if (z > 10.5) {
        // Keep Lighthouse Headland above water out to z = 14
        const lhPeninsula = x < -125 ? 1 - smoothstep(10, 22, z) : 0;
        const shoreT = smoothstep(10.5, 21.0, z);
        const seaH = -1.75 * shoreT;
        if (lhPeninsula > 0.05) {
            baseH = THREE.MathUtils.lerp(seaH, baseH, lhPeninsula);
        }
        else {
            baseH = seaH;
        }
    }
    return baseH;
}
export function getZoneLabel(x, y, z) {
    // Underground & Cave Interiors first!
    if (y < -0.8 && Math.hypot(x + 122, z + 88) < 18)
        return 'Secret Dune Burrow';
    if (x >= 142 && x <= 162 && z >= -74 && z <= -46 && y < 4.8)
        return 'Cliffside Sea Cave';
    if (distToSegment2D(x, z, 110, -125, 175, -145) < 6.5 && y < 4.5)
        return "Smuggler's Tunnel";
    if (x >= -15 && x <= 15 && z >= -244 && z <= -202 && y >= 3.2 && y < 9.5)
        return 'Crystal Cavern';
    if (Math.hypot(x + 175, z + 15) < 22)
        return y > 8 ? 'Lighthouse Lookout' : 'Lighthouse Point';
    if (Math.hypot(x + 135, z + 135) < 26)
        return 'Palm Oasis';
    if (z > 12 && x >= -110 && x <= 100)
        return 'Ocean Bay';
    if (x >= -78 && x <= 78 && z >= -9 && z <= 33)
        return z > 8 ? 'Ocean Pier' : 'Boardwalk';
    if (x >= -74 && x <= 74 && z >= -32 && z < -9)
        return 'Parking Lot';
    if (x >= -72 && x <= 72 && z >= -140 && z < -32)
        return 'Town Plaza & Park';
    if (z < -140 && x >= -105 && x <= 105)
        return 'Crystal Ridge';
    if (x < -74)
        return 'Sandy Dunes';
    if (x > 74)
        return z > -56 && z < 20 ? "Smuggler's Cove" : 'Rocky Cliffs';
    return 'Sunny Coast';
}
export class WorldExpansion {
    outfitsFoundCount = 0;
    totalHiddenOutfits = 4;
    colliderToTruck = new Map();
    foghornPos = new THREE.Vector3(-175, 15.6, -15);
    strikerPos = new THREE.Vector3(0, 0.14, -108);
    strikerColliderHandle = -1;
    foghornColliderHandle = -1;
    host;
    fountainPos = new THREE.Vector3(0, 0.14, -84);
    fountainCooldown = 0;
    fountainPlume;
    fountainRing;
    lighthouseBeamPivot;
    foghornMesh;
    foghornCooldown = 0;
    foghornAnim = 0;
    strikerPuck;
    strikerCooldown = 0;
    strikerAnim = 0;
    trucks = [];
    pedestals = [];
    caveLight;
    inCave = false;
    constructor(host) {
        this.host = host;
    }
    buildTerrain(sandColor, sandNormal) {
        this.buildUnifiedTerrain(sandColor, sandNormal);
    }
    async buildZones(models, textures) {
        this.buildOasisWater(textures.waterMat);
        this.buildTownPlazaAndPark(textures.plazaColor, models);
        this.buildWestDunesAndOasis(models);
        this.buildLighthousePoint(models.palm, textures.deckMat);
        this.buildDuneBurrow(textures.cliffColor, textures.deckMat, models.hats);
        this.buildEastCliffsAndCaves(textures.cliffColor, models);
        this.buildCrystalRidgeAndCavern(textures.cliffColor, models);
        this.buildExpansionVisitorsAndCritters();
        this.buildGreenery();
        // Soft dynamic lantern light that boosts readability inside any cave or burrow
        this.caveLight = new THREE.PointLight(0xfff0cc, 0.0, 22, 1.2);
        this.host.scene.add(this.caveLight);
        this.recountOutfits();
    }
    recountOutfits() {
        let found = 0;
        for (const p of this.pedestals) {
            const unlocked = this.host.isHatUnlocked(p.def.hatId);
            p.collected = unlocked;
            p.beamMesh.visible = !unlocked;
            p.hatPreview.visible = !unlocked;
            if (unlocked)
                found++;
        }
        this.outfitsFoundCount = found;
    }
    buildUnifiedTerrain(sandColor, sandNormal) {
        const width = 480;
        const depth = 360;
        const segW = 160;
        const segD = 120;
        const centerZ = -100; // covers z: [-280, +80], x: [-240, +240]
        const geo = new THREE.PlaneGeometry(width, depth, segW, segD);
        geo.rotateX(-Math.PI / 2);
        const posAttr = geo.attributes.position;
        const colors = new Float32Array(posAttr.count * 3);
        const c = new THREE.Color();
        const colSand = new THREE.Color(0xfff3d4);
        const colGrass = new THREE.Color(0x6bd164);
        const colRock = new THREE.Color(0xb8aea0);
        const colCavern = new THREE.Color(0x7c7498);
        const colSeabed = new THREE.Color(0x9ce2e0);
        for (let i = 0; i < posAttr.count; i++) {
            const x = posAttr.getX(i);
            const z = posAttr.getZ(i) + centerZ;
            const y = getExpandedTerrainY(x, z);
            posAttr.setY(i, y);
            // Biome vertex coloring
            if (y < -0.08 && hasExpandedWaterAt(x, z)) {
                c.copy(colSeabed);
            }
            else if (Math.abs(x) < 18 && z < -198) {
                // Luminous Crystal Cavern stone floor
                c.copy(colCavern);
            }
            else if ((x >= -78 && x <= 78 && z >= -142 && z <= -31) ||
                (z < -138 && Math.abs(x) < 95 && y < 6.0)) {
                // Town park lawns & ridge meadow grass
                const grassMix = z < -138 ? 1 - smoothstep(4.6, 8.2, y) : 1.0;
                c.copy(colSand).lerp(colGrass, grassMix * 0.92);
            }
            else if (x > 76 && (y > 2.2 || z < -60)) {
                // East rocky cliffs
                c.copy(colRock);
            }
            else if (y > 6.0) {
                c.copy(colRock);
            }
            else {
                // Warm golden beach & dunes, grassy rim around Palm Oasis
                c.copy(colSand);
                const distOasis = Math.hypot(x + 135, z + 135);
                if (distOasis >= 16 && distOasis < 29) {
                    const gT = 1 - Math.abs(distOasis - 22) / 7;
                    c.lerp(colGrass, clamp01(gT) * 0.85);
                }
            }
            colors[i * 3] = c.r;
            colors[i * 3 + 1] = c.g;
            colors[i * 3 + 2] = c.b;
        }
        // Filter out triangles inside the Secret Dune Burrow hole opening!
        const srcIdx = geo.getIndex();
        const kept = [];
        for (let i = 0; i < srcIdx.count; i += 3) {
            const a = srcIdx.getX(i);
            const b = srcIdx.getX(i + 1);
            const d = srcIdx.getX(i + 2);
            const cx = (posAttr.getX(a) + posAttr.getX(b) + posAttr.getX(d)) / 3;
            const cz = (posAttr.getZ(a) + posAttr.getZ(b) + posAttr.getZ(d)) / 3 + centerZ;
            if (!isBurrowHoleOpening(cx, cz)) {
                kept.push(a, b, d);
            }
        }
        const filteredIdx = new Uint32Array(kept);
        geo.setIndex(new THREE.BufferAttribute(filteredIdx, 1));
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        geo.computeVertexNormals();
        // Scale sand texture repeat cleanly for 480x360 world
        const mat = new THREE.MeshStandardMaterial({ map: sandColor, normalMap: sandNormal, vertexColors: true, roughness: 0.9 });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(0, 0, centerZ);
        mesh.receiveShadow = true;
        mesh.userData.dyn = true;
        this.host.scene.add(mesh);
        // Exact Rapier trimesh collider matching the sculpted terrain + burrow hole cutout
        const vertices = new Float32Array(posAttr.array);
        const rb = this.host.world.createRigidBody(this.host.RAPIER.RigidBodyDesc.fixed().setTranslation(0, 0, centerZ));
        this.host.world.createCollider(this.host.RAPIER.ColliderDesc.trimesh(vertices, filteredIdx).setFriction(0.75), rb);
        // Outer world boundary walls (x: ±224, z: -258..56)
        this.host.addStaticBox(0, 4, -258, 228, 12, 2);
        this.host.addStaticBox(0, 4, 56, 228, 12, 2);
        this.host.addStaticBox(-224, 4, -101, 2, 12, 162);
        this.host.addStaticBox(224, 4, -101, 2, 12, 162);
    }
    buildOasisWater(waterMat) {
        // Palm Oasis Lagoon water disc (extends slightly into sloped rim for smooth shoreline)
        const geo = addDepth(new THREE.RingGeometry(0.01, 18.6, 48, 16).rotateX(-Math.PI / 2), -135, -135, EXPANSION_WATER_LEVEL);
        const oasisWater = new THREE.Mesh(geo, waterMat);
        oasisWater.position.set(-135, EXPANSION_WATER_LEVEL, -135);
        oasisWater.renderOrder = 1;
        oasisWater.userData.dyn = true;
        this.host.scene.add(oasisWater);
    }
    buildTownPlazaAndPark(plazaTex, models) {
        const plazaMat = new THREE.MeshStandardMaterial({
            map: plazaTex,
            roughness: 0.78,
            metalness: 0.04,
        });
        const pathTex = plazaTex.clone();
        pathTex.needsUpdate = true;
        pathTex.repeat.set(3, 8);
        const pathMat = new THREE.MeshStandardMaterial({ map: pathTex, roughness: 0.78 });
        // 3 Wide Crosswalk Boulevard Paths connecting Parking Lot (z = -31) to Town Plaza (z = -54)
        for (const bx of [-46, 0, 46]) {
            const w = bx === 0 ? 14 : 9;
            const road = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 24), pathMat);
            road.position.set(bx, 0.07, -42.5);
            road.receiveShadow = true;
            this.host.scene.add(road);
            this.host.addStaticBox(bx, 0.07, -42.5, w * 0.5, 0.07, 12);
        }
        // Main Town Plaza Stone Terrace (x: [-44, 44], z: [-116, -54], top at y = 0.14)
        const plazaFloor = new THREE.Mesh(new THREE.BoxGeometry(88, 0.18, 62), plazaMat);
        plazaFloor.position.set(0, 0.05, -85);
        plazaFloor.receiveShadow = true;
        this.host.scene.add(plazaFloor);
        this.host.addStaticBox(0, 0.05, -85, 44, 0.09, 31);
        // Park North Walkways to Bandstand & Crystal Ridge
        const northWalk = new THREE.Mesh(new THREE.BoxGeometry(10, 0.14, 28), pathMat);
        northWalk.position.set(0, 0.06, -129);
        northWalk.receiveShadow = true;
        this.host.scene.add(northWalk);
        this.host.addStaticBox(0, 0.06, -129, 5, 0.07, 14);
        // West & East Park Trails leading toward Dunes / Smuggler's Tunnel
        for (const side of [-1, 1]) {
            const trail = new THREE.Mesh(new THREE.BoxGeometry(36, 0.12, 8), pathMat);
            trail.position.set(side * 60, 0.05, -85);
            trail.receiveShadow = true;
            this.host.scene.add(trail);
            this.host.addStaticBox(side * 60, 0.05, -85, 18, 0.06, 4);
        }
        // Decorative Plaza Sign Archway at (0, 0.14, -52)
        const postMat = new THREE.MeshStandardMaterial({ color: 0x6f4321, roughness: 0.78 });
        for (const sx of [-5.8, 5.8]) {
            const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.2, 10), postMat);
            pillar.position.set(sx, 2.2, -52);
            pillar.castShadow = true;
            this.host.scene.add(pillar);
            this.host.addStaticCylinder(sx, 2.2, -52, 2.1, 0.25);
        }
        const archSign = this.host.makeStallSign('COASTAL PLAZA', '#fff7e6', '#0e8280');
        archSign.scale.set(2.4, 1.35, 1.0);
        archSign.position.set(0, 4.1, -52);
        this.host.scene.add(archSign);
        // CENTERPIECE LANDMARK 1: Interactive Splash Fountain at (0, 0.14, -84)
        this.buildSplashFountain(0, 0.14, -84);
        // CENTERPIECE LANDMARK 2: Interactive Food Trucks!
        this.spawnFoodTruck(models.foodTruck, -24, 0.14, -70, 0.45, 0xff5d57, 'TACO CRUISER');
        this.spawnFoodTruck(models.foodTruck, 24, 0.14, -70, -0.45, 0x18b7b4, 'GELATO VAN');
        // Food Truck Breakables & Picnic Props
        const cupCols = [0xff4d6d, 0x2ec4b6, 0xffbe0b, 0x9b5de5, 0x00bbf9];
        this.host.spawnCupPyramid(-20.2, 0.32, -68.0, cupCols);
        this.host.spawnCupPyramid(20.2, 0.32, -68.0, cupCols);
        this.host.spawnBreakable('cooler', -20.5, 0.14, -72.5, 0.2);
        this.host.spawnBreakable('cooler', 20.5, 0.14, -72.5, -0.2);
        this.host.spawnBreakable('coconut_stack', -27.5, 0.14, -67.5);
        this.host.spawnBreakable('souvenir_jar', 27.5, 0.14, -67.5, 0xff5d8f);
        // CENTERPIECE LANDMARK 3: Carnival High-Striker Bell & Prize Booths
        this.buildCarnivalStriker(0, 0.14, -108);
        this.buildCarnivalBooth(-26, 0.14, -102, 'RING TOSS', 0xffbe0b, 0xff5d57);
        this.buildCarnivalBooth(26, 0.14, -102, 'PRIZE BOOTH', 0x9b5de5, 0x00bbf9);
        this.host.spawnBreakable('souvenir_jar', -26, 1.25, -100.8, 0x00bbf9);
        this.host.spawnBreakable('souvenir_jar', -24.5, 1.25, -100.8, 0xffbe0b);
        this.host.spawnBreakable('sunglasses_rack', 25.5, 0.14, -99.5);
        this.host.spawnBreakable('coconut_stack', 27.5, 0.14, -99.5);
        this.host.spawnTrashCan(-12, 0.70, -84);
        this.host.spawnTrashCan(12, 0.70, -84);
        this.host.spawnBeachBall(-8, 0.65, -76);
        this.host.spawnBeachBall(8, 0.65, -94);
        // CENTERPIECE LANDMARK 4: Sunny Park Bandstand Gazebo at (0, 0.05, -128)
        this.buildBandstandGazebo(0, 0.05, -128);
        // Park Benches, Lampposts & Tropical Park Trees
        for (const [lx, lz] of [
            [-16, -60], [16, -60], [-16, -84], [16, -84], [-16, -108], [16, -108],
            [-38, -62], [38, -62], [-38, -106], [38, -106], [-8, -42], [8, -42],
        ]) {
            this.host.buildLamp(lx, 0.14, lz);
        }
        for (const [bx, bz] of [[-14, -74], [14, -74], [-14, -94], [14, -94], [-34, -84], [34, -84]]) {
            this.host.buildBench(bx, 0.14, bz);
        }
        for (const [px, pz, s] of [
            [-55, -50, 1.25], [55, -50, 1.25], [-56, -72, 1.3], [56, -72, 1.3],
            [-56, -98, 1.22], [56, -98, 1.22], [-52, -124, 1.32], [52, -124, 1.32],
            [-28, -126, 1.2], [28, -126, 1.2],
        ]) {
            this.placePalm(models.palm, px, pz, s);
        }
        // Lush Tropical Park Bushes (instanced green spheres around plaza lawn borders!)
        const bushGeo = new THREE.DodecahedronGeometry(0.95, 1);
        const bushMat = new THREE.MeshStandardMaterial({ color: 0x38b000, roughness: 0.78 });
        const bushCoords = [
            [-46, -58], [-46, -68], [-46, -78], [-46, -92], [-46, -104], [-46, -114],
            [46, -58], [46, -68], [46, -78], [46, -92], [46, -104], [46, -114],
            [-34, -118], [-20, -118], [20, -118], [34, -118],
            [-62, -62], [-64, -92], [62, -62], [64, -92],
        ];
        const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushCoords.length);
        bushInst.castShadow = true;
        bushInst.receiveShadow = true;
        const dummy = new THREE.Object3D();
        bushCoords.forEach(([bx, bz], i) => {
            dummy.position.set(bx, getExpandedTerrainY(bx, bz) + 0.65, bz);
            dummy.scale.set(1.1 + (i % 3) * 0.25, 0.85, 1.1 + ((i + 1) % 3) * 0.22);
            dummy.updateMatrix();
            bushInst.setMatrixAt(i, dummy.matrix);
        });
        bushInst.instanceMatrix.needsUpdate = true;
        this.host.scene.add(bushInst);
        // Park & Boulevard Tokens
        const plazaTokens = [
            [0, 0.7, -42], [-46, 0.7, -42], [46, 0.7, -42],
            [-10, 0.7, -64], [10, 0.7, -64], [-24, 0.7, -78], [24, 0.7, -78],
            [-12, 0.7, -96], [12, 0.7, -96], [0, 3.6, -84], [0, 5.2, -84],
            [-3.5, 3.2, -84], [3.5, 3.2, -84], [0, 1.2, -128], [-3.2, 3.4, -128], [3.2, 3.4, -128],
        ];
        for (const [tx, ty, tz] of plazaTokens) {
            this.host.spawnToken(new THREE.Vector3(tx, ty, tz), new THREE.Vector3(), false);
        }
    }
    buildSplashFountain(x, y, z) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const stoneMat = new THREE.MeshStandardMaterial({ color: 0xf4ead5, roughness: 0.72 });
        const trimMat = new THREE.MeshStandardMaterial({ color: 0x18b7b4, roughness: 0.45 });
        const waterPoolMat = new THREE.MeshStandardMaterial({
            color: 0x2de1fc,
            emissive: 0x0ea5e9,
            emissiveIntensity: 0.35,
            roughness: 0.15,
            transparent: true,
            opacity: 0.85,
        });
        const plumeMat = new THREE.MeshStandardMaterial({
            color: 0xdffbff,
            emissive: 0x6ff7ff,
            emissiveIntensity: 0.55,
            transparent: true,
            opacity: 0.78,
            roughness: 0.2,
        });
        const outerRim = new THREE.Mesh(new THREE.TorusGeometry(4.6, 0.42, 12, 32), stoneMat);
        outerRim.rotation.x = Math.PI / 2;
        outerRim.position.y = 0.25;
        outerRim.castShadow = true;
        outerRim.receiveShadow = true;
        g.add(outerRim);
        const pool = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 0.22, 32), waterPoolMat);
        pool.position.y = 0.15;
        g.add(pool);
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.35, 1.5, 16), stoneMat);
        ped.position.y = 0.75;
        ped.castShadow = true;
        g.add(ped);
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 0.95, 0.35, 18), trimMat);
        bowl.position.y = 1.5;
        bowl.castShadow = true;
        g.add(bowl);
        this.fountainPlume = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.72, 2.8, 12), plumeMat);
        this.fountainPlume.position.y = 2.6;
        this.fountainPlume.userData.dyn = true;
        g.add(this.fountainPlume);
        this.fountainRing = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.4, 24), new THREE.MeshBasicMaterial({ color: 0x9bf6ff, side: THREE.DoubleSide, transparent: true, opacity: 0.7 }));
        this.fountainRing.rotation.x = -Math.PI / 2;
        this.fountainRing.position.y = 0.32;
        this.fountainRing.userData.dyn = true;
        g.add(this.fountainRing);
        this.host.scene.add(g);
        this.host.addStaticCylinder(x, y + 0.8, z, 0.8, 1.15);
    }
    spawnFoodTruck(tpl, x, y, z, yaw, paintHex, signText) {
        const g = tpl.clone(true);
        g.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(g);
        g.position.set(x, y - box.min.y, z);
        g.rotation.y = yaw;
        bakeInPlace(g, ['TruckBodyGroup'], { colors: { TruckBody: paintHex, TruckCab: paintHex } });
        g.userData.dyn = true;
        this.host.cull(g, 130);
        const sign = this.host.makeStallSign(signText, '#fff7e6', '#5e3920');
        sign.scale.set(0.85, 0.85, 0.85);
        sign.position.set(1.06, 2.42, 0.45);
        sign.rotation.y = Math.PI / 2;
        g.add(sign);
        this.host.scene.add(g);
        const bodyGroup = g.getObjectByName('TruckBodyGroup') ?? null;
        const baseBodyY = bodyGroup ? bodyGroup.position.y : 0;
        // Oriented box collider matching the food truck
        const rb = this.host.world.createRigidBody(this.host.RAPIER.RigidBodyDesc.fixed().setTranslation(x, y + 1.15, z));
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0));
        rb.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
        const col = this.host.world.createCollider(this.host.RAPIER.ColliderDesc.cuboid(1.08, 1.15, 2.25).setFriction(0.6), rb);
        const truck = {
            group: g,
            bodyGroup,
            pos: new THREE.Vector3(x, y, z),
            colliderHandle: col.handle,
            bounceTimer: 0,
            cooldown: 0,
            baseBodyY,
            accentColor: paintHex,
        };
        this.trucks.push(truck);
        this.colliderToTruck.set(col.handle, truck);
    }
    buildCarnivalStriker(x, y, z) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const redMat = new THREE.MeshStandardMaterial({ color: 0xff5d57, roughness: 0.45 });
        const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff7e6, roughness: 0.45 });
        const goldMat = new THREE.MeshStandardMaterial({
            color: 0xffd166,
            emissive: 0xff9f1c,
            emissiveIntensity: 0.35,
            metalness: 0.75,
            roughness: 0.25,
        });
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.32, 1.8), redMat);
        base.position.y = 0.16;
        base.castShadow = true;
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.28, 16), goldMat);
        pad.position.set(0, 0.42, 0.45);
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.6, 0.32), creamMat);
        pillar.position.set(0, 2.45, -0.35);
        pillar.castShadow = true;
        const bell = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), goldMat);
        bell.scale.set(1.2, 0.85, 1.2);
        bell.position.set(0, 4.85, -0.35);
        this.strikerPuck = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 14), redMat);
        this.strikerPuck.rotation.x = Math.PI / 2;
        this.strikerPuck.position.set(0, 0.8, -0.15);
        const sign = this.host.makeStallSign('RING BELL!', '#1d3557', '#ffd166');
        sign.scale.set(0.75, 0.75, 0.75);
        sign.position.set(0, 3.65, -0.12);
        this.strikerPuck.userData.dyn = true;
        g.add(base, pad, pillar, bell, this.strikerPuck, sign);
        this.host.scene.add(g);
        const col = this.host.addStaticBox(x, y + 1.2, z, 0.9, 1.2, 0.9);
        this.strikerColliderHandle = col.handle;
    }
    buildCarnivalBooth(x, y, z, title, wallCol, stripeCol) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const wallMat = new THREE.MeshStandardMaterial({ color: wallCol, roughness: 0.6 });
        const stripeMat = new THREE.MeshStandardMaterial({ color: stripeCol, roughness: 0.5 });
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, roughness: 0.45 });
        const counter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.08, 2.0), wallMat);
        counter.position.set(0, 0.54, 0.2);
        counter.castShadow = true;
        counter.receiveShadow = true;
        const top = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.14, 2.2), whiteMat);
        top.position.set(0, 1.12, 0.2);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.5, 4), stripeMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.set(0, 3.65, 0.1);
        roof.castShadow = true;
        for (const px of [-2.0, 2.0]) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 3.0, 8), whiteMat);
            post.position.set(px, 1.5, 1.1);
            g.add(post);
        }
        const sign = this.host.makeStallSign(title, '#fff7e6', '#5e3920');
        sign.position.set(0, 2.45, 1.12);
        g.add(counter, top, roof, sign);
        this.host.scene.add(g);
        this.host.addStaticBox(x, y + 0.6, z + 0.2, 2.3, 0.6, 1.1);
    }
    buildBandstandGazebo(x, y, z) {
        const g = new THREE.Group();
        g.position.set(x, y, z);
        const woodMat = new THREE.MeshStandardMaterial({ color: 0xc97b42, roughness: 0.72 });
        const creamMat = new THREE.MeshStandardMaterial({ color: 0xfff8e6, roughness: 0.45 });
        const roofMat = new THREE.MeshStandardMaterial({ color: 0xff5d8f, roughness: 0.55 });
        const deck = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.0, 0.6, 16), woodMat);
        deck.position.y = 0.3;
        deck.receiveShadow = true;
        deck.castShadow = true;
        g.add(deck);
        for (let i = 0; i < 6; i++) {
            const ang = (i * Math.PI * 2) / 6 + Math.PI / 6;
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.6, 10), creamMat);
            post.position.set(Math.cos(ang) * 4.7, 2.4, Math.sin(ang) * 4.7);
            post.castShadow = true;
            g.add(post);
        }
        const roof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 2.1, 6), roofMat);
        roof.position.y = 5.1;
        roof.castShadow = true;
        g.add(roof);
        // Wide entrance ramp on +Z side (facing Town Plaza)
        const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.2, 2.8), woodMat);
        ramp.position.set(0, 0.28, 6.4);
        ramp.rotation.x = 0.22;
        ramp.receiveShadow = true;
        g.add(ramp);
        this.host.scene.add(g);
        this.host.addStaticCylinder(x, y + 0.3, z, 0.3, 5.7);
        const rb = this.host.world.createRigidBody(this.host.RAPIER.RigidBodyDesc.fixed().setTranslation(x, y + 0.28, z + 6.4));
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.22, 0, 0));
        rb.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
        this.host.world.createCollider(this.host.RAPIER.ColliderDesc.cuboid(1.7, 0.1, 1.4), rb);
        // 2 Bouncy Kettle Drums on the gazebo stage!
        this.host.addBouncePadAt(x - 2.2, y + 0.62, z, 12.6, 1.15, undefined, 'drum');
        this.host.addBouncePadAt(x + 2.2, y + 0.62, z, 12.6, 1.15, undefined, 'drum');
    }
    buildWestDunesAndOasis(models) {
        // Lush Palm Oasis Grove around (-135, -135)
        const oasisAngles = [0.2, 0.85, 1.55, 2.25, 2.95, 3.65, 4.35, 5.1, 5.75];
        for (const ang of oasisAngles) {
            const r = 19.5 + (Math.round(ang * 10) % 3) * 1.4;
            const px = -135 + Math.cos(ang) * r;
            const pz = -135 + Math.sin(ang) * r;
            this.placePalm(models.palm, px, pz, 1.18 + (ang % 0.25));
        }
        // Scattered Dune Palms
        for (const [px, pz, s] of [
            [-98, -22, 1.15], [-115, -45, 1.2], [-145, -55, 1.25], [-108, -98, 1.18],
            [-160, -95, 1.24], [-185, -75, 1.2], [-172, -145, 1.28], [-110, -168, 1.22],
            [-150, -185, 1.25], [-192, -160, 1.20], [-95, -195, 1.18],
        ]) {
            this.placePalm(models.palm, px, pz, s);
        }
        // Picnic Blankets + Breakable Coolers & Cups in the Dunes & Oasis!
        this.buildPicnicSpot(-104, -26, 0xff5d8f);
        this.buildPicnicSpot(-116, -135, 0x18b7b4);
        this.buildPicnicSpot(-152, -148, 0xffbe0b);
        // Cozy Campfire Spots in the Dunes & Oasis!
        this.placeCampfire(models.campfire, -118, -50);
        this.placeCampfire(models.campfire, -152, -114);
        this.placeCampfire(models.campfire, -135, -162);
        // Bouncy Giant Mushrooms for vertical fun across the Dunes & Oasis!
        for (const [mx, mz, velY] of [
            [-104, -56, 14.0],
            [-116, -124, 14.5],
            [-154, -126, 14.5],
            [-148, -68, 15.0],
            [-172, -108, 14.5],
        ]) {
            this.placeBounceMushroom(models.mushroom, mx, mz, velY);
        }
        // Dune & Oasis Tokens
        for (const [tx, tz] of [
            [-95, -14], [-112, -32], [-132, -46], [-152, -34], [-168, -22],
            [-118, -66], [-122, -73], [-135, -118], [-135, -152], [-152, -135], [-118, -135],
            [-135, -135], // center of oasis lagoon!
            [-164, -94], [-182, -132], [-145, -178],
        ]) {
            const ty = Math.max(EXPANSION_WATER_LEVEL + 0.45, getExpandedTerrainY(tx, tz) + 0.55);
            this.host.spawnToken(new THREE.Vector3(tx, ty, tz), new THREE.Vector3(), false);
        }
        // Crabs around Palm Oasis shore
        this.host.spawnCrab(-124, -122);
        this.host.spawnCrab(-148, -146);
    }
    buildPicnicSpot(x, z, clothCol) {
        const y = getExpandedTerrainY(x, z);
        const blanket = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.06, 3.2), new THREE.MeshStandardMaterial({ color: clothCol, roughness: 0.85 }));
        blanket.position.set(x, y + 0.04, z);
        blanket.rotation.y = 0.25;
        blanket.receiveShadow = true;
        this.host.scene.add(blanket);
        this.host.spawnBreakable('cooler', x - 1.0, y + 0.05, z - 0.8, 0.4);
        this.host.spawnCup(x + 0.8, y + 0.24, z + 0.4, 0xffbe0b);
        this.host.spawnCup(x + 1.1, y + 0.24, z - 0.2, 0x2ec4b6);
        this.host.spawnChair(x - 1.5, y + 0.55, z + 1.4, 0.5);
        this.host.spawnBeachBall(x + 1.4, y + 0.5, z + 1.1);
    }
    placeCampfire(tpl, x, z) {
        const y = getExpandedTerrainY(x, z);
        const g = new THREE.Mesh((this.fireGeo ??= bakeGeometry(tpl, { glow: { CampFlame: 1, CampEmber: 0.9 } })), toyMaterial);
        g.castShadow = true;
        g.scale.setScalar(1.15);
        g.position.set(x, y, z);
        this.host.scene.add(g);
        this.host.addLight(x, y + 1, z, 0xff9a3c, 5, 9);
        this.host.addStaticCylinder(x, y + 0.35, z, 0.35, 0.85);
        // Log benches beside the campfire
        const logMat = new THREE.MeshStandardMaterial({ color: 0x6f4321, roughness: 0.85 });
        for (const side of [-1, 1]) {
            const log = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 2.2, 10), logMat);
            log.rotation.z = Math.PI / 2;
            log.position.set(x, y + 0.24, z + side * 2.1);
            log.castShadow = true;
            this.host.scene.add(log);
        }
        this.host.spawnBreakable('coconut_stack', x + 2.2, y, z + 0.5);
    }
    placeBounceMushroom(tpl, x, z, velY) {
        const y = getExpandedTerrainY(x, z);
        const g = new THREE.Mesh((this.mushGeo ??= bakeGeometry(tpl)), toyMaterial);
        g.castShadow = g.receiveShadow = true;
        g.userData.dyn = true;
        g.scale.setScalar(1.05);
        g.position.set(x, y, z);
        this.host.scene.add(g);
        this.host.cull(g, 120);
        this.host.addBouncePadAt(x, y + 0.72, z, velY, 1.25, g);
    }
    buildLighthousePoint(palmTpl, deckMat) {
        const lx = -175;
        const lz = -15;
        const baseY = getExpandedTerrainY(lx, lz); // ~2.6
        const g = new THREE.Group();
        g.position.set(lx, baseY, lz);
        const whiteMat = new THREE.MeshStandardMaterial({ color: 0xfff8ec, roughness: 0.48 });
        const coralMat = new THREE.MeshStandardMaterial({ color: 0xff4d4d, roughness: 0.45 });
        const darkMat = new THREE.MeshStandardMaterial({ color: 0x243040, roughness: 0.4, metalness: 0.4 });
        const goldMat = new THREE.MeshStandardMaterial({
            color: 0xffd166,
            emissive: 0xffae00,
            emissiveIntensity: 1.2,
            roughness: 0.2,
        });
        const glassMat = new THREE.MeshStandardMaterial({
            color: 0xb8f6ff,
            emissive: 0xffe484,
            emissiveIntensity: 0.7,
            roughness: 0.1,
            transparent: true,
            opacity: 0.48,
        });
        // Stone plinth & Striped Lighthouse Tower (5 alternating bands up to y = 12.5)
        const plinth = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 0.8, 20), darkMat);
        plinth.position.y = 0.4;
        plinth.receiveShadow = true;
        g.add(plinth);
        for (let i = 0; i < 5; i++) {
            const rBot = 3.2 - i * 0.22;
            const rTop = 3.2 - (i + 1) * 0.22;
            const band = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 2.4, 20), i % 2 === 0 ? whiteMat : coralMat);
            band.position.y = 1.6 + i * 2.4;
            band.castShadow = true;
            band.receiveShadow = true;
            g.add(band);
        }
        // Solid central tower core collider
        this.host.addStaticCylinder(lx, baseY + 6.5, lz, 6.5, 2.75);
        // Lookout Balcony Deck at y = 12.8 above baseY (spacious 5.2m promenade)
        const balconyY = 12.8;
        const balcony = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 3.6, 0.55, 24), darkMat);
        balcony.position.y = balconyY;
        balcony.receiveShadow = true;
        balcony.castShadow = true;
        g.add(balcony);
        this.host.addStaticCylinder(lx, baseY + balconyY, lz, 0.28, 5.2);
        // Balcony railing posts (open at spiral ramp arrival angle)
        for (let i = 0; i < 18; i++) {
            const ang = (i * Math.PI * 2) / 18;
            if (Math.abs(ang - Math.PI * 1.5) < 0.35)
                continue;
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.85, 8), whiteMat);
            post.position.set(Math.cos(ang) * 4.9, balconyY + 0.65, Math.sin(ang) * 4.9);
            g.add(post);
        }
        // Slimmer Lantern Room & Rotating Beacon
        const lanternGlass = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.05, 2.1, 16), glassMat);
        lanternGlass.position.y = balconyY + 1.35;
        g.add(lanternGlass);
        this.host.addStaticCylinder(lx, baseY + balconyY + 1.35, lz, 1.05, 0.72);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.5, 16), coralMat);
        roof.position.y = balconyY + 3.15;
        roof.castShadow = true;
        g.add(roof);
        this.lighthouseBeamPivot = new THREE.Group();
        this.lighthouseBeamPivot.position.y = balconyY + 1.4;
        const beaconCore = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), goldMat);
        const beamCone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 16, 14, 1, true), new THREE.MeshBasicMaterial({
            color: 0xffe885,
            transparent: true,
            opacity: 0.14,
            side: THREE.DoubleSide,
            depthWrite: false,
        }));
        beamCone.rotation.z = Math.PI / 2;
        beamCone.position.x = 8.4;
        this.lighthouseBeamPivot.add(beaconCore, beamCone);
        this.lighthouseBeamPivot.userData.dyn = true;
        g.add(this.lighthouseBeamPivot);
        // Walkable Spiral Ramp wrapping cleanly from baseY up to balconyY (1.5 turns!)
        const steps = 28;
        const totalAngle = Math.PI * 3.0;
        const rampRadius = 3.95;
        for (let i = 0; i < steps; i++) {
            const t0 = i / steps;
            const t1 = (i + 1) / steps;
            const tMid = (t0 + t1) * 0.5;
            const ang = tMid * totalAngle;
            const rY0 = t0 * balconyY;
            const rY1 = t1 * balconyY;
            const rYMid = (rY0 + rY1) * 0.5;
            const segArc = (totalAngle / steps) * rampRadius + 0.55;
            const dy = rY1 - rY0;
            const segLen = Math.hypot(segArc, dy);
            const slope = Math.atan2(dy, segArc);
            const segX = Math.cos(ang) * rampRadius;
            const segZ = Math.sin(ang) * rampRadius;
            const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.24, segLen), deckMat);
            stepMesh.position.set(segX, rYMid - 0.1, segZ);
            const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-slope, -ang, 0, 'YXZ'));
            stepMesh.quaternion.copy(q);
            stepMesh.receiveShadow = true;
            stepMesh.castShadow = true;
            g.add(stepMesh);
            const rb = this.host.world.createRigidBody(this.host.RAPIER.RigidBodyDesc.fixed().setTranslation(lx + segX, baseY + rYMid - 0.1, lz + segZ));
            rb.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
            this.host.world.createCollider(this.host.RAPIER.ColliderDesc.cuboid(1.05, 0.12, segLen * 0.5), rb);
        }
        // Interactive Brass Foghorn on the South Lookout Overlook!
        const hornGroup = new THREE.Group();
        hornGroup.position.set(0, balconyY + 0.28, 3.95);
        const hornPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.0, 10), darkMat);
        hornPost.position.y = 0.5;
        const hornBell = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.9, 14), goldMat);
        hornBell.rotation.x = Math.PI / 2;
        hornBell.position.set(0, 1.05, 0.2);
        hornGroup.add(hornPost, hornBell);
        hornGroup.userData.dyn = true;
        g.add(hornGroup);
        this.foghornMesh = hornGroup;
        this.foghornPos.set(lx, baseY + balconyY + 0.28, lz + 3.95);
        const fCol = this.host.addStaticCylinder(this.foghornPos.x, this.foghornPos.y + 0.6, this.foghornPos.z, 0.6, 0.45);
        this.foghornColliderHandle = fCol.handle;
        this.host.scene.add(g);
        // Quick Bounce Pad at Lighthouse Base for express climb!
        this.host.addBouncePadAt(lx + 5.6, baseY + 0.04, lz + 2.5, 16.5, 1.25);
        // Ring of Bonus Tokens on the Lookout Balcony!
        for (let i = 0; i < 8; i++) {
            const ang = (i * Math.PI * 2) / 8;
            this.host.spawnToken(new THREE.Vector3(lx + Math.cos(ang) * 3.45, baseY + balconyY + 0.85, lz + Math.sin(ang) * 3.45), new THREE.Vector3(), false);
        }
        // Seagulls & Palms around Lighthouse Point
        this.placePalm(palmTpl, lx - 9, lz - 8, 1.22);
        this.placePalm(palmTpl, lx + 10, lz - 10, 1.15);
        this.host.spawnSeagull(new THREE.Vector3(lx - 4.0, baseY + balconyY + 1.1, lz), new THREE.Vector3(lx + 4.0, baseY + balconyY + 1.1, lz));
    }
    buildDuneBurrow(cliffTex, deckMat, hatsGltf) {
        // Ground Hole at (-122, 1.6, -78) descending via wide ramp to subterranean chamber (-122, -4.2, -92)
        const cx = -122;
        const holeZ = -78;
        const rimY = 1.6;
        const floorY = -4.2;
        const earthMat = new THREE.MeshStandardMaterial({
            map: cliffTex,
            color: 0xd4a36a,
            roughness: 0.9,
        });
        const timberMat = new THREE.MeshStandardMaterial({ color: 0x7c4a24, roughness: 0.8 });
        const lanternMat = new THREE.MeshStandardMaterial({
            color: 0xffe89c,
            emissive: 0xffb703,
            emissiveIntensity: 1.5,
            roughness: 0.2,
        });
        // Timber logs along both sides and over the mouth, with a post at each front corner
        for (const side of [-1, 1]) {
            const log = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 15.4, 10).rotateX(Math.PI / 2), timberMat);
            log.position.set(cx + side * 3.3, rimY + 0.14, -80.5);
            log.castShadow = true;
            const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.44, 1.5, 10), timberMat);
            bollard.position.set(cx + side * 3.4, rimY + 0.5, -72.8);
            bollard.castShadow = true;
            const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), lanternMat);
            lamp.position.set(cx + side * 3.4, rimY + 1.45, -72.8);
            this.host.scene.add(log, bollard, lamp);
        }
        const lintel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 7.4, 10).rotateZ(Math.PI / 2), timberMat);
        lintel.position.set(cx, rimY + 0.14, -88.1);
        lintel.castShadow = true;
        this.host.scene.add(lintel);
        const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.8, 8), timberMat);
        signPost.position.set(cx + 4.8, rimY + 1.2, holeZ + 2.5);
        this.host.scene.add(signPost);
        const sign = this.host.makeStallSign('DUNE BURROW', '#5e3920', '#ffd166');
        sign.scale.set(0.95, 0.95, 0.95);
        sign.position.set(cx + 4.8, rimY + 2.4, holeZ + 2.66);
        this.host.scene.add(sign);
        // Wide walkable ramp descending from south surface (z = -72.8, y = 1.6) down into chamber (z = -85.8, y = -4.2)
        // Negative X rotation raises the +Z (south) end and lowers the -Z (north) end into the burrow!
        const len = 13.0;
        const rise = rimY - floorY; // +5.8
        const slopeLen = Math.hypot(len, rise);
        const slopeAngle = Math.atan2(rise, len);
        const rampRotX = -slopeAngle;
        const midY = (rimY + floorY) * 0.5 - 0.15;
        const midZ = -79.3;
        const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(6, 0.3, slopeLen), deckMat);
        rampMesh.position.set(cx, midY, midZ);
        rampMesh.rotation.x = rampRotX;
        rampMesh.receiveShadow = true;
        rampMesh.castShadow = true;
        this.host.scene.add(rampMesh);
        const rampRb = this.host.world.createRigidBody(this.host.RAPIER.RigidBodyDesc.fixed().setTranslation(cx, midY, midZ));
        const rampQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(rampRotX, 0, 0));
        rampRb.setRotation({ x: rampQ.x, y: rampQ.y, z: rampQ.z, w: rampQ.w }, true);
        this.host.world.createCollider(this.host.RAPIER.ColliderDesc.cuboid(3, 0.15, slopeLen * 0.5).setFriction(0.8), rampRb);
        // Flush wooden landing threshold bridging the top of the ramp smoothly onto the sandy dune surface
        const landingDepth = 2.6;
        const landingZ = -71.7;
        const landingMesh = new THREE.Mesh(new THREE.BoxGeometry(6, 0.24, landingDepth), deckMat);
        landingMesh.position.set(cx, rimY - 0.1, landingZ);
        landingMesh.receiveShadow = true;
        landingMesh.castShadow = true;
        this.host.scene.add(landingMesh);
        this.host.addStaticBox(cx, rimY - 0.1, landingZ, 3, 0.12, landingDepth * 0.5);
        // Solid earth either side of the ramp: wall to wall, so nobody can get beneath it
        const sandMat = new THREE.MeshStandardMaterial({ color: 0xf0d59b, roughness: 0.95 });
        for (const side of [-1, 1]) {
            const bank = new THREE.Mesh(new THREE.BoxGeometry(8, 5.8, 15), earthMat);
            bank.position.set(cx + side * 7, -1.45, -80.5);
            bank.receiveShadow = true;
            const top = new THREE.Mesh(new THREE.BoxGeometry(8, 0.12, 15), sandMat);
            top.position.set(cx + side * 7, rimY - 0.08, -80.5);
            top.receiveShadow = true;
            this.host.scene.add(bank, top);
            this.host.addStaticBox(cx + side * 7, -1.34, -80.5, 4, 2.88, 7.5);
            // Lanterns light the way up
            for (const lz of [-77, -82, -87]) {
                const lan = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), lanternMat);
                lan.position.set(cx + side * 2.95, burrowFloorY(cx, 0, lz) + 1.9, lz);
                this.host.scene.add(lan);
            }
        }
        // Glowing arrows on the planks point the way out
        const arrowMat = new THREE.MeshStandardMaterial({ color: 0xfff27a, emissive: 0xffd21f, emissiveIntensity: 1.2, roughness: 0.4 });
        for (let i = -2; i <= 2; i++) {
            for (const side of [-1, 1]) {
                const arm = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.05, 0.28), arrowMat);
                const at = new THREE.Vector3(side * 0.4, 0.18, i * 2.5).applyAxisAngle(new THREE.Vector3(1, 0, 0), rampRotX);
                arm.position.set(cx + at.x, midY + at.y, midZ + at.z);
                arm.rotation.set(rampRotX, side * 0.75, 0);
                this.host.scene.add(arm);
            }
        }
        // Subterranean Burrow Chamber (x: [-132, -112], z: [-102, -88], floor top = -4.2, ceiling = +0.4)
        const chFloor = new THREE.Mesh(new THREE.BoxGeometry(22, 0.6, 30), earthMat);
        chFloor.position.set(cx, floorY - 0.3, -87.5);
        chFloor.receiveShadow = true;
        this.host.scene.add(chFloor);
        this.host.addStaticBox(cx, floorY - 0.3, -87.5, 11, 0.3, 15);
        // Underground perimeter walls (top flush with terrain underside at y = 1.55 outside the ramp corridor)
        this.host.addStaticBox(cx - 10.6, -1.45, -87.5, 0.6, 3.0, 15);
        this.host.addStaticBox(cx + 10.6, -1.45, -87.5, 0.6, 3.0, 15);
        this.host.addStaticBox(cx, -1.45, -102.6, 11, 3.0, 0.6);
        const wallW = new THREE.Mesh(new THREE.BoxGeometry(1.0, 6.0, 30), earthMat);
        wallW.position.set(cx - 10.5, -1.45, -87.5);
        const wallE = wallW.clone();
        wallE.position.set(cx + 10.5, -1.45, -87.5);
        const wallN = new THREE.Mesh(new THREE.BoxGeometry(22, 6.0, 1.0), earthMat);
        wallN.position.set(cx, -1.45, -102.5);
        this.host.scene.add(wallW, wallE, wallN);
        // Ceiling over the deep chamber north of the open trench (z: [-103, -88])
        const ceil = new THREE.Mesh(new THREE.BoxGeometry(22, 0.8, 15), earthMat);
        ceil.position.set(cx, 0.5, -95.5);
        this.host.scene.add(ceil);
        this.host.addStaticBox(cx, 0.5, -95.5, 11, 0.4, 7.5);
        // Timber beams & glowing underground lanterns!
        for (const bz of [-89, -94, -99]) {
            for (const bx of [cx - 9.8, cx + 9.8]) {
                const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.6, 0.45), timberMat);
                post.position.set(bx, floorY + 2.3, bz);
                this.host.scene.add(post);
            }
            const beam = new THREE.Mesh(new THREE.BoxGeometry(20, 0.45, 0.45), timberMat);
            beam.position.set(cx, floorY + 4.4, bz);
            this.host.scene.add(beam);
            const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), lanternMat);
            lantern.position.set(cx + (bz === -94 ? 4.5 : -4.5), floorY + 3.8, bz);
            this.host.scene.add(lantern);
        }
        this.host.addLight(cx, floorY + 3.4, -93, 0xffcb77, 11, 28);
        // Burrow Props, Crates, Tokens & Hidden Outfit #1: Cozy Beanie!
        this.host.spawnCrate(cx - 5.5, floorY + 0.45, -95);
        this.host.spawnCrate(cx + 5.8, floorY + 0.45, -91);
        this.host.spawnBreakable('souvenir_jar', cx - 6.5, floorY, -90, 0xffbe0b);
        this.host.spawnBreakable('souvenir_jar', cx + 6.5, floorY, -96, 0x18b7b4);
        for (const [tx, tz] of [[-122, -88], [-126, -93], [-118, -93], [-122, -99]]) {
            this.host.spawnToken(new THREE.Vector3(tx, floorY + 0.55, tz), new THREE.Vector3(), false);
        }
        this.spawnOutfitPedestal({
            hatId: 'beanie',
            name: 'Cozy Beanie',
            caveName: 'Secret Dune Burrow',
            pos: new THREE.Vector3(cx, floorY, -97.5),
            beamColor: 0xff9f1c,
        }, hatsGltf);
    }
    buildEastCliffsAndCaves(cliffTex, models) {
        const rockMat = new THREE.MeshStandardMaterial({ map: cliffTex, roughness: 0.88 });
        const darkRockMat = new THREE.MeshStandardMaterial({
            map: cliffTex,
            color: 0x8d8478,
            roughness: 0.92,
        });
        const timberMat = new THREE.MeshStandardMaterial({ color: 0x70421d, roughness: 0.8 });
        const lanternMat = new THREE.MeshStandardMaterial({
            color: 0xffeba1,
            emissive: 0xffaa2b,
            emissiveIntensity: 1.4,
            roughness: 0.2,
        });
        // --- CAVE #2: Cliffside Sea Cave at (152, 0.06, -48) going inward to z = -74 ---
        const seaX = 152;
        const seaY = 0.06;
        const caveDepth = 26;
        const caveZMid = -61; // -48 to -74
        // Left, Right & Back cliff walls + Vaulted Roof Shell
        const sideWallGeo = new THREE.BoxGeometry(5.5, 9.0, caveDepth);
        const seaWallW = new THREE.Mesh(sideWallGeo, rockMat);
        seaWallW.position.set(seaX - 8.5, seaY + 4.2, caveZMid);
        seaWallW.castShadow = true;
        seaWallW.receiveShadow = true;
        const seaWallE = new THREE.Mesh(sideWallGeo, rockMat);
        seaWallE.position.set(seaX + 8.5, seaY + 4.2, caveZMid);
        seaWallE.castShadow = true;
        seaWallE.receiveShadow = true;
        const seaWallBack = new THREE.Mesh(new THREE.BoxGeometry(22, 9.0, 5.0), rockMat);
        seaWallBack.position.set(seaX, seaY + 4.2, -74.5);
        const seaRoof = new THREE.Mesh(new THREE.BoxGeometry(22, 3.6, caveDepth + 2), rockMat);
        seaRoof.position.set(seaX, seaY + 8.2, caveZMid - 1);
        seaRoof.castShadow = true;
        this.host.scene.add(seaWallW, seaWallE, seaWallBack, seaRoof);
        // Rock mound & overhang arch over mouth
        const archRock = new THREE.Mesh(new THREE.DodecahedronGeometry(6.8, 1), rockMat);
        archRock.scale.set(2.1, 0.85, 1.2);
        archRock.position.set(seaX, seaY + 9.2, -52);
        this.host.scene.add(archRock);
        this.host.addStaticBox(seaX - 8.5, seaY + 4.2, caveZMid, 2.75, 4.5, caveDepth * 0.5);
        this.host.addStaticBox(seaX + 8.5, seaY + 4.2, caveZMid, 2.75, 4.5, caveDepth * 0.5);
        this.host.addStaticBox(seaX, seaY + 4.2, -74.5, 11, 4.5, 2.5);
        this.host.addStaticBox(seaX, seaY + 8.2, caveZMid - 1, 11, 1.8, (caveDepth + 2) * 0.5);
        const seaCaveSign = this.host.makeStallSign('SEA CAVE', '#2c1e16', '#ffd166');
        seaCaveSign.position.set(seaX - 6.2, seaY + 2.8, -47.2);
        this.host.scene.add(seaCaveSign);
        this.host.addLight(seaX, seaY + 4.5, -62, 0xffb85c, 9.0, 26);
        for (const lz of [-52, -60, -68]) {
            const lan = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), lanternMat);
            lan.position.set(seaX + (lz === -60 ? -5.0 : 5.0), seaY + 3.6, lz);
            this.host.scene.add(lan);
        }
        this.host.spawnCrate(seaX - 4.2, seaY + 0.45, -58);
        this.host.spawnCrate(seaX + 4.2, seaY + 0.45, -64);
        this.host.spawnBreakable('souvenir_jar', seaX - 3.8, seaY, -66, 0xff5d57);
        this.host.spawnToken(new THREE.Vector3(seaX, seaY + 0.6, -54), new THREE.Vector3(), false);
        this.host.spawnToken(new THREE.Vector3(seaX - 2.5, seaY + 0.6, -62), new THREE.Vector3(), false);
        this.host.spawnToken(new THREE.Vector3(seaX + 2.5, seaY + 0.6, -62), new THREE.Vector3(), false);
        this.spawnOutfitPedestal({
            hatId: 'pirate_bandana',
            name: 'Pirate Bandana',
            caveName: 'Cliffside Sea Cave',
            pos: new THREE.Vector3(seaX, seaY, -69),
            beamColor: 0xff5d57,
        }, models.hats);
        // --- CAVE #3: Hidden Smuggler's Tunnel from (110, 1.4, -125) to (175, 1.4, -145) ---
        const ax = 110;
        const az = -125;
        const bx = 175;
        const bz = -145;
        const midX = (ax + bx) * 0.5; // 142.5
        const midZ = (az + bz) * 0.5; // -135
        const tunY = 1.4;
        const tunLen = Math.hypot(bx - ax, bz - az); // ~68m
        const tunAngle = Math.atan2(bz - az, bx - ax); // along +X local -> rotated by -tunAngle around Y
        const tunGroup = new THREE.Group();
        tunGroup.position.set(midX, tunY, midZ);
        tunGroup.rotation.y = -tunAngle;
        // Tunnel walls (local X along length, local Z across width)
        const wallLen = tunLen - 4;
        const tunWallN = new THREE.Mesh(new THREE.BoxGeometry(wallLen, 6.4, 3.2), darkRockMat);
        tunWallN.position.set(0, 3.1, -6.2);
        tunWallN.castShadow = true;
        tunWallN.receiveShadow = true;
        const tunWallS = tunWallN.clone();
        tunWallS.position.set(0, 3.1, 6.2);
        const tunRoof = new THREE.Mesh(new THREE.BoxGeometry(wallLen, 3.2, 16), rockMat);
        tunRoof.position.set(0, 6.6, 0);
        tunRoof.castShadow = true;
        tunGroup.add(tunWallN, tunWallS, tunRoof);
        // Timber tunnel support frames & lanterns
        for (let u = -24; u <= 24; u += 12) {
            for (const side of [-4.2, 4.2]) {
                const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.2, 0.45), timberMat);
                post.position.set(u, 2.6, side);
                tunGroup.add(post);
            }
            const beam = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 9.2), timberMat);
            beam.position.set(u, 5.0, 0);
            tunGroup.add(beam);
            const lan = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lanternMat);
            lan.position.set(u, 4.5, u % 24 === 0 ? -3.2 : 3.2);
            tunGroup.add(lan);
        }
        const tunSignW = this.host.makeStallSign("SMUGGLER'S TUNNEL", '#2c1e16', '#ffd166');
        tunSignW.position.set(-wallLen * 0.5 + 0.5, 4.2, -3.5);
        tunSignW.rotation.y = -Math.PI / 2;
        tunGroup.add(tunSignW);
        this.host.scene.add(tunGroup);
        // Matching rotated Rapier colliders for Smuggler's Tunnel
        const tunQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -tunAngle, 0));
        const addTunBox = (lx, ly, lz, hx, hy, hz) => {
            const worldOff = new THREE.Vector3(lx, ly, lz).applyQuaternion(tunQ);
            const rb = this.host.world.createRigidBody(this.host.RAPIER.RigidBodyDesc.fixed().setTranslation(midX + worldOff.x, tunY + worldOff.y, midZ + worldOff.z));
            rb.setRotation({ x: tunQ.x, y: tunQ.y, z: tunQ.z, w: tunQ.w }, true);
            this.host.world.createCollider(this.host.RAPIER.ColliderDesc.cuboid(hx, hy, hz), rb);
        };
        addTunBox(0, 3.1, -6.2, wallLen * 0.5, 3.2, 1.6);
        addTunBox(0, 3.1, 6.2, wallLen * 0.5, 3.2, 1.6);
        addTunBox(0, 6.6, 0, wallLen * 0.5, 1.6, 8.0);
        this.host.addLight(midX, tunY + 3.8, midZ, 0xffcb77, 10.0, 26);
        this.host.spawnCrate(midX - 10, tunY + 0.45, midZ + 2.8);
        this.host.spawnCrate(midX + 10, tunY + 0.45, midZ - 2.6);
        this.host.spawnBreakable('souvenir_jar', midX - 4, tunY, midZ + 3.0, 0x06d6a0);
        this.host.spawnToken(new THREE.Vector3(ax + 6, tunY + 0.6, az - 2), new THREE.Vector3(), false);
        this.host.spawnToken(new THREE.Vector3(midX - 8, tunY + 0.6, midZ + 2), new THREE.Vector3(), false);
        this.host.spawnToken(new THREE.Vector3(midX + 8, tunY + 0.6, midZ - 2), new THREE.Vector3(), false);
        this.host.spawnToken(new THREE.Vector3(bx - 6, tunY + 0.6, bz + 2), new THREE.Vector3(), false);
        this.spawnOutfitPedestal({
            hatId: 'pith_helmet',
            name: 'Explorer Pith Helmet',
            caveName: "Smuggler's Tunnel",
            pos: new THREE.Vector3(midX, tunY, midZ - 2.4),
            beamColor: 0xffd166,
        }, models.hats);
        // Coastal Boulders, Palms, Campfire, Bounce Mushrooms & Cove Props on East Coast
        for (const [px, pz, s] of [
            [98, -16, 1.15], [122, -6, 1.2], [174, -12, 1.22], [186, -48, 1.25],
            [104, -95, 1.18], [188, -120, 1.24], [192, -172, 1.25], [142, -185, 1.20],
        ]) {
            this.placePalm(models.palm, px, pz, s);
        }
        this.placeCampfire(models.campfire, 134, -24);
        this.placeCampfire(models.campfire, 186, -152);
        this.placeBounceMushroom(models.mushroom, 122, -32, 14.5);
        this.placeBounceMushroom(models.mushroom, 178, -58, 15.0);
        this.placeBounceMushroom(models.mushroom, 102, -118, 14.0);
        this.host.spawnBreakable('sandcastle', 140, 0, -4);
        this.host.spawnBreakable('sandcastle', 162, 0, -6);
        this.host.spawnBreakable('cooler', 128, 0.06, -18, 0.2);
        this.host.spawnBeachBall(148, 0.6, -12);
        this.host.spawnCrab(132, 4.5);
        this.host.spawnCrab(164, 3.0);
        this.host.spawnSeagull(new THREE.Vector3(144, seaY + 7.5, -50), new THREE.Vector3(160, seaY + 7.5, -50));
        for (const [tx, tz] of [
            [102, 0], [125, -14], [145, -28], [152, -40], [100, -116], [190, -148],
        ]) {
            this.host.spawnToken(new THREE.Vector3(tx, getExpandedTerrainY(tx, tz) + 0.6, tz), new THREE.Vector3(), false);
        }
    }
    buildCrystalRidgeAndCavern(cliffTex, models) {
        const ridgeY = 4.5;
        const cavX = 0;
        const cavMouthZ = -202;
        const cavBackZ = -242;
        const cavMidZ = (cavMouthZ + cavBackZ) * 0.5; // -222
        const cavLen = cavMouthZ - cavBackZ; // 40
        const rockMat = new THREE.MeshStandardMaterial({
            map: cliffTex,
            color: 0x7b7592,
            roughness: 0.85,
        });
        // Cave #4: Glowing Crystal Cavern (wide open mouth at z = -202 facing +Z toward Town Park!)
        const sideGeo = new THREE.BoxGeometry(7.0, 10.5, cavLen + 4);
        const wallW = new THREE.Mesh(sideGeo, rockMat);
        wallW.position.set(-16.5, ridgeY + 5.0, cavMidZ);
        wallW.castShadow = true;
        wallW.receiveShadow = true;
        const wallE = wallW.clone();
        wallE.position.set(16.5, ridgeY + 5.0, cavMidZ);
        const wallBack = new THREE.Mesh(new THREE.BoxGeometry(40, 10.5, 6), rockMat);
        wallBack.position.set(0, ridgeY + 5.0, cavBackZ - 2);
        const roof = new THREE.Mesh(new THREE.BoxGeometry(40, 4.2, cavLen + 4), rockMat);
        roof.position.set(0, ridgeY + 10.2, cavMidZ);
        roof.castShadow = true;
        this.host.scene.add(wallW, wallE, wallBack, roof);
        // Mountain dome over the cavern mouth so it looks dramatic from the Town Park
        const dome = new THREE.Mesh(new THREE.DodecahedronGeometry(12, 1), rockMat);
        dome.scale.set(1.8, 0.75, 1.3);
        dome.position.set(0, ridgeY + 11.5, cavMouthZ - 8);
        this.host.scene.add(dome);
        this.host.addStaticBox(-16.5, ridgeY + 5.0, cavMidZ, 3.5, 5.25, (cavLen + 4) * 0.5);
        this.host.addStaticBox(16.5, ridgeY + 5.0, cavMidZ, 3.5, 5.25, (cavLen + 4) * 0.5);
        this.host.addStaticBox(0, ridgeY + 5.0, cavBackZ - 2, 20, 5.25, 3);
        this.host.addStaticBox(0, ridgeY + 10.2, cavMidZ, 20, 2.1, (cavLen + 4) * 0.5);
        const cavSign = this.host.makeStallSign('CRYSTAL CAVERN', '#1f1938', '#4df5ff');
        cavSign.scale.set(1.5, 1.15, 1.0);
        cavSign.position.set(0, ridgeY + 6.8, cavMouthZ + 0.5);
        this.host.scene.add(cavSign);
        // Glowing Crystal Clusters (cyan & magenta variations) framing entrance and cavern walls
        const crystalSpots = [
            [-11.2, cavMouthZ + 2.5, 2.2, 0x22e8ff],
            [11.2, cavMouthZ + 2.5, 2.2, 0xff44cc],
            [-11.5, -210, 1.7, 0xff44cc],
            [11.5, -210, 1.7, 0x22e8ff],
            [-11.5, -220, 1.9, 0x22e8ff],
            [11.5, -220, 1.9, 0xffd166],
            [-11.5, -230, 1.8, 0xff44cc],
            [11.5, -230, 1.8, 0x22e8ff],
            [-6.5, -237, 2.0, 0x22e8ff],
            [6.5, -237, 2.0, 0xff44cc],
        ];
        for (const [cx, cz, scale, tint] of crystalSpots) {
            const cMesh = new THREE.Mesh(bakeGeometry(models.crystal, { colors: { CrystalMat: tint }, glow: { CrystalMat: 0.85 } }), toyMaterial);
            cMesh.scale.setScalar(scale);
            cMesh.position.set(cx, ridgeY, cz);
            cMesh.rotation.y = (cx * 0.4 + cz * 0.2) % (Math.PI * 2);
            cMesh.castShadow = true;
            this.host.scene.add(cMesh);
            this.host.addStaticCylinder(cx, ridgeY + 0.9, cz, 0.9, 0.7 * scale);
        }
        this.host.addLight(-4, ridgeY + 5.2, -215, 0x38f4ff, 11.0, 26);
        this.host.addLight(4, ridgeY + 5.2, -231, 0xff52cc, 11.0, 26);
        // Central Crystal Dais + Hidden Outfit #4: Glowing Crystal Crown!
        const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0x3b2c5c, roughness: 0.4 }));
        dais.position.set(cavX, ridgeY + 0.27, -233);
        dais.receiveShadow = true;
        this.host.scene.add(dais);
        this.host.addStaticCylinder(cavX, ridgeY + 0.27, -233, 0.28, 3.4);
        this.spawnOutfitPedestal({
            hatId: 'crystal_crown',
            name: 'Glowing Crystal Crown',
            caveName: 'Crystal Cavern',
            pos: new THREE.Vector3(cavX, ridgeY + 0.55, -233),
            beamColor: 0x38f4ff,
        }, models.hats);
        // Breakables & Tokens inside Crystal Cavern
        this.host.spawnBreakable('souvenir_jar', -7, ridgeY, -214, 0x38f4ff);
        this.host.spawnBreakable('souvenir_jar', 7, ridgeY, -214, 0xff44cc);
        this.host.spawnBreakable('souvenir_jar', -6, ridgeY, -228, 0xffd166);
        this.host.spawnBreakable('souvenir_jar', 6, ridgeY, -228, 0x38f4ff);
        for (let i = 0; i < 6; i++) {
            const ang = (i * Math.PI * 2) / 6;
            this.host.spawnToken(new THREE.Vector3(Math.cos(ang) * 5.2, ridgeY + 0.7, -222 + Math.sin(ang) * 5.2), new THREE.Vector3(), false);
        }
        // Scenic Crystal Ridge Mushrooms, Campfire & Palms outside the Cavern
        this.placeBounceMushroom(models.mushroom, -24, -165, 15.5);
        this.placeBounceMushroom(models.mushroom, 24, -165, 15.5);
        this.placeBounceMushroom(models.mushroom, -16, -186, 14.5);
        this.placeBounceMushroom(models.mushroom, 16, -186, 14.5);
        this.placeCampfire(models.campfire, -18, -176);
        for (const [px, pz, s] of [
            [-32, -158, 1.2], [32, -158, 1.2], [-42, -175, 1.25], [42, -175, 1.25],
        ]) {
            this.placePalm(models.palm, px, pz, s);
        }
        for (const [tx, tz] of [[0, -155], [0, -172], [0, -190], [-20, -174], [20, -174]]) {
            this.host.spawnToken(new THREE.Vector3(tx, getExpandedTerrainY(tx, tz) + 0.65, tz), new THREE.Vector3(), false);
        }
    }
    spawnOutfitPedestal(def, hatsGltf) {
        const g = new THREE.Group();
        g.position.copy(def.pos);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 0.36, 16), new THREE.MeshStandardMaterial({ color: 0xf4e3b8, roughness: 0.45 }));
        base.position.y = 0.18;
        base.receiveShadow = true;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.08, 8, 24), new THREE.MeshStandardMaterial({
            color: def.beamColor,
            emissive: def.beamColor,
            emissiveIntensity: 0.9,
            roughness: 0.25,
        }));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.38;
        const beamMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.90, 4.0, 16, 1, true), new THREE.MeshBasicMaterial({
            color: def.beamColor,
            transparent: true,
            opacity: 0.24,
            side: THREE.DoubleSide,
            depthWrite: false,
        }));
        beamMesh.position.y = 2.2;
        const meshNameMap = {
            beanie: 'hat_beanie',
            pirate_bandana: 'hat_pirate_bandana',
            pith_helmet: 'hat_pith',
            crystal_crown: 'hat_crystal_crown',
        };
        const hatTpl = hatsGltf.getObjectByName(meshNameMap[def.hatId] ?? '');
        const hatPreview = new THREE.Mesh(hatTpl ? bakeGeometry(hatTpl) : new THREE.OctahedronGeometry(0.35), hatTpl ? toyMaterial : new THREE.MeshStandardMaterial({ color: def.beamColor }));
        hatPreview.userData.dyn = true;
        beamMesh.userData.dyn = true;
        hatPreview.scale.setScalar(2.4);
        hatPreview.position.y = 1.05;
        g.add(base, ring, beamMesh, hatPreview);
        this.host.scene.add(g);
        this.pedestals.push({
            def,
            group: g,
            hatPreview,
            beamMesh,
            collected: false,
        });
    }
    /** Grass, flowers, shells and starfish: merged into the static chunks, so nearly free. */
    buildGreenery() {
        const blade = (geo, sway) => {
            const n = geo.attributes.position.count;
            geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
            const fx = new Uint8Array(n * 4);
            for (let i = 0; i < n; i++) fx.set([0, geo.attributes.position.getY(i) > 0.1 ? sway : 0, 190, 0], i * 4);
            geo.setAttribute('aFx', new THREE.BufferAttribute(fx, 4, true));
            return geo;
        };
        const tuftGeo = (() => {
            const pos = [];
            const nor = [];
            for (let i = 0; i < 5; i++) {
                const a = i * 1.26;
                const lean = 0.16 + (i % 2) * 0.08;
                const c = Math.cos(a);
                const s = Math.sin(a);
                pos.push(c * 0.04 - s * 0.05, 0, s * 0.04 + c * 0.05, c * 0.04 + s * 0.05, 0, s * 0.04 - c * 0.05, c * lean, 0.34 + (i % 3) * 0.1, s * lean);
                nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
            }
            const g = new THREE.BufferGeometry();
            g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
            g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
            return blade(g, 60);
        })();
        const headGeo = blade(new THREE.IcosahedronGeometry(0.11, 0).translate(0, 0.42, 0), 60);
        const greens = [0x3fae49, 0x57c65a, 0x6fd66a, 0x2f9a45].map((c) => new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide }));
        const dune = new THREE.MeshStandardMaterial({ color: 0xa8b75c });
        const petals = [0xff6fae, 0xffe14d, 0xffffff, 0xb07bff, 0xff7a50].map((c) => new THREE.MeshStandardMaterial({ color: c }));
        let seed = 7;
        const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
        const put = (geo, mat, x, z, s) => {
            const m = new THREE.Mesh(geo, mat);
            m.position.set(x, getExpandedTerrainY(x, z), z);
            m.rotation.y = rnd() * 6.28;
            m.scale.setScalar(s);
            this.host.scene.add(m);
        };
        const paved = (x, z) => (Math.abs(x) < 45.5 && z > -117.5 && z < -53) || (Math.abs(x) < 6.5 && z < -110) || (Math.abs(x) < 80 && Math.abs(z + 85) < 5) || (z > -56 && (Math.abs(x) < 8 || Math.abs(Math.abs(x) - 46) < 5.5)) || Math.hypot(x, z + 128) < 7;
        const patch = (count, x0, x1, z0, z1, ok) => {
            for (let i = 0; i < count; i++) {
                const x = x0 + rnd() * (x1 - x0);
                const z = z0 + rnd() * (z1 - z0);
                if (!ok(x, z)) continue;
                const n = 2 + ((rnd() * 3) | 0);
                for (let k = 0; k < n; k++) put(tuftGeo, greens[(rnd() * 4) | 0], x + (rnd() - 0.5) * 1.3, z + (rnd() - 0.5) * 1.3, 0.8 + rnd() * 0.9);
                if (rnd() < 0.45) for (let k = 0; k < 3; k++) put(headGeo, petals[i % 5], x + (rnd() - 0.5) * 1.6, z + (rnd() - 0.5) * 1.6, 0.8 + rnd() * 0.6);
            }
        };
        patch(950, -76, 76, -140, -33, (x, z) => !paved(x, z));
        patch(260, -60, 60, -198, -140, (x) => Math.abs(x) > 3);
        for (let i = 0; i < 420; i++) {
            const x = -84 - rnd() * 125;
            const z = -200 + rnd() * 200;
            const o = Math.hypot(x + 135, z + 135);
            if (Math.hypot(x + 122, z + 80) < 12 || o < 17) continue;
            put(tuftGeo, o < 29 ? greens[i % 4] : dune, x, z, 1 + rnd() * 0.9);
        }
        // Beachcombing
        const starShape = new THREE.Shape();
        for (let i = 0; i < 10; i++) {
            const r = i % 2 ? 0.11 : 0.27;
            starShape[i ? 'lineTo' : 'moveTo'](Math.cos(i * 0.628) * r, Math.sin(i * 0.628) * r);
        }
        const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.05, bevelEnabled: false }).rotateX(-Math.PI / 2);
        const shellGeo = new THREE.SphereGeometry(0.15, 8, 5, 0, 6.28, 0, 1.57).scale(1, 0.6, 0.8);
        const beachy = [0xff8a5c, 0xffd1dc, 0xfff4e0, 0xf7a8b8].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 }));
        for (let i = 0; i < 90; i++) put(i % 3 ? shellGeo : starGeo, i % 3 ? beachy[1 + (i % 3)] : beachy[0], -76 + rnd() * 152, 7.2 + rnd() * 4.4, 0.8 + rnd() * 0.7);
    }
    buildExpansionVisitorsAndCritters() {
        const routes = [
            [new THREE.Vector3(-18, 0.14, -64), new THREE.Vector3(18, 0.14, -64)],
            [new THREE.Vector3(-32, 0.14, -76), new THREE.Vector3(-32, 0.14, -98)],
            [new THREE.Vector3(32, 0.14, -98), new THREE.Vector3(32, 0.14, -76)],
            [new THREE.Vector3(-14, 0.14, -104), new THREE.Vector3(14, 0.14, -104)],
            [new THREE.Vector3(-4, 0.14, -56), new THREE.Vector3(-4, 0.14, -36)],
            [new THREE.Vector3(4, 0.14, -36), new THREE.Vector3(4, 0.14, -56)],
        ];
        routes.forEach((r, i) => this.host.spawnVisitorRoute(r, 20 + i));
    }
    placePalm(tpl, x, z, scale) {
        const y = getExpandedTerrainY(x, z);
        const palm = tpl.clone();
        palm.scale.setScalar(scale);
        palm.position.set(x, y, z);
        palm.rotation.y = (x * 0.7 + z * 0.3) % (Math.PI * 2);
        this.host.scene.add(palm);
        this.host.markThin(this.host.addStaticCylinder(x, y + 1.8, z, 1.8, 0.28 * scale));
    }
    triggerFoodTruckHonk(truck) {
        if (truck.cooldown > 0)
            return;
        truck.cooldown = 1.6;
        truck.bounceTimer = 0.65;
        this.host.mischief('truck', truck.pos.clone().setY(3));
        const topOrigin = truck.pos.clone().add(new THREE.Vector3(0, 2.3, 0));
        this.host.spawnBurst(topOrigin, 0xffd166, 12, 4.8);
        this.host.spawnBurst(topOrigin, truck.accentColor, 8, 4.0);
        for (let i = 0; i < 3; i++) {
            this.host.spawnToken(topOrigin.clone(), new THREE.Vector3((Math.random() - 0.5) * 4.2, 4.8 + Math.random() * 1.6, (Math.random() - 0.5) * 4.2), true);
        }
    }
    triggerFoghorn() {
        if (this.foghornCooldown > 0)
            return;
        this.foghornCooldown = 2.0;
        this.foghornAnim = 0.7;
        this.host.mischief('foghorn', this.foghornPos);
        this.host.spawnBurst(this.foghornPos.clone().add(new THREE.Vector3(0, 1.1, 0)), 0xffd166, 16, 5.5);
        for (let i = 0; i < 4; i++) {
            this.host.spawnToken(this.foghornPos.clone().add(new THREE.Vector3(0, 1.2, 0)), new THREE.Vector3((Math.random() - 0.5) * 3.6, 4.8 + Math.random() * 1.6, (Math.random() - 0.5) * 3.6), true);
        }
    }
    triggerStrikerBell() {
        if (this.strikerCooldown > 0)
            return;
        this.strikerCooldown = 1.8;
        this.strikerAnim = 0.9;
        this.host.mischief('bell', this.strikerPos.clone().setY(5));
        this.host.spawnBurst(this.strikerPos.clone().add(new THREE.Vector3(0, 4.8, -0.35)), 0xffd166, 18, 5.8);
        for (let i = 0; i < 4; i++) {
            this.host.spawnToken(this.strikerPos.clone().add(new THREE.Vector3(0, 1.6, 0.5)), new THREE.Vector3((Math.random() - 0.5) * 3.8, 5.2 + Math.random() * 1.5, 1.5 + Math.random() * 2.0), true);
        }
    }
    handleAreaImpulse(center, radius) {
        let hit = false;
        for (const truck of this.trucks) {
            if (Math.hypot(truck.pos.x - center.x, truck.pos.z - center.z) <= radius + 2.4 && Math.abs(truck.pos.y - center.y) < 2.6) {
                this.triggerFoodTruckHonk(truck);
                hit = true;
            }
        }
        if (center.distanceTo(this.foghornPos) <= radius + 1.4) {
            this.triggerFoghorn();
            hit = true;
        }
        if (center.distanceTo(this.strikerPos) <= radius + 1.5) {
            this.triggerStrikerBell();
            hit = true;
        }
        for (const p of this.pedestals) {
            if (!p.collected && p.def.pos.distanceTo(center) <= radius + 1.6) {
                this.collectPedestal(p);
                hit = true;
            }
        }
        return hit;
    }
    collectPedestal(p) {
        if (p.collected)
            return;
        p.collected = true;
        p.beamMesh.visible = false;
        p.hatPreview.visible = false;
        this.outfitsFoundCount += 1;
        this.host.spawnBurst(p.def.pos.clone().add(new THREE.Vector3(0, 1.1, 0)), p.def.beamColor, 20, 5.4);
        this.host.spawnBurst(p.def.pos.clone().add(new THREE.Vector3(0, 1.1, 0)), 0xffd166, 14, 4.8);
        for (let i = 0; i < 3; i++) {
            this.host.spawnToken(p.def.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), new THREE.Vector3((Math.random() - 0.5) * 3.2, 4.8 + Math.random(), (Math.random() - 0.5) * 3.2), true);
        }
        this.host.onUnlockHiddenOutfit(p.def.hatId, p.def.name, p.def.caveName, p.def.pos);
    }
    checkSplashFountain(playerPos) {
        if (this.fountainCooldown > 0)
            return null;
        const dist = Math.hypot(playerPos.x - this.fountainPos.x, playerPos.z - this.fountainPos.z);
        if (dist <= 4.3 && Math.abs(playerPos.y - this.fountainPos.y) <= 1.2) {
            this.fountainCooldown = 0.65;
            this.host.mischief('fountain', playerPos);
            this.host.spawnBurst(playerPos.clone().add(new THREE.Vector3(0, 0.4, 0)), 0xb8f4ff, 18, 5.8);
            return 17.5;
        }
        return null;
    }
    update(dt, playerPos) {
        if (this.fountainCooldown > 0)
            this.fountainCooldown = Math.max(0, this.fountainCooldown - dt);
        if (this.foghornCooldown > 0)
            this.foghornCooldown = Math.max(0, this.foghornCooldown - dt);
        if (this.strikerCooldown > 0)
            this.strikerCooldown = Math.max(0, this.strikerCooldown - dt);
        const now = performance.now() * 0.001;
        // Animate Splash Fountain plume
        if (this.fountainPlume) {
            const pulse = 1 + Math.sin(now * 6.5) * 0.14;
            this.fountainPlume.scale.set(1, pulse, 1);
            this.fountainPlume.rotation.y += dt * 2.5;
            const rPulse = 0.8 + ((now * 1.4) % 1) * 0.7;
            this.fountainRing.scale.setScalar(rPulse);
            this.fountainRing.material.opacity = Math.max(0, 1 - (rPulse - 0.8) / 0.7) * 0.65;
        }
        // Rotate Lighthouse beacon
        if (this.lighthouseBeamPivot) {
            this.lighthouseBeamPivot.rotation.y += dt * 1.05;
        }
        // Foghorn wobble
        if (this.foghornAnim > 0) {
            this.foghornAnim = Math.max(0, this.foghornAnim - dt);
            const s = 1 + Math.sin(this.foghornAnim * 28) * 0.14;
            this.foghornMesh.scale.setScalar(s);
        }
        else if (this.foghornMesh) {
            this.foghornMesh.scale.setScalar(1);
        }
        // Striker puck animation
        if (this.strikerAnim > 0) {
            this.strikerAnim = Math.max(0, this.strikerAnim - dt);
            const t = 1 - this.strikerAnim / 0.9;
            const arc = Math.sin(t * Math.PI);
            this.strikerPuck.position.y = 0.8 + arc * 3.85;
        }
        else if (this.strikerPuck) {
            this.strikerPuck.position.y = 0.8;
        }
        // Food trucks bounce & lights
        for (const tr of this.trucks) {
            if (tr.cooldown > 0)
                tr.cooldown = Math.max(0, tr.cooldown - dt);
            if (tr.bounceTimer > 0) {
                tr.bounceTimer = Math.max(0, tr.bounceTimer - dt);
                const t = 1 - tr.bounceTimer / 0.65;
                const b = Math.sin(t * Math.PI * 3.5) * 0.12 * (1 - t);
                if (tr.bodyGroup) {
                    tr.bodyGroup.position.y = tr.baseBodyY + Math.abs(b);
                    tr.bodyGroup.rotation.z = Math.sin(t * Math.PI * 2.5) * 0.05 * (1 - t);
                }
            }
            else if (tr.bodyGroup) {
                tr.bodyGroup.position.y = tr.baseBodyY;
                tr.bodyGroup.rotation.z = 0;
            }
        }
        // Animate & check Hidden Outfit Pedestals!
        for (const p of this.pedestals) {
            p.hatPreview.rotation.y += dt * 1.9;
            p.hatPreview.position.y = 1.05 + Math.sin(now * 2.8) * 0.12;
            if (!p.collected && p.def.pos.distanceTo(playerPos) < 1.85) {
                this.collectPedestal(p);
            }
        }
        // Smoothly boost warm cave explore light near the player when inside any cave/burrow
        const zone = getZoneLabel(playerPos.x, playerPos.y, playerPos.z);
        const inCave = zone === 'Secret Dune Burrow' ||
            zone === 'Cliffside Sea Cave' ||
            zone === "Smuggler's Tunnel" ||
            zone === 'Crystal Cavern';
        this.inCave = inCave;
        const targetInt = inCave ? 9 : 0;
        this.caveLight.intensity += (targetInt - this.caveLight.intensity) * (1 - Math.exp(-8 * dt));
        this.caveLight.position.set(playerPos.x, playerPos.y + 1.8, playerPos.z);
    }
}
