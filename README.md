# Meridian Ice Hall prototype

**[Open live preview](https://saxena03lakshya-cmd.github.io/meridian-ice-hall/)**

Explore a fictional ice hockey event across 48 sections on two tiers, preview individual seats, or look around from centre ice. Availability and prices are sample data. The prototype ends at the preview.

## Run locally

```sh
npm --prefix frontend ci
npm --prefix frontend run build
npm --prefix backend start
```

Open `http://127.0.0.1:4173`. For frontend development, keep the backend running and use `npm --prefix frontend run dev`.

- `frontend/` contains the responsive seat picker and procedural Three.js stadium.
- `backend/` provides read-only event and seat data at `GET /api/event`, and serves the built frontend.

## Explore the stadium

The venue fills the browser viewport. Drag to orbit and scroll or pinch to zoom.
Click or tap a stand to enter its section, then choose any modeled seat to fly
directly to its sightline. Light seats are available. The rink opens a
centre-ice view. Drag to look around and use the return link or Escape to go
back. The section and seat menus also work with a keyboard. The selected seat
lights red briefly before the camera flight. Reduced motion shortens the
highlight and opens the view without a flight.

Both tiers use the modeled seats and lit aisle details developed in W104.
Mount hardware and numbered seat backs are rendered at full detail near the
camera. Drag sideways from a seat to inspect the bay at eye level.

The indoor bowl, seat-selection cue, and lighting hierarchy draw on
[Jerry Rogers's arena reel](https://www.instagram.com/jerrythewebdev/reel/DhKNKdURNfA/).
Meridian Ice Hall is fictional. The frontend generates its own arena geometry,
ice markings, signage, and scoreboard graphics.
