use crate::*;
use crate::gateway_test_support::*;

#[test]
fn failure_excludes_every_line_of_the_same_provider() {
    for (failed, siblings) in [
        (ImageApiLine::Line2, &["line2", "line3"][..]),
        (ImageApiLine::Line3, &["line2", "line3"][..]),
        (ImageApiLine::Line4, &["line4", "line6"][..]),
        (ImageApiLine::Line6, &["line4", "line6"][..]),
        (ImageApiLine::Line7, &["line7", "line8"][..]),
        (ImageApiLine::Line8, &["line7", "line8"][..]),
        (ImageApiLine::Line9, &["line9", "line10", "line11", "line12"][..]),
        (ImageApiLine::Line10, &["line9", "line10", "line11", "line12"][..]),
        (ImageApiLine::Line11, &["line9", "line10", "line11", "line12"][..]),
        (ImageApiLine::Line12, &["line9", "line10", "line11", "line12"][..]),
    ] {
        let mut tried_lines = HashSet::from([failed.as_str().to_string()]);
        assert!(exclude_same_provider_lines(&mut tried_lines, failed).is_some());
        assert_eq!(
            tried_lines,
            siblings.iter().map(|line| line.to_string()).collect::<HashSet<_>>(),
            "{} 失败后应整组排除同服务商线路",
            failed.as_str()
        );
    }
}

#[test]
fn line5_failure_only_excludes_itself() {
    let mut tried_lines = HashSet::from(["line5".to_string()]);

    assert!(exclude_same_provider_lines(&mut tried_lines, ImageApiLine::Line5).is_none());
    assert_eq!(tried_lines, HashSet::from(["line5".to_string()]));
}

#[test]
fn provider_groups_cover_each_auto_line_at_most_once() {
    let mut seen = HashSet::new();
    for group in PROVIDER_LINE_GROUPS {
        for line in group {
            assert!(seen.insert(*line), "{line} 出现在多个服务商分组里");
            assert!(ImageApiLine::from_str(line).is_some(), "{line} 不是合法线路");
        }
    }
}

#[test]
fn detects_upstream_quota_exhaustion_errors() {
    assert!(is_quota_exhausted_error(
        r#"线路6编辑接口返回 403 Forbidden: {"error":{"message":"预扣费额度失败, 用户剩余额度: ¤0.025000, 需要预扣费额度: ¤0.050000","code":"insufficient_user_quota"}}"#
    ));
    assert!(is_quota_exhausted_error(
        r#"线路5 APIMart接口返回 402 Payment Required: {"error":{"message":"insufficient balance (current: 0.032)"}}"#
    ));
}

#[test]
fn ignores_transient_upstream_errors_for_auto_pause() {
    assert!(!is_quota_exhausted_error(
        "调用线路6编辑接口失败：Connection timed out"
    ));
    assert!(!is_quota_exhausted_error(
        "线路3 vectorengine接口返回 524 <unknown status code>: error code: 524"
    ));
}

#[test]
fn model_not_found_is_not_charged() {
    // 上游明确说没有该模型的可用渠道，请求根本没被处理，可以安全换线。
    assert!(!failure_may_have_been_charged(
        r#"线路6编辑接口返回 503 Service Unavailable: {"error":{"code":"model_not_found","message":"No available channel for model gpt-image-2.5 under group default (distributor)","type":"new_api_error"}}"#
    ));
    assert!(!failure_may_have_been_charged(
        "线路4 manxiaobai接口返回 503 Service Unavailable: No available channel for model gpt-image-2.5"
    ));
}

#[test]
fn marks_ambiguous_upstream_failure_as_maybe_charged() {
    // 结果不确定的错误（可能已扣费）仍然停止换线，避免重复提交。
    assert!(failure_may_have_been_charged(
        "调用线路6编辑接口失败：error sending request；operation timed out"
    ));
    assert!(failure_may_have_been_charged(
        "线路6编辑接口返回 503 Service Unavailable: upstream overloaded"
    ));
    assert!(!failure_may_have_been_charged(
        "线路6编辑接口返回 403 Forbidden: insufficient_user_quota"
    ));
}

#[test]
fn connect_phase_failure_is_not_charged() {
    // 2026-12-05 生产日志原文：连接都没建立，请求没发到上游，可以换服务商。
    assert!(!failure_may_have_been_charged(
        "调用线路6编辑接口失败：error sending request for url (https://api.manxiaobai.online/v1/images/edits)；client error (Connect)；operation timed out"
    ));
    assert!(!failure_may_have_been_charged(
        "调用线路6编辑接口失败：error sending request for url (https://api.manxiaobai.online/v1/images/edits)；client error (Connect)；tcp connect error；Network is unreachable (os error 101)"
    ));
    assert!(!failure_may_have_been_charged(
        "调用线路2编辑接口失败：error sending request；client error (Connect)；dns error；failed to lookup address information"
    ));
}

#[test]
fn failure_after_request_sent_may_be_charged() {
    // 请求已发出后才断开 / 超时，上游可能已扣费，仍然停止。
    assert!(failure_may_have_been_charged(
        "调用线路6编辑接口失败：error sending request for url (https://api.manxiaobai.online/v1/images/edits)；client error (SendRequest)；connection error；Connection timed out (os error 110)"
    ));
    // 上游已出图、只是下载失败，哪怕下载时连不上也不能重来。
    assert!(failure_may_have_been_charged(
        "上游任务已提交，结果下载失败：下载线路9 tk1688编辑远端图片失败：请求图片失败：client error (Connect)"
    ));
}
