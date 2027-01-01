# Shrine — NOTES (law, live state, lessons)

An isometric balcony-room in three.js, five elements (earth / water /
fire / air / space) tagged on every object. Repo + live: shrine.gqz.app.

## Stack
· Vite + TypeScript + three.js (^0.180). No assets pipeline — all meshes
 are procedural primitives (room.ts / objects.ts / lighting.ts).
· Camera: long lens (fov 25) corner view = the isometric look; OrbitControls
 with damping (auto-rotate off). "Isometric" is achieved with perspective,
 not ortho — matches the reference project's feel.

## Frank's asks (transcribed)
· Brief (Frank 2026-10-11): isometric balcony-room, five elements
 (earth/water/fire/air/space) each owning a corner — feature table in
 NOTES.md. "More nature than a room usually gets."
· Placement language (Frank 2026-10-11): 3x3x3 slot grid, "mid-5" style
 names; new objects placed by slot name in code comments.
· Camera is composed views, NOT free-360 orbit — the inspiration's
 feel.
· public/audio song = commercial remix exposure, Frank's call accepted.

## Element architecture (the project's spine)
Every object group is tagged `userData: { element, label }` with element in
earth | water | fire | air | space (Frank's five-element table — see the
brief below). Hover = label; click = activation hook. New features should
be tagged the same way so interactivity stays uniform.

