import { getBackendGatewayUrl } from "../desktop/gateway";

export async function isCanvasGuideAvailable(signal: AbortSignal) {
  const base = getBackendGatewayUrl();
  if (!base) return true;
  const response = await fetch(`${base}/health`, { signal, cache: "no-store" });
  if (!response.ok) return false;
  const health: { image_edit_canvas_guide?: boolean } = await response.json();
  return health.image_edit_canvas_guide === true;
}
