import { checkGeneratedText, serviceError } from "../service-messages";
import { supabase } from "../supabase";

const BACKEND_GATEWAY_REQUEST_TIMEOUT_MS = 600_000;

export function getBackendGatewayUrl(): string {
  return (import.meta.env?.VITE_BACKEND_GATEWAY_URL ?? "").trim().replace(/\/+$/, "");
}

export async function callBackendGateway<T>(
  path: string,
  body: unknown,
  options: { timeoutMs?: number } = {}
): Promise<T> {
  const baseUrl = getBackendGatewayUrl();
  if (!baseUrl) throw new Error("未配置后端网关地址 VITE_BACKEND_GATEWAY_URL");

  const session = await supabase.auth.getSession();
  const token = session.data.session?.access_token;
  if (!token) throw new Error("登录态已失效，请重新登录后再试");

  const timeoutMs = options.timeoutMs ?? BACKEND_GATEWAY_REQUEST_TIMEOUT_MS;
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  let text: string;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    text = await response.text();
  } catch (error: unknown) {
    if (error instanceof DOMException && error.name === "AbortError") {
      if (path === "/api/generate-image") {
        throw new Error("生图请求等待超时，任务可能仍在云端处理。请先查看历史记录，避免重复提交");
      }
      throw new Error(`后端网关请求超过 ${Math.round(timeoutMs / 1000)} 秒，请稍后重试`);
    }
    throw new Error(path === "/api/generate-image"
      ? "连接中断，请先查看历史记录，避免重复提交"
      : "连接失败，请检查网络后重试");
  } finally {
    window.clearTimeout(timeoutId);
  }

  if (!response.ok) throw serviceError(text, response.status);
  let result: T;
  try {
    result = JSON.parse(text) as T;
  } catch {
    throw new Error("服务返回的数据格式异常，请稍后重试");
  }
  if (result && typeof result === "object" && "error" in result && result.error)
    throw serviceError(JSON.stringify(result.error));
  if (["/api/menu-organize", "/api/product-names-organize", "/api/data-analysis-extract",
    "/api/brand-story-generate-text"].includes(path)) return checkGeneratedText(result);
  return result;
}
