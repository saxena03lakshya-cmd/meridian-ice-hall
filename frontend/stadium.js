import * as T from 'three';
import { createCrowd } from './crowd.js';
import { addRink } from './rink.js';
import { arenaDisplays, seatReflections } from './arena-details.js';
import { addStandAisles, premiumSeat, seatBadgeMaterial, seatBadges, standAisleLighting, standSeat } from './stand-details.js';
import { seatView } from './seat-view.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const WEST = Math.PI / 2;
const EAST = Math.PI * 1.5;
const SECTION_HALF = .078;
const SUITE_HALF = .042;
const SECTOR_WIDTH = TAU / 24;
const ROW_DEPTH = 1.05;
const ROW_RISE = .52;

function rowProfile(row) {
  const tierGap = row >= 11 ? 2.1 : 0;
  return { depth: row * ROW_DEPTH + tierGap, height: 2.3 + row * ROW_RISE + tierGap };
}

export function createStadium(container, pins, event, { onSection, onRink, onSeat, onHover }) {
  const { sections, bowlRadii } = event;
  function bowl(angle, depth, y) {
    const power = (value) => Math.sign(value) * Math.abs(value) ** .68;
    return new T.Vector3(
      (bowlRadii.x + depth) * power(Math.cos(angle)),
      y,
      (bowlRadii.z + depth) * power(Math.sin(angle)),
    );
  }
  const renderer = new T.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65));
  renderer.setClearColor('#080d17');
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  // All shadow casters are static, so camera movement can reuse the map.
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  container.append(renderer.domElement);
  const scene = new T.Scene();
  scene.fog = new T.FogExp2('#0b111c', .0018);
  const camera = new T.PerspectiveCamera(43, 1, .5, 850);
  scene.add(new T.HemisphereLight('#afc7f3', '#465265', 1.00));
  const key = new T.DirectionalLight('#b9c6da', .38);
  key.position.set(-70, 105, -50);
  scene.add(key);

  const box = new T.BoxGeometry(1, 1, 1);
  const material = (color) => new T.MeshStandardMaterial({ color, roughness: .86 });
  const concrete = material('#7f7e77');
  const aisle = material('#b4ab98');
  const facade = material('#171e24');
  const deck = material('#384052');
  const ribbon = new T.MeshBasicMaterial({ color: '#e6bb76' });
  const rail = material('#b0bfb4');
  const tread = material('#495263');
  const ground = material('#111725');
  const grip = material('#212936');
  const exitLamp = new T.MeshBasicMaterial({ color: '#aaffd1' });
  const tunnelWall = material('#464b52');
  const tunnelDark = new T.MeshBasicMaterial({ color: '#0b131e' });
  const dummy = new T.Object3D();
  const stripGroups = new Map();
  const blocks = new Map();
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = grainCanvas.height = 128;
  const grainInk = grainCanvas.getContext('2d');
  const grainImage = grainInk.createImageData(128, 128);
  let grainSeed = 907;
  for (let i = 0; i < grainImage.data.length; i += 4) {
    grainSeed = (grainSeed * 16807) % 2147483647;
    const x = (i / 4) % 128;
    const y = Math.floor(i / 512);
    const value = 196 + (grainSeed / 2147483647 - .5) * 36 +
      Math.sin(x * .147) * Math.sin(y * .098) * 9;
    grainImage.data.set([value, value, value, 255], i);
  }
  grainInk.putImageData(grainImage, 0, 0);
  const grain = new T.CanvasTexture(grainCanvas);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  for (const mat of [concrete, aisle, deck]) {
    mat.map = grain;
    mat.bumpMap = grain;
    mat.bumpScale = .065;
  }

  function block(mat, x, y, z, w, h, d) {
    if (!blocks.has(mat)) blocks.set(mat, []);
    const transform = new T.Object3D();
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    blocks.get(mat).push(transform);
    return transform;
  }

  function stripGeometry(inner, outer, yIn, yOut, start = 0, end = TAU) {
    const segments = Math.max(4, Math.ceil((end - start) * 24));
    const points = [];
    const indices = [];
    const uv = [];
    for (let i = 0; i <= segments; i++) {
      const angle = start + (end - start) * i / segments;
      points.push(...bowl(angle, inner, yIn), ...bowl(angle, outer, yOut));
      uv.push(angle * 12, (inner + yIn) / 3, angle * 12, (outer + yOut) / 3);
      if (i < segments) {
        const n = i * 2;
        indices.push(n, n + 1, n + 2, n + 2, n + 1, n + 3);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  function strip(mat, ...shape) {
    const geometry = stripGeometry(...shape);
    mat.side = T.DoubleSide;
    if (!stripGroups.has(mat)) stripGroups.set(mat, []);
    stripGroups.get(mat).push(geometry);
  }

  function radialBlock(mat, angle, depth, y, width, height, thickness) {
    const p = bowl(angle, depth, y);
    const item = block(mat, p.x, p.y, p.z, width, height, thickness);
    item.rotation.y = Math.atan2(p.x * .68, p.z);
    return item;
  }

  block(ground, 0, -.5, 0, 900, .5, 900);
  strip(concrete, -8, 33, .04, .04);
  for (let i = 0; i < 4; i++) {
    strip(facade, 23.8, 23.8, i * 4, (i + 1) * 4);
    strip(ribbon, 24.02, 24.02, i * 4 + .7, i * 4 + .84);
  }
  strip(deck, 18.5, 25, 16.2, 16.2);
  strip(ribbon, 18.5, 18.5, 15.8, 15.98);

  const reflections = seatReflections(renderer);
  const rink = addRink(scene, reflections);

  const sectionByTier = new Map(sections.filter((s) => !s.premium).map((section) => [
    section.sector + (section.tier === 'Upper tier' ? 24 : 0), section,
  ]));
  const premiumSection = sections.find((s) => s.premium);
  const sectionModels = new Map(sections.map((section) => [section.id, { section, records: [] }]));
  const crowdSeats = [];
  for (let row = 0; row < 19; row++) {
    const { depth, height: y } = rowProfile(row);
    strip(row % 2 ? concrete : deck, depth - .6, depth + .45, y, y);
    strip(facade, depth + .45, depth + .45, y, y + ROW_RISE);
    for (let sector = 0; sector < 24; sector++) {
      const center = sector * SECTOR_WIDTH;
      const section = sectionByTier.get(sector + (row >= 11 ? 24 : 0));
      const half = sector === 6 ? SECTION_HALF : SECTOR_WIDTH * .465;
      strip(tread, depth - .48, depth + .34, y + .017, y + .017, center - half, center + half);
      strip(aisle, depth - .5, depth + .42, y + .035, y + .035, center + SECTOR_WIDTH * .473, center + SECTOR_WIDTH * .527);
      const tunnel = sector !== 6 && sector % 3 === 1 && row >= 8 && row <= 10;
      if (tunnel && row === 10) {
        radialBlock(tunnelDark, center, depth + .22, y + .23, 2.6, 2.1, .25);
        radialBlock(tunnelWall, center, depth + .19, y + 1.36, 2.85, .24, .68);
        for (const side of [-1, 1]) {
          radialBlock(tunnelWall, center + side * .015, depth + .07, y + .27, .24, 2.2, .68);
        }
        radialBlock(exitLamp, center, depth - .19, y + 1.23, .53, .14, .035);
      }
      const start = center - half;
      const end = center + half;
      const path = new T.CatmullRomCurve3(Array.from({ length: 11 }, (_, i) =>
        bowl(T.MathUtils.lerp(start, end, i / 10), depth, y)));
      for (const seat of section.seats) {
        if (seat.physicalRow !== row) continue;
        const location = (seat.number - .5) / section.seatsPerRow;
        const p = path.getPointAt(location);
        const tangent = path.getTangentAt(location);
        const inward = new T.Vector3(tangent.z, 0, -tangent.x).normalize();
        if (inward.dot(p) > 0) inward.negate();
        const cream = row >= 12 && row <= 16 && sector >= 16 && sector <= 20 &&
          (seat.number % 7 < 4 || row === 13);
        const tint = cream ? '#c7bdab' : ['#172b55', '#203767', '#2a4474'][(row + seat.number) % 3];
        const record = { p, inward, tint, seat };
        sectionModels.get(section.id).records.push(record);
        if (seat.status === 'unavailable') crowdSeats.push(record);
      }
    }
  }

  if (premiumSection) {
    const suiteRows = [
      { physicalRow: 0, depth: 11.68, y: 7.78 },
      { physicalRow: 1, depth: 12.52, y: 8.20 },
    ];
    for (const { physicalRow, depth, y } of suiteRows) {
      const start = EAST - .015;
      const end = EAST + .015;
      const path = new T.CatmullRomCurve3(Array.from({ length: 7 }, (_, i) =>
        bowl(T.MathUtils.lerp(start, end, i / 6), depth, y)));
      for (const seat of premiumSection.seats) {
        if (seat.physicalRow !== physicalRow) continue;
        const location = (seat.number - .5) / premiumSection.seatsPerRow;
        const p = path.getPointAt(location);
        const tangent = path.getTangentAt(location);
        const inward = new T.Vector3(tangent.z, 0, -tangent.x).normalize();
        if (inward.dot(p) > 0) inward.negate();
        const tint = seat.status === 'unavailable' ? '#583428' : '#734533';
        const record = { p, inward, tint, seat };
        sectionModels.get(premiumSection.id).records.push(record);
        if (seat.status === 'unavailable') crowdSeats.push(record);
      }
    }
  }

  const chair = standSeat(reflections);
  const execChair = premiumSeat(reflections);
  const badgeMaterial = seatBadgeMaterial();
  function chairs(records, spec) {
    const mat = spec.upholstery || spec.plastic;
    const shells = new T.InstancedMesh(spec.distantShell, mat, records.length);
    const mounts = new T.InstancedMesh(spec.distantFrame, spec.finish, records.length);
    const fasteners = new T.InstancedMesh(spec.fasteners, spec.zinc, records.length);
    records.forEach(({ p, inward, tint }, index) => {
      dummy.position.copy(p);
      dummy.rotation.set(0, Math.atan2(-inward.x, -inward.z), 0);
      dummy.updateMatrix();
      mounts.setMatrixAt(index, dummy.matrix);
      fasteners.setMatrixAt(index, dummy.matrix);
      shells.setMatrixAt(index, dummy.matrix);
      shells.setColorAt(index, new T.Color(tint));
    });
    shells.castShadow = true;
    shells.receiveShadow = mounts.receiveShadow = true;
    fasteners.visible = false;
    scene.add(shells, mounts, fasteners);
    return { shells, mounts, fasteners };
  }

  addStandAisles(scene, { bowl, rowProfile, sectorWidth: SECTOR_WIDTH, sectors: 24 });
  const lightAisles = standAisleLighting(scene, bowl, SECTOR_WIDTH);
  const pickMaterial = new T.MeshBasicMaterial({ side: T.DoubleSide });
  const sectionHits = [];
  for (const model of sectionModels.values()) {
    const { section, records } = model;
    const spec = section.premium ? execChair : chair;
    const { shells, mounts, fasteners } = chairs(records, spec);
    model.chairSpec = spec;
    model.chairs = shells;
    model.mounts = mounts;
    model.fasteners = fasteners;
    model.badges = seatBadges(records, badgeMaterial);
    model.badges.visible = false;
    scene.add(model.badges);
    model.bySeat = new Map(records.map((record) => [record.seat.id, record]));
    if (section.premium) {
      model.center = bowl(EAST, 12.1, 8.2);
      model.detailed = false;
      const suiteDeckHit = new T.Mesh(stripGeometry(11.15, 12.64, 7.75, 9.5, EAST - SUITE_HALF, EAST + SUITE_HALF), pickMaterial);
      suiteDeckHit.userData.section = section;
      const suiteFrontHit = new T.Mesh(stripGeometry(11.18, 11.18, 7.75, 9.45, EAST - SUITE_HALF, EAST + SUITE_HALF), pickMaterial);
      suiteFrontHit.userData.section = section;
      sectionHits.push(suiteDeckHit, suiteFrontHit);
      continue;
    }
    const angle = section.sector * SECTOR_WIDTH;
    const upper = section.tier === 'Upper tier';
    model.center = bowl(angle, upper ? 17 : 5, upper ? 12.9 : 5.2);
    model.detailed = false;
    const shape = upper ? [12.65, 26, 9.8, 19.8] : [-.65, 11.1, 2.45, 8.7];
    const hit = new T.Mesh(stripGeometry(...shape, angle - SECTOR_WIDTH / 2, angle + SECTOR_WIDTH / 2), pickMaterial);
    hit.userData.section = section;
    sectionHits.push(hit);
    if (upper) {
      const rim = new T.Mesh(stripGeometry(19.4, 29, 21.6, 18.3,
        angle - SECTOR_WIDTH / 2, angle + SECTOR_WIDTH / 2), pickMaterial);
      rim.userData.section = section;
      sectionHits.push(rim);
      const wall = new T.Mesh(stripGeometry(24, 24, .02, 17.7,
        angle - SECTOR_WIDTH / 2, angle + SECTOR_WIDTH / 2), pickMaterial);
      wall.userData.section = section;
      sectionHits.push(wall);
    }
  }
  const crowd = createCrowd(crowdSeats, []);
  scene.add(crowd.group);
  const marker = new T.Mesh(chair.shell, new T.MeshStandardMaterial({
    color: '#ff4960', emissive: '#ff183d', emissiveIntensity: 1.3, roughness: .44,
  }));
  marker.scale.setScalar(1.023);
  marker.visible = false;
  scene.add(marker);

  const roof = new T.MeshStandardMaterial({
    color: '#555a59', roughness: .69, map: grain, bumpMap: grain, bumpScale: .035,
  });
  const steel = material('#697d92');
  const bronze = material('#80705f');
  const glass = new T.MeshStandardMaterial({
    color: '#554536', roughness: .55, emissive: '#91623c', emissiveIntensity: .33,
  });
  const lamp = new T.MeshBasicMaterial({ color: '#fff6e7', toneMapped: false });
  const ad = new T.MeshBasicMaterial({ color: '#547da0' });
  const roofSeam = material('#65768a');
  const glows = [];
  strip(roof, 19.4, 29, 21.6, 18.3);
  strip(steel, 19.4, 19.4, 20.75, 21.6);
  strip(bronze, 28.9, 29, 17.9, 18.4);
  strip(glass, 23.9, 23.9, 4.2, 14.7);
  strip(ad, -.55, -.55, 1.1, 1.38);
  strip(concrete, 11.15, 13.05, 7.75, 7.75);
  strip(glass, 13.05, 13.05, 7.75, 9.35);
  const { ceiling, scoreboard } = arenaDisplays(scene, stripGeometry(12.61, 12.61, 9.46, 10.02), event);

  function beam(mat, from, to, width) {
    const center = from.clone().lerp(to, .5);
    const direction = to.clone().sub(from);
    const pole = block(mat, center.x, center.y, center.z, width, direction.length(), width);
    pole.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize());
  }

  const bayLight = new T.MeshStandardMaterial({
    color: '#c1a57d', emissive: '#d9974d', emissiveIntensity: .65, roughness: .72,
  });
  const concourseFrame = material('#474038');
  for (let bay = 0; bay < 104; bay++) {
    const angle = (bay + .5) / 104 * TAU;
    if (!premiumSection || bay < 77 || bay > 78) {
      radialBlock(bay % 9 === 0 ? concourseFrame : bayLight, angle, 12.88, 8.46, 2.28, 1.08, .12);
      radialBlock(steel, angle + .023, 12.72, 8.46, .16, 1.25, .26);
    }
    if (bay % 2 === 0) radialBlock(bayLight, angle, 24.15, 5.3, 2.34, 1.32, .14);
  }

  if (premiumSection) {
    const suiteCarpet = material('#2c2420');
    const suiteWood = new T.MeshStandardMaterial({ color: '#4c3224', roughness: .62, envMap: reflections, envMapIntensity: .4 });
    const suiteBrass = new T.MeshStandardMaterial({ color: '#cfa366', metalness: .68, roughness: .34, envMap: reflections, envMapIntensity: .65 });
    const suiteGlow = new T.MeshBasicMaterial({ color: '#ffcf8b', toneMapped: false });
    const suiteGlass = new T.MeshPhysicalMaterial({
      color: '#f0e5d1', transparent: true, opacity: .16, roughness: .18,
      metalness: .1, side: T.DoubleSide, depthWrite: false, envMap: reflections,
    });
    // Grounded suite carpet, Row 2 riser, and warm walnut backdrop
    strip(suiteCarpet, 11.15, 13.05, 7.77, 7.77, EAST - SUITE_HALF, EAST + SUITE_HALF);
    strip(suiteWood, 12.16, 13.05, 8.20, 8.20, EAST - SUITE_HALF, EAST + SUITE_HALF);
    strip(suiteWood, 12.16, 12.16, 7.77, 8.20, EAST - SUITE_HALF, EAST + SUITE_HALF);
    strip(suiteGlow, 12.15, 12.15, 8.15, 8.19, EAST - SUITE_HALF + .004, EAST + SUITE_HALF - .004);
    strip(suiteWood, 12.96, 12.96, 7.77, 9.35, EAST - SUITE_HALF, EAST + SUITE_HALF);
    strip(suiteGlow, 12.93, 12.93, 8.65, 8.85, EAST - SUITE_HALF + .008, EAST + SUITE_HALF - .008);
    // Low front balustrade with unobstructed clear glass guard and brass handrail
    strip(suiteWood, 11.15, 11.27, 7.75, 8.08, EAST - SUITE_HALF, EAST + SUITE_HALF);
    strip(suiteWood, 11.15, 11.15, 7.75, 8.08, EAST - SUITE_HALF, EAST + SUITE_HALF);
    strip(suiteBrass, 11.15, 11.27, 8.08, 8.08, EAST - SUITE_HALF, EAST + SUITE_HALF);
    strip(suiteGlass, 11.20, 11.20, 8.08, 8.41, EAST - SUITE_HALF, EAST + SUITE_HALF);
    strip(suiteBrass, 11.18, 11.22, 8.41, 8.44, EAST - SUITE_HALF, EAST + SUITE_HALF);
    strip(suiteBrass, 11.18, 11.18, 8.41, 8.44, EAST - SUITE_HALF, EAST + SUITE_HALF);
    // Suite end piers and rail end-stanchions (no center posts in front of seats)
    for (const side of [-1, 1]) {
      const edge = EAST + side * SUITE_HALF;
      radialBlock(suiteWood, edge, 12.10, 8.60, .24, 1.72, 1.92);
      radialBlock(suiteBrass, edge - side * .004, 11.20, 8.26, .06, .38, .06);
    }
    // Architectural suite fascia label inside the 3D bowl
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 96;
    const signInk = signCanvas.getContext('2d');
    signInk.fillStyle = '#1b1411';
    signInk.fillRect(0, 0, 512, 96);
    signInk.strokeStyle = '#d7a967';
    signInk.lineWidth = 4;
    signInk.strokeRect(4, 4, 504, 88);
    signInk.fillStyle = '#f5dfb8';
    signInk.font = 'bold 28px sans-serif';
    signInk.textAlign = 'center';
    signInk.textBaseline = 'middle';
    signInk.fillText('CENTRE ICE SUITE  ·  VIP1', 256, 48);
    const signTex = new T.CanvasTexture(signCanvas);
    signTex.colorSpace = T.SRGBColorSpace;
    const signMesh = new T.Mesh(
      new T.PlaneGeometry(3.8, .54),
      new T.MeshBasicMaterial({ map: signTex, toneMapped: false }),
    );
    const signPos = bowl(EAST, 12.55, 9.74);
    signMesh.position.copy(signPos);
    signMesh.lookAt(0, signPos.y, 0);
    scene.add(signMesh);
    // Subtle warm executive lounge lighting
    const suiteWarmLight = new T.PointLight('#ffbd73', 18, 13, 1.5);
    suiteWarmLight.position.copy(bowl(EAST, 12.1, 9.15));
    scene.add(suiteWarmLight);
  }

  const benchRail = material('#153456');
  for (const side of [-1, 1]) {
    for (const x of [-8.5, 8.5]) {
      const z = side * 16.75;
      block(grip, x, .22, z, 11.4, .40, 2.85);
      block(benchRail, x, 1.11, z + side * 1.31, 11.4, 1.30, .12);
      for (let seat = -5; seat <= 5; seat++) {
        block(benchRail, x + seat * .83, .79, z + side * .76, .72, .14, .54);
      }
    }
  }

  // The primary wash follows the inward tilt of the roof-rim lamp banks.
  for (const [index, angle] of [TAU * .125, TAU * .375, TAU * .625, TAU * .875].entries()) {
    const source = bowl(angle, 18.8, 20.1);
    const flood = new T.SpotLight('#fff1d9', 5800, 135, .83, .83, 2);
    flood.position.copy(source);
    flood.target.position.set(source.x * .19, .15, source.z * .14);
    if (index === 2) {
      flood.castShadow = true;
      const resolution = innerWidth < 620 ? 1024 : 2048;
      flood.shadow.mapSize.set(resolution, resolution);
      flood.shadow.camera.near = 4;
      flood.shadow.camera.far = 150;
      flood.shadow.normalBias = .047;
    }
    scene.add(flood, flood.target);
  }

  // Radial ribs meet the roof's inner rim and align with facade bays.
  strip(rail, -.7, -.7, 2.35, 2.55);
  for (let index = 0; index < 64; index++) {
    const angle = index / 64 * TAU;
    const p = bowl(angle, 23.2, 0);
    block(concrete, p.x, 8, p.z, .55, 16, .55);
    const outside = bowl(angle, 28.8, 17.8);
    const inside = bowl(angle, 19.4, 20.85);
    beam(steel, outside, inside, .22);
    beam(roofSeam, bowl(angle, 28.85, 18.43), bowl(angle, 19.48, 21.68), .095);
    const lower = bowl(angle, 23.8, 15.1);
    beam(steel, lower, inside, .22);
    beam(steel, lower.clone().lerp(inside, .38), outside.clone().lerp(inside, .61), .115);
    const light = bowl(angle, 19.15, 20.55);
    const bracket = radialBlock(grip, angle, 19.23, light.y, 2.22, .48, .32);
    bracket.lookAt(light.x * .2, 2, light.z * .2);
    for (let module = -2; module <= 2; module++) {
      const emitter = new T.Vector3(module * .39, 0, .19).applyQuaternion(bracket.quaternion).add(bracket.position);
      const lens = block(lamp, emitter.x, emitter.y, emitter.z, .29, .24, .17);
      lens.quaternion.copy(bracket.quaternion);
    }
    glows.push(light.x * .991, light.y - .055, light.z * .991);
    for (let fin = 0; fin < 3; fin++) {
      const a = angle + (fin - 1) * TAU / 192;
      const rib = bowl(a, 24.18, 9.4);
      const blade = block(fin === 0 ? bronze : steel, rib.x, rib.y, rib.z, .19, 15.6, .7);
      blade.rotation.y = Math.atan2(rib.x, rib.z) + .4;
    }
    const plaza = bowl(angle, 29, 0);
    block(ribbon, plaza.x, .13, plaza.z, .35, .13, .35);
  }
  const flare = document.createElement('canvas');
  flare.width = flare.height = 64;
  const flareInk = flare.getContext('2d');
  const fade = flareInk.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255,245,220,.68)');
  fade.addColorStop(.18, 'rgba(255,229,180,.32)');
  fade.addColorStop(.5, 'rgba(170,203,255,.11)');
  fade.addColorStop(1, 'rgba(170,203,255,0)');
  flareInk.fillStyle = fade;
  flareInk.fillRect(0, 0, 64, 64);
  const glowGeometry = new T.BufferGeometry();
  glowGeometry.setAttribute('position', new T.Float32BufferAttribute(glows, 3));
  scene.add(new T.Points(glowGeometry, new T.PointsMaterial({
    map: new T.CanvasTexture(flare), size: 8.1, transparent: true,
    depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
  })));
  for (const [mat, transforms] of blocks) {
    const mesh = new T.InstancedMesh(box, mat, transforms.length);
    transforms.forEach((transform, index) => {
      transform.updateMatrix();
      mesh.setMatrixAt(index, transform.matrix);
    });
    mesh.castShadow = mat === rail || mat === grip || mat === tunnelWall;
    mesh.receiveShadow = mat.isMeshStandardMaterial;
    scene.add(mesh);
  }
  for (const [mat, parts] of stripGroups) {
    const mesh = new T.Mesh(mergeGeometries(parts), mat);
    mesh.castShadow = mat === roof;
    mesh.receiveShadow = mat.isMeshStandardMaterial;
    scene.add(mesh);
    parts.forEach((part) => part.dispose());
  }

  const canvas = renderer.domElement;
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.zoomToCursor = true;
  controls.rotateSpeed = .55;
  const focus = controls.target;
  const pinPoint = bowl(WEST, 6.2, 8);
  const premiumPinPoint = bowl(EAST, 12.1, 9.65);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ray = new T.Raycaster();
  const pointer = new T.Vector2();
  let currentView = 'overview';
  let activeSection = sections[0];
  let lookYaw = 0;
  let frame = 0;
  let flight;
  let gesture;
  let crowdFrame = 0;
  let lastCrowdDraw = 0;

  function tickCrowd(now) {
    crowdFrame = requestAnimationFrame(tickCrowd);
    if (now - lastCrowdDraw < 50 || flight) return;
    lastCrowdDraw = now;
    crowd.time.value = now / 1000;
    render();
  }

  function syncCrowd() {
    cancelAnimationFrame(crowdFrame);
    if ((currentView === 'preview' || currentView === 'rink') && !reduced.matches && !document.hidden) {
      crowdFrame = requestAnimationFrame(tickCrowd);
    }
  }

  reduced.addEventListener('change', syncCrowd);
  document.addEventListener('visibilitychange', syncCrowd);

  function render() {
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    const closeRange = camera.aspect < .75 ? 19 : 24;
    for (const model of sectionModels.values()) {
      const distance = closeRange + (model.detailed ? 3 : 0);
      const active = currentView === 'section' && model.section.id === activeSection.id;
      const close = active || (groundView() && camera.position.distanceToSquared(model.center) < distance ** 2);
      if (close === model.detailed) continue;
      model.detailed = close;
      model.chairs.geometry = close ? model.chairSpec.shell : model.chairSpec.distantShell;
      model.mounts.geometry = close ? model.chairSpec.frame : model.chairSpec.distantFrame;
      model.fasteners.visible = model.badges.visible = close;
    }
    ceiling.visible = groundView() && camera.position.y < 21.8;
    scoreboard.visible = currentView !== 'section';
    renderer.render(scene, camera);
    for (const [el, point] of [[pins.sectionPin, pinPoint], [pins.premiumPin, premiumPinPoint]]) {
      if (!el) continue;
      const projected = point.clone().project(camera);
      el.hidden = currentView !== 'overview' || projected.z >= 1 ||
        Math.abs(projected.x) > .88 || Math.abs(projected.y) > .76;
      if (!el.hidden) {
        el.style.left = (projected.x + 1) * 50 + '%';
        el.style.top = (1 - projected.y) * 50 + '%';
      }
    }
  }

  function destination(view, seat) {
    const narrow = Math.min(camera.aspect, 1);
    if (view === 'overview') {
      const scale = 1 + (1 - narrow) * 1.15;
      return [new T.Vector3(61, 89, 80).multiplyScalar(scale), new T.Vector3(0, 4, 0)];
    }
    if (view === 'rink') return [new T.Vector3(0, 1.7, 0), new T.Vector3(28, 5.2, 0)];
    const angle = activeSection.sector * SECTOR_WIDTH;
    if (view === 'section') {
      if (activeSection.premium) {
        const target = bowl(EAST, 12.15, 8.35);
        const inside = new T.Vector3(target.x, 0, target.z).normalize();
        const eye = target.clone().addScaledVector(inside, -13 - (1 - narrow) * 18);
        eye.y = target.y + 5.4;
        return [eye, target];
      }
      const upper = activeSection.tier === 'Upper tier';
      const target = bowl(angle, upper ? 17 : 5, upper ? 12.9 : 5.2);
      const inside = new T.Vector3(target.x, 0, target.z).normalize();
      const eye = target.clone().addScaledVector(inside, -29 - (1 - narrow) * 15);
      eye.y += upper ? 17 : 19;
      return [eye, target];
    }
    const { eye, focus: sightline } = seatView(sectionModels.get(activeSection.id).bySeat.get(seat.id));
    return [eye, sightline];
  }

  function groundView() {
    return currentView === 'preview' || currentView === 'rink';
  }

  function animate(now) {
    const t = Math.min((now - flight.start) / 900, 1);
    const eased = t * t * (3 - 2 * t);
    camera.position.lerpVectors(flight.from, flight.to, eased);
    camera.position.y += Math.sin(Math.PI * eased) * flight.lift;
    focus.lerpVectors(flight.focusFrom, flight.focusTo, eased);
    render();
    if (t < 1) {
      frame = requestAnimationFrame(animate);
    } else {
      frame = 0;
      flight = null;
      controls.enabled = !groundView();
    }
  }

  function configure() {
    const overview = currentView === 'overview';
    controls.minDistance = overview ? 72 : 12;
    controls.maxDistance = overview ? 550 : 90;
    controls.minPolarAngle = .15;
    controls.maxPolarAngle = overview ? 1.07 : 1.2;
    controls.minAzimuthAngle = -Infinity;
    controls.maxAzimuthAngle = Infinity;
    controls.maxTargetRadius = overview ? 24 : 11;
    controls.cursor.copy(overview ? new T.Vector3(0, 4, 0) : destination('section')[1]);
    // Keep the seat camera fixed while allowing a wider lens in portrait.
    const portrait = camera.aspect < .75;
    camera.fov = groundView() ? (portrait ? 76 : 55) : (overview && portrait ? 61 : 43);
    camera.updateProjectionMatrix();
  }

  function recolor(section, active, selected) {
    const model = sectionModels.get(section.id);
    const activeColor = section.premium ? '#f2e5ce' : '#dce5e9';
    model.records.forEach(({ seat, tint }, index) => {
      const color = seat.id === selected?.id ? '#a52f46' : active && seat.status === 'available' ? activeColor : tint;
      model.chairs.setColorAt(index, new T.Color(color));
    });
    model.chairs.instanceColor.needsUpdate = true;
  }

  function show(view, section = activeSection, seat, immediate = false) {
    marker.visible = false;
    const previous = currentView;
    if (previous === 'section' || previous === 'preview') recolor(activeSection, false);
    activeSection = section;
    currentView = view;
    lightAisles(view === 'section' || view === 'preview' ? (section.premium ? null : section) : null);
    if (view === 'section') recolor(activeSection, true);
    if (view === 'preview') recolor(activeSection, false, seat);
    crowd.group.visible = groundView();
    crowd.time.value = 0;
    syncCrowd();
    configure();
    const [to, focusTo] = destination(view, seat);
    lookYaw = Math.atan2(focusTo.x - to.x, focusTo.z - to.z);
    cancelAnimationFrame(frame);
    frame = 0;
    flight = null;
    if (immediate || reduced.matches) {
      controls.enabled = !groundView();
      camera.position.copy(to);
      focus.copy(focusTo);
      render();
    } else {
      controls.enabled = false;
      flight = {
        start: performance.now(), from: camera.position.clone(), to,
        focusFrom: focus.clone(), focusTo,
        lift: previous === 'preview' || view === 'preview' ? 8 : 17,
      };
      frame = requestAnimationFrame(animate);
    }
  }

  controls.addEventListener('change', () => {
    if (!flight && !groundView()) render();
  });

  function pick(input) {
    const bounds = canvas.getBoundingClientRect();
    pointer.set(
      (input.clientX - bounds.left) / bounds.width * 2 - 1,
      1 - (input.clientY - bounds.top) / bounds.height * 2,
    );
    ray.setFromCamera(pointer, camera);
    if (groundView()) return null;
    if (currentView === 'section') {
      const model = sectionModels.get(activeSection.id);
      const [hit] = ray.intersectObject(model.chairs);
      if (hit) return { kind: 'seat', seat: model.records[hit.instanceId].seat };
    }
    const [hit] = ray.intersectObjects([...sectionHits, rink]);
    if (!hit) return null;
    return hit.object === rink
      ? { kind: 'rink' }
      : { kind: 'section', section: hit.object.userData.section };

  }

  canvas.addEventListener('pointerdown', (input) => {
    if (!input.isPrimary) {
      if (gesture) gesture.moved = true;
      return;
    }
    if (input.button !== 0 || flight) return;
    gesture = { x: input.clientX, y: input.clientY, id: input.pointerId, moved: false };
    if (groundView()) canvas.setPointerCapture(input.pointerId);
    canvas.style.cursor = 'grabbing';
    onHover(null);
  });
  canvas.addEventListener('pointermove', (input) => {
    if (flight) return;
    if (gesture?.id === input.pointerId) {
      const dx = input.clientX - gesture.x;
      const dy = input.clientY - gesture.y;
      if (Math.hypot(dx, dy) > 5) gesture.moved = true;
      if (groundView() && gesture.moved) {
        const look = new T.Spherical().setFromVector3(focus.clone().sub(camera.position));
        const relative = T.MathUtils.euclideanModulo(look.theta - lookYaw + Math.PI, TAU) - Math.PI;
        look.theta = lookYaw + T.MathUtils.clamp(relative - dx * .004, -1.35, 1.35);
        look.phi = T.MathUtils.clamp(look.phi - dy * .004, .92, 2.35);
        focus.copy(camera.position).add(new T.Vector3().setFromSpherical(look));
        gesture.x = input.clientX;
        gesture.y = input.clientY;
        render();
      }
      return;
    }
    if (input.pointerType === 'touch') return;
    const hit = pick(input);
    canvas.style.cursor = hit ? 'pointer' : 'grab';
    onHover(hit, input.clientX, input.clientY);
  });
  canvas.addEventListener('pointerup', (input) => {
    if (gesture?.id !== input.pointerId) return;
    const clicked = !gesture.moved && Math.hypot(input.clientX - gesture.x, input.clientY - gesture.y) <= 5;
    gesture = null;
    canvas.style.cursor = 'grab';
    if (!clicked || flight) return;
    const hit = pick(input);
    if (hit?.kind === 'seat') onSeat(hit.seat);
    else if (hit?.kind === 'rink') onRink();
    else if (hit?.kind === 'section' && (currentView === 'overview' || hit.section !== activeSection)) onSection(hit.section);
  });
  canvas.addEventListener('pointercancel', () => {
    gesture = null;
    canvas.style.cursor = 'grab';
  });
  canvas.addEventListener('pointerleave', () => onHover(null));
  canvas.addEventListener('wheel', () => onHover(null), { passive: true });

  function measure() {
    if (!container.clientWidth || !container.clientHeight) return;
    renderer.setSize(container.clientWidth, container.clientHeight, false);
    camera.aspect = container.clientWidth / container.clientHeight;
    configure();
    render();
  }
  measure();
  show('overview', activeSection, undefined, true);
  new ResizeObserver(measure).observe(container);

  function markSeat(seat) {
    const record = sectionModels.get(activeSection.id).bySeat.get(seat.id);
    if (!record || currentView !== 'section') return;
    marker.geometry = activeSection.premium ? execChair.shell : chair.shell;
    marker.position.copy(record.p);
    marker.rotation.y = Math.atan2(-record.inward.x, -record.inward.z);
    marker.visible = true;
    render();
  }

  return { show, markSeat };
}
