//! 各线路成功率统计（后台「线路成功率排行榜」用）。
//!
//! 网关每次把生图请求派给一条线路，结束后调 `record` 记一次：成功 / 失败、耗时、失败类型。
//! 按北京时间每天一桶，保留最近 31 天，写到状态目录的 `line-stats.json`，网关重启不丢。
//! 和 `line_health`（只看最近 10 次、在内存里、用于自动分配）不同，这里只做统计展示，不影响分配。

use chrono::{Duration as ChronoDuration, FixedOffset, NaiveDate, Utc};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::PathBuf;
use std::sync::Mutex;

const KEEP_DAYS: i64 = 31;
/// 统计窗口：(key, 名称, 天数)
const WINDOWS: [(&str, &str, i64); 3] = [("today", "今天", 1), ("7d", "近 7 天", 7), ("30d", "近 30 天", 30)];

#[derive(Debug, Default, Clone, Serialize, Deserialize, PartialEq)]
pub struct LineDayStats {
    pub attempts: u64,
    pub successes: u64,
    pub failures: u64,
    /// 有耗时的成功次数和总耗时，用来算平均出图耗时
    #[serde(default)]
    pub timed_successes: u64,
    #[serde(default)]
    pub success_ms_total: u64,
    #[serde(default)]
    pub failure_kinds: BTreeMap<String, u64>,
}

type Days = BTreeMap<String, BTreeMap<String, LineDayStats>>;

pub struct LineStatsRegistry {
    days: Mutex<Days>,
    persist_path: Option<PathBuf>,
}

#[derive(Debug, Serialize)]
pub struct LineStatsSnapshot {
    /// 北京时间今天的日期 YYYY-MM-DD
    pub today: String,
    pub windows: Vec<LineStatsWindow>,
}

#[derive(Debug, Serialize)]
pub struct LineStatsWindow {
    pub key: &'static str,
    pub label: &'static str,
    /// 窗口起始日期（含）
    pub since: String,
    /// 按成功率从高到低排好；没有派单的线路排最后
    pub rows: Vec<LineStatsRow>,
}

#[derive(Debug, Serialize, PartialEq)]
pub struct LineStatsRow {
    pub line: String,
    pub attempts: u64,
    pub successes: u64,
    pub failures: u64,
    /// 0~1；没有派单时为 None
    pub success_rate: Option<f64>,
    pub avg_success_ms: Option<u64>,
    pub failure_kinds: Vec<FailureKindCount>,
}

#[derive(Debug, Serialize, PartialEq)]
pub struct FailureKindCount {
    pub kind: String,
    pub count: u64,
}

impl LineStatsRegistry {
    pub fn new(persist_path: Option<PathBuf>) -> Self {
        let days = persist_path
            .as_ref()
            .filter(|path| path.exists())
            .and_then(|path| match std::fs::read_to_string(path).map(|text| serde_json::from_str::<Days>(&text)) {
                Ok(Ok(days)) => Some(days),
                Ok(Err(error)) => {
                    eprintln!("[line-stats] 解析 {} 失败：{error}（从空统计开始）", path.display());
                    None
                }
                Err(error) => {
                    eprintln!("[line-stats] 读取 {} 失败：{error}（从空统计开始）", path.display());
                    None
                }
            })
            .unwrap_or_default();
        Self { days: Mutex::new(days), persist_path }
    }

    /// 记一次派单结果。`error` 为失败原因原文，成功时传 None。
    pub fn record(&self, line: &str, latency_ms: u64, error: Option<&str>) {
        self.record_on(today_date(), line, latency_ms, error);
    }

    fn record_on(&self, date: NaiveDate, line: &str, latency_ms: u64, error: Option<&str>) {
        let serialized = {
            let mut days = self.days.lock().expect("line stats mutex poisoned");
            let entry = days
                .entry(date.format("%Y-%m-%d").to_string())
                .or_default()
                .entry(line.to_string())
                .or_default();
            entry.attempts += 1;
            match error {
                None => {
                    entry.successes += 1;
                    entry.timed_successes += 1;
                    entry.success_ms_total += latency_ms;
                }
                Some(error) => {
                    entry.failures += 1;
                    *entry.failure_kinds.entry(classify_failure(error).to_string()).or_default() += 1;
                }
            }
            let oldest = (date - ChronoDuration::days(KEEP_DAYS - 1)).format("%Y-%m-%d").to_string();
            days.retain(|day, _| *day >= oldest);
            self.persist_path.as_ref().map(|_| serde_json::to_string(&*days))
        };
        if let (Some(path), Some(Ok(text))) = (self.persist_path.as_ref(), serialized) {
            // 先写临时文件再改名，避免写到一半网关重启留下坏文件
            let tmp = path.with_extension(format!("json.{}.tmp", uuid::Uuid::new_v4()));
            let result = std::fs::write(&tmp, text).and_then(|_| std::fs::rename(&tmp, path));
            if let Err(error) = result {
                let _ = std::fs::remove_file(&tmp);
                eprintln!("[line-stats] 写入 {} 失败：{error}", path.display());
            }
        }
    }

