import { ok } from "node:assert/strict";
import { readProjectFile as readFileSync } from "./helpers/source-tree.mjs";

function read(path) {
  return readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
}

const videoCommandsSource = read("src-tauri/src/video_commands.rs");
ok(videoCommandsSource.includes("fn remove_preview_cache_file"), "导出成功后应有删除原始缓存视频的辅助函数");
ok(videoCommandsSource.includes("fn is_removable_preview_file"), "删除前应校验只删缓存目录里的 preview 视频");
ok(videoCommandsSource.includes("preview_path: Option<String>"), "导出命令应接收编辑区原始视频路径");
ok(videoCommandsSource.includes("remove_preview_cache_file(&app, &input_path)"), "远程导出时重新下载的原始视频也应删除");
ok(videoCommandsSource.includes("fn choose_video_export_path"), "应提供更改视频保存文件夹的命令");
ok(videoCommandsSource.includes("set_directory"), "更改保存文件夹时弹窗应定位到当前文件夹");

const libSource = read("src-tauri/src/lib.rs");
ok(libSource.includes("video_commands::choose_video_export_path"), "Tauri 应注册更改保存文件夹命令");

const hookSource = read("src/components/video-signboard/useVideoSignboard.ts");
ok(hookSource.includes("previewPath"), "导出时应把原始视频路径传给 Rust 端删除");
ok(hookSource.includes("choose_video_export_path"), "前端应能调用更改保存文件夹命令");
ok(hookSource.includes("clearEditor()"), "导出成功后应清空编辑区");

const pageSource = read("src/components/video-signboard/VideoSignboardPage.tsx");
ok(pageSource.includes("更改保存文件夹"), "页面应提供更改保存文件夹按钮");
ok(pageSource.includes("changeExportFolder"), "按钮应绑定更改保存文件夹操作");
