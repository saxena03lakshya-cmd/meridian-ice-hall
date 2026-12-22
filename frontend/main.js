import './style.css';
import { createStadium } from './stadium.js';

const $ = (id) => document.getElementById(id);
const touch = matchMedia('(pointer: coarse)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let event;
let stadium;
let section;
let premiumSection;
let view = 'overview';
let price;
let seatTimer;

function update(nextView, seat) {
  clearTimeout(seatTimer);
  view = nextView;
  const count = section.seats.filter(({ status }) => status === 'available').length;
  $('back').hidden = view === 'overview';
  $('back').textContent = view === 'preview' ? '← Back to section' : '← Stadium overview';
  $('seat-picker').hidden = view !== 'section';
  $('section-picker').hidden = view !== 'overview';
  $('seat-tooltip').hidden = true;

  if (view === 'overview') {
    $('view-name').textContent = 'Stadium overview';
    $('description').textContent = `${event.sections.length} sections · Two bowls & centre suite`;
    $('instructions').textContent = touch.matches
      ? 'Drag to orbit · Pinch to zoom · Tap a stand or the ice'
      : 'Drag to orbit · Scroll to zoom · Click a stand or the ice';
    $('section-select').value = '';
  } else if (view === 'section') {
    $('view-name').textContent = section.premium
      ? `${section.id} · ${section.name} · ${section.tier}`
      : `Section ${section.id} · ${section.tier}`;
    $('description').textContent = section.premium
      ? `${count} available executive seats · Light seats are available`
      : `${count} available seats · Light seats are available`;
    $('instructions').textContent = touch.matches ? 'Tap any seat to preview its view' : 'Click any seat to preview its view';
    const menu = $('seat');
    menu.replaceChildren(new Option('Row / seat', ''));
    for (const item of section.seats) {
      const availability = item.status === 'unavailable' ? ' · Unavailable' : '';
      menu.add(new Option(`Row ${item.row} · Seat ${item.number}${availability}`, item.id));
    }
  } else if (view === 'preview') {
    $('view-name').textContent = section.premium
      ? `Premium seat view · ${section.id}`
      : `Seat view · ${section.id}`;
    const detail = seat.status === 'available' ? price.format(seat.price) : 'Unavailable';
    $('description').textContent = `Row ${seat.row} · Seat ${seat.number} · ${detail}`;
    $('instructions').textContent = 'Drag to look around · Esc to return';
  } else {
    $('view-name').textContent = 'Rink view';
    $('description').textContent = event.venue + ' · Centre ice';
    $('instructions').textContent = 'Drag to look around · Esc to return';
  }
  stadium.show(view, section, seat);
}

function previewSeat(seat, focusBack = false) {
  if (view !== 'section') return;
  clearTimeout(seatTimer);
  $('seat-tooltip').hidden = true;
  $('seat').value = seat.id;
  $('description').textContent = `Row ${seat.row} · Seat ${seat.number} · Opening view…`;
  stadium.markSeat(seat);
  seatTimer = setTimeout(() => {
    update('preview', seat);
    if (focusBack) $('back').focus();
  }, reducedMotion.matches ? 320 : 1450);
}

function openSection(next, focus = false) {
  if (!next) return;
  section = next;
  update('section');
  if (focus) $('seat').focus();
}

function back() {
  if (!stadium || view === 'overview') return;
  update(view === 'preview' ? 'section' : 'overview');
  $(view === 'overview' ? 'section-select' : 'seat').focus();
}

$('back').addEventListener('click', (input) => {
  input.preventDefault();
  back();
});
document.addEventListener('keydown', (input) => {
  if (input.key === 'Escape' && input.target.tagName !== 'SELECT') back();
});
$('section-pin').addEventListener('click', () => openSection(event.section, $('section-pin').matches(':focus-visible')));
$('premium-pin').addEventListener('click', () => openSection(premiumSection, $('premium-pin').matches(':focus-visible')));
$('section-select').addEventListener('change', (input) => openSection(
  event.sections.find(({ id }) => id === input.target.value), true,
));
$('seat').addEventListener('change', (input) => {
  const seat = section.seats.find(({ id }) => id === input.target.value);
  if (seat) previewSeat(seat, true);
});

async function start() {
  try {
    const response = await fetch('./api/event.json');
    if (!response.ok) throw new Error('Event request failed');
    event = await response.json();
    section = event.section;
    premiumSection = event.sections.find((item) => item.premium);
    price = new Intl.NumberFormat('en-US', {
      style: 'currency', currency: event.currency, maximumFractionDigits: 0,
    });
    $('event-name').textContent = event.name;
    $('event-date').textContent = event.date;
    $('section-select').add(new Option('Select a section', ''));
    if (premiumSection) {
      $('section-select').add(new Option(`★ ${premiumSection.id} · ${premiumSection.name} · ${premiumSection.tier}`, premiumSection.id));
    }
    for (const item of event.sections) {
      if (item.premium) continue;
      $('section-select').add(new Option(`${item.id} · ${item.name} · ${item.tier}`, item.id));
    }
    stadium = createStadium($('scene'), { sectionPin: $('section-pin'), premiumPin: $('premium-pin') }, event, {
      onSection: openSection,
      onRink: () => update('rink'),
      onSeat: previewSeat,
      onHover(hit, x, y) {
        const tooltip = $('seat-tooltip');
        tooltip.hidden = !hit;
        if (!hit) return;
        if (hit.kind === 'seat') {
          const { seat } = hit;
          const detail = seat.status === 'available' ? price.format(seat.price) : 'Unavailable';
          tooltip.textContent = `Row ${seat.row} · Seat ${seat.number} · ${detail}`;
        } else {
          tooltip.textContent = hit.kind === 'rink'
            ? 'Explore the ice'
            : hit.section.premium
              ? `${hit.section.id} · ${hit.section.name} · ${hit.section.tier}`
              : `${hit.section.id} · ${hit.section.tier}`;
        }
        tooltip.style.left = `${Math.max(115, Math.min(innerWidth - 115, x))}px`;
        tooltip.style.top = `${Math.max(70, y)}px`;
      },
    });
    $('scene-message').hidden = true;
    update('overview');
  } catch (error) {
    console.error(error);
    $('scene-message').textContent = event
      ? 'The stadium could not start. Check that WebGL is enabled and the backend is up to date.'
      : 'Event details could not load. Check that the backend is running and reload.';
  }
}

start();