    /// `lines` 是当前配置的线路（没派过单的也列出来，排在最后）。
    pub fn snapshot(&self, lines: &[&str]) -> LineStatsSnapshot {
        self.snapshot_on(today_date(), lines)
    }

    fn snapshot_on(&self, today: NaiveDate, lines: &[&str]) -> LineStatsSnapshot {
        let days = self.days.lock().expect("line stats mutex poisoned");
        let windows = WINDOWS
            .iter()
            .map(|(key, label, span)| {
                let since = (today - ChronoDuration::days(span - 1)).format("%Y-%m-%d").to_string();
                let mut totals: BTreeMap<String, LineDayStats> =
                    lines.iter().map(|line| (line.to_string(), LineDayStats::default())).collect();
                for (_, per_line) in days.range(since.clone()..) {
                    for (line, stats) in per_line {
                        merge(totals.entry(line.clone()).or_default(), stats);
                    }
                }
                let mut rows: Vec<LineStatsRow> = totals.into_iter().map(|(line, stats)| to_row(line, stats)).collect();
                rows.sort_by(|a, b| {
                    let rate = |row: &LineStatsRow| row.success_rate.unwrap_or(-1.0);
                    rate(b)
                        .partial_cmp(&rate(a))
                        .unwrap_or(std::cmp::Ordering::Equal)
                        .then(b.attempts.cmp(&a.attempts))
                        .then(line_number(&a.line).cmp(&line_number(&b.line)))
                });
                LineStatsWindow { key, label, since, rows }
            })
            .collect();
        LineStatsSnapshot { today: today.format("%Y-%m-%d").to_string(), windows }
    }
}

/// 失败原因归类，排行榜上显示主要失败类型。
pub fn classify_failure(error: &str) -> &'static str {
    let lower = error.to_ascii_lowercase();
    let has = |needles: &[&str]| needles.iter().any(|needle| lower.contains(needle) || error.contains(needle));
    if has(&["client error (connect)", "dns error", "os error 110", "connection refused", "failed to lookup address"]) {
        "连接失败"
    } else if has(&["policy", "guardrails", "moderation", "违反", "安全审核"]) {
        "内容审核拒绝"
    } else if has(&["无法在这个", "无法在此", "upstream_text_reply", "未返回图片", "没有返回图片", "没有图片"]) {
        "模型没出图"
    } else if has(&["timed out", "timeout", "超时"]) {
        "超时"
    } else if has(&["429", "rate limit", "too many requests"]) {
        "限流"
    } else if has(&["401", "403", "auth", "quota", "余额", "额度"]) {
        "鉴权/额度"
    } else if has(&["下载", "404"]) {
        "结果下载失败"
    } else if has(&["500 ", "502", "503", "504", "server_error"]) {
        "上游服务错误"
    } else if has(&["sendrequest", "connection", "decoding response"]) {
        "连接中断"
    } else {
        "其他"
    }
}

fn today_date() -> NaiveDate {
    let beijing = FixedOffset::east_opt(8 * 3600).expect("北京时间时区");
    Utc::now().with_timezone(&beijing).date_naive()
}

fn merge(total: &mut LineDayStats, day: &LineDayStats) {
    total.attempts += day.attempts;
    total.successes += day.successes;
    total.failures += day.failures;
    total.timed_successes += day.timed_successes;
    total.success_ms_total += day.success_ms_total;
    for (kind, count) in &day.failure_kinds {
        *total.failure_kinds.entry(kind.clone()).or_default() += count;
    }
}

fn to_row(line: String, stats: LineDayStats) -> LineStatsRow {
    let mut failure_kinds: Vec<FailureKindCount> = stats
        .failure_kinds
        .into_iter()
        .map(|(kind, count)| FailureKindCount { kind, count })
        .collect();
    failure_kinds.sort_by(|a, b| b.count.cmp(&a.count).then(a.kind.cmp(&b.kind)));
    LineStatsRow {
        line,
        attempts: stats.attempts,
        successes: stats.successes,
        failures: stats.failures,
        success_rate: (stats.attempts > 0).then(|| stats.successes as f64 / stats.attempts as f64),
        avg_success_ms: (stats.timed_successes > 0).then(|| stats.success_ms_total / stats.timed_successes),
        failure_kinds,
    }
}

fn line_number(line: &str) -> u32 {
    line.trim_start_matches("line").parse().unwrap_or(u32::MAX)
}

#[cfg(test)]
#[path = "line_stats_tests.rs"]
mod tests;
