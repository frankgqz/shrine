import * as THREE from "three";
import { cliffFaceTexture, fallTexture, leafTexture, rockMaps } from "./textures";
import { bladeMesh, leafyBlob } from "./plants";

// The stage (Frank's frame): camera behind (+Z, no wall), computer wall LEFT
// (-X), wall RIGHT (+X), sliding glass ahead (-Z) to the balcony. The balcony's
// LEFT-BACK section (slot 9) is a CLIFF with a waterfall falling through the
// ground into the lake. Walls are tall; the ground stops at the wall edges.

const SKY_HORIZON = new THREE.Color("#f6e2c2");

export function skyTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 2;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#7db9dd");
  g.addColorStop(0.55, "#cfe6ef");
  g.addColorStop(1, "#f6e2c2");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function nightSkyTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 2;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "#0a1226");
  g.addColorStop(0.55, "#1b2c4d");
  g.addColorStop(1, "#3a4468");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function rock(size: number, color = "#8a8279", shape: "boulder" | "slab" | "rubble" = "boulder"): THREE.Mesh {
  const geo = new THREE.DodecahedronGeometry(size, shape === "rubble" ? 0 : 1);
  // per-rock proportions — slabs flatten, boulders vary (Frank 2026-12-31:
  // the pile read as same-size paperweights)
  const sx = 0.82 + Math.random() * 0.45;
  const sy = shape === "slab" ? 0.38 + Math.random() * 0.2 : 0.72 + Math.random() * 0.5;
  const sz = 0.82 + Math.random() * 0.45;
  geo.scale(sx, sy, sz);
  // coherent undulation — neighbors move together (pass 1: per-vertex jitter
  // tore the surface into crumpled-paper shards)
  const a = Math.random() * Math.PI * 2, b = Math.random() * Math.PI * 2;
  const pos = geo.getAttribute("position");
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const len = Math.sqrt(x * x + y * y + z * z) || 1;
    const nx = x / len, ny = y / len, nz = z / len;
    const d = 1
      + 0.16 * Math.sin(2.3 * nx + a) * Math.cos(2.1 * ny + b)
      + 0.12 * Math.sin(2.7 * nz + a * 0.7)
      + 0.08 * Math.cos(3.1 * nx + 2.4 * ny + b);
    // settled base — the bottom flattens so rocks sit IN the ground
    const floorY = -0.5 * size * sy;
    const y2 = y * d;
    pos.setXYZ(i, x * d, y2 < floorY ? floorY + (y2 - floorY) * 0.3 : y2, z * d);
  }
  geo.computeVertexNormals();
  const rm = rockMaps();
  const tone = new THREE.Color(color).offsetHSL((Math.random() - 0.5) * 0.035, (Math.random() - 0.5) * 0.05, (Math.random() - 0.5) * 0.16);
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: tone, map: rm.map, bumpMap: rm.bump, bumpScale: 0.04, roughness: 0.95 }));
}

