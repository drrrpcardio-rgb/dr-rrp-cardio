// 3D coronary model checks. Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { SEGMENTS } from "../src/lib/syntax-score.ts";
import { ISOCENTRE, VIEWS, buildSegments, cArmBasis, dist, downstream, heartRadius, surface, surfaceCoords } from "../src/lib/coronary-3d.ts";

test("every SYNTAX segment has a 3D centre-line", () => {
  for (const d of ["right", "left"]) {
    const segs = buildSegments(d);
    assert.equal(segs.length, SEGMENTS.length);
    for (const s of segs) {
      assert.ok(s.points.length >= 3, `${s.id} has too few points`);
      for (const p of s.points) assert.ok(p.every(Number.isFinite), `${s.id} has a bad point`);
    }
  }
});

test("each segment starts where its parent runs, and vessels stay on the heart", () => {
  const segs = new Map(buildSegments("right").map((s) => [s.id, s]));
  for (const s of segs.values()) {
    if (!s.parent) continue;
    const parent = segs.get(s.parent).points;
    const gap = Math.min(...parent.map((p) => dist(p, s.points[0])));
    assert.ok(gap < 2.5, `${s.id} starts ${gap.toFixed(1)} mm from ${s.parent}`);
  }
  for (const s of segs.values()) {
    for (const p of s.points.slice(1)) {
      const [t, phi] = surfaceCoords(p);
      if (t < 0.02 || t > 0.98) continue;
      const out = dist(p, surface(t, phi)) * Math.sign(dist(p, ISOCENTRE) - dist(surface(t, phi), ISOCENTRE));
      assert.ok(out > -3, `${s.id} dips ${out.toFixed(1)} mm into the heart`);
    }
  }
});

test("surface coordinates round-trip", () => {
  for (const [t, phi] of [[0.1, 30], [0.5, 200], [0.8, 300]]) {
    const [t2, phi2] = surfaceCoords(surface(t, phi, 2));
    assert.ok(Math.abs(t2 - t) < 1e-9);
    assert.ok(Math.abs(phi2 - phi) < 1e-6);
  }
  assert.equal(heartRadius(1), 0);
});

test("C-arm basis is orthonormal and LAO looks from the patient's left", () => {
  for (const v of VIEWS) {
    const { d, u, v: up } = cArmBasis(v.alpha, v.beta);
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    assert.ok(Math.abs(dot(d, u)) < 1e-9 && Math.abs(dot(d, up)) < 1e-9 && Math.abs(dot(u, up)) < 1e-9);
  }
  assert.ok(cArmBasis(45, 0).d[0] > 0);
  assert.ok(cArmBasis(0, 30).d[1] > 0);
});

test("downstream follows the tree", () => {
  assert.deepEqual(new Set(downstream("16")), new Set(["16a", "16b", "16c"]));
  assert.ok(downstream("5").includes("8") && downstream("5").includes("14b"));
  assert.ok(!downstream("6").includes("11"));
});
