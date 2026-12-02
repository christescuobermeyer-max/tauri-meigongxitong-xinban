import { deepEqual, equal, ok } from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { getPlatform } from "../src/lib/platforms";
import {
  SHOWCASE_DOWNLOAD_SCALE,
  layoutThreePieceShowcase,
  showcaseCaptionSpec,
  showcaseFileName,
  showcaseRatioLabel,
  showcaseTitle,
} from "../src/lib/three-piece-showcase";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const meituan = getPlatform("meituan");
const taobao = getPlatform("taobao");

// 三张都有：第一排头像 + 店招等高并排，第二排整张海报（和 2026-12-02 用户确认的设计稿一致）
const full = layoutThreePieceShowcase({
  avatar: { width: 2048, height: 2048 },
  storefront: { width: 2048, height: 1152 },
  poster: { width: 2048, height: 880 },
});
deepEqual(full.boxes.map((box) => box.kind), ["avatar", "storefront", "poster"]);
const [avatarBox, storefrontBox, posterBox] = full.boxes;
equal(full.width, 2160);
equal(avatarBox.w, avatarBox.h);
equal(avatarBox.h, storefrontBox.h);
equal(avatarBox.y, storefrontBox.y);
equal(storefrontBox.x + storefrontBox.w, 2160 - 90);
equal(posterBox.x, 90);
equal(posterBox.w, 1980);
equal(posterBox.h, Math.round(1980 / (2048 / 880)));
ok(posterBox.y > avatarBox.y + avatarBox.h);
equal(full.height, posterBox.y + posterBox.h + 110 + 230);

// 只生成了部分图：只排有的，单张不超过 1000 高并居中
const avatarOnly = layoutThreePieceShowcase({ avatar: { width: 2048, height: 2048 } });
deepEqual(avatarOnly.boxes, [{ kind: "avatar", x: 580, y: 340, w: 1000, h: 1000 }]);
const posterOnly = layoutThreePieceShowcase({ poster: { width: 2048, height: 880 } });
deepEqual(posterOnly.boxes.map((box) => box.kind), ["poster"]);
equal(posterOnly.boxes[0].y, 340);

equal(showcaseRatioLabel(800, 800), "1:1");
equal(showcaseRatioLabel(692, 390), "16:9");
equal(showcaseRatioLabel(750, 423), "16:9");
equal(showcaseRatioLabel(720, 240), "3:1");
equal(showcaseRatioLabel(2048, 600), "3.4:1");

equal(showcaseCaptionSpec("avatar", meituan), "美团 1:1 · 800×800");
equal(showcaseCaptionSpec("storefront", meituan), "美团 16:9 · 692×390");
equal(showcaseCaptionSpec("poster", meituan), "美团 3:1 · 720×240");
equal(showcaseCaptionSpec("storefront", taobao), "淘宝闪购 16:9 · 750×423");
equal(showcaseCaptionSpec("poster", taobao), "淘宝闪购 3.4:1 · 2048×600");

equal(showcaseTitle("  湘之乐·经典湖南菜 "), "湘之乐·经典湖南菜 · 三件套设计");
equal(showcaseTitle(""), "店铺三件套设计");
equal(showcaseFileName("湘之乐/湖南菜", meituan), "湘之乐_湖南菜_meituan_三件套排版展示.jpg");

// 字体随包：宋体子集控制在 3MB 内，黑体只含图下说明用字
const serif = new URL("../src/assets/fonts/showcase-serif.woff2", import.meta.url);
const sans = new URL("../src/assets/fonts/showcase-sans.woff2", import.meta.url);
ok(existsSync(serif) && statSync(serif).size < 3 * 1024 * 1024);
ok(existsSync(sans) && statSync(sans).size < 100 * 1024);
ok(existsSync(new URL("../src/assets/fonts/OFL-sourcehanserif.txt", import.meta.url)));

// 界面：结果区有「排版预览」，弹窗可切平台、下载展示图，展示图只用内存原图
const resultPanel = read("src/components/ResultPanel.tsx");
ok(resultPanel.includes("<strong>排版预览</strong>"));
ok(resultPanel.includes("ThreePieceShowcaseDialog"));
const dialog = read("src/components/ThreePieceShowcaseDialog.tsx");
ok(dialog.includes("下载展示图"));
ok(dialog.includes("PLATFORMS.map"));
const files = read("src/lib/three-piece-showcase-files.ts");
ok(files.includes("item.rawBase64"));
ok(files.includes('toDataURL("image/jpeg"'));
ok(read("src/components/workspace/ThreePieceWorkspacePage.tsx").includes("onDownloadShowcase={tp.handleDownloadShowcase}"));

// 下载（单独下载和批量下载）都按 2 倍分辨率出高清原图；批量下载连同展示图一共 4 张
equal(SHOWCASE_DOWNLOAD_SCALE, 2);
ok(files.includes("SHOWCASE_DOWNLOAD_SCALE)"));
ok(read("src/lib/save-generated-assets-batch.ts").includes("extraFile.createBase64()"));
const hook = read("src/hooks/useThreePieceWorkspace.ts");
ok(hook.includes("getShowcaseBatchFile({ avatar, storefront, poster }, shopName, platform)"));
ok(/selectedAssetKinds,\s+showcase\s+\)/.test(hook));
ok(resultPanel.includes("const batchMeta = `${selectedLabel} + 展示图`;"));
