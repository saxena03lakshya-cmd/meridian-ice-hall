import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const sides = ['North', 'West', 'South', 'East'];
const sectorWidth = Math.PI / 12;
const bowlRadii = { x: 36, z: 20.5 };

function seatsInRow(sector, upper) {
  const angle = sector * sectorWidth;
  const half = sector === 6 ? .078 : sectorWidth * .465;
  const depth = upper ? 17 : 5;
  const power = (value) => Math.sign(value) * Math.abs(value) ** .68;
  const width = (bowlRadii.x + depth) * (power(Math.cos(angle + half)) - power(Math.cos(angle - half)));
  const length = (bowlRadii.z + depth) * (power(Math.sin(angle + half)) - power(Math.sin(angle - half)));
  return Math.max(8, Math.min(32, Math.round(Math.hypot(width, length) / .76)));
}

const sections = Array.from({ length: 48 }, (_, index) => {
  const sector = index % 24;
  const upper = index >= 24;
  const side = sides[Math.floor((sector + 3) / 6) % 4];
  const lowerNumber = sector === 6 ? 104 : sector === 3 ? 107 : 101 + sector;
  const id = side[0] + (upper ? 201 + sector : lowerNumber);
  const rows = upper ? [11, 12, 13, 14, 15, 16, 17, 18]
    : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const seatsPerRow = seatsInRow(sector, upper);
  const seats = rows.flatMap((physicalRow, rowIndex) =>
    Array.from({ length: seatsPerRow }, (_, column) => {
      const row = rowIndex + 1;
      const number = column + 1;
      const tunnel = sector !== 6 && sector % 3 === 1 &&
        physicalRow >= 8 && physicalRow <= 10 &&
        Math.abs(column + .5 - seatsPerRow / 2) < 1.55;
      if (tunnel) return null;
      const slot = rowIndex * seatsPerRow + column;
      return {
        id: id + '-' + row + '-' + number,
        row, number, physicalRow,
        status: (slot * 13 + sector * 3 + 4) % 17 < 4 ? 'unavailable' : 'available',
        price: upper ? 46 : row < 3 ? 72 : 58,
      };
    }).filter(Boolean));
  return { id, name: side + ' Stand', tier: upper ? 'Upper tier' : 'Lower tier', sector, seatsPerRow, seats };
});

const premiumSection = {
  id: 'VIP1',
  name: 'Centre Ice Suite',
  tier: 'Premium seating',
  premium: true,
  sector: 18,
  seatsPerRow: 6,
  seats: [1, 2].flatMap((row) =>
    Array.from({ length: 6 }, (_, column) => {
      const number = column + 1;
      const unavailable = (row === 1 && number === 2) || (row === 2 && (number === 1 || number === 5));
      return {
        id: `VIP1-${row}-${number}`,
        row,
        number,
        physicalRow: row - 1,
        status: unavailable ? 'unavailable' : 'available',
        price: row === 1 ? 165 : 145,
      };
    })),
};
sections.push(premiumSection);

const section = sections.find(({ id }) => id === 'W104');
const event = {
  venue: 'Meridian Ice Hall',
  name: 'Meridian Tide vs. Harbour Wolves',
  bowlRadii,
  date: 'Sat, 12 Jun 2027 · 19:30',
  currency: 'USD',
  section,
  sections,
};

const types = { html: 'text/html', js: 'text/javascript', css: 'text/css' };
const server = createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (req.method === 'GET' && pathname === '/api/event') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(event));
    return;
  }
  if (req.method === 'GET' && (pathname === '/' || /^\/assets\/[\w.-]+\.(js|css)$/.test(pathname))) {
    const file = pathname === '/' ? 'index.html' : pathname.slice(1);
    try {
      const body = await readFile(new URL(`../frontend/dist/${file}`, import.meta.url));
      res.writeHead(200, { 'Content-Type': types[file.split('.').pop()] });
      res.end(body);
      return;
    } catch (error) {
      if (error.code !== 'ENOENT') {
        res.writeHead(500).end('Could not read frontend build.');
        return;
      }
    }
  }
  res.writeHead(404).end('Not found. Build the frontend to serve the prototype.');
});

server.listen(Number(process.env.PORT || 4173), '127.0.0.1', () => {
  console.log('Meridian Ice Hall running at http://127.0.0.1:' + server.address().port);
});
