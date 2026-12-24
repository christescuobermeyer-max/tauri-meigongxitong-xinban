import { strict as assert } from "node:assert";
import { topics, parseReport, checkCopy, editReport, layoutPoints } from "../src/lib/store-diagnosis/model";
import { verifyNumbers } from "../src/lib/store-diagnosis/local";

const items = topics.map(([key]) => ({
  key,
  status: "observed",
  evidence: [{ text: "满50减2", box: [0.1, 0.22, 0.2, 0.04] }],
  current: "满50减2",
  advice: "先算一算成本。",
}));
const data = { schemaVersion: 1, requestId: "demo", items, storeName: "小店" };
assert.throws(() => parseReport(data, "other"));
assert.throws(() => parseReport({ ...data, items: items.slice(0, 2) }, "demo"));
const report = parseReport({ ...data, items: [...items].reverse() }, "demo");
assert.deepEqual(
  report.items.map((i) => i.key),
  topics.map((t) => t[0]),
);
const changed = editReport(report, 2, { current: "第一档满100元" });
assert.equal(report.items[2].current, "满50减2");
assert.ok(checkCopy(changed.items[2]));
assert.ok(checkCopy({ ...items[0], advice: "保证涨单" }));
const partial = parseReport(
  {
    ...data,
    items: [...items.slice(0, 6), items[0], { ...items[6], evidence: [{ text: "套餐", box: [1, 1, 1, 1] }] }],
  },
  "demo",
);
for (const i of [0, 6, 7]) assert.equal(partial.items[i].status, "missing");
const points = layoutPoints(report.items, { x: 40, y: 100, w: 280, h: 650 });
assert.equal(points.length, 8);
for (const [i, pt] of points.entries()) {
  assert.ok(pt && pt.x >= 40 && pt.x <= 320 && pt.y >= 100 && pt.y <= 750);
  for (const other of points.slice(0, i)) assert.ok(other && Math.hypot(pt.x - other.x, pt.y - other.y) >= 26);
}
import { wrap } from "../src/lib/store-diagnosis/render";
import { fitRect, relative } from "../src/lib/store-diagnosis/model";
const r = fitRect(100, 200, { x: 4, y: 8, w: 300, h: 400 });
assert.deepEqual(r, { x: 54, y: 8, w: 200, h: 400 });
assert.deepEqual(relative({ x: 154, y: 208 }, r), { x: 0.5, y: 0.5 });
const sentence = "第一份牛肉面是26.8元，加蛋后28.8元。";
const lines = wrap(sentence, (t) => t.length, 8);
assert.equal(lines.join(""), sentence);
assert.ok(lines.every((s) => s.length <= 8));
assert.ok(lines.some((s) => s.includes("26.8")));
const row = { text: "满50减3", box: [0.1, 0.22, 0.2, 0.04] };
assert.equal(verifyNumbers(report, [row]).items[2].status, "unclear");
assert.equal(verifyNumbers(report, [{ ...row, text: "满50减2" }]).items[2].status, "observed");
assert.equal(verifyNumbers(report, []), report);
assert.equal(verifyNumbers(report, [{ ...row, box: [0.1, 0.8, 0.2, 0.04] }]).items[2].status, "observed");

const copy = parseReport(
  {
    ...data,
    items: items.map((it, i) =>
      i === 3
        ? {
            ...it,
            evidence: [{ text: "评分4.6", box: row.box }],
            current: "评分4.6，评价126条。",
            advice: "把好评置顶。",
          }
        : it,
    ),
  },
  "demo",
);
assert.equal(copy.items[3].status, "unclear");
assert.ok(copy.items[3].current.includes("4.6") && !copy.items[3].current.includes("126"));
assert.ok(!copy.items[3].advice.includes("置顶"));

const outlier = editReport(report, 0, { evidence: [{ text: "招牌", box: [0.04, 0.6, 0.36, 0.12] }] });
assert.equal(layoutPoints(outlier.items, r)[0], null);
const located = editReport(outlier, 0, { point: { x: 0.4, y: 0.13 } });
assert.ok(layoutPoints(located.items, r)[0]);
