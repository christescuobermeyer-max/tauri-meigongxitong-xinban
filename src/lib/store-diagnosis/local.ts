import { missing, validBox, type Evidence, type Report } from "./model";

const numbers = (s: string) => s.match(/\d+(?:\.\d+)?%?/g) ?? [];

// 本机 OCR 只复核证据附近的金额和评分，不替代模型，也不把识别结果再次上传。
export function verifyNumbers(report: Report, rows: Evidence[]): Report {
  if (!rows.length) return report;
  return {
    ...report,
    items: report.items.map((it, i) => {
      if (!["promotion", "rating", "pricing"].includes(it.key) || it.status !== "observed") return it;
      const nearby = rows.filter(
        (row) =>
          validBox(row.box) &&
          it.evidence.some(({ box: [x, y, w, h] }) => {
            const [rx, ry, rw, rh] = row.box;
            return rx < x + w + 0.025 && rx + rw > x - 0.025 && ry < y + h + 0.015 && ry + rh > y - 0.015;
          }),
      );
      const known = new Set(nearby.flatMap((r) => numbers(r.text.replace(/\s/g, ""))));
      if (known.size && numbers(it.current + " " + it.advice).some((n) => !known.has(n))) {
        return { ...missing(i), evidence: it.evidence, status: "unclear" as const };
      }
      return it;
    }),
  };
}