export function buildRoom(scene: THREE.Scene): THREE.Mesh {
  scene.background = skyTexture();
  scene.fog = new THREE.Fog(SKY_HORIZON, 80, 220);

  const soilMat = new THREE.MeshStandardMaterial({ color: "#7a5c3e", roughness: 1 });

  // ---- Very light wooden floorboards INSIDE the glass line ----
  const boardMat = new THREE.MeshStandardMaterial({ color: "#b98a5e", roughness: 0.8 });
  const boardSeam = new THREE.MeshStandardMaterial({ color: "#a67a4f", roughness: 0.85 });
  const indoorFloor = new THREE.Mesh(new THREE.PlaneGeometry(21, 16.9), boardMat);
  indoorFloor.rotation.x = -Math.PI / 2;
  indoorFloor.position.set(0, 0.035, -0.05);
  indoorFloor.receiveShadow = true;
  scene.add(indoorFloor);
  for (let i = 0; i < 12; i++) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(21, 0.012, 0.07), boardSeam);
    seam.position.set(0, 0.045, -8.2 + i * 1.42);
    scene.add(seam);
  }

  // ---- Earth: a rounded cliff-top plateau, not a rectangle. Two bites are
  // missing: the waterfall cut at slot 9, and the outer band at 7-8 where a
  // glass walkway hangs over the drop. Ground is displaced + organic.
  const makeTerrain = (w: number, d: number, x: number, z: number, seed: number) => {
    const geo = new THREE.PlaneGeometry(w, d, 24, 24);
    const pos = geo.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), py = pos.getY(i);
      const edge = Math.min(w / 2 - Math.abs(px), d / 2 - Math.abs(py));
      const round = Math.min(1, Math.max(0, edge / 1.6));
      const n = Math.sin(px * 0.55 + seed) * 0.22 + Math.cos(py * 0.7 + seed * 2) * 0.18 + Math.sin((px + py) * 1.1 + seed) * 0.1;
      pos.setZ(i, n * round - (1 - round) * 0.5);  // edge curls down — no paper-thin lip (Frank 2026-12-31)
      // outline wander — dirt edges are not rectangles (Frank 2026-12-31
      // "nature is not square"); grows toward the boundary
      const wander = 1 - round;
      // seam damp: full wander at the outer/canyon edges, zero at the room
      // seam (worldZ = z - py after the plate rotation) — the cut must not
      // creep under the glass (Frank 2026-12-31)
      const seam = Math.min(1, Math.max(0, (-(z - py) - 10.4) / 1.2));
      const w2 = wander * seam;
      pos.setX(i, px + w2 * (Math.sin(py * 0.42 + seed * 1.7) * 0.38 + Math.sin(py * 1.05 + seed) * 0.14));
      pos.setY(i, py + w2 * (Math.cos(px * 0.38 + seed * 2.3) * 0.38 + Math.cos(px * 0.95 + seed) * 0.14));
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, soilMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0, z);
    m.receiveShadow = true;
    return m;
  };
  scene.add(makeTerrain(16, 9.2, 2.5, -13.0, 1.3));       // the balcony plateau (stops at the canyon — no lid, Frank 2026-12-31)
  scene.add(makeTerrain(7.2, 2.6, -7.05, -9.5, 2.7));    // the slot-9 shelf (ends at the canyon lip)
  scene.add(makeTerrain(14.2, 5.4, 3.6, -12.6, 4.1));    // the 7-8 shelf (ends short of the rail)

  // the cliff face under the left-back cut, and under the balcony generally
  const cliffRock = rockMaps();
  const cliffBump = cliffRock.bump.clone();
  cliffBump.needsUpdate = true;
  cliffBump.repeat.set(6, 5);
  // strata + erosion streaks (Frank 2026-12-31: "square dirt") — the map
  // carries the geology, the bump keeps the granite grain
  const cliffStrata = cliffFaceTexture();
  cliffStrata.repeat.set(4, 2.5);
  const cliffMat = new THREE.MeshStandardMaterial({ color: "#77624e", map: cliffStrata, bumpMap: cliffBump, bumpScale: 0.35, roughness: 1, emissive: "#2b2118", emissiveIntensity: 0.35 }); // bounce lift — shadow sides stay readable
  // The cliff mass is cut by the waterfall CANYON at slot 9 (the terrain's
  // "waterfall cut"): right mass + left wing + the fill behind the canyon +
  // its floor. One solid box buried the plunge pool and any fall (2026-12-31).
  const cliffBlocks: Array<[number, number, number, number, number, number]> = [
    [17.5, 16, 27, 3.25, -8.05, -5.2],        // right mass (x -5.5..12)
    [2, 16, 27, -11, -8.05, -5.2],            // left wing (x -12..-10)
    [4.5, 16, 18.8, -7.75, -8.05, -1.05],     // behind the canyon (z -10.5..8.35)
    [4.5, 7.3, 8.25, -7.75, -12.35, -14.625], // canyon floor, top at y -8.7
  ];
  cliffBlocks.forEach(([cw, ch, cd, cx, cy, cz], bi) => {
    // shaped mass, not a box (Frank 2026-12-31: "nature is not square") —
    // subdivided + coherent displacement so faces and edges wander
    const g = new THREE.BoxGeometry(cw, ch, cd, 8, 8, 8);
    const gp = g.getAttribute("position");
    const s = bi * 2.13 + 1.7;
    // thin blocks displace less — the 2-wide wing spiked shard artifacts
    const amp = Math.min(1, Math.min(cw, cd) / 10) * (bi <= 1 ? 1.45 : 1); // right mass + left wing: kill the box (Frank 2027-01-01)
    for (let i = 0; i < gp.count; i++) {
      const vx = gp.getX(i), vy = gp.getY(i), vz = gp.getZ(i);
      const n = amp * (Math.sin(vx * 0.31 + vy * 0.27 + s) * 0.24
        + Math.cos(vy * 0.23 + vz * 0.31 + s * 1.6) * 0.2
        + Math.sin(vz * 0.41 + vx * 0.19 + s * 0.7) * 0.16);
      // top faces stay under the floor line (2026-12-31: bulge was poking
      // dirt up through the room floor — "the cut extends into the room")
      const dy = vy > ch / 2 - 0.5 ? Math.min(n * 0.85, 0.02) : n * 0.85;
      gp.setXYZ(i, vx + n, vy + dy, vz + n);
    }
    g.computeVertexNormals();
    const cliff = new THREE.Mesh(g, cliffMat);
    cliff.position.set(cx, cy, cz);
    cliff.receiveShadow = true;
    scene.add(cliff);
  });
  // Canyon WALLS — displaced panels over the box faces (the "proper canyon":
  // erosion, not square dirt). Noise grows toward the rim so the top edge
  // breaks up while the channel stays tight at the bottom.
  const addWall = (w: number, h: number, px: number, py: number, pz: number, ry: number, seed: number) => {
    const geo = new THREE.PlaneGeometry(w, h, 18, 18);
    const wp = geo.getAttribute("position");
    for (let i = 0; i < wp.count; i++) {
      const wx = wp.getX(i), wy = wp.getY(i);
      const ty = (wy + h / 2) / h;
      // coherent wobble (per-vertex random made the rim saw-tooth — same
      // crumpled-paper disease the rocks had)
      const n = Math.sin(wx * 1.15 + seed) * 0.34 + Math.cos(wy * 0.8 + seed * 2) * 0.3
        + Math.sin(wx * 2.7 + wy * 2.2 + seed * 1.9) * 0.17;
      wp.setZ(i, n * (0.35 + ty * 0.75));
      // border wander — the silhouette is not a rectangle either. Thin panels
      // wander less: the 2-wide wing's flange was the dangling sliver (2027-01-01)
      const eD = Math.min(w / 2 - Math.abs(wx), h / 2 - Math.abs(wy));
      const e = Math.max(0, 1 - eD / 0.5) * Math.min(1, w / 8);
      if (e > 0) {
        wp.setX(i, wx + e * (Math.sin(wy * 0.75 + seed) * 0.2 + Math.sin(wy * 1.9 + seed * 2) * 0.1));
        wp.setY(i, wy + e * (Math.cos(wx * 0.65 + seed) * 0.2 + Math.cos(wx * 1.6 + seed * 2) * 0.1));
      }
    }
    geo.computeVertexNormals();
    const wall = new THREE.Mesh(geo, cliffMat);
    wall.position.set(px, py, pz);
    wall.rotation.y = ry;
    wall.receiveShadow = true;
    wall.castShadow = true;
    scene.add(wall);
  };
  addWall(8.25, 8.7, -9.92, -4.35, -14.625, Math.PI / 2, 3.1);   // left wall, faces +x
  addWall(8.25, 8.7, -5.58, -4.35, -14.625, -Math.PI / 2, 5.7);  // right wall, faces -x
  addWall(4.5, 8.7, -7.75, -4.35, -10.42, Math.PI, 8.3);         // back wall, faces -z
  // rim rubble — breaks the straight canyon lip
  for (let i = 0; i < 8; i++) {
    const rim = rock(0.16 + Math.random() * 0.3, "#8a8279", "rubble");
    rim.position.set(-9.9 + Math.random() * 4.3, 0.02 + Math.random() * 0.08, -10.35 - Math.random() * 0.5);
    rim.rotation.set(Math.random() * 0.6, Math.random() * Math.PI, Math.random() * 0.6);
    scene.add(rim);
  }
  // organic relief over the cliff's OUTER faces (Frank 2026-12-31: the box
  // corner showed in close-ups) — same displaced treatment as the canyon walls
  addWall(17.5, 16, 3.25, -8.05, -18.82, Math.PI, 11.3);  // right mass front face
  addWall(2, 16, -11, -8.05, -18.82, Math.PI, 13.9);      // left wing front face
  addWall(27, 16, 12.02, -8.05, -5.2, Math.PI / 2, 17.3); // right mass outer side
  addWall(27, 16, -12.02, -8.05, -5.2, -Math.PI / 2, 19.7); // left wing outer side — reshape the dirt (Frank 2027-01-01)
  // rim scatter — half-sunk boulders + bushes breaking the mass's straight
  // top edge and its 90-degree corner ("this 3d rectangular bit", Frank 2027-01-01)
  for (let i = 0; i < 13; i++) {
    const rimR = rock(0.32 + Math.random() * 0.55, "#8a8279");
    if (i < 8) rimR.position.set(-5 + i * 2.05 + Math.random() * 0.8, -0.12, -18.05 - Math.random() * 0.6);
    else rimR.position.set(11.15 + Math.random() * 0.5, -0.12, -17 + (i - 8) * 1.7 + Math.random() * 0.6);
    rimR.rotation.set(Math.random() * 0.6, Math.random() * Math.PI, Math.random() * 0.6);
    rimR.castShadow = true;
    scene.add(rimR);
  }
  for (const [bx2, bz2] of [[11.6, -18.3], [11.2, -17.4], [11.5, -16.2]] as Array<[number, number]>) {
    const bush = leafyBlob(0.5 + Math.random() * 0.35, new THREE.MeshStandardMaterial({ color: "#556434", map: leafTexture(), roughness: 1 }));
    bush.scale.y = 0.65;
    bush.position.set(bx2, 0.18, bz2);
    scene.add(bush);
  }
  // FACE CHIPS — slabs half-sunk into the outer faces ("still boxy" fix,
  // Frank's frame 2027-01-01): break the flat plane with embedded stone
  for (let i = 0; i < 10; i++) {
    const chip = rock(0.55 + Math.random() * 0.75, "#7b6b58", "slab");
    chip.position.set(-4.8 + Math.random() * 15.6, -1.1 - Math.random() * 12.8, -18.45);
    chip.rotation.set(Math.PI / 2 + (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.35);
    chip.castShadow = true;
    chip.receiveShadow = true;
    scene.add(chip);
  }
  for (let i = 0; i < 7; i++) {
    const chip2 = rock(0.55 + Math.random() * 0.75, "#7b6b58", "slab");
    chip2.position.set(11.75, -1.1 - Math.random() * 12.8, -16.5 + Math.random() * 18);
    chip2.rotation.set((Math.random() - 0.5) * 0.35, Math.PI / 2 + (Math.random() - 0.5) * 0.5, Math.PI / 2 + (Math.random() - 0.5) * 0.35);
    chip2.castShadow = true;
    chip2.receiveShadow = true;
    scene.add(chip2);
  }
  addWall(24, 16, 0, -8.05, 8.42, 0, 15.1);                  // back face
  addWall(27, 16, 12.07, -8.05, -5.2, Math.PI / 2, 17.3);    // east face
  addWall(27, 16, -12.07, -8.05, -5.2, -Math.PI / 2, 19.1);  // west face
  // edge scree — breaks the straight rim line on the bare side strips
  for (let i = 0; i < 12; i++) {
    const east = i % 2 === 0;
    const sc = rock(0.14 + Math.random() * 0.3, "#8a8279", "rubble");
    sc.position.set(east ? 11.2 + Math.random() * 0.7 : -11.2 - Math.random() * 0.7, -0.02, -17 + Math.random() * 7.5);
    sc.rotation.set(Math.random() * 0.6, Math.random() * Math.PI, Math.random() * 0.6);
    sc.castShadow = true;
    scene.add(sc);
  }
  // notch-mouth corner rubble — breaks the straight vertical cut edges
  for (const [cx3, cy3, cz3] of [[-5.55, -0.4, -18.1], [-5.5, -2.6, -17.6], [-5.55, -5.2, -18.2], [-9.95, -0.5, -18.0], [-10, -2.8, -17.5], [-9.95, -5.4, -18.1]] as Array<[number, number, number]>) {
    const cr = rock(0.3 + Math.random() * 0.55, "#8a8279", "rubble");
    cr.position.set(cx3 + (Math.random() - 0.5) * 0.5, cy3, cz3 + (Math.random() - 0.5) * 0.8);
    cr.rotation.set(Math.random() * 0.7, Math.random() * Math.PI, Math.random() * 0.7);
    cr.castShadow = true;
    scene.add(cr);
  }
  // rim rock trail (Frank 2026-12-31: "rocks coming down the sides" — more).
  // Pass 2: hierarchy, not a uniform scatter — one dominant anchor per run,
  // mid fill wedged tight against it, chips in the gaps (power-law sizes).
  for (const anchor of [[-8.2, -0.55, -18.35, 1.15], [4.6, -0.75, -18.45, 1.05], [11.85, -1.35, -14.2, 1.1]] as Array<[number, number, number, number]>) {
    const ab = rock(anchor[3], "#8a8279", "boulder");
    ab.position.set(anchor[0], anchor[1], anchor[2]);
    ab.rotation.set(Math.random() * 0.5, Math.random() * Math.PI, Math.random() * 0.5);
    ab.castShadow = true;
    scene.add(ab);
    for (let f = 0; f < 4; f++) {
      const fill = rock(0.3 + Math.random() * 0.38, "#8a8279", f % 2 ? "rubble" : "boulder");
      const ang = Math.random() * Math.PI * 2;
      fill.position.set(anchor[0] + Math.cos(ang) * (anchor[3] * 0.75 + Math.random() * 0.5), anchor[1] - 0.12 + Math.random() * 0.35, anchor[2] + Math.sin(ang) * (anchor[3] * 0.75 + Math.random() * 0.5));
      fill.rotation.set(Math.random() * 0.7, Math.random() * Math.PI, Math.random() * 0.7);
      fill.castShadow = true;
      scene.add(fill);
    }
    for (let c = 0; c < 5; c++) {
      const chip = rock(0.1 + Math.random() * 0.16, "#8a8279", "rubble");
      const ang = Math.random() * Math.PI * 2;
      chip.position.set(anchor[0] + Math.cos(ang) * (anchor[3] + 0.3 + Math.random() * 0.7), anchor[1] - 0.25 + Math.random() * 0.4, anchor[2] + Math.sin(ang) * (anchor[3] + 0.3 + Math.random() * 0.7));
      chip.rotation.set(Math.random() * 0.7, Math.random() * Math.PI, Math.random() * 0.7);
      chip.castShadow = true;
      scene.add(chip);
    }
  }
  for (let i = 0; i < 10; i++) {
    const along = i / 10;
    const rt = rock(along < 0.5 ? 0.14 + Math.random() * 0.22 : 0.1 + Math.random() * 0.16, "#8a8279", "slab");
    if (along < 0.6) {
      rt.position.set(-11.5 + along * 24, -0.15 - Math.random() * 1.6, -18.86 - Math.random() * 0.12);
      rt.rotation.set(Math.PI / 2 + (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.35);
    } else {
      rt.position.set(12.02 + Math.random() * 0.12, -0.2 - Math.random() * 3.2, -18 + (along - 0.6) * 22);
      rt.rotation.set((Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.5, Math.PI / 2 + (Math.random() - 0.5) * 0.35);
    }
    rt.castShadow = true;
    scene.add(rt);
  }

  // scatter stones + moss only within the ground footprint
  // loose rocks live OUTSIDE — the balcony's 7-8 area and around the fall
  for (let i = 0; i < 26; i++) {
    const r = rock(0.12 + Math.random() * 0.3);
    const nearFall = Math.random() < 0.4;
    r.position.set(
      nearFall ? -9.5 + Math.random() * 4 : 3.8 + Math.random() * 6.4,
      0.06,
      nearFall ? -12.6 + Math.random() * 3.8 : -16.6 + Math.random() * 7.2
    );
    r.rotation.y = Math.random() * Math.PI;
    r.castShadow = true;
    r.receiveShadow = true;
    scene.add(r);
  }
  // thick bushy GRASS — clumped under the trees, lifted like little mounds;
  // the middle of the balcony stays bare dirt
  const grassBlade = new THREE.MeshStandardMaterial({ color: "#5d7a3a", map: leafTexture(), roughness: 1, side: THREE.DoubleSide });
  const grassBlade2 = new THREE.MeshStandardMaterial({ color: "#6d8a45", map: leafTexture(), roughness: 1, side: THREE.DoubleSide });
  const grassBlade3 = new THREE.MeshStandardMaterial({ color: "#7fa04e", map: leafTexture(), roughness: 1, side: THREE.DoubleSide });
  const treeSpots: Array<[number, number]> = [[9.2, -10.1], [7.5, -11.8], [9.8, -13.2]];
  for (const [tx, tz] of treeSpots) {
    for (let g = 0; g < 5; g++) {
      const gx = tx + (Math.random() - 0.5) * 4.2;
      const gz = Math.min(tz + (Math.random() - 0.5) * 4.2, -9.3); // pruned back from the glass (it crept in by the bookshelf)
      const mound = leafyBlob(0.6 + Math.random() * 0.5, new THREE.MeshStandardMaterial({ color: "#5e6b3c", map: leafTexture(), roughness: 1 }));
      mound.scale.y = 0.28;
      mound.position.set(gx, 0.16, gz);
      mound.receiveShadow = true;
      scene.add(mound);
      for (let b = 0; b < 12; b++) {
        const blade = bladeMesh(0.45 + Math.random() * 0.7, b % 3 === 0 ? grassBlade3 : b % 2 ? grassBlade : grassBlade2);
        blade.position.set(gx + (Math.random() - 0.5) * 1.35, 0.28 + Math.random() * 0.12, gz + (Math.random() - 0.5) * 1.35);
        blade.rotation.set((Math.random() - 0.5) * 0.85, Math.random() * Math.PI, (Math.random() - 0.5) * 0.85);
        blade.castShadow = true;
        scene.add(blade);
      }
      // seed-heads — thin tall stems with a light tip (the realism tell)
      for (let sd = 0; sd < 2; sd++) {
        const sh = bladeMesh(0.9 + Math.random() * 0.35, grassBlade2, 0.12);
        sh.position.set(gx + (Math.random() - 0.5) * 1.2, 0.28, gz + (Math.random() - 0.5) * 1.2);
        sh.rotation.set((Math.random() - 0.5) * 0.35, Math.random() * Math.PI, (Math.random() - 0.5) * 0.35);
        scene.add(sh);
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 5, 4), new THREE.MeshStandardMaterial({ color: "#b8c489", roughness: 1 }));
        head.scale.set(1, 2.4, 1);
        head.position.set(sh.position.x + 0.07, 1.32, sh.position.z + 0.07);
        head.rotation.copy(sh.rotation);
        scene.add(head);
      }
    }
  }

  // the HERB GARDEN hangs off the railing — raised, delicate, softly colored
  const herbBox = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 0.62), new THREE.MeshStandardMaterial({ color: "#6e4a2c", roughness: 0.85 }));
  herbBox.position.set(5.4, 2.15, -16.45);
  herbBox.castShadow = true;
  scene.add(herbBox);
  for (const hx of [3.85, 6.95]) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 0.1), new THREE.MeshStandardMaterial({ color: "#4a4a52", roughness: 0.45, metalness: 0.6 }));
    bracket.position.set(hx, 2.95, -16.45);
    scene.add(bracket);
  }
  // dainty little plants — thin stems, tiny leaves, whisper flowers
  for (let h = 0; h < 13; h++) {
    const hx = 3.95 + h * 0.25 + (Math.random() - 0.5) * 0.08;
    const hz = -16.45 + (Math.random() - 0.5) * 0.22;
    const stemH = 0.28 + Math.random() * 0.3;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, stemH, 5), new THREE.MeshStandardMaterial({ color: "#5d7a3a", roughness: 0.9 }));
    stem.position.set(hx, 2.42 + stemH / 2, hz);
    scene.add(stem);
    for (let l = 0; l < 3; l++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.05 + Math.random() * 0.03, 6, 4), new THREE.MeshStandardMaterial({ color: ["#8fbf6a", "#6d8a45", "#a8c4b0"][l % 3], roughness: 0.9 }));
      leaf.scale.set(1.6, 0.5, 0.8);
      leaf.position.set(hx + (Math.random() - 0.5) * 0.12, 2.5 + l * stemH * 0.3, hz + (Math.random() - 0.5) * 0.12);
      scene.add(leaf);
    }
    const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.035 + Math.random() * 0.025, 6, 5), new THREE.MeshStandardMaterial({ color: ["#c98fbf", "#e0b45c", "#b86a8a", "#a8c4e0", "#e8d8f0"][h % 5], roughness: 0.85 }));
    bloom.position.set(hx, 2.44 + stemH, hz);
    scene.add(bloom);
  }

  // ---- Walls at the cube edges, ~20% taller (9.6) ----
  const plasCan = document.createElement("canvas");
  plasCan.width = plasCan.height = 128;
  const plasCtx = plasCan.getContext("2d")!;
  plasCtx.fillStyle = "#ffffff";
  plasCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 260; i++) {
    plasCtx.fillStyle = "rgba(" + (Math.random() > 0.5 ? "214,196,166" : "255,251,242") + "," + (0.03 + Math.random() * 0.05).toFixed(3) + ")";
    plasCtx.beginPath();
    plasCtx.arc(Math.random() * 128, Math.random() * 128, 4 + Math.random() * 13, 0, Math.PI * 2);
    plasCtx.fill();
  }
  const plasTex = new THREE.CanvasTexture(plasCan);
  plasTex.colorSpace = THREE.SRGBColorSpace;
  const plaster = new THREE.MeshStandardMaterial({ color: "#e8d8bd", map: plasTex, roughness: 0.9 });
  const beamMat = new THREE.MeshStandardMaterial({ color: "#6e4a2c", roughness: 0.8 });
  const metalPostMat = new THREE.MeshStandardMaterial({ color: "#4a4a52", roughness: 0.45, metalness: 0.6 });
  const stoneChannelMat = new THREE.MeshStandardMaterial({ color: "#8d7a66", roughness: 0.95 });

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 11.5, 17), plaster);
  leftWall.position.set(-10.5, 5.75, -0.2);
  leftWall.receiveShadow = true;
  scene.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 11.5, 17), plaster);
  rightWall.position.set(10.5, 5.75, -0.2);
  rightWall.receiveShadow = true;
  scene.add(rightWall);



  // ---- Railings: far balcony edge + right side + the cliff edge (gap for the waterfall) ----
  const railY = 3.2;
  const addRail = (from: THREE.Vector3, to: THREE.Vector3) => {
    const len = from.distanceTo(to);
    const mid = from.clone().lerp(to, 0.5);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, len), beamMat);
    top.position.copy(mid).setY(railY);
    top.castShadow = true;
    top.lookAt(to.clone().setY(railY));
    scene.add(top);
    const n = Math.max(2, Math.round(len / 1.6));
    for (let i = 0; i <= n; i++) {
      const p = from.clone().lerp(to, i / n);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, railY, 0.18), beamMat);
      post.position.copy(p).setY(railY / 2);
      post.castShadow = true;
      scene.add(post);
    }
  };
  // (the glass walkway is gone — it read as a striped carpet along the rail)

  // glass balustrade across slots 7-8, standing at the ground's edge
  const glassRailMat = new THREE.MeshStandardMaterial({ color: "#cfe8f2", transparent: true, opacity: 0.22, roughness: 0.05, side: THREE.DoubleSide });
  for (let i = 0; i < 7; i++) {
    const gx = -5.28 + i * 2.6; // posts land on the glass-wall mullions
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.2, 0.1), metalPostMat);
    post.position.set(gx, 1.6, -16.95);
    scene.add(post);
    if (i < 6) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.9, 0.08), glassRailMat);
      pane.position.set(gx + 1.3, 1.65, -16.95);
      scene.add(pane);
    }
  }
  const handrail = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.16, 0.22), beamMat);
  handrail.position.set(2.52, 3.2, -16.95);
  scene.add(handrail);
  // (the cliff edges at slot 9 carry no wooden poles — the drop is the point)

  // ---- Zone 9: granite boulders ON THE GROUND with a shallow channel
  // running between them (waterfall parked 2026-10-12 — water runs here later).
  // (the water tray/ribbon is OUT — flowing water will come later)

  // TWO ROCKS STACKED at the head of the channel — the water follows the rock
  const stackLow = rock(1.3, "#8a8279");
  stackLow.position.set(-7.45, 1.05, -10.35); // pushed back — it reached through the glass
  stackLow.rotation.set(0.15, 0.9, 0.1);
  stackLow.castShadow = true;
  scene.add(stackLow);
  const stackHigh = rock(0.95, "#948c82");
  stackHigh.position.set(-7.3, 2.35, -10.45);
  stackHigh.rotation.set(0.42, 1.6, 0.18);
  stackHigh.castShadow = true;
  scene.add(stackHigh);


  // boulders in a NATURAL cluster (water will pour into them later)
  for (let i = 0; i < 18; i++) {
    const t = Math.random();
    const side = Math.random() < 0.5 ? -1 : 1;
    const spread = 1.1 + Math.random() * 1.9 + (Math.random() < 0.3 ? 1.4 : 0);
    const rsize = 0.7 + Math.random() * 1.15;
    const r = rock(rsize, ["#8a8279", "#948c82", "#7d7770"][i % 3]);
    let bx = -7.4 + side * spread;
    let bz = -9.2 - t * 7.2 + (Math.random() - 0.5) * 1.6;
    if (Math.hypot(bx + 1.6, bz + 11.6) < 3.6) bx = -5.6 - Math.random() * 1.8; // clear of the fire
    if (bz > -14.6) bx = Math.min(bx, -5.7); // off the wooden deck
    bz = Math.min(bz, -9.1 - 1.15 * rsize); // NEVER through the window
    r.position.set(bx, 0.35 + Math.random() * 0.35, bz);
    r.rotation.set(Math.random() * 0.5, Math.random() * Math.PI, Math.random() * 0.5);
    r.castShadow = true;
    r.receiveShadow = true;
    scene.add(r);
  }
  // more rocks + moss + little plants around the climb (water comes later)
  for (let i = 0; i < 9; i++) {
    const rsize2 = 0.3 + Math.random() * 0.6;
    const r = rock(rsize2, "#8a8279");
    const rz2 = Math.min(-8.7 - Math.random() * 2.2, -8.85 - rsize2 * 1.1); // clear of the glass
    r.position.set(-10.1 + Math.random() * 3.4, 0.2 + Math.random() * 0.25, rz2);
    r.rotation.set(Math.random() * 0.5, Math.random() * Math.PI, Math.random() * 0.5);
    r.castShadow = true;
    scene.add(r);
  }
  for (let i = 0; i < 9; i++) {
    const moss = leafyBlob(0.38 + Math.random() * 0.4, new THREE.MeshStandardMaterial({ color: i % 2 ? "#5e6b3c" : "#556434", map: leafTexture(), roughness: 1 }));
    moss.scale.y = 0.2 + Math.random() * 0.12;
    moss.position.set(-10 + Math.random() * 3.2, 0.12, Math.max(-10.55, -8.75 - Math.random() * 2.0));
    moss.receiveShadow = true;
    scene.add(moss);
  }
  for (let i = 0; i < 12; i++) {
    const sprout = bladeMesh(0.38 + Math.random() * 0.62, new THREE.MeshStandardMaterial({ color: ["#6d8a45", "#8fbf6a", "#5d7a3a"][i % 3], map: leafTexture(), roughness: 0.95, side: THREE.DoubleSide }), 0.3);
    sprout.position.set(-10.05 + Math.random() * 3.1, 0.3, Math.max(-10.55, -8.8 - Math.random() * 2.0));
    sprout.rotation.set((Math.random() - 0.5) * 0.6, Math.random() * Math.PI, (Math.random() - 0.5) * 0.6);
    sprout.castShadow = true;
    scene.add(sprout);
  }

  // grounded TALUS against the LEFT glass — rocks rest on rocks, nothing
  // floats (Frank 2026-12-31: "right now there's floating rocks")
  for (const [ox, oy, oz, os] of [
    [-9.5, 0.55, -10.05, 1.0], [-8.2, 0.5, -10.2, 0.9], [-6.95, 0.55, -10.1, 0.95],
    [-8.9, 1.15, -9.95, 0.85], [-9.35, 1.25, -9.85, 0.8], [-7.35, 1.1, -10.15, 0.8],
    [-9.45, 1.95, -9.75, 0.7], [-8.35, 1.85, -9.85, 0.68], [-9.55, 2.55, -9.7, 0.55],
  ] as Array<[number, number, number, number]>) {
    const r = rock(os, ["#8a8279", "#948c82", "#7d7770"][Math.floor(Math.random() * 3)]);
    r.position.set(ox, oy, Math.min(oz, -8.95 - os * 0.85)); // never through the window
    r.rotation.set(Math.random() * 0.6, Math.random() * Math.PI, Math.random() * 0.6);
    r.castShadow = true;
    r.receiveShadow = true;
    scene.add(r);
  }

  // a wooden DECK around the fire — dirt steps back, the decking shows
  const deck = new THREE.Group();
  const deckBase = new THREE.Mesh(new THREE.BoxGeometry(8.6, 1.2, 5.6), new THREE.MeshStandardMaterial({ color: "#8a6a48", roughness: 0.85 }));
  deckBase.position.y = -0.25;
  deck.add(deckBase);
  for (let s = 0; s < 7; s++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.05, 0.62), new THREE.MeshStandardMaterial({ color: s % 2 ? "#c9a06a" : "#bf9560", roughness: 0.8 }));
    plank.position.set(0, 0.345, -2.4 + s * 0.8);
    deck.add(plank);
  }
  deck.position.set(-1.2, 0, -11.7);
  deck.receiveShadow = true;
  scene.add(deck);

  // dirt mounds rising where the trees and grass are
  for (const [mx, mz, ms] of [[9.2, -10.1, 1.6], [7.5, -11.8, 1.35], [9.8, -13.2, 1.15], [8.6, -14.6, 1.0]] as Array<[number, number, number]>) {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(ms, 12, 9), new THREE.MeshStandardMaterial({ color: "#7a5c3e", roughness: 1 }));
    mound.scale.y = 0.32;
    mound.position.set(mx, 0.18, mz);
    mound.receiveShadow = true;
    scene.add(mound);
  }

  // (the indoor grass near vent 1 is gone — Frank 2026-10-12)

  // a paved PATH of deck tiles: glass doors -> fire -> rocks (IKEA-tile style)
  const pathTile = (x: number, z: number, rot: number) => {
    const tile = new THREE.Group();
    const tileBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.07, 1.42), new THREE.MeshStandardMaterial({ color: "#7a5c3e", roughness: 0.9 }));
    tileBase.position.y = 0.035;
    tile.add(tileBase);
    for (let s = 0; s < 5; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.055, 0.19), new THREE.MeshStandardMaterial({ color: "#c9a06a", roughness: 0.8 }));
      slat.position.set(0, 0.1, -0.52 + s * 0.26);
      tile.add(slat);
    }
    tile.position.set(x, 0.32, z); // deck-level, clear of the dirt
    tile.rotation.y = rot;
    tile.traverse((c) => {
      const m = c as THREE.Mesh;
      if (m.isMesh) m.receiveShadow = true;
    });
    scene.add(tile);
  };
  const pathPts: Array<[number, number]> = [[0, -9.1], [-0.8, -10.3], [-1.7, -11.4], [-3.1, -11.9], [-4.6, -12.2], [-6.1, -12.6], [-7.3, -13.2]];
  for (let i = 0; i < pathPts.length; i++) {
    const [px, pz] = pathPts[i];
    const nxt = pathPts[Math.min(i + 1, pathPts.length - 1)];
    const rot = Math.atan2(nxt[0] - px, nxt[1] - pz) + (Math.random() - 0.5) * 0.12;
    pathTile(px, pz, rot);
  }
  // a side branch of tiles to the fire seats
  pathTile(0.55, -10.45, 0.35);
  pathTile(1.95, -11.7, Math.PI / 2 + 0.12);
  pathTile(0.55, -12.95, -0.3);

  // a wooden STEP at the glass line — floorboards down to dirt
  const step = new THREE.Mesh(new THREE.BoxGeometry(21, 0.34, 1.25), new THREE.MeshStandardMaterial({ color: "#8a6a48", roughness: 0.85 }));
  step.position.set(0, 0.12, -8.95);
  step.receiveShadow = true;
  step.castShadow = true;
  scene.add(step);
  for (const sz2 of [-9.35, -8.95, -8.55]) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(21, 0.02, 0.06), new THREE.MeshStandardMaterial({ color: "#6e4a2c", roughness: 0.9 }));
    seam.position.set(0, 0.3, sz2);
    scene.add(seam);
  }

  // rocks and shrubs around the water
  for (let i = 0; i < 9; i++) {
    const r = rock(0.35 + Math.random() * 0.75, i % 2 ? "#8a8279" : "#948c82");
    r.position.set(-9.4 + Math.random() * 3.5, 0.3 + Math.random() * 0.35, -13.8 + Math.random() * 2.6);
    r.castShadow = true;
    scene.add(r);
  }
  // shrubs live in the far 7-8 corner now (not growing out of the rocks)
  for (let i = 0; i < 7; i++) {
    const shrub = leafyBlob(0.5 + Math.random() * 0.4, new THREE.MeshStandardMaterial({ color: i % 2 ? "#57713c" : "#49662f", map: leafTexture(), roughness: 1 }));
    shrub.scale.y = 0.75;
    shrub.position.set(5.2 + Math.random() * 3.6, 0.5 + Math.random() * 0.3, -15.2 + Math.random() * 1.6);
    shrub.castShadow = true;
    scene.add(shrub);
  }

  // (the floating crag tower is gone — rocks live on the ground now)

  // ---- A SHEET OF WATER over the climb — flowing down the rocks ----
  // Hierarchy first (Frank 2026-12-31): big base slabs + small top rubble
  // around the established 9-zone climb — sizes must not all match.
  for (const [bx, by, bz, bs] of [
    [-8.2, 0.55, -10.5, 1.15], [-10.05, 0.45, -10.35, 0.95], [-6.95, 0.42, -10.3, 0.8],
    [-8.95, 0.4, -10.65, 0.7], [-7.5, 0.36, -10.55, 0.62], [-9.55, 0.34, -10.5, 0.55],
  ] as Array<[number, number, number, number]>) {
    const slab = rock(bs, "#8a8279", "slab");
    slab.position.set(bx, by, Math.min(bz, -9.15 - bs * 0.85)); // never through the window
    slab.rotation.set(Math.random() * 0.35, Math.random() * Math.PI, Math.random() * 0.35);
    slab.castShadow = true;
    scene.add(slab);
  }
  for (let i = 0; i < 4; i++) {
    const rub = rock(0.3 + Math.random() * 0.35, "#948c82", "rubble");
    rub.position.set(-9.6 + Math.random() * 3.4, 4.6 + Math.random() * 1.6, -9.6 - Math.random() * 0.7);
    rub.castShadow = true;
    scene.add(rub);
  }
  const flowTex = fallTexture();
  const sheetGeo = new THREE.PlaneGeometry(3.4, 7, 12, 22);
  const sPos = sheetGeo.getAttribute("position");
  for (let i = 0; i < sPos.count; i++) {
    const px2 = sPos.getX(i), py2 = sPos.getY(i);
    sPos.setZ(i, Math.sin(px2 * 2.1 + py2 * 0.6) * 0.32 + Math.cos(py2 * 1.7) * 0.28 + (Math.random() - 0.5) * 0.12);
  }
  sheetGeo.computeVertexNormals();
  const waterSheet = new THREE.Mesh(sheetGeo, new THREE.MeshStandardMaterial({
    color: "#9fe0f5", map: flowTex, transparent: true, opacity: 0.78,
    roughness: 0.15, emissive: "#3f93b8", emissiveIntensity: 0.42,
    side: THREE.DoubleSide,
  }));
  // ON the outer rock face (z -10.62) — it used to hide behind the pile at
  // z -9.15 from every outside angle (Frank's photo: no fall visible).
  waterSheet.position.set(-8.55, 3.15, -10.62);
  waterSheet.rotation.set(-0.16, 0, 0.12); // foot leans toward the pool
  scene.add(waterSheet);
  // foam where the fall lands
  for (let i = 0; i < 11; i++) {
    const fa = (i / 11) * Math.PI * 2;
    const foam = new THREE.Mesh(new THREE.SphereGeometry(0.13 + Math.random() * 0.14, 7, 5), new THREE.MeshStandardMaterial({ color: "#dff2f7", roughness: 0.5, transparent: true, opacity: 0.7, emissive: "#bfe6f2", emissiveIntensity: 0.18 }));
    foam.scale.y = 0.42;
    foam.position.set(-8.55 + Math.cos(fa) * (0.62 + Math.random() * 0.4), 0.12, -10.1 + Math.sin(fa) * 0.45);
    foam.userData.bx = foam.position.x; foam.userData.bz = foam.position.z; foam.userData.ph = Math.random();
    scene.add(foam);
    (scene.userData.driftFoam ??= []).push(foam);
  }

  // ---- a little POOL at the sheet's foot — rocks around a cavity of water ----
  for (let i = 0; i < 9; i++) {
    const pa = (i / 9) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
    const pr = 1.3 + Math.random() * 0.6;
    const rs3 = i % 3 === 0 ? 0.72 + Math.random() * 0.3 : 0.3 + Math.random() * 0.28;
    const rr = rock(rs3, "#8a8279");
    rr.position.set(-8.55 + Math.cos(pa) * pr, rs3 > 0.7 ? 0.55 : 0.2, Math.max(-10.55, Math.min(-9.9 + Math.sin(pa) * pr * 0.72, -9.1 - rs3 * 0.85))); // never through the window / over the cut
    rr.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * Math.PI, (Math.random() - 0.5) * 0.4);
    rr.castShadow = true;
    scene.add(rr);
  }
  const shimCanvas = document.createElement("canvas");
  shimCanvas.width = shimCanvas.height = 128;
  const sctx = shimCanvas.getContext("2d")!;
  sctx.fillStyle = "#0a2a3a";
  sctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 26; i++) {
    const sx = Math.random() * 128;
    const sy = Math.random() * 128;
    const sl = 10 + Math.random() * 26;
    sctx.strokeStyle = "rgba(200,235,255," + (0.25 + Math.random() * 0.5).toFixed(2) + ")";
    sctx.lineWidth = 1 + Math.random() * 2;
    sctx.beginPath();
    sctx.moveTo(sx, sy);
    sctx.lineTo(sx + sl, sy + sl * 0.35);
    sctx.stroke();
  }
  const shimmerTex = new THREE.CanvasTexture(shimCanvas);
  shimmerTex.colorSpace = THREE.SRGBColorSpace;
  shimmerTex.wrapS = shimmerTex.wrapT = THREE.RepeatWrapping;
  shimmerTex.repeat.set(1.6, 1.6);
  scene.userData.shimmerTex = shimmerTex;

  const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.11, 20), new THREE.MeshStandardMaterial({ color: "#43a98e", roughness: 0.12, transparent: true, opacity: 0.6, emissive: "#2a8570", emissiveIntensity: 0.3, emissiveMap: shimmerTex }));
  pool.position.set(-8.55, 0.04, -9.9);
  scene.add(pool);
  (scene.userData.ripples ??= []).push({ mesh: pool, base: pool.geometry.attributes.position.array.slice(0) as Float32Array, amp: 0.035, freq: 2.4, speed: 1.6 });
  // ---- THE CLIFF FALL — through the waterfall cut to the plunge pool ----
  // (the parked "flowing water v2": draped displaced sheet + scrolling texture)
  const cliffFallTex = fallTexture();
  const fallGeo = new THREE.PlaneGeometry(4.2, 9.2, 16, 22);
  const fPos = fallGeo.getAttribute("position");
  for (let i = 0; i < fPos.count; i++) {
    const px3 = fPos.getX(i), py3 = fPos.getY(i);
    // wider at the bottom (erosion fan), narrower at the lip; the x-wobble
    // braids the sheet into strands and feathers the edges (Frank 2026-12-31)
    const t3 = (py3 + 4.6) / 9.2;
    const edge = Math.abs(px3) / 2.1;
    const braid = Math.sin(py3 * 0.85 + px3 * 1.7) * 0.34 + Math.sin(py3 * 1.9 + 2.1) * 0.16;
    fPos.setX(i, px3 * (1.05 - 0.25 * t3) * (1 - edge * 0.16) + braid * (0.35 + 0.65 * (1 - edge)));
    // drape: the sheet hugs the cliff — top at the upper pool's lip, foot
    // landing in the plunge pool (replaces the rigid 0.39 lean, Frank 2027-01-01)
    const drape = -1.3 + 3.0 * t3;
    fPos.setZ(i, Math.sin(px3 * 2.3 + py3 * 0.5) * 0.3 + Math.cos(py3 * 1.5) * 0.26 + (Math.random() - 0.5) * 0.12 + drape);
  }
  fallGeo.computeVertexNormals();
  const cliffFall = new THREE.Mesh(fallGeo, new THREE.MeshStandardMaterial({
    color: "#8fd4ec", map: cliffFallTex, transparent: true, opacity: 0.72,
    roughness: 0.15, emissive: "#3f93b8", emissiveIntensity: 0.28,
    side: THREE.DoubleSide,
  }));
  cliffFall.position.set(-7.5, -3.85, -12.9);
  cliffFall.scale.set(1, 1.06, 1);
  cliffFall.rotation.set(0, 0, 0.03); // vertical — the drape lives in the geometry now
  scene.add(cliffFall);
  (scene.userData.fallMaps ??= []).push(cliffFallTex);
  // second flow layer at a different speed — layered depth (Frank 2026-12-31)
  const cliffFallTex2 = fallTexture();
  const cliffFall2 = new THREE.Mesh(fallGeo.clone(), new THREE.MeshStandardMaterial({
    color: "#bfe8f7", map: cliffFallTex2, transparent: true, opacity: 0.35,
    roughness: 0.15, emissive: "#3f93b8", emissiveIntensity: 0.18,
    side: THREE.DoubleSide, depthWrite: false,
  }));
  cliffFall2.position.set(-7.5, -3.85, -12.72); // proud of the first layer
  cliffFall2.scale.set(1, 1.06, 1);
  cliffFall2.rotation.copy(cliffFall.rotation);
  scene.add(cliffFall2);
  (scene.userData.fallMaps2 ??= []).push(cliffFallTex2);
  // side braid peeling off the right edge — water over the right-wall slab
  // ("the dirt can remove or be a proper fall", Frank 2027-01-01)
  const cliffFallTex3 = fallTexture();
  const cliffFall3 = new THREE.Mesh(fallGeo.clone(), new THREE.MeshStandardMaterial({
    color: "#a6ddf0", map: cliffFallTex3, transparent: true, opacity: 0.45,
    roughness: 0.15, emissive: "#3f93b8", emissiveIntensity: 0.2,
    side: THREE.DoubleSide, depthWrite: false,
  }));
  cliffFall3.position.set(-6.15, -3.7, -12.55);
  cliffFall3.scale.set(0.34, 1.02, 1);
  scene.add(cliffFall3);
  (scene.userData.fallMaps2 ??= []).push(cliffFallTex3);
  // foam at the plunge pool — where the fall lands
  for (let i = 0; i < 15; i++) {
    const pa2 = (i / 15) * Math.PI * 2;
    const foam2 = new THREE.Mesh(new THREE.SphereGeometry(0.15 + Math.random() * 0.17, 7, 5), new THREE.MeshStandardMaterial({ color: "#dff2f7", roughness: 0.5, transparent: true, opacity: 0.72, emissive: "#bfe6f2", emissiveIntensity: 0.18 }));
    foam2.scale.y = 0.38;
    foam2.position.set(-7 + Math.cos(pa2) * (1.05 + Math.random() * 0.5), -8.36, -14.6 + Math.sin(pa2) * (1.05 + Math.random() * 0.5));
    foam2.userData.bx = foam2.position.x; foam2.userData.bz = foam2.position.z; foam2.userData.ph = Math.random();
    scene.add(foam2);
    (scene.userData.driftFoam ??= []).push(foam2);
  }
  // fall-base mist — small motes rising from the impact zone (Frank 2026-12-31)
  const mistMotes: THREE.Mesh[] = [];
  for (let i = 0; i < 24; i++) {
    const mote = new THREE.Mesh(new THREE.SphereGeometry(0.05 + Math.random() * 0.09, 7, 5), new THREE.MeshBasicMaterial({ color: "#dff2f7", transparent: true, opacity: 0, depthWrite: false, fog: false }));
    mote.position.set(-7.4 + (Math.random() - 0.5) * 2.4, -8.2 + Math.random() * 1.2, -13.6 + (Math.random() - 0.5) * 1.8);
    mote.userData.baseX = mote.position.x;
    mote.userData.baseY = mote.position.y;
    mote.userData.phase = Math.random();
    mote.userData.drift = 1.6 + Math.random() * 1.2;
    mistMotes.push(mote);
    scene.add(mote);
  }
  scene.userData.mistMotes = mistMotes;

  // ---- Phase 2: strata LEDGES jutting into the canyon channel — the fall
  // is framed by ledges instead of loose pebbles (Frank 2027-01-01 ref photo)
  const ledgeMat = new THREE.MeshStandardMaterial({ color: "#6b6259", map: cliffFaceTexture(), roughness: 1 });
  const ledgeSpec: Array<[number, number, number, number, number, number]> = [
    // [x, y, z, w, depth, rotY] — left wall juts +x, right wall juts -x
    [-9.15, -1.6, -12.4, 1.9, 1.1, 0.18],
    [-6.35, -3.1, -13.6, 1.7, 1.0, -0.22],
    [-9.25, -4.8, -15.1, 1.5, 0.9, 0.12],
    [-6.55, -6.2, -14.2, 1.8, 1.0, -0.16],
    [-9.05, -7.4, -13.2, 1.4, 0.8, 0.22],
    [-6.45, -1.9, -16.2, 1.6, 0.9, -0.12],
  ];
  for (const [lx, ly, lz, lw, ld, lr] of ledgeSpec) {
    const led = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.28, ld), ledgeMat);
    led.position.set(lx, ly, lz);
    led.rotation.set((Math.random() - 0.5) * 0.12, lr, (Math.random() - 0.5) * 0.1);
    led.castShadow = true;
    led.receiveShadow = true;
    scene.add(led);
    // mossy cap on each ledge — heavy green per Frank's call
    const cap = leafyBlob(0.32 + Math.random() * 0.22, new THREE.MeshStandardMaterial({ color: "#4c6b34", map: leafTexture(), roughness: 1 }));
    cap.position.set(lx, ly + 0.2, lz);
    scene.add(cap);
  }
  // hanging tufts over the channel lip (decently heavy greenery)
  for (let i = 0; i < 8; i++) {
    const hang = leafyBlob(0.22 + Math.random() * 0.18, new THREE.MeshStandardMaterial({ color: i % 2 ? "#4c6b34" : "#5d7a3a", map: leafTexture(), roughness: 1 }));
    const side = i % 2 ? -6.0 - Math.random() * 0.6 : -9.5 + Math.random() * 0.6;
    hang.position.set(side, -0.6 - Math.random() * 4.4, -11.4 - Math.random() * 5.2);
    hang.scale.y = 1.5;
    scene.add(hang);
  }
  // ---- anchor boulders half-sunk in the plunge pool (wet-dark tone) ----
  for (const [ax, ay, az, ar] of [[-7.95, -8.35, -13.9, 0.72], [-6.15, -8.4, -15.15, 0.62], [-7.05, -8.28, -13.55, 0.55], [-7.6, -8.32, -15.6, 0.66]] as Array<[number, number, number, number]>) {
    const anchor = rock(ar, "#5f574e");
    anchor.position.set(ax, ay, az);
    anchor.rotation.set((Math.random() - 0.5) * 0.3, Math.random() * Math.PI, (Math.random() - 0.5) * 0.3);
    anchor.castShadow = true;
    scene.add(anchor);
  }

  // more moss and shrubs around the climb
  for (let i = 0; i < 10; i++) {
    const moss2 = leafyBlob(0.35 + Math.random() * 0.5, new THREE.MeshStandardMaterial({ color: i % 2 ? "#5e6b3c" : "#556434", map: leafTexture(), roughness: 1 }));
    moss2.scale.y = 0.22 + Math.random() * 0.12;
    moss2.position.set(-10 + Math.random() * 3.6, 0.14, Math.max(-10.55, -9.2 - Math.random() * 2.6));
    moss2.receiveShadow = true;
    scene.add(moss2);
  }
  // crevice moss climbing the rock stack — tiny tufts tucked on the faces
  for (const [cx2, cy2, cz2] of [[-9.2, 1.2, -9.85], [-8.5, 1.55, -9.8], [-9.35, 1.85, -9.72], [-8.25, 2.15, -9.7], [-9.5, 2.5, -9.6], [-7.6, 1.15, -9.95]] as Array<[number, number, number]>) {
    const tuft = leafyBlob(0.22 + Math.random() * 0.16, new THREE.MeshStandardMaterial({ color: "#556434", map: leafTexture(), roughness: 1 }));
    tuft.scale.y = 0.35;
    tuft.position.set(cx2, cy2, cz2);
    scene.add(tuft);
  }
  for (let i = 0; i < 7; i++) {
    const shrub2 = leafyBlob(0.5 + Math.random() * 0.35, new THREE.MeshStandardMaterial({ color: i % 2 ? "#57713c" : "#49662f", map: leafTexture(), roughness: 1 }));
    shrub2.scale.y = 0.8;
    shrub2.position.set(-10.1 + Math.random() * 3.2, 0.55, Math.max(-10.55, -9.4 - Math.random() * 2.4));
    shrub2.castShadow = true;
    scene.add(shrub2);
    // leaf accents poking out of the blob silhouette
    for (let la = 0; la < 3; la++) {
      const accent = bladeMesh(0.32 + Math.random() * 0.28, new THREE.MeshStandardMaterial({ color: la % 2 ? "#57713c" : "#49662f", map: leafTexture(), roughness: 1, side: THREE.DoubleSide }), 0.26);
      accent.position.set(shrub2.position.x + (Math.random() - 0.5) * 0.8, 0.42 + Math.random() * 0.35, shrub2.position.z + (Math.random() - 0.5) * 0.8);
      accent.rotation.set(Math.PI / 2.7 + (Math.random() - 0.5) * 0.5, Math.random() * Math.PI * 2, 0);
      scene.add(accent);
    }
  }
  // fern fans — broad drooping leaves beside the shrubs (Frank 2026-12-30)
  const fernA = new THREE.MeshStandardMaterial({ color: "#49662f", map: leafTexture(), roughness: 1, side: THREE.DoubleSide });
  const fernB = new THREE.MeshStandardMaterial({ color: "#5d7a3a", map: leafTexture(), roughness: 1, side: THREE.DoubleSide });
  for (let i = 0; i < 4; i++) {
    const fx = -10.1 + Math.random() * 3.2;
    const fz = Math.max(-10.55, -9.3 - Math.random() * 2.4);
    for (let fl = 0; fl < 4; fl++) {
      const frond = bladeMesh(0.55 + Math.random() * 0.45, fl % 2 ? fernA : fernB, 0.42);
      frond.position.set(fx + (Math.random() - 0.5) * 0.5, 0.3, fz + (Math.random() - 0.5) * 0.5);
      frond.rotation.set(Math.PI / 2.6 + (Math.random() - 0.5) * 0.4, fl * 1.6 + Math.random(), 0);
      frond.castShadow = true;
      scene.add(frond);
    }
  }

  // tiny CATCHMENTS between the rocks — where the water trickles down to
  for (const [cx, cy, cz, cr] of [[-8.55, 2.56, -9.9, 0.48], [-9.45, 1.76, -10.05, 0.38], [-8.32, 4.49, -9.72, 0.34]] as Array<[number, number, number, number]>) {
    const pocket = new THREE.Mesh(new THREE.CylinderGeometry(cr, cr, 0.08, 14), new THREE.MeshStandardMaterial({ color: "#43a98e", roughness: 0.12, transparent: true, opacity: 0.6, emissive: "#2a8570", emissiveIntensity: 0.3, emissiveMap: shimmerTex }));
    pocket.position.set(cx, cy, cz);
    scene.add(pocket);
    (scene.userData.ripples ??= []).push({ mesh: pocket, base: pocket.geometry.attributes.position.array.slice(0) as Float32Array, amp: 0.018, freq: 3.2, speed: 1.9 });
  }

  // a thin blue water layer where the rocks meet the soil (far 9 toward the corner)
  const wetLayer = new THREE.Mesh(new THREE.CircleGeometry(2.8, 18), new THREE.MeshStandardMaterial({ color: "#43a98e", roughness: 0.1, transparent: true, opacity: 0.5, emissive: "#1f6f5e", emissiveIntensity: 0.15 }));
  wetLayer.rotation.x = -Math.PI / 2;
  wetLayer.scale.set(1, 0.62, 1);
  wetLayer.position.set(-9.0, 0.02, -11.9);
  scene.add(wetLayer);

  // soil mixed in around the rock pile
  for (const [sx2, sz2, sr2] of [[-8.1, -10.7, 1.15], [-9.7, -11.6, 0.95], [-7.6, -12.5, 0.8], [-9.9, -9.7, 0.7], [-8.9, -13.4, 0.9]] as Array<[number, number, number]>) {
    const soil = new THREE.Mesh(new THREE.CircleGeometry(sr2, 12), new THREE.MeshStandardMaterial({ color: "#6b5236", roughness: 1 }));
    soil.rotation.x = -Math.PI / 2;
    soil.scale.y = 0.68;
    soil.position.set(sx2, 0.045, sz2);
    scene.add(soil);
  }

  // a sunken corner on the very far left — where outward water would drain
  const pitWall = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.05, 0.6, 16), new THREE.MeshStandardMaterial({ color: "#4e3a26", roughness: 1 }));
  pitWall.position.set(-9.75, -0.26, -13.15);
  scene.add(pitWall);
  const pitDark = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.08, 16), new THREE.MeshStandardMaterial({ color: "#241a10", roughness: 1 }));
  pitDark.position.set(-9.75, -0.42, -13.15);
  scene.add(pitDark);
  const pitWater = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 0.06, 14), new THREE.MeshStandardMaterial({ color: "#2f6b5c", roughness: 0.15, transparent: true, opacity: 0.75, emissive: "#8fd0ee", emissiveIntensity: 0.22, emissiveMap: shimmerTex }));
  pitWater.position.set(-9.75, -0.3, -13.15);
  scene.add(pitWater);
  for (const [mz, mr] of [[-0.95, 0.42], [0.85, 0.38], [0.25, 0.34]] as Array<[number, number]>) {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(mr, 10, 8), new THREE.MeshStandardMaterial({ color: "#5c452c", roughness: 1 }));
    mound.scale.y = 0.45;
    mound.position.set(-9.75 + Math.cos(mz * 3) * 1.25, 0.06, -13.15 + mz);
    scene.add(mound);
  }
  // the runnel the water would take out of the rocks toward the pit
  const runnel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 3.1), new THREE.MeshStandardMaterial({ color: "#57412c", roughness: 1 }));
  runnel.position.set(-9.15, 0.035, -11.75);
  runnel.rotation.y = 0.42;
  scene.add(runnel);

  // ---- Into the distance: sun, two ranges, snow caps, lake, clouds, stars ----
  const mountainMat = new THREE.MeshStandardMaterial({ color: "#7c8fa0", roughness: 1, flatShading: true });
  const farMountainMat = new THREE.MeshStandardMaterial({ color: "#a8b8c6", roughness: 1, flatShading: true });
  const snowMat = new THREE.MeshStandardMaterial({ color: "#f2f6f8", roughness: 0.9, flatShading: true });
  // far, hazier range
  for (let i = 0; i < 9; i++) {
    const h = 8 + Math.random() * 9;
    const m = new THREE.Mesh(new THREE.ConeGeometry(14 + Math.random() * 10, h, 5), farMountainMat);
    m.position.set(-85 + i * 20 + Math.random() * 7, h / 2 - 9.6, -135 - Math.random() * 20);
    scene.add(m);
  }
  // near range with snow caps
  for (let i = 0; i < 7; i++) {
    const h = 7 + Math.random() * 10;
    const r = 12 + Math.random() * 9;
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5), mountainMat);
    m.position.set(-55 + i * 18 + Math.random() * 6, h / 2 - 8.6, -105 - Math.random() * 25);
    scene.add(m);
    // snow matched to the cone taper — it hugs the peak (no hats)
    const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.25, h * 0.25, 5), snowMat);
    cap.position.set(m.position.x, m.position.y + h / 2 - h * 0.125, m.position.z);
    scene.add(cap);
  }
  // the sun — low and warm over the lake
  const sun = new THREE.Mesh(new THREE.SphereGeometry(9, 18, 14), new THREE.MeshBasicMaterial({ color: "#fff2c8", transparent: true, fog: false }));
  sun.position.set(22, 26, -125);
  scene.add(sun);
  const sunGlow = new THREE.Mesh(new THREE.SphereGeometry(15, 18, 14), new THREE.MeshBasicMaterial({ color: "#ffe9b0", transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  sunGlow.position.copy(sun.position);
  scene.add(sunGlow);
  scene.userData.sunMat = sun.material;
  scene.userData.sunGlowMat = sunGlow.material;
  const lake = new THREE.Mesh(
    new THREE.PlaneGeometry(280, 140),
    new THREE.MeshStandardMaterial({ color: "#5b93b8", roughness: 0.25, metalness: 0.1 })
  );
  lake.rotation.x = -Math.PI / 2;
  lake.position.set(0, -8.5, -95);
  scene.add(lake);
  const lakeGlow = new THREE.Mesh(new THREE.PlaneGeometry(280, 34), new THREE.MeshBasicMaterial({ color: "#cfe4ef", transparent: true, opacity: 0.32, depthWrite: false }));
  lakeGlow.rotation.x = -Math.PI / 2;
  lakeGlow.position.set(0, -8.35, -138);
  scene.add(lakeGlow);

  const cloudMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, transparent: true, opacity: 0.85 });
  scene.userData.cloudMat = cloudMat; // the night fade lives in main.ts
  for (let i = 0; i < 9; i++) {
    const cloud = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(3 + Math.random() * 2.5, 10, 8), cloudMat);
      s.position.set(j * 3.4 - 3.4, Math.random() * 1.2, Math.random() * 1.6);
      s.scale.y = 0.55; // flat puffs — never a clean ball
      cloud.add(s);
    }
    cloud.position.set(-60 + Math.random() * 120, 30 + Math.random() * 12, -95 - Math.random() * 30);
    scene.add(cloud);
  }

  const starGeo = new THREE.BufferGeometry();
  const starPts: number[] = [];
  for (let i = 0; i < 520; i++) {
    const r = 120 + Math.random() * 30;
    const a = Math.random() * Math.PI * 2;
    const y = 4 + Math.pow(Math.random(), 1.8) * 46; // a band along the horizon — the camera never looks up
    const rr = Math.sqrt(Math.max(1, r * r - y * y));
    starPts.push(Math.cos(a) * rr, y, Math.sin(a) * rr);
  }
  starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPts, 3));
  const starMat = new THREE.PointsMaterial({ color: "#fff7e0", size: 0.7, sizeAttenuation: true, transparent: true, opacity: 0, fog: false });
  scene.add(new THREE.Points(starGeo, starMat));
  scene.userData.starMat = starMat;
  // the moon and its halo — night things
  const moon = new THREE.Mesh(new THREE.CircleGeometry(6, 24), new THREE.MeshBasicMaterial({ color: "#e8eef8", transparent: true, opacity: 0, fog: false }));
  moon.position.set(-32, 30, -120);
  scene.add(moon);
  scene.userData.moonMat = moon.material;
  const moonShadow = new THREE.Mesh(new THREE.CircleGeometry(5.4, 24), new THREE.MeshBasicMaterial({ color: "#101a30", transparent: true, opacity: 0, fog: false }));
  moonShadow.position.set(-29.6, 31.6, -119.4);
  scene.add(moonShadow);
  scene.userData.moonShadowMat = moonShadow.material;
  const moonGlow = new THREE.Mesh(new THREE.SphereGeometry(10.5, 16, 12), new THREE.MeshBasicMaterial({ color: "#b8cce8", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  moonGlow.position.copy(moon.position);
  scene.add(moonGlow);
  scene.userData.moonGlowMat = moonGlow.material;
  return waterSheet;
}
