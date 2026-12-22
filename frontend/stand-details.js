import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function moldedPanel(profile, thickness, columns) {
  const stride = columns + 1;
  const layer = profile.length * stride;
  const positions = [];
  const faces = [];
  for (let side = 0; side < 2; side++) {
    for (const [width, y, z, lip] of profile) {
      for (let column = 0; column <= columns; column++) {
        const u = column * 2 / columns - 1;
        const bevel = Math.abs(u) ** 6 * lip;
        positions.push(
          u * width * .5,
          y + bevel - thickness.y * side,
          z - bevel * .67 + thickness.z * side,
        );
      }
    }
  }

  function quad(a, b, c, d) {
    faces.push(a, b, c, a, c, d);
  }
  for (let row = 0; row < profile.length - 1; row++) {
    for (let col = 0; col < columns; col++) {
      const a = row * stride + col;
      quad(a, a + stride, a + stride + 1, a + 1);
      quad(layer + a, layer + a + 1, layer + a + stride + 1, layer + a + stride);
    }
    const left = row * stride;
    const right = left + columns;
    quad(left, layer + left, layer + left + stride, left + stride);
    quad(right, right + stride, layer + right + stride, layer + right);
  }
  const end = layer - stride;
  for (let col = 0; col < columns; col++) {
    quad(col, col + 1, layer + col + 1, layer + col);
    quad(end + col, layer + end + col, layer + end + col + 1, end + col + 1);
  }
  const mesh = new T.BufferGeometry();
  mesh.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  mesh.setIndex(faces);
  mesh.computeVertexNormals();
  return mesh;
}

function mergeParts(parts) {
  const mesh = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return mesh;
}

export function standSeat(reflections) {
  const pan = [
    [.410, .375, -.302, .003], [.476, .398, -.277, .012],
    [.497, .406, -.187, .022], [.490, .404, -.048, .030],
    [.468, .421, .106, .026], [.417, .442, .161, .013],
  ];
  const back = [
    [.398, .464, .193, .011], [.449, .501, .210, .024],
    [.466, .594, .223, .039], [.486, .703, .231, .046],
    [.477, .815, .255, .035], [.449, .882, .269, .021],
    [.392, .899, .273, .012],
  ];
  const shell = (columns) => mergeParts([
    moldedPanel(pan, { y: .036, z: .004 }, columns),
    moldedPanel(back, { y: .004, z: .041 }, columns),
  ]);
  const frameParts = [];
  const distantParts = [];
  const fastenerParts = [];
  for (const side of [-1, 1]) {
    const x = side * .216;
    frameParts.push(
      new RoundedBoxGeometry(.055, .027, .35, 1, .009).translate(x, .015, .12),
      new RoundedBoxGeometry(.039, .60, .062, 1, .009).translate(x, .322, .192),
      new RoundedBoxGeometry(.058, .047, .323, 1, .012).rotateX(-.035).translate(x, .628, .039),
      new RoundedBoxGeometry(.055, .080, .27, 1, .013).translate(x, .364, .086),
    );
    distantParts.push(
      new T.BoxGeometry(.039, .60, .062).translate(x, .322, .192),
      new T.BoxGeometry(.058, .047, .323).translate(x, .628, .039),
    );
    fastenerParts.push(
      new T.CylinderGeometry(.013, .013, .012, 8).translate(x, .034, .001),
      new T.CylinderGeometry(.013, .013, .012, 8).translate(x, .034, .245),
      new T.CylinderGeometry(.025, .025, .012, 12).rotateZ(Math.PI / 2).translate(x * 1.13, .386, .119),
    );
  }
  return {
    shell: shell(8),
    distantShell: shell(2),
    frame: mergeParts(frameParts),
    distantFrame: mergeParts(distantParts),
    fasteners: mergeParts(fastenerParts),
    plastic: new T.MeshPhysicalMaterial({
      color: '#ffffff', roughness: .44, clearcoat: .23, clearcoatRoughness: .45,
      envMap: reflections, envMapIntensity: .64,
    }),
    finish: new T.MeshStandardMaterial({
      color: '#323b49', metalness: .4, roughness: .62, envMap: reflections, envMapIntensity: .42,
    }),
    zinc: new T.MeshStandardMaterial({
      color: '#8a9196', metalness: .64, roughness: .41, envMap: reflections, envMapIntensity: .51,
    }),
  };
}

