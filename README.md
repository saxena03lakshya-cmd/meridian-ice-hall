# Meridian Stadium prototype

Explore a fictional football event across 48 sections on two tiers, preview individual seats, or look around from the pitch. Availability and prices are sample data. The prototype ends at the preview.

## Run locally

```sh
npm --prefix frontend ci
npm --prefix frontend run build
npm --prefix backend start
```

Open http://127.0.0.1:4173. For frontend development, keep the backend running and use `npm --prefix frontend run dev`.

- `frontend/` contains the responsive seat picker and procedural Three.js stadium.
- `backend/` provides read-only event and seat data at `GET /api/event`, and serves the built frontend.

## Explore the stadium

The venue fills the browser viewport. Drag to orbit and scroll or pinch to zoom.
Click or tap a stand to enter its section, then choose any modeled seat to fly
directly to its sightline. Light seats are available. The pitch opens a
field-level view. Drag to look around and use the return link or Escape to go
back. The section and seat menus also work with a keyboard.

West Stand W104 is the detail pilot. Its molded seats, mount hardware, numbered
seat backs, and lit stair edges use the same seat coordinates as the rest of
the viewer. From a W104 seat, drag sideways to inspect the bay at eye level.

Architectural references: [Tottenham Hotspur Stadium](https://populous.com/showcases/tottenham-hotspur-football-club)
for the roof and seating bowl, and [San Mamés](https://www.idom.com/en/project/san-mames-structure-and-facade/)
for the layered facade. Meridian is fictional, and the geometry and textures
are generated in the frontend.
