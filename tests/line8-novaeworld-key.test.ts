import { equal, ok } from "node:assert/strict";
import { existsSync } from "node:fs";
import { readProjectFile as readFileSync } from "./helpers/source-tree.mjs";

// 线路8（2026-12-05 起）= 与线路7 同一个 novaeworld 域名和模型、单独一个 API Key。
// 旧的 APIMart 官方线路8 已在 2026-06 移除，不能再回来。
const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

const provider = read("src-tauri/src/image_provider.rs");
ok(provider.includes('const LINE8_API_KEY_ENV_KEYS: [&str; 1] = ["IMAGE_2_LINE8_API_KEY"];'), "线路8应读取独立的 IMAGE_2_LINE8_API_KEY");
ok(/ImageApiLine::Line8 => ImageProvider \{\s*api_url: LINE7_API_URL,\s*edit_api_url: Some\(LINE7_EDIT_API_URL\),\s*model: LINE7_MODEL,/.test(provider), "线路8应复用线路7的域名和模型");
ok(!provider.includes("api.apimart.ai"), "不应恢复 APIMart 官方线路");
ok(read("src-tauri/src/api.rs").includes("ImageApiLine::Line7 | ImageApiLine::Line8 | ImageApiLine::Line9 | ImageApiLine::Line10 | ImageApiLine::Line11 | ImageApiLine::Line12"), "线路8带参考图时应和线路7一样走 novaeworld 编辑接口");
ok(!/line8|Line8/.test(read("src-tauri/src/apimart.rs")), "APIMart 实现里不应出现线路8");

ok(
  read("src/lib/balance.ts").includes('{ id: "line8", name: "线路8（novaeworld）", consoleUrl: "https://api.novaeworld.top/console", balanceMode: "api_key", supported: true }'),
  "余额监控应有线路8，和线路7一样用 API Key 查询",
);
const billing = read("src-tauri/src/api_key_billing.rs");
ok(billing.includes('"line8" => Ok(ApiKeyBillingConfig') && billing.includes('["IMAGE_2_LINE8_API_KEY"]'), "网关应用线路8自己的 Key 查 novaeworld 余额");

equal(existsSync(new URL("docs/apimart-official-line8-api.md", root)), false);
equal(existsSync(new URL("supabase/migrations/20260615_add_generation_line8.sql", root)), false);

console.log("line8 novaeworld key contract: OK");
