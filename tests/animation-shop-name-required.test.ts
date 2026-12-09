import { ok } from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

// 动图制作的店铺名称必填（用户 2026-12-09 要求）：不填时两种制作方式的生成按钮都不可用，hook 里也拦住。
const page = read("src/components/workspace/ProductAnimationWorkspacePage.tsx");
ok(page.includes("const shopMissing = !workspace.shopName.trim();"));
ok(page.includes("disabled={!items.length || uploadLocked || shopMissing}"), "图片做动效：没填店名不能生成");
ok(page.includes("shopMissing={shopMissing}"), "视频转动图要拿到店名是否缺失");
ok(page.includes('<span className="pa-required">必填</span>'));
ok(read("src/components/workspace/VideoAnimationPanel.tsx").includes("disabled={!ready || locked || shopMissing}"), "视频转动图：没填店名不能生成");
for (const hook of ["src/hooks/useAnimationStore.ts", "src/hooks/useVideoAnimation.ts"]) {
  ok(read(hook).includes('if (!shopName.trim()) { setError("请先填写店铺名称");return; }'), hook);
}

// 店铺名称和制作方式两张卡片与下方左右两栏同宽对齐。
const css = read("src/styles/product-animation.css");
ok(css.includes(".pa-setup { display: grid; grid-template-columns: 440px minmax(0, 1fr);"));
ok(css.includes(".pa-layout, .pa-setup { grid-template-columns: 380px minmax(0, 1fr); }"));
