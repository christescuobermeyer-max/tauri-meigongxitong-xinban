import { callBackendGateway, getBackendGatewayUrl } from "../desktop/gateway";
import { ensureTauriInvoke } from "../desktop/invoke";
import { verifyNumbers } from "./local";
import { parseReport, type Evidence, type Rect } from "./model";

export async function loadScreenshot(file: File) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || !file.size || file.size > 24 * 1024 * 1024)
    throw Error("请选择一张 24 MB 内的 PNG、JPEG 或 WebP 截图");
  const src = URL.createObjectURL(file);
  const img = new Image();
  try {
    img.src = src;
    await img.decode().catch(() => {
      throw Error("图片无法打开，请重新截图");
    });
    if (img.naturalWidth * img.naturalHeight > 36000000 || Math.max(img.naturalWidth, img.naturalHeight) > 16000)
      throw Error("原图过大，请先截取店招和前几道菜");
    return cropScreenshot(img, { x: 0, y: 0, w: 1, h: 1 });
  } finally {
    URL.revokeObjectURL(src);
  }
}
export function cropScreenshot(src: HTMLImageElement | HTMLCanvasElement, r: Rect) {
  const out = document.createElement("canvas");
  const w = Math.round(src.width * r.w),
    h = Math.round(src.height * r.h);
  if (w < 220 || h < 280) throw Error("范围太小，请保留店名、优惠和前几道菜");
  out.width = w;
  out.height = h;
  const ctx = out.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(src, Math.round(src.width * r.x), Math.round(src.height * r.y), w, h, 0, 0, w, h);
  return out;
}
export function readableFailure(e: unknown) {
  const message = String(e);
  if (/登录|401|鉴权/.test(message)) return "登录已失效，请重新登录";
  if (/413|过大/.test(message)) return "截图过大，请先框选单店区域";
  if (/未识别到单店点餐页/.test(message)) return "未识别到单店点餐页，请框选一家店的店名和商品区域";
  if (/422|可识别内容不足|未返回有效分析|502/.test(message))
    return "云端识图未返回有效分析，可先手动编辑，避免重复提交";
  if (/429|重复提交|请求较多|限流/.test(message)) return "请求较多，请稍后再分析";
  if (/400|格式|尺寸/.test(message)) return "截图格式或尺寸不支持，请重新选择图片";
  if (/超时|超过|Timeout|Abort/.test(message)) return "等待超时，上游可能仍在处理，请勿连续提交";
  return "云端识图暂不可用，请检查网络后再试";
}

export async function analyze(image: HTMLCanvasElement, active: () => boolean) {
  const s = Math.min(1, 2560 / Math.max(image.width, image.height));
  const copy = document.createElement("canvas");
  copy.width = Math.round(image.width * s);
  copy.height = Math.round(image.height * s);
  const ctx = copy.getContext("2d")!;
  ctx.drawImage(image, 0, 0, copy.width, copy.height);
  const screenshot = copy.toDataURL("image/jpeg", 0.93);
  if (screenshot.length > 8 * 1024 * 1024) throw Error("截图过大，请先框选单店区域");
  const base = getBackendGatewayUrl();
  if (!base) throw Error("分析服务未配置，请联系管理员");
  const health = await fetch(base + "/health", { cache: "no-store", signal: AbortSignal.timeout(8000) })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  if (!active()) throw Error("已取消");
  if (!health?.ok) throw Error("分析服务暂不可用，请检查网络后重试");
  const options = { timeoutMs: 100000 };
  if (health.store_diagnosis !== true) throw Error("截图分析服务尚未启用，请联系管理员");
  const requestId = crypto.randomUUID();
  const ocr = Promise.race([
    ensureTauriInvoke()<Evidence[]>("read_store_screenshot", { data: screenshot.split(",")[1] }).catch(() => []),
    new Promise<Evidence[]>((resolve) => setTimeout(() => resolve([]), 12000)),
  ]);
  const raw = await callBackendGateway(
    "/api/store-diagnosis",
    { requestId, schemaVersion: 1, screenshot },
    options,
  ).catch((e) => {
    throw Error(readableFailure(e));
  });
  return {
    report: verifyNumbers(parseReport(raw, requestId), await ocr),
    source: "Gemini 3.5 Flash Lite · 截图分析",
  };
}
