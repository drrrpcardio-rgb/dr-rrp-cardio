// SYNTAX score I engine checks. Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SEGMENTS,
  EMPTY_CASE,
  bifurcationType,
  buildReport,
  diseasedVessels,
  impression,
  newLesion,
  scoreCase,
  scoreLesion,
  segWeight,
  tertile,
} from "../src/lib/syntax-score.ts";

const lesion = (segments, extra = {}) => ({ ...newLesion("t", segments), ...extra });

test("segment weights match Sianos 2005, Table 1", () => {
  assert.equal(SEGMENTS.length, 25);
  const right = { 1: 1, 2: 1, 3: 1, 4: 1, 16: 0.5, "16a": 0.5, 5: 5, 6: 3.5, 7: 2.5, 8: 1, 9: 1, "9a": 1, 10: 0.5, "10a": 0.5, 11: 1.5, 12: 1, "12a": 1, "12b": 1, 13: 0.5, 14: 0.5, "14a": 0.5 };
  const left = { 1: 0, 2: 0, 3: 0, 5: 6, 6: 3.5, 7: 2.5, 11: 2.5, 13: 1.5, 14: 1, "14b": 1, 15: 1 };
  for (const [s, w] of Object.entries(right)) assert.equal(segWeight(s, "right"), w, `right ${s}`);
  for (const [s, w] of Object.entries(left)) assert.equal(segWeight(s, "left"), w, `left ${s}`);
  // Segments that do not exist in a system score nothing
  assert.equal(segWeight("15", "right"), 0);
  assert.equal(segWeight("4", "left"), 0);
});

test("non-occlusive lesions score weight × 2; occlusions × 5", () => {
  assert.equal(scoreLesion(lesion(["6"], { severity: 70 }), "right").total, 7);
  assert.equal(scoreLesion(lesion(["6", "7"], { severity: 90 }), "right").total, 12);
  assert.equal(scoreLesion(lesion(["5"], { severity: 50 }), "left").total, 12);
  const to = lesion(["2"], { severity: 100, occlusion: { over3Months: false, bluntStump: false, bridging: false, nonVisibleSegments: 0, sideBranch: "none" } });
  assert.equal(scoreLesion(to, "right").total, 5);
});

test("the non-dominant RCA in left dominance is reported but not scored", () => {
  const rca = lesion(["2"], { severity: 100, heavyCalcification: true });
  assert.equal(scoreLesion(rca, "left").total, 0);
  assert.equal(scoreLesion(rca, "left").scored, false);
  assert.equal(scoreCase([], ["1", "13"], "left").total, 1);
  assert.match(buildReport({ ...EMPTY_CASE, dominance: "left", lesions: [rca] }), /Total occlusion of the mid RCA/);
});

test("lesions under 50% are reported but not scored", () => {
  const r = scoreLesion(lesion(["6"], { severity: 30, heavyCalcification: true }), "right");
  assert.equal(r.scored, false);
  assert.equal(r.total, 0);
});

test("chronic total occlusion adds each adverse feature", () => {
  const to = lesion(["1", "2"], {
    severity: 100,
    occlusion: { over3Months: true, bluntStump: true, bridging: true, nonVisibleSegments: 2, sideBranch: "large" },
  });
  // (1 + 1) × 5 = 10, +1 age, +1 stump, +1 bridging, +2 non-visible, +1 side branch
  assert.equal(scoreLesion(to, "right").total, 16);
});

test("trifurcation, bifurcation and other adverse characteristics", () => {
  assert.equal(scoreLesion(lesion(["5"], { trifurcation: 1 }), "right").total, 10 + 3);
  assert.equal(scoreLesion(lesion(["5"], { trifurcation: 4 }), "right").total, 10 + 6);
  // Medina 1,1,0 is type C (+1); 1,1,1 is type D (+2); angle < 70° adds 1
  assert.equal(scoreLesion(lesion(["6"], { medina: [1, 1, 0] }), "right").total, 7 + 1);
  assert.equal(scoreLesion(lesion(["6"], { medina: [1, 1, 1], angulationUnder70: true }), "right").total, 7 + 2 + 1);
  // A bifurcation with no disease (0,0,0) is not a bifurcation lesion, so the angle does not count either
  assert.equal(scoreLesion(lesion(["6"], { medina: [0, 0, 0], angulationUnder70: true }), "right").total, 7);
  const all = lesion(["1"], { aortoOstial: true, severeTortuosity: true, lengthOver20: true, heavyCalcification: true, thrombus: true });
  assert.equal(scoreLesion(all, "right").total, 2 + 1 + 2 + 1 + 2 + 1);
});

test("Medina to SYNTAX bifurcation type", () => {
  const map = { "100": "A", "010": "B", "110": "C", "111": "D", "001": "E", "101": "F", "011": "G", "000": null };
  for (const [k, t] of Object.entries(map)) assert.equal(bifurcationType(k.split("").map(Number)), t, k);
});

test("diffuse disease adds 1 per segment; tertiles", () => {
  const c = scoreCase([lesion(["6"])], ["8", "10", "8"], "right");
  assert.equal(c.total, 7 + 2);
  assert.equal(tertile(22), "low");
  assert.equal(tertile(22.5), "intermediate");
  assert.equal(tertile(32), "intermediate");
  assert.equal(tertile(33), "high");
});

test("a worked three-vessel case", () => {
  // LM 50% (Medina 1,1,1 → type D +2, heavy calcium +2): 5×2 + 4 = 14
  // Prox–mid LAD 90%, length > 20 mm: (3.5 + 2.5)×2 + 1 = 13
  // Mid RCA chronic occlusion, blunt stump: 1×5 + 1 + 1 = 7
  // Diffuse disease in segment 13: +1
  const lesions = [
    lesion(["5"], { severity: 50, medina: [1, 1, 1], heavyCalcification: true }),
    lesion(["6", "7"], { severity: 90, lengthOver20: true }),
    lesion(["2"], { severity: 100, occlusion: { over3Months: true, bluntStump: true, bridging: false, nonVisibleSegments: 0, sideBranch: "none" } }),
  ];
  const s = scoreCase(lesions, ["13"], "right");
  assert.equal(s.total, 35);
  assert.equal(s.tertile, "high");

  const c = { ...EMPTY_CASE, lesions, diffuse: ["13"] };
  assert.deepEqual([...diseasedVessels(c)].sort(), ["LAD", "LM", "RCA"]);
  assert.equal(impression(c), "Significant left main disease with double vessel disease");
  const report = buildReport(c);
  assert.match(report, /SYNTAX score I: 35 \(high\)/);
  assert.match(report, /Total occlusion of the mid RCA \(segment 2\)/);
  assert.match(report, /Left circumflex \(LCx\):\n {2}Diffusely diseased/);
});

test("an empty case reads as normal coronaries", () => {
  assert.equal(impression(EMPTY_CASE), "Normal epicardial coronary arteries");
  assert.match(buildReport(EMPTY_CASE), /SYNTAX score I: 0 \(low\)/);
});
