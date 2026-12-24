import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseReport, topics } from "../src/lib/store-diagnosis/model";
import { checkGeneratedText, hasModelName, readServiceJson } from "../src/lib/service-messages";
import { generateImageWithLine } from "../src/lib/desktop/generation";
import { generateBrandStoryText } from "../src/lib/desktop/brand-story";
import { resolveAvailableUpdate } from "../src/lib/app-update";

const hidden = /gemini|gpt[-_ ]?image|flash[-_ ]?lite|unknown-engine/i;
for (const file of [
  "src/lib/store-diagnosis/analyze.ts", "src/hooks/useStoreDiagnosisWorkspace.ts",
  "src/components/workspace/StoreDiagnosisPage.tsx", "src/components/DetailPagePage.tsx",
  "package.json", "src-tauri/tauri.conf.json",
]) assert.doesNotMatch(readFileSync(file, "utf8"), hidden, file);

const raw = {
  schemaVersion: 1, requestId: "demo", storeName: "Gemini 3.5 Flash Lite",
  items: topics.map(([key], i) => ({
    key, status: "observed", current: i ? "招牌菜没有放在前排。" : "来自 Gemini 的建议",
    advice: "把主打菜放在前排。", evidence: [{text: "gpt-image-2.6", box: [0, 0, 0.1, 0.1]}],
  })),
};
const report = parseReport(raw, "demo");
assert.equal(report.items.length, 8);
assert.doesNotMatch(JSON.stringify(report), hidden);
assert.equal(report.items[1].current, raw.items[1].current);


const leak = "Gemini 3.5 Flash Lite, gpt-image-2.6-flare, unknown-engine";
for (const name of ["ＧＰＴ－Ｉｍａｇｅ－２", "Gemini-3.5-flash-lite", "GPT_Image_2.6", "gPt-Image-2.5"]) {
  assert.ok(hasModelName(name));
  assert.throws(() => checkGeneratedText({ menu: name }), /无关信息/);
}
assert.deepEqual(checkGeneratedText({ menu: "招牌鸡蛋面 12 元" }), { menu: "招牌鸡蛋面 12 元" });
const noLeak = (error: Error) => {
  assert.doesNotMatch(error.message, hidden);
  return true;
};
for (const status of [200, 502]) await assert.rejects(readServiceJson(new Response(leak, { status })), noLeak);
const update = resolveAvailableUpdate({
  id: "desktop", latest_version: "3.0.103", force_update: false, update_enabled: true,
  installer_url: "https://example.invalid/setup.exe", installer_sha256: "a".repeat(64),
  release_notes: "优化截图分析\n" + leak, updated_at: "",
}, "3.0.102");
assert.deepEqual(update?.releaseNotes, ["优化截图分析"]);

const previous = globalThis.window;
let calls = 0;
try {
  Object.assign(globalThis, { window: { __TAURI_INTERNALS__: { invoke: async () => {
    calls++;
    throw "unknown-engine-v99 upstream failed";
  } } } });
  await assert.rejects(generateImageWithLine({ prompt: "招牌面", product_images: [], size: "1024x1024" }), noLeak);
  await assert.rejects(generateBrandStoryText({ store_name: "小店", category: "粉面", thread_id: "thread1" }), noLeak);
  assert.equal(calls, 2);
} finally {
  Object.assign(globalThis, { window: previous });
}
