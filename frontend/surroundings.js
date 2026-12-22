import * as T from 'three';

export function addSurroundings(scene, block, bowl) {
  const surface = (color, roughness = .88) => new T.MeshStandardMaterial({ color, roughness });
  const asphalt = surface('#263545', .49);
  const pavement = surface('#68747b');
  const park = surface('#344c40');
  const mulch = surface('#36403a');
  const paint = surface('#b2b4a9');
  const pole = surface('#495c6b');
  const lamp = new T.MeshBasicMaterial({ color: '#ffe2a8' });
  const windowLight = new T.MeshBasicMaterial({ color: '#bfa681' });
  const windowCool = new T.MeshBasicMaterial({ color: '#6b8da5' });
  const glass = surface('#263a4a', .56);
  const roofs = surface('#415163');
  const walls = ['#496071', '#4b5261', '#59636d', '#394a59'].map((color) => surface(color));
  const cars = ['#85919b', '#3d4a5e', '#694656', '#b8b4a8'].map((color) => surface(color, .59));

  let seed = 142371;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  // Leave a clear pedestrian apron between the stadium and its perimeter roads.
  for (const x of [-119, 119]) {
    block(pavement, x, .02, 0, 14.5, .09, 640);
    block(asphalt, x, .072, 0, 11.4, .038, 638);
    for (let z = -315; z <= 315; z += 10) {
      if (Math.abs(Math.abs(z) - 91) < 8) continue;
      block(paint, x, .097, z, .14, .012, 4);
    }
  }
  for (const z of [-91, 91]) {
    block(pavement, 0, .03, z, 640, .087, 14);
    block(asphalt, 0, .083, z, 638, .047, 10.5);
    for (let x = -315; x <= 315; x += 10) {
      if (Math.abs(Math.abs(x) - 119) < 8) continue;
      block(paint, x, .116, z, 4, .012, .14);
    }
    for (const x of [-109, 109]) {
      for (let line = -3; line <= 3; line++) {
        block(paint, x + line * .72, .12, z, .35, .012, 6.8);
      }
    }
  }

  const wetMask = document.createElement('canvas');
  wetMask.width = wetMask.height = 64;
  const ink = wetMask.getContext('2d');
  const fade = ink.createRadialGradient(32, 32, 3, 32, 32, 32);
  fade.addColorStop(0, 'rgba(255,255,255,.88)');
  fade.addColorStop(.65, 'rgba(255,255,255,.65)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  ink.fillStyle = fade;
  ink.fillRect(0, 0, 64, 64);
  const wetPatch = new T.PlaneGeometry(1, 1);
  wetPatch.rotateX(-Math.PI / 2);
  const wetPatches = new T.InstancedMesh(wetPatch, new T.MeshBasicMaterial({
    map: new T.CanvasTexture(wetMask), color: '#7d98b2',
    transparent: true, opacity: .30, depthWrite: false,
  }), 64);
  const patch = new T.Object3D();
  for (let i = 0; i < wetPatches.count; i++) {
    const vertical = i < 32;
    const side = i % 2 === 0 ? -1 : 1;
    const along = (random() - .5) * 445;
    const across = (random() - .5) * 6.4;
    patch.position.set(vertical ? side * 119 + across : along, .121, vertical ? along : side * 91 + across);
    patch.scale.set(vertical ? .6 + random() * 1.4 : 2 + random() * 4, 1,
      vertical ? 2 + random() * 4 : .6 + random() * 1.4);
    patch.updateMatrix();
    wetPatches.setMatrixAt(i, patch.matrix);
  }
  scene.add(wetPatches);

  for (const side of [-1, 1]) {
    for (const z of [-51, 51]) {
      block(park, side * 103, .074, z, 13, .15, 37);
      block(mulch, side * 103, .154, z, 6, .016, 32);
    }
    for (const z of [-70, 70]) {
      block(asphalt, side * 54, .068, z, 30, .1, 10);
      for (let i = 0; i < 10; i++) {
        const x = side * 54 + (i - 4.5) * 2.65;
        block(paint, x - 1.32, .124, z, .075, .014, 5);
        if (random() < .23) continue;
        block(cars[i % cars.length], x, .65, z, 1.75, .73, 4.15);
        block(glass, x, 1.06, z - .14, 1.54, .39, 2.08);
        block(pole, x, .29, z, 1.82, .40, 2.65);
      }
    }
  }

  for (let i = 0; i < 44; i++) {
    const p = bowl((i + .5) / 44 * Math.PI * 2, 34, 0);
    // Skip access roads and the parking rows.
    if (Math.abs(p.z) > 63 && Math.abs(p.x) > 32 && Math.abs(p.x) < 75) continue;
    block(pole, p.x, 2.05, p.z, .11, 4.1, .11);
    block(pole, p.x, 4.08, p.z, .67, .15, .29);
    block(lamp, p.x, 3.98, p.z, .54, .065, .24);
    const pool = block(pavement, p.x, .176, p.z, .62, .18, .62);
    pool.rotation.y = i * .53;
  }

  const trunk = new T.InstancedMesh(new T.CylinderGeometry(.12, .21, 3.5, 6), surface('#3c3832'), 80);
  const leaves = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), surface('#ffffff'), 240);
  const treeTransform = new T.Object3D();
  const leafColors = ['#486758', '#587463', '#4f705c', '#777652', '#3c594b'].map((color) => new T.Color(color));
  for (let i = 0; i < 80; i++) {
    const x = (i % 2 === 0 ? -1 : 1) * (101 + random() * 10);
    const z = (i % 4 < 2 ? -1 : 1) * (34 + random() * 34);
    const size = .65 + random() * .58;
    treeTransform.position.set(x, 1.75 * size, z);
    treeTransform.scale.setScalar(size);
    treeTransform.updateMatrix();
    trunk.setMatrixAt(i, treeTransform.matrix);
    for (let crown = 0; crown < 3; crown++) {
      const n = i * 3 + crown;
      treeTransform.position.set(x + (crown - 1) * size, (3.85 + (crown === 1 ? .7 : 0)) * size, z);
      treeTransform.scale.set(1.5 * size, 1.66 * size, 1.43 * size);
      treeTransform.updateMatrix();
      leaves.setMatrixAt(n, treeTransform.matrix);
      leaves.setColorAt(n, leafColors[(i + crown) % leafColors.length]);
    }
  }
  scene.add(trunk, leaves);

  const plans = [];
  for (let row = -5; row <= 5; row++) {
    for (let col = -6; col <= 6; col++) {
      const x = col * 33 + 16;
      const z = row * 35 + 17;
      if ((Math.abs(x) < 132 && Math.abs(z) < 108) ||
          Math.abs(Math.abs(x) - 119) < 16 || Math.abs(Math.abs(z) - 91) < 16 || random() < .16) continue;
      const width = 9 + random() * 13;
      const depth = 10 + random() * 13;
      const floors = 2 + Math.floor(random() * (Math.abs(z) > 115 ? 10 : 5));
      plans.push({ x, z, width, depth, floors });
    }
  }

  plans.forEach(({ x, z, width, depth, floors }, index) => {
    const height = floors * 2.85;
    block(walls[index % walls.length], x, height / 2, z, width, height, depth);
    block(roofs, x, height + .12, z, width + .28, .24, depth + .28);
    if (index % 3 === 0) block(roofs, x, height + .86, z, width * .36, 1.48, depth * .37);
    for (let floor = 0; floor < floors; floor++) {
      const y = floor * 2.85 + 1.67;
      for (const side of [-1, 1]) {
        for (let bay = -1; bay <= 1; bay++) {
          const panel = random() < .45 ? glass : random() < .6 ? windowLight : windowCool;
          block(panel, x + bay * width * .29, y, z + side * (depth / 2 + .02), width * .15, 1.13, .04);
          if (index % 2 === 0) {
            block(panel, x + side * (width / 2 + .02), y, z + bay * depth * .27, .04, 1.13, depth * .16);
          }
        }
      }
    }
  });
}