export function premiumSeat(reflections) {
  const cushionParts = [
    new RoundedBoxGeometry(.54, .11, .50, 2, .035).translate(0, .41, -.04),
    new RoundedBoxGeometry(.52, .48, .12, 2, .035).rotateX(-.12).translate(0, .68, .21),
    new RoundedBoxGeometry(.40, .16, .11, 2, .035).rotateX(-.06).translate(0, .95, .235),
  ];
  const distantCushionParts = [
    new T.BoxGeometry(.54, .11, .50).translate(0, .41, -.04),
    new T.BoxGeometry(.52, .58, .12).translate(0, .72, .21),
  ];
  const frameParts = [
    new T.CylinderGeometry(.045, .062, .34, 12).toNonIndexed().translate(0, .19, .02),
    new RoundedBoxGeometry(.34, .03, .34, 1, .008).translate(0, .016, .02),
    new RoundedBoxGeometry(.38, .035, .36, 1, .008).translate(0, .355, -.01),
  ];
  const distantFrameParts = [
    new T.BoxGeometry(.10, .36, .10).translate(0, .18, .02),
    new T.BoxGeometry(.34, .03, .34).translate(0, .016, .02),
  ];
  const fastenerParts = [];
  for (const side of [-1, 1]) {
    const x = side * .275;
    cushionParts.push(
      new RoundedBoxGeometry(.095, .25, .11, 2, .025).rotateX(-.12).translate(side * .23, .67, .17),
      new RoundedBoxGeometry(.078, .052, .37, 2, .018).translate(x, .635, .01),
    );
    frameParts.push(
      new RoundedBoxGeometry(.042, .24, .058, 1, .008).translate(x, .49, .15),
      new RoundedBoxGeometry(.056, .03, .34, 1, .008).translate(x, .605, .01),
    );
    distantFrameParts.push(
      new T.BoxGeometry(.055, .25, .055).translate(x, .49, .15),
      new T.BoxGeometry(.075, .055, .36).translate(x, .625, .01),
    );
    fastenerParts.push(
      new T.CylinderGeometry(.014, .014, .014, 8).translate(side * .11, .036, -.10),
      new T.CylinderGeometry(.014, .014, .014, 8).translate(side * .11, .036, .14),
    );
  }
  return {
    shell: mergeParts(cushionParts),
    distantShell: mergeParts(distantCushionParts),
    frame: mergeParts(frameParts),
    distantFrame: mergeParts(distantFrameParts),
    fasteners: mergeParts(fastenerParts),
    upholstery: new T.MeshPhysicalMaterial({
      color: '#ffffff', roughness: .54, sheen: .45, sheenRoughness: .55, sheenColor: '#f3d8b8',
      envMap: reflections, envMapIntensity: .54,
    }),
    finish: new T.MeshStandardMaterial({
      color: '#6b5741', metalness: .58, roughness: .42, envMap: reflections, envMapIntensity: .55,
    }),
    zinc: new T.MeshStandardMaterial({
      color: '#c2a67a', metalness: .66, roughness: .36, envMap: reflections, envMapIntensity: .58,
    }),
  };
}

