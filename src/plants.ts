import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Outdoor plants — organic silhouettes instead of perfect spheres/cones.
// Call sites keep owning their materials (color drives hue, leafTexture adds
// the mottle); these builders only shape geometry and hand back ONE mesh
// (merged, so a clump stays a single draw call).

// A foliage clump: 5-8 lumpy spheres merged. The surface lumps + off-center
// satellites are what kill the "perfect ball" read.
export function leafyBlob(radius: number, material: THREE.Material): THREE.Mesh {
  const parts: THREE.BufferGeometry[] = [];
  const n = 5 + Math.floor(Math.random() * 4);
  for (let i = 0; i < n; i++) {
    const r = radius * (0.5 + Math.random() * 0.45);
    const g = new THREE.SphereGeometry(r, 8, 6);
    // per-lobe squash — never a round silhouette (pass 3, 2026-12-30)
    g.scale(1 + (Math.random() - 0.5) * 0.5, 0.7 + Math.random() * 0.6, 1 + (Math.random() - 0.5) * 0.5);
    const p = g.getAttribute("position");
    for (let v = 0; v < p.count; v++) {
      // two-frequency noise: broad lobes + fine lumps (was uniform +-14%)
      const x = p.getX(v), y = p.getY(v), z = p.getZ(v);
      const broad = Math.sin(x * 2.1 + i) * Math.sin(z * 1.7 + y * 1.3) * 0.22;
      const fine = (Math.random() - 0.5) * 0.34;
      const k = 1 + broad + fine;
      p.setXYZ(v, x * k, y * k, z * k);
    }
    g.computeVertexNormals();
    const ang = Math.random() * Math.PI * 2;
    const dist = i === 0 ? 0 : radius * (0.2 + Math.random() * 0.5);
    g.translate(Math.cos(ang) * dist, (Math.random() - 0.45) * radius * 0.6, Math.sin(ang) * dist);
    parts.push(g);
  }
  const merged = mergeGeometries(parts, false) as THREE.BufferGeometry;
  parts.forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// A grass blade — curved tapered ribbon standing from y=0. Material should be
// DoubleSide (a plane seen edge-on vanishes otherwise).
export function bladeMesh(height: number, material: THREE.Material, width = 0.22): THREE.Mesh {
  const g = new THREE.PlaneGeometry(width, height, 1, 5);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + height / 2) / height; // 0 at the base, 1 at the tip
    p.setX(i, p.getX(i) * (1 - t * 0.9)); // taper to a point
    p.setZ(i, p.getZ(i) + t * t * height * 0.32); // bend back
    p.setY(i, p.getY(i) + height / 2); // stand on the ground
  }
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.castShadow = true;
  return mesh;
}