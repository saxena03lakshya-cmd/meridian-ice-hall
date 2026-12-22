import * as T from 'three';

export const ICE_LENGTH = 61;
export const ICE_WIDTH = 30;
export const ICE_Y = .12;
const CORNER = 8;
const HALF_LENGTH = ICE_LENGTH / 2;
const HALF_WIDTH = ICE_WIDTH / 2;

function surfaceShape() {
  const x = HALF_LENGTH - CORNER;
  const y = HALF_WIDTH - CORNER;
  const shape = new T.Shape();
  shape.absarc(x, y, CORNER, 0, Math.PI / 2);
  shape.absarc(-x, y, CORNER, Math.PI / 2, Math.PI);
  shape.absarc(-x, -y, CORNER, Math.PI, Math.PI * 1.5);
  shape.absarc(x, -y, CORNER, Math.PI * 1.5, Math.PI * 2);
  shape.closePath();
  return shape;
}

function iceMap() {
  const canvas = document.createElement('canvas');
  canvas.width = 1536;
  canvas.height = 768;
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  ctx.fillStyle = '#e4e9ed';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(width / ICE_LENGTH, height / ICE_WIDTH);
  ctx.globalAlpha = .78;

  const line = (x, color, thick) => {
    ctx.fillStyle = color;
    ctx.fillRect(x - thick / 2, -HALF_WIDTH, thick, ICE_WIDTH);
  };
  const circle = (x, y, radius, color, width = .065) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
  };
  line(0, '#951c37', .30);
  for (const side of [-1, 1]) {
    line(side * 7.62, '#24528b', .30);
    line(side * 26.4, '#a72543', .071);
    ctx.fillStyle = '#90b3d2';
    ctx.fillRect(side > 0 ? 24.57 : -26.4, -1.22, 1.83, 2.44);
    for (const y of [-6.7, 6.7]) {
      circle(side * 20.4, y, 4.5, '#a52e4b');
      circle(side * 20.4, y, .23, '#a52e4b', .20);
      circle(side * 5.6, y, .20, '#a52e4b', .16);
    }
  }
  circle(0, 0, 4.5, '#234e84');
  ctx.fillStyle = '#112c4d';
  ctx.beginPath();
  ctx.moveTo(0, -3.15);
  ctx.lineTo(2.5, 0);
  ctx.lineTo(0, 3.15);
  ctx.lineTo(-2.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ebedf1';
  ctx.beginPath();
  ctx.moveTo(0, -2.2);
  ctx.lineTo(1.2, .65);
  ctx.lineTo(0, .18);
  ctx.lineTo(-1.2, .65);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  let seed = 8791;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let i = 0; i < 5100; i++) {
    const x = random() * width;
    const y = random() * height;
    const dx = (random() - .5) * 67;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(82,108,127,.045)' : 'rgba(255,255,255,.18)';
    ctx.lineWidth = .45 + random();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + dx * .5, y - random() * 16, x + dx, y + (random() - .5) * 15);
    ctx.stroke();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function perimeter(points, bottom, top, inset = 0) {
  const positions = [];
  const uv = [];
  const indices = [];
  for (let i = 0; i <= points.length; i++) {
    const point = points[i % points.length];
    const x = point.x * (1 - inset / HALF_LENGTH);
    const z = -point.y * (1 - inset / HALF_WIDTH);
    positions.push(x, bottom, z, x, top, z);
    const u = -i * 16 / points.length;
    uv.push(u, 0, u, 1);
    if (i < points.length) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function addRink(scene, reflections) {
  const shape = surfaceShape();
  const geometry = new T.ShapeGeometry(shape, 18);
  const uv = geometry.attributes.uv;
  const positions = geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, positions.getX(i) / ICE_LENGTH + .5, positions.getY(i) / ICE_WIDTH + .5);
  }
  const ice = new T.Mesh(geometry, new T.MeshPhysicalMaterial({
    color: '#ffffff', map: iceMap(), roughness: .35, clearcoat: .48,
    clearcoatRoughness: .36, envMap: reflections, envMapIntensity: .64,
  }));
  ice.rotation.x = -Math.PI / 2;
  ice.position.y = ICE_Y;
  ice.receiveShadow = true;
  scene.add(ice);

  const points = shape.getSpacedPoints(144).slice(0, -1);
  const white = new T.MeshStandardMaterial({ color: '#e8e9e5', roughness: .58, side: T.DoubleSide });
  const kick = new T.MeshStandardMaterial({ color: '#c9a338', roughness: .65, side: T.DoubleSide });
  const cap = new T.MeshStandardMaterial({ color: '#123052', roughness: .55, side: T.DoubleSide });
  const glass = new T.MeshPhysicalMaterial({
    color: '#d1e3ee', transparent: true, opacity: .15, roughness: .27,
    metalness: .16, side: T.DoubleSide, depthWrite: false, envMap: reflections,
  });
  for (const [mat, low, high, inset] of [
    [white, ICE_Y, 1.08, 0], [kick, ICE_Y + .01, .29, .015],
    [cap, 1.02, 1.13, .026], [glass, 1.125, 2.72, 0],
  ]) {
    const mesh = new T.Mesh(perimeter(points, low, high, inset), mat);
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
  const banner = document.createElement('canvas');
  banner.width = 512;
  banner.height = 64;
  const ink = banner.getContext('2d');
  ink.fillStyle = '#e4e7e8';
  ink.fillRect(0, 0, 512, 64);
  ink.fillStyle = '#173456';
  ink.fillRect(325, 0, 187, 64);
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  ink.font = 'bold 24px sans-serif';
  ink.fillText('MERIDIAN ICE HALL', 162, 32);
  ink.fillStyle = '#eaf0f7';
  ink.fillText('TIDE HOCKEY', 419, 32);
  const boardMap = new T.CanvasTexture(banner);
  boardMap.colorSpace = T.SRGBColorSpace;
  boardMap.wrapS = T.RepeatWrapping;
  const printedBoards = new T.Mesh(perimeter(points, .33, .92, .015),
    new T.MeshStandardMaterial({ map: boardMap, roughness: .58 }));
  printedBoards.receiveShadow = true;
  scene.add(printedBoards);
  const supports = new T.InstancedMesh(new T.BoxGeometry(.036, 1.61, .036), cap, 48);
  const transform = new T.Object3D();
  for (let i = 0; i < supports.count; i++) {
    const p = points[i * 3];
    transform.position.set(p.x, 1.92, -p.y);
    transform.updateMatrix();
    supports.setMatrixAt(i, transform.matrix);
  }
  scene.add(supports);

  const posts = new T.MeshStandardMaterial({ color: '#ad2340', roughness: .55 });
  const pole = new T.CylinderGeometry(.028, .028, 1, 10);
  function bar(a, b) {
    const delta = b.clone().sub(a);
    const mesh = new T.Mesh(pole, posts);
    mesh.position.copy(a).lerp(b, .5);
    mesh.scale.y = delta.length();
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
    scene.add(mesh);
  }
  for (const side of [-1, 1]) {
    const x = side * 26.4;
    for (const z of [-.915, .915]) {
      bar(new T.Vector3(x, ICE_Y, z), new T.Vector3(x, 1.34, z));
    }
    bar(new T.Vector3(x, 1.34, -.915), new T.Vector3(x, 1.34, .915));
    const cords = [];
    for (let i = 0; i <= 17; i++) {
      const z = -.915 + i * 1.83 / 17;
      cords.push(x, 1.34, z, x + side * .93, ICE_Y, z);
    }
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const tx = x + side * .93 * t;
      const y = T.MathUtils.lerp(1.34, ICE_Y, t);
      cords.push(tx, y, -.915, tx, y, .915);
    }
    const net = new T.BufferGeometry();
    net.setAttribute('position', new T.Float32BufferAttribute(cords, 3));
    scene.add(new T.LineSegments(net, new T.LineBasicMaterial({
      color: '#d8e4ed', transparent: true, opacity: .71,
    })));
  }
  return ice;
}