export function addStandAisles(scene, { bowl, rowProfile, sectorWidth, sectors }) {
  const group = new T.Group();
  group.name = 'Stand aisles and handrails';
  scene.add(group);
  const ceramic = new T.MeshStandardMaterial({ color: '#a19a88', roughness: .91 });
  const footing = new T.MeshStandardMaterial({ color: '#3c4350', roughness: .88 });
  const blue = new T.MeshStandardMaterial({ color: '#152544', roughness: .68 });
  const nosing = new T.MeshStandardMaterial({ color: '#b9aa84', roughness: .63 });
  const light = new T.MeshBasicMaterial({ color: '#ffd5a1', toneMapped: false });
  const tube = new T.CylinderGeometry(.022, .022, 1, 10);
  const upright = new T.Vector3(0, 1, 0);
  const geometries = new Map();
  function batch(mat, shape, transform) {
    if (!geometries.has(mat)) geometries.set(mat, []);
    geometries.get(mat).push(shape.clone().applyMatrix4(transform));
  }
  const box = new T.BoxGeometry(1, 1, 1);
  const placement = new T.Object3D();
  function place(mat, point, size, yaw) {
    placement.position.copy(point);
    placement.scale.set(...size);
    placement.rotation.set(0, yaw, 0);
    placement.updateMatrix();
    batch(mat, box, placement.matrix);
  }
  function rail(from, to) {
    const axis = to.clone().sub(from);
    placement.position.copy(from).lerp(to, .5);
    placement.scale.set(1, axis.length(), 1);
    placement.quaternion.setFromUnitVectors(upright, axis.normalize());
    placement.updateMatrix();
    batch(footing, tube, placement.matrix);
  }

  for (let sector = 0; sector < sectors; sector++) {
    const edge = (sector + .5) * sectorWidth;
    const yaw = Math.atan2(Math.cos(edge) * .68, Math.sin(edge));
    for (const upper of [false, true]) {
      let previous;
      const start = upper ? 11 : 0;
      const end = upper ? 18 : 10;
      for (let row = start; row <= end; row++) {
        const { depth, height } = rowProfile(row);
        for (const step of [-1, 1]) {
          const rise = step === 1 && row < end ? .25 : 0;
          const treadY = height + .075 + rise;
          place(ceramic, bowl(edge, depth + step * .253, treadY), [.72, .15, .48], yaw);
          place(nosing, bowl(edge, depth + step * .253 - .213, treadY + .082), [.74, .014, .043], yaw);
        }
        const base = bowl(edge, depth + .08, height + .17);
        const handrail = base.clone().add(new T.Vector3(0, .90, 0));
        if (previous) rail(previous, handrail);
        if (row === start || row === end || row % 2 === 0) {
          rail(base, handrail);
          place(footing, base, [.11, .058, .11], yaw);
        }
        previous = handrail;
        if (row % 3 === 1) {
          place(blue, bowl(edge, depth + .018, height + .23), [.33, .085, .07], yaw);
          place(light, bowl(edge, depth - .020, height + .23), [.24, .042, .018], yaw);
        }
      }
      const depth = upper ? 19.55 : 12.82;
      const height = upper ? 20.77 : 8.24;
      place(blue, bowl(edge, depth, height), [.35, .16, .32], yaw);
      place(light, bowl(edge, depth - .1, height - .09), [.23, .035, .16], yaw);
    }
  }

  for (const [mat, parts] of geometries) {
    const mesh = new T.Mesh(mergeParts(parts), mat);
    mesh.receiveShadow = true;
    mesh.castShadow = mat === footing;
    group.add(mesh);
  }
  box.dispose();
  tube.dispose();
}

export function standAisleLighting(scene, bowl, sectorWidth) {
  const spots = [-1, 1].map((side) => {
    const lamp = new T.SpotLight('#ffd3a0', 0, 16, .77, .74, 2);
    scene.add(lamp, lamp.target);
    return { side, lamp };
  });
  return (section) => {
    for (const { side, lamp } of spots) {
      lamp.intensity = section ? 58 : 0;
      if (!section) continue;
      const edge = (section.sector + side * .5) * sectorWidth;
      const upper = section.tier === 'Upper tier';
      lamp.position.copy(bowl(edge, upper ? 19.38 : 12.68, upper ? 20.62 : 8.17));
      lamp.target.position.copy(bowl(edge, upper ? 17.1 : 5.3, upper ? 12.6 : 4.9));
    }
  };
}

export function seatBadgeMaterial() {
  const atlas = document.createElement('canvas');
  atlas.width = 1024;
  atlas.height = 128;
  const ink = atlas.getContext('2d');
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  ink.font = 'bold 29px sans-serif';
  for (let i = 0; i < 32; i++) {
    const x = (i % 16) * 64;
    const y = Math.floor(i / 16) * 64;
    ink.fillStyle = '#cfc4ac';
    ink.fillRect(x + 2, y + 2, 60, 60);
    ink.fillStyle = '#233047';
    ink.fillText(String(i + 1), x + 32, y + 32);
  }
  const texture = new T.CanvasTexture(atlas);
  texture.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({ map: texture, roughness: .65 });
}

export function seatBadges(records, material) {
  const plate = new T.PlaneGeometry(.086, .057);
  const placement = new T.Object3D();
  const plates = records.map(({ p, inward, seat }) => {
    const geometry = plate.clone();
    const index = seat.number - 1;
    const uv = geometry.attributes.uv;
    const x = index % 16;
    const y = Math.floor(index / 16);
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (x + .04 + uv.getX(i) * .92) / 16, 1 - (y + .96 - uv.getY(i) * .92) / 2);
    }
    placement.scale.setScalar(1);
    placement.rotation.set(0, Math.atan2(-inward.x, -inward.z), 0);
    placement.position.copy(p).addScaledVector(inward, -.302);
    placement.position.y += .824;
    placement.updateMatrix();
    return geometry.applyMatrix4(placement.matrix);
  });
  plate.dispose();
  const badges = new T.Mesh(mergeParts(plates), material);
  badges.receiveShadow = true;
  return badges;
}
