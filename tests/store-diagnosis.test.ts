import { strict as assert } from "node:assert";
import {
  missing,
  topics,
  parseReport,
  checkCopy,
  editReport,
  layoutPoints,
} from "../src/lib/store-diagnosis/model";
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
assert.throws(() => parseReport({ ...data, items: [] }, "demo"));
assert.throws(() => parseReport({ ...data, items: items.map((it) => ({ ...it, status: "missing" })) }, "demo"));
assert.equal(parseReport({ ...data, items: items.slice(0, 2) }, "demo").items.length, 8);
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
for (const i of [0, 7]) assert.equal(partial.items[i].status, "missing");
assert.equal(partial.items[6].status, "unclear");
assert.deepEqual(partial.items[6].evidence, []);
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

// 有真实商品、没有套餐区，也要给出顾客选餐时遇到的问题和具体搭配建议。
const placeholder = /补图|补.{0,12}截图|再细看|没看清|没截到|这屏没看到|无法判断|继续保持|暂无建议/;
const single = { text: "猪肝粉/面(送鸡蛋一个)", box: [0.25, 0.65, 0.45, 0.1] };
const menu = items.map((item) =>
  item.key === "dishes" ? { ...item, evidence: [single], current: "猪肝粉" } : item,
);
function diagnoseCombo(change: Partial<(typeof items)[number]>) {
  return parseReport({ ...data, items: menu.map((it, i) => (i === 6 ? { ...it, ...change } : it)) }, "demo")
    .items[6];
}
const absent = diagnoseCombo({ status: "missing", evidence: [], current: "", advice: "" });
assert.equal(absent.status, "missing");
assert.deepEqual(absent.evidence, []);
assert.match(absent.current + absent.advice, /猪肝|送鸡蛋/);
assert.match(absent.advice, /搭配|配上|组合|单人餐/);
assert.equal(layoutPoints([absent], r)[0], null);

for (const it of [
  ...partial.items.filter((item) => item.status === "missing"),
  verifyNumbers(report, [row]).items[2],
  absent,
  diagnoseCombo({ status: "unclear", evidence: [single], current: "没看清套餐搭配", advice: "请提供清晰截图" }),
  diagnoseCombo({ current: "这屏没看到套餐。", advice: "方便的话补一张能看清套餐的截图，咱们再细看。" }),
  diagnoseCombo({ current: "搭配很好。", advice: "继续保持。" }),
  diagnoseCombo({ current: "套餐搭配合理。", advice: "保持现有做法即可。" }),
  diagnoseCombo({ current: "套餐齐全。", advice: "建议进一步优化套餐搭配。" }),
]) {
  assert.doesNotMatch(it.current + it.advice, placeholder);
  assert.ok(it.current.length > 10 && it.advice.length > 12);
  assert.equal(checkCopy(it), "");
}
const concrete = {
  evidence: [single],
  current: "送蛋写在菜名末尾，顾客还要自己琢磨搭配。",
  advice: "把猪肝粉和鸡蛋同框展示，在菜单前排单列一份单人餐。",
};
for (const status of ["observed", "unclear"]) {
  const combo = diagnoseCombo({ status, ...concrete });
  assert.equal(combo.status, status);
  assert.equal(combo.current, concrete.current);
  assert.equal(combo.advice, concrete.advice);
}
const blurry = diagnoseCombo({ ...concrete, status: "unclear", current: "招牌套餐售价28元。" });
assert.doesNotMatch(blurry.current + blurry.advice, /28/);
const another = parseReport({ ...data, items: items.slice(0, 4) }, "demo");
assert.doesNotMatch(JSON.stringify(another), /猪肝|送鸡蛋/);

for (const [i] of topics.entries()) {
  const fallback = missing(i);
  assert.equal(checkCopy(fallback), "");
  assert.doesNotMatch(fallback.current + fallback.advice, placeholder);
  assert.ok(fallback.current.length <= 38 && fallback.advice.length <= 38);
}
assert.equal(checkCopy({ ...concrete, advice: "给招牌粉补拍一张主料特写，把腰花摆在汤面上。" }), "");
assert.ok(checkCopy({ ...concrete, advice: "建议补充一张套餐截图。" }));
const tea = parseReport(
  {
    ...data,
    items: [
      ...items.slice(0, 4),
      { ...menu[4], current: "茉莉奶茶", evidence: [{ ...single, text: "茉莉奶茶" }] },
    ],
  },
  "demo",
);
assert.match(tea.items[6].advice, /茉莉奶茶/);
assert.doesNotMatch(tea.items[6].advice, /猪肝|鸡蛋|赠蛋/);

// 定位只影响标号，不决定是否出报告。即使全部坐标缺失也保留八项真实分析。
for (const count of [0, 1, 2, 3, 8]) {
  const subset = items.map((it, i) => ({
    ...it,
    status: i < count ? "observed" : "unclear",
    evidence: i < count ? it.evidence : [],
    current: topics[i][1] + "的重点不突出，新客要反复翻找。",
    advice: "把招牌产品放在前排，写清搭配和分量。",
  }));
  const result = parseReport({ ...data, items: subset }, "demo");
  assert.deepEqual(
    result.items.map((it) => it.current),
    subset.map((it) => it.current),
  );
  assert.deepEqual(
    result.items.map((it) => it.advice),
    subset.map((it) => it.advice),
  );
  assert.equal(layoutPoints(result.items, r).filter(Boolean).length, count);
  if (!count) {
    const moved = editReport(result, 6, { point: { x: 0.5, y: 0.5 } });
    assert.ok(layoutPoints(moved.items, r)[6]);
  }
}
const noBox = diagnoseCombo({ ...concrete, evidence: [{ ...single, box: [100, 200, 15, 30] }] });
assert.equal(noBox.advice, concrete.advice);
assert.equal(noBox.status, "unclear");
assert.deepEqual(noBox.evidence, []);
const unconfirmed = diagnoseCombo({ ...concrete, status: "unclear", current: "套餐售价18元。", evidence: [] });
assert.doesNotMatch(unconfirmed.current, /18/);
assert.equal(unconfirmed.advice, concrete.advice);
import { readableFailure } from "../src/lib/store-diagnosis/analyze";
assert.match(readableFailure("截图格式或尺寸不支持，请重新选择图片"), /格式或尺寸/);
assert.match(readableFailure("未识别到单店点餐页，请框选一家店的店名和商品区域"), /单店点餐页/);
assert.match(readableFailure("云端识图未返回有效分析，可先手动编辑，避免重复提交"), /手动编辑/);
assert.doesNotMatch(readableFailure("422"), /清晰/);
assert.match(readableFailure("分析请求较多或正在处理中，请稍后再试"), /请求较多/);
assert.match(readableFailure("截图格式、尺寸或可识别内容不足，请换清晰的顾客点餐页"), /手动编辑/);
assert.throws(() => parseReport({ ...data, items: [{ ...items[0], advice: "" }] }, "demo"));
