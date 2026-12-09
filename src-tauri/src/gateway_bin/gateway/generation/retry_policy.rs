//! 生图失败后的换线规则：同服务商整组排除、判断失败是否可能已扣费。
use super::*;

/// 同一服务商的线路（2026-12-05 用户确认）：任一条失败后本次请求整组排除，重试必须换到其他服务商。
/// line5（APIMart）单独一家，不在分组里。
pub(crate) const PROVIDER_LINE_GROUPS: [&[&str]; 4] = [
    &["line2", "line3"],  // Zikl
    &["line4", "line6"],  // 漫小白 manxiaobai
    &["line7", "line8"],  // novaeworld
    &["line9", "line10", "line11", "line12"], // tk1688
];

/// 把失败线路所属服务商的全部线路加入排除集合；返回该组（单独一家时返回 None）。
pub(crate) fn exclude_same_provider_lines(
    tried_lines: &mut HashSet<String>,
    line: ImageApiLine,
) -> Option<&'static [&'static str]> {
    let group = PROVIDER_LINE_GROUPS
        .iter()
        .copied()
        .find(|group| group.contains(&line.as_str()))?;
    for sibling in group {
        tried_lines.insert(sibling.to_string());
    }
    Some(group)
}

/// 这次失败上游是否可能已经扣费（只用于日志统计，不再影响是否重试）。
/// 2026-12-05 用户要求：只要员工没拿到图，不管是否可能已扣费，都换其他服务商自动重试。
/// "没有该模型的可用渠道"、连接阶段就失败（TCP/TLS 没建好、DNS 解析失败）都没发到上游，不会扣费。
pub(crate) fn failure_may_have_been_charged(error: &str) -> bool {
    if error.contains("上游任务已提交") || error.contains("任务超时") {
        return true;
    }
    let lower = error.to_ascii_lowercase();
    let model_unavailable =
        lower.contains("model_not_found") || lower.contains("no available channel");
    http_client::is_ambiguous_upstream_error(error) && !model_unavailable && !is_connect_phase_error(&lower)
}

/// reqwest/hyper 在连接建立前失败时，错误链里带 "client error (Connect)"；DNS 失败带 "dns error"。
/// 请求已发出后的失败是 "client error (SendRequest)" 或读响应超时，不算在这里。
fn is_connect_phase_error(lower: &str) -> bool {
    lower.contains("client error (connect)")
        || lower.contains("dns error")
        || lower.contains("failed to lookup address")
}
