use super::*;

fn day(s: &str) -> NaiveDate {
    NaiveDate::parse_from_str(s, "%Y-%m-%d").unwrap()
}

#[test]
fn ranks_lines_by_success_rate_and_lists_unused_lines_last() {
    let reg = LineStatsRegistry::new(None);
    let today = day("2026-12-07");
    for _ in 0..9 {
        reg.record_on(today, "line7", 40_000, None);
    }
    reg.record_on(today, "line7", 30_000, Some("调用线路7编辑接口失败：client error (Connect)"));
    for _ in 0..4 {
        reg.record_on(today, "line2", 50_000, None);
    }
    let snap = reg.snapshot_on(today, &["line2", "line5", "line7"]);
    let rows = &snap.windows[0].rows;
    assert_eq!(snap.windows[0].key, "today");
    assert_eq!(rows.iter().map(|r| r.line.as_str()).collect::<Vec<_>>(), ["line2", "line7", "line5"]);
    let line7 = &rows[1];
    assert_eq!((line7.attempts, line7.successes, line7.failures), (10, 9, 1));
    assert!((line7.success_rate.unwrap() - 0.9).abs() < 1e-9);
    assert_eq!(line7.avg_success_ms, Some(40_000));
    assert_eq!(line7.failure_kinds, vec![FailureKindCount { kind: "连接失败".into(), count: 1 }]);
    assert_eq!(rows[2].success_rate, None);
}

#[test]
fn windows_cover_today_7_and_30_days() {
    let reg = LineStatsRegistry::new(None);
    reg.record_on(day("2026-12-07"), "line2", 1, None);
    reg.record_on(day("2026-12-01"), "line2", 1, None);
    reg.record_on(day("2026-11-30"), "line2", 1, Some("502 Bad Gateway"));
    let snap = reg.snapshot_on(day("2026-12-07"), &["line2"]);
    let attempts: Vec<u64> = snap.windows.iter().map(|w| w.rows[0].attempts).collect();
    assert_eq!(attempts, [1, 2, 3]);
    assert_eq!(snap.windows[1].since, "2026-12-01");
}

#[test]
fn keeps_only_31_days() {
    let reg = LineStatsRegistry::new(None);
    reg.record_on(day("2026-11-01"), "line2", 1, None);
    reg.record_on(day("2026-12-07"), "line2", 1, None);
    let days = reg.days.lock().unwrap();
    assert_eq!(days.keys().cloned().collect::<Vec<_>>(), ["2026-12-07"]);
}

#[test]
fn persists_and_reloads_from_disk() {
    let dir = std::env::temp_dir().join(format!("line-stats-{}", uuid::Uuid::new_v4()));
    std::fs::create_dir_all(&dir).unwrap();
    let path = dir.join("line-stats.json");
    LineStatsRegistry::new(Some(path.clone())).record_on(day("2026-12-07"), "line9", 46_000, None);
    let reloaded = LineStatsRegistry::new(Some(path));
    let snap = reloaded.snapshot_on(day("2026-12-07"), &[]);
    assert_eq!(snap.windows[0].rows[0].line, "line9");
    assert_eq!(snap.windows[0].rows[0].successes, 1);
    std::fs::remove_dir_all(dir).unwrap();
}

#[test]
fn classifies_real_gateway_errors() {
    let cases = [
        ("调用线路4 manxiaobai接口失败：error sending request；client error (Connect)；Connection timed out", "连接失败"),
        ("调用线路7编辑接口失败：client error (SendRequest)；connection error；Connection timed out (os error 110)", "连接失败"),
        ("线路3编辑接口返回 502 Bad Gateway: {\"error\":{\"message\":\"openai_error\"}}", "上游服务错误"),
        ("线路6编辑接口返回 400 Bad Request: {\"error\":{\"code\":\"upstream_policy_refusal_text\"}}", "内容审核拒绝"),
        ("线路3编辑接口返回 400 Bad Request: {\"error\":{\"message\":\"目前无法在这个聊天中直接生成图片\"}}", "模型没出图"),
        ("上游任务已提交，结果下载失败：图片下载失败：HTTP status client error (404 Not Found)", "结果下载失败"),
        ("线路3编辑接口返回 401: auth_invalid", "鉴权/额度"),
        ("线路2请求超时", "超时"),
    ];
    for (error, kind) in cases {
        assert_eq!(classify_failure(error), kind, "{error}");
    }
}
