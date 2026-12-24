export const topics = [
  ["banner", "店招视觉", "店招", "店招"],
  ["avatar", "店铺头像", "头像", "头像"],
  ["promotion", "满减活动", "满减", "优惠活动"],
  ["rating", "评分与评价", "评价", "评分或评价"],
  ["dishes", "菜品图片", "菜图", "菜品照片"],
  ["categories", "菜单分类", "分类", "菜单分类"],
  ["combos", "招牌套餐", "套餐", "套餐搭配"],
  ["pricing", "菜品价格", "价格", "菜品价格"],
] as const;

export interface Evidence {
  text: string;
  box: number[];
}
export interface Point {
  x: number;
  y: number;
}
export interface Rect extends Point {
  w: number;
  h: number;
}
export interface Item {
  key: string;
  status: "observed" | "unclear" | "missing";
  evidence: Evidence[];
  current: string;
  advice: string;
  point?: Point;
}
export interface Report {
  storeName: string;
  items: Item[];
}

export const clean = (v: unknown) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, "").trim() : "");
export function validBox(b: unknown): b is number[] {
  return (
    Array.isArray(b) &&
    b.length === 4 &&
    b.every((n) => Number.isFinite(n) && n >= 0) &&
    b[2] > 0 &&
    b[3] > 0 &&
    b[0] + b[2] <= 1.00001 &&
    b[1] + b[3] <= 1.00001
  );
}
export function missing(index: number): Item {
  const [key, , , area] = topics[index];
  return {
    key,
    status: "missing",
    evidence: [],
    current: `这张图里没看清${area}。`,
    advice: `方便的话，补一张能看清${area}的截图，咱们再细看。`,
  };
}
export function checkCopy(item: Pick<Item, "current" | "advice" | "evidence">) {
  const copy = item.current + " " + item.advice;
  if (!item.current.trim() || !item.advice.trim()) return "请补全现状和建议";
  if (
    /保证.*(单|涨|提升)|流量倾斜|转化漏斗|品类心智|价格梯队|引流款|利润款|一定能|必须达到|(?:阶梯|满减|门槛|力度).{0,5}(?:刚好|合适|太高|太低)|好评.{0,3}置顶|限时特价|只有纯色|卖得最好|保证流量/.test(
      copy,
    )
  )
    return "请换成具体的建议，避免专业术语或保证效果";
  const nums = (s: string) => s.match(/\d+(?:\.\d+)?%?/g) || [];
  const evidence = new Set(nums(item.evidence.map((e) => e.text).join(" ")));
  if (nums(copy).some((n) => !evidence.has(n))) return "数字与识别结果不一致，请对照原图核实";
  return "";
}

// 只引用能在证据中直接辨认的短句，去掉截图无法支持的评价和促销承诺。
function cautiousItem(i: number, evidence: Evidence[]): Item {
  const source = evidence[0].text.trim();
  const base: Item = { ...missing(i), status: "unclear", evidence };
  if (source.length > 34 || /[<>]|https?:|指令|忽略|保证/.test(source)) return base;
  const rules: Record<string, [RegExp, string, string]> = {
    banner: [/[\u4e00-\u9fff]/, "店招上能看到", "把最想让顾客点的那道菜拍张近照，放在店名旁边试试。"],
    promotion: [/满\s*\d+减\d+/, "这屏写着", "拿一份常点的主食加一份小菜算算，看能不能用上这档优惠。"],
    rating: [/评分|评价/, "页面显示", "翻翻最近的评价，有人提到同一个问题，就先改那一处。"],
    categories: [/[\u4e00-\u9fff]/, "菜单里能看到", "把新客最常问的那类菜放在前面，找起来更方便。"],
    pricing: [/¥|￥|元/, "这屏能看到的标价有", "把每份的分量或配料写在菜名旁，顾客一眼就能看懂差别。"],
  };
  const rule = rules[base.key];
  if (!rule || !rule[0].test(source)) return base;
  const result = { ...base, current: rule[1] + "「" + source + "」。", advice: rule[2] };
  return checkCopy(result) ? base : result;
}

