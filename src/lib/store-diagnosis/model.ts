import { hasModelName } from "../service-messages";

export const topics = [
  ["banner", "店招视觉", "店招"],
  ["avatar", "店铺头像", "头像"],
  ["promotion", "满减活动", "满减"],
  ["rating", "评分与评价", "评价"],
  ["dishes", "菜品图片", "菜图"],
  ["categories", "菜单分类", "分类"],
  ["combos", "招牌套餐", "套餐"],
  ["pricing", "菜品价格", "价格"],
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
// 缺少可靠定位时，从顾客的选择成本切入，不把页面上的空白推断成全店经营事实。
const suggestions: Record<(typeof topics)[number][0], [string, string]> = {
  banner: [
    "招牌菜的卖点不够突出，新客进店还得翻菜单才知道主打什么。",
    "店招放大招牌产品特写，旁边只留菜名和一个最有吸引力的卖点。",
  ],
  avatar: [
    "顾客在店铺列表里只扫一眼，小头像很难同时讲清店名和特色。",
    "保留一个醒目的品牌标志或招牌产品，缩到列表大小检查辨识度。",
  ],
  promotion: [
    "顾客得自己算点哪些商品更划算，容易在凑单时犹豫。",
    "按一人餐和多人餐分别试算，核过成本后把合适的凑单组合放在前排。",
  ],
  rating: [
    "新客选餐时，光看商家介绍很难判断实际分量和到手品质。",
    "鼓励顾客如实晒图评价，及时回复反馈，优先解决反复提到的问题。",
  ],
  dishes: [
    "顾客靠小图选餐，主料和分量一旦被遮住，相似菜品就难区分。",
    "按实际出餐量拍近照，把各款最有区别的配料放在画面中央。",
  ],
  categories: [
    "第一次进店的顾客不熟悉菜名，逐栏翻找招牌菜容易选花眼。",
    "把招牌推荐排在前面，再按单人餐、多人分享和加购小食分组。",
  ],
  combos: [
    "套餐的搭配卖点不够突出，顾客想点齐一餐还得自己搭。",
    "选一款招牌单品配上小食做成单人餐，菜名写清搭配，配图展示全套。",
  ],
  pricing: [
    "只看标价，顾客很难判断多花的钱能换来哪些配料或分量。",
    "把基础款和升级款相邻展示，在价格旁标清多了什么、适合几人。",
  ],
};

export function missing(index: number): Item {
  const [key] = topics[index];
  const [current, advice] = suggestions[key];
  return { key, status: "missing", evidence: [], current, advice };
}

export function checkCopy(item: Pick<Item, "current" | "advice" | "evidence">) {
  const copy = item.current + " " + item.advice;
  if (!item.current.trim() || !item.advice.trim()) return "请补全现状和建议";
  const deferral =
    /补图|截图|截屏|重截|再细看|(?:补|提供|发|换)(?:一张|张|一份).{0,10}(?:清晰|清楚|照片|图片|资料)|无法(?:判断|分析|识别|确定)|(?:图里|图中|这屏|这页|画面).{0,10}(?:没看到|看不清|没看清|看不到)|没截到|没看清/;
  const vague =
    /^(?:建议)?(?:进一步|适当|持续|继续)?(?:优化|完善|改善|加强|提升|调整)(?:店铺|产品|商品|套餐|菜品|店招|头像|价格|分类|评价|满减|菜单|活动|视觉|用户|整体|图片|的|展示|搭配|设计|管理|结构|体验|效果|力度|吸引力|品质|排序|布局)*[。！!]?$/u;
  if (
    deferral.test(copy) ||
    /暂无(?:问题|建议)|未发现.{0,3}问题|无需(?:调整|改进|优化)|保持现状|继续保持|再接再厉/.test(copy) ||
    /^(?:建议)?(?:保持|维持|延续)(?:目前|现有|当前|原有|良好|的|优势|水平|做法|风格|状态|表现|即可)*[。！!]?$/u.test(
      item.advice.trim(),
    ) ||
    vague.test(item.advice.trim())
  )
    return "请指出顾客点餐时的具体问题，并给出可执行的改法";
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

// 套餐没有独立入口时，可利用本店已识别的单品信息。只引用短菜名，不把它当成已有套餐。
function comboSuggestion(dish?: Item) {
  if (dish?.status !== "observed") return;
  for (const { text } of dish.evidence) {
    const name = text.match(
      /^([\u4e00-\u9fff]{1,9}(?:粉|面|饭|饼|粥|汤|茶|咖啡|汉堡|披萨|鸡排|炸鸡|水饺|馄饨|蛋糕|米线|麻辣烫))(?:[\/／](?:粉|面))?(?=$|[（(￥¥\s])/u,
    )?.[1];
    if (!name || /套餐|组合|双人|指令|忽略|图片|照片|保证/.test(name)) continue;
    const gift = text.match(/[（(]送([\u4e00-\u9fff]{1,6}?)(?:一[个枚份瓶杯])?[）)]$/u)?.[1];
    if (gift && !/指令|忽略|保证|优惠|活动|满减|好评|到店|限时|免费/.test(gift)) {
      return {
        current: `“送${gift}”藏在${name}的菜名末尾，顾客容易错过这份实惠。`,
        advice: `把${name}和${gift}同框展示，单列一款招牌单人餐，放到菜单前排。`,
      };
    }
    return {
      current: `顾客选中${name}后，还得自己琢磨配什么、怎么点更划算。`,
      advice: `围绕${name}设计一款单人套餐，把搭配内容写进菜名，紧挨单品展示。`,
    };
  }
}

function cautiousItem(i: number, evidence: Evidence[]): Item {
  const base: Item = { ...missing(i), status: "unclear", evidence };
  if (base.key === "rating") {
    const score = evidence.find((e) => /^评分[：: ]?[0-5](?:\.\d{1,2})?分?$/.test(e.text));
    if (score) base.current = `仅凭${score.text}，新客还不知道分量和口味是否合适。`;
  }
  return base;
}

function reportText(value: unknown) {
  const text = clean(value);
  return hasModelName(text) ? "" : text;
}

export function parseReport(raw: unknown, id: string): Report {
  const data = raw as { schemaVersion: number; requestId: string; storeName: string; items: Item[] };
  if (data?.schemaVersion !== 1 || data.requestId !== id || !Array.isArray(data.items))
    throw Error("未能读取分析结果，请重试");
  let hasAnalysis = false;
  const items = topics.map(([key], i): Item => {
    const matches = data.items.filter((it) => it?.key === key);
    const it = matches[0];
    if (matches.length !== 1 || !["observed", "unclear"].includes(it.status)) return missing(i);
    const current = reportText(it.current);
    const advice = reportText(it.advice);
    if (!current || !advice) return missing(i);
    hasAnalysis = true;
    const evidence = (Array.isArray(it.evidence) ? it.evidence : [])
      .filter((e) => validBox(e?.box) && reportText(e.text))
      .slice(0, 4)
      .map((e) => ({ text: clean(e.text).slice(0, 100), box: e.box }));
    // 无坐标的文案可以进入报告，标号等销售手动放置。存疑的数字不能连带抹掉另一句建议。
    if (!evidence.length || it.status === "unclear") {
      const fallback = missing(i);
      const safe = (field: "current" | "advice", value: string) =>
        !/\d/.test(value) && !checkCopy({ ...fallback, [field]: value });
      const safeCurrent = safe("current", current);
      const safeAdvice = safe("advice", advice);
      if (!evidence.length && !safeCurrent && !safeAdvice) return fallback;
      return {
        key,
        status: "unclear",
        evidence,
        current: safeCurrent ? current : fallback.current,
        advice: safeAdvice ? advice : fallback.advice,
      };
    }
    const item: Item = { key, status: "observed", evidence, current, advice };
    if (!checkCopy(item)) return item;
    return cautiousItem(i, evidence);
  });
  const combo = items.find((it) => it.key === "combos" && it.status === "missing");
  if (combo) {
    const copy = comboSuggestion(items.find((it) => it.key === "dishes"));
    if (copy && !checkCopy({ ...copy, evidence: [] })) Object.assign(combo, copy);
  }
  if (!hasAnalysis) throw Error("云端未返回有效分析，可先手动编辑，避免重复提交");
  return { storeName: reportText(data.storeName), items };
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
