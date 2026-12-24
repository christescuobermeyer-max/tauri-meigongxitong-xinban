import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const file = (name: string) => readFileSync("src-tauri/src/" + name + ".rs", "utf8");
for (const name of ["data_analysis", "menu_design", "product_names", "store_diagnosis", "brand_story/service"]) {
  const src = file(name);
  assert.match(src, /text_model::api_key\(\)/);
  assert.doesNotMatch(
    src,
    /IMAGE_2_API_KEY|MENU_TEXT_|BRAND_STORY_THREAD[1-4]_|zhongzhuan|openlux|DATA_ANALYSIS_TEXT_MODEL/,
  );
  if (name !== "brand_story/service") {
    assert.match(src, /text_model::MODEL/);
    assert.match(src, /text_model::BASE_URL/);
    assert.match(src, /\.bearer_auth\(key\)/);
  }
}
const diag = readFileSync("src/lib/store-diagnosis/analyze.ts", "utf8");
assert.match(diag, /\/api\/store-diagnosis/);
assert.doesNotMatch(diag, /menu-organize|data-analysis-extract|api\.tk1688|TK1688_TEXT_API_KEY/);