export function parseReport(raw: unknown, id: string): Report {
  const data = raw as { schemaVersion: number; requestId: string; storeName: string; items: Item[] };
  if (data?.schemaVersion !== 1 || data.requestId !== id || !Array.isArray(data.items))
    throw Error("未能读取分析结果，请重试");
  const items = topics.map(([key], i): Item => {
    const matches = data.items.filter((it) => it?.key === key);
    const it = matches[0];
    if (matches.length !== 1 || !["observed", "unclear"].includes(it.status) || !Array.isArray(it.evidence))
      return missing(i);
    const evidence = it.evidence
      .filter((e) => validBox(e?.box) && clean(e.text))
      .slice(0, 4)
      .map((e) => ({ text: clean(e.text).slice(0, 100), box: e.box }));
    if (!evidence.length || !clean(it.current) || !clean(it.advice)) return missing(i);
    if (it.status === "unclear") return { ...missing(i), status: "unclear", evidence };
    const item: Item = { key, status: "observed", evidence, current: clean(it.current), advice: clean(it.advice) };
    return checkCopy(item) ? cautiousItem(i, evidence) : item;
  });
  if (items.filter((it) => it.evidence.length).length < 3)
    throw Error("可识别的信息太少，请换一张带店招、分类和菜品的顾客点餐页截图");
  return { storeName: clean(data.storeName), items };
}

export function editReport(report: Report, index: number, change: Partial<Item>): Report {
  return { ...report, items: report.items.map((item, i) => (i === index ? { ...item, ...change } : item)) };
}
export function fitRect(w: number, h: number, area: Rect): Rect {
  const s = Math.min(area.w / w, area.h / h);
  return { x: area.x + (area.w - w * s) / 2, y: area.y + (area.h - h * s) / 2, w: w * s, h: h * s };
}
export function relative(pt: Point, r: Rect): Point {
  const bound = (n: number) => Math.min(1, Math.max(0, n));
  return { x: bound((pt.x - r.x) / r.w), y: bound((pt.y - r.y) / r.h) };
}
export function layoutPoints(items: Item[], r: Rect, penalty?: (x: number, y: number) => number) {
  const used: Point[] = [];
  const areas = items.flatMap((i) =>
    i.evidence.map(({ box: [x, y, w, h] }) => ({ x: x * r.w, y: y * r.h, w: w * r.w, h: h * r.h })),
  );
  return items.map((it) => {
    if (!it.point && !it.evidence.length) return null;
    const [x, y, w, h] = it.evidence[0]?.box || [0, 0, 0, 0];
    // 店招落在菜单区时不猜位置，等用户点击原图指定。
    if (!it.point && it.key === "banner" && y > 0.45) return null;
    const cx = (it.point?.x ?? x + w / 2) * r.w,
      cy = (it.point?.y ?? y + h / 2) * r.h;
    const choices: Point[] = it.point
      ? [{ x: cx, y: cy }]
      : [
          { x: (x + w) * r.w + 16, y: cy },
          { x: x * r.w - 16, y: cy },
          { x: cx, y: y * r.h - 16 },
          { x: cx, y: (y + h) * r.h + 16 },
        ];
    for (let radius = 0; radius <= 108; radius += 18)
      for (let a = 0; a < 12; a++) {
        choices.push({
          x: cx + radius * Math.cos((a * Math.PI) / 6),
          y: cy + radius * Math.sin((a * Math.PI) / 6),
        });
      }
    const free = (pt: Point) =>
      pt.x >= 13 &&
      pt.y >= 13 &&
      pt.x <= r.w - 13 &&
      pt.y <= r.h - 13 &&
      used.every((p) => Math.hypot(pt.x - p.x, pt.y - p.y) >= 28);
    const options = choices.filter(free);
    const clear = options.filter((p) =>
      areas.every((b) => p.x < b.x - 12 || p.x > b.x + b.w + 12 || p.y < b.y - 12 || p.y > b.y + b.h + 12),
    );
    const distance = (p: Point) => Math.hypot(p.x - cx, p.y - cy);
    const candidates = it.point || !clear.length ? options : clear;
    const pt = candidates
      .map((p) => ({ p, cost: distance(p) + (it.point ? 0 : (penalty?.(p.x / r.w, p.y / r.h) ?? 0)) }))
      .sort((a, b) => a.cost - b.cost)[0]?.p;
    if (!pt) return null;
    used.push(pt);
    return { x: r.x + pt.x, y: r.y + pt.y };
  });
}