## Conventions
· Build check: `npm run build` (tsc --noEmit + vite build). node_modules is
 platform-sensitive (win32 on Frank's box, linux here) — whichever side last
 ran `npm install` owns the natives.
· Roadmap = `C:\Code\⌁ docs\roadmaps\shrine.md` (Frank's; agents read-only).

## The brief (Frank 2026-10-11)

An isometric balcony-room in three.js, inspired by
[my-room-in-3d](https://github.com/brunosimon/my-room-in-3d). A desk,
a computer, a chair — and more nature than a room usually gets. Every
corner of the scene belongs to one of the five elements:

| element | larger feature | smaller feature | into the distance |
|---------|----------------|-----------------|-------------------|
| earth | balcony is not paved | rocks, plants, soil | cliff, mountain |
| water | water feature | glass of water | lake |
| fire | fireplace | lamp | sun |
| air | open windows | ducted aircon | big view |
| space | portal | pooja shrine | celestial objects |

### Run

    npm install
    npm run dev

### Interactivity

Hover any object to see its element; click to activate it (per-element
behaviours grow from here — stoke the fire, ripple the water, open the portal).

## The placement language (Frank 2026-10-11) — how we talk about the room
The room is a 3x3x3 cube; 27 named slots. Numbering runs 1-9 within each
layer: 1 = the close right corner (away from the balcony, away from the
computer) -> 3 = toward the computer; 4-6 = the middle band (the roller wall);
7-9 = outside on the balcony. Layers: bottom = floor, mid = standing/eye,
top = high. Say "mid-5" and the position is unambiguous (src/slots.ts maps
slot names to coordinates; press G in the app to see the grid overlaid).

Camera is composed, NOT free-360 (the inspiration's feel): keys 1/2/3 jump
between three interior views — 1 front-on facing out, 2 from the right, 3
from the top — each with a clamped orbit around it. Keys 4-8 = the
inspection views (2026-12-30, Frank: "so the edits done to objects outside
can be seen more clearly"): 4 balcony deck (garden, grass, fire), 5 the
waterfall down the cliff, 6 the trees on the right terrace, 7 outside-in
at the corner garden, 8 the indoor plants, 9 the wide outside (Frank's
photo angle). Hash deep-links (URL #N opens view N) make views
shareable and phone-usable. New objects
should be placed by slot name in code comments (e.g. "lantern at top-5").

## Interactive objects (current, 2026-10-12)
· Sliding glass (mid-4..6 band): 4 panes, dark fresnel tint. Click choreography:
 pane 4 -> tucks into 3; pane 3 -> 3+4 stack into 1+2; pane 1/2 -> reset.
 Scene STARTS OPEN. (`glassState` in main.ts.)
· UST projector (under the projection, left wall): click = on/off. On =
 animated landscape canvas on the screen + a faint V light ray up the wall
 (FrontSide! see lessons). Screen is a blank wall when off.
· Speakers on the desk: click = music on/off (`public/audio/song.mp4`,
 Frank's track — COPYRIGHT: the repo is public, see threads).
· Wall switch (right wall): air mode cycle warm(red)/cool(blue)/still —
 vent grilles lift their blades and lights pulse with the mode.
· Second switch ABOVE the first (above the shelf): day/night (same as key L).
· Water wheel on the coffee-table fountain turns (water-driven look — the
 wheel is tucked against the rocks deliberately).
· Keys: G slot grid, L day/night, C camera readout (the pose as a
 paste-ready views line), 0-9 composed views (0 = Frank's wide 3/4,
 placed by eye 2026-12-31).
· Everything else: QUIET on hover (tooltip policy 2026-10-21: hover
 labels only on interactables + the five element representatives = the
 brief's larger features: garden (earth) / plunge pool (water) / fire
 pit (fire) / sliding glass (air) / portal (space)). Clicks on quiet
 objects still note the element.

· The pickleball bag: click slides out the paddle + green ball (two-phase);
 the BALL then goes to pickleball.gqz.app (gated — while packed, clicking
 the ball opens the bag instead). The piano: click = play/pause First Love
 (Frank's 432). The painting: click = gqz.app. The monitors (both screens):
 click = frankg.com.au. Outward links all show a centered Go/Stay popover
 first (askNavigate in main.ts).
· Yoga mat: click rolls it up (toward the desk side). Glass of water: click
 cycles half/empty/full.

## Scene map (2026-10-12, fast)
Desk zone left wall (dual monitors w/ calm VS-Code code, luxury chair, ghee
lamp, speakers, subwoofer, plants), projector wall left (screen + UST).
PIANO CORNER at the left windows: a digital piano on a thin Z-stand (88-key
scale, full keys + cheeks, pedals at the window, simple stool) with the
PICKLEBALL BAG resting under it at the glass — paddle + ball inside, click
the bag and the game slides out. Yoga mat toward the bookshelf.
White fluffy L-sofa right/close + rug + fountain table, bookshelf on the
right wall (open frame, portal bay = faint breathing circles, pooja items),
the FIVE-ELEMENTS painting on the right wall (house at a random spot each
load), balcony: wooden deck at the fire (semicircle seats), rock climb at
far left with a water sheet + pool + catchments + moss/shrubs, trees +
bushy grass + hanging herb planter, railing posts aligned to the glass
mullions, distant world = sun, twin ranges w/ snow, lake, clouds, stars.

## Rendering lessons (photo-discovered — do not re-learn)
· Textured alpha-map planes (radial-gradient puffs) DID NOT RENDER here;
 plain geometry (cylinders/cones) always did. Build effects from geometry
 first, textures as polish only.
· DoubleSide + AdditiveBlending doubles the silhouette -> bright seams
 (the white line by the screen was exactly this). Use FrontSide.
· MeshPhysicalMaterial `transmission` swallows objects INSIDE the mesh
 (the cup's water was invisible inside a solid transmissive cylinder).
 Vessels with contents: plain transparent StandardMaterial.
· Sub-objects positioned in world coords do NOT follow their group (the
 portal drifted when the shelf moved). Anchor to the group's frame.
· room.ts has NO `mesh()` helper (objects.ts only) — `new THREE.Mesh`
 there. (Bitten twice.)
· BoxGeometry's long axis is X; `lookAt` aligns -Z — swap dims for
 rail/beam runs (a rail top ended up crosswise = overhanging plank).
· Cylinders run along Y — ROTATE them for horizontal runs. A piano brace
 stood up like a mystery pole through the keyboard (same class of bug as
 the crosswise rail).
· Rocks: Dodecahedron detail 0 + wide jitter = crystal shards; detail 1 +
 mild jitter = boulders. Granite colors #8a8279/#948c82/#7d7770.
· Sofa cushions: check which dimension splits along the run — a swapped
 width/depth made 5.5-unit slabs jut past the backrest.
· `tag()` in objects.ts REPLACES `obj.userData` wholesale (and spreads
 element+label onto descendants) — any `userData.action` set BEFORE the
 tag is silently wiped. Set actions AFTER tagging. (The yoga mat's dead
 click was exactly this.)
· Random-scatter placement needs explicit clamps per concern: window line,
 fire clearance, deck footprint (rocks violated all three at some point).

## Lighting law (2026-12-28, from the academy lighting import)
· scene.environment (IBL) + PMREM: scene.environment lights every PBR
 material's ambient/reflection. Sky textures here are CanvasTextures —
 mapping EquirectangularReflectionMapping + scene.environment gets them
 PMREM'd automatically (r18x).
· Shadows need THREE switches (renderer.shadowMap.enabled ✓, light.castShadow ✓,
 mesh castShadow/receiveShadow) — miss one and shadows silently vanish.
· Shadow acne: `light.shadow.normalBias = 0.02` beats negative bias hacks.
· AmbientLight alone gives metals 0% specular — never rely on it for sheen.

## Current open threads (2026-10-13)
-> Song in public/audio/ = a commercial remix; pushed publicly — Frank's
   call, effectively accepted (DMCA exposure noted once).
-> Flowing water v2: DELIVERED 2026-12-31 — the cliff fall through the
   waterfall cut (draped displaced sheet + scrolling texture + foam).
-> Vercel git builds lagged 2026-10-13: escape hatch = `npx vercel deploy
   --prod` from the project folder (bypasses the webhook). Theme font =
   Bellota; bubble = Shantell Sans (theme/AGENTS.md has the walk).

## Unfiled residue (from 2026-10-12b gravel — filed 2026-10-25, fix status UNVERIFIED)
   open-ask list: bookshelf shelves · brown floorboards · luxury chair ·
   dual monitors · yoga mat · cliff naturalism
   geometry collisions: couch-on-vents x approx 8.15 · glass-through-wall
   -10.7 vs -10.5 · crowded entrance
?  which of these are still live? verify at the next photo pass