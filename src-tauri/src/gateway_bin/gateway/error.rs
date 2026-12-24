use super::*;

pub(crate) struct GatewayError {
    pub(crate) status: StatusCode,
    pub(crate) message: String,
}

impl GatewayError {
    pub(crate) fn unauthorized(message: impl Into<String>) -> Self {
        Self {
            status: StatusCode::UNAUTHORIZED,
            message: message.into(),
        }
    }

    pub(crate) fn bad_request(message: impl Into<String>) -> Self {
        Self {
            status: StatusCode::BAD_REQUEST,
            message: message.into(),
        }
    }

    pub(crate) fn bad_gateway(message: impl Into<String>) -> Self {
        Self {
            status: StatusCode::BAD_GATEWAY,
            message: message.into(),
        }
    }

    pub(crate) fn too_many_requests(message: impl Into<String>) -> Self {
        Self {
            status: StatusCode::TOO_MANY_REQUESTS,
            message: message.into(),
        }
    }
}

impl IntoResponse for GatewayError {
    fn into_response(self) -> Response {
        (
            self.status,
            Json(ErrorResponse {
                error: self.message,
            }),
        )
            .into_response()
    }
}

// 只向客户端返回固定文案。原始错误仍用于服务端换线、限流和统计。
pub(crate) fn service_failure(detail: &str, fallback: &'static str) -> &'static str {
    if detail.contains("未配置") {
        return "服务尚未配置，请联系管理员";
    }
    if detail.contains("过长") || detail.contains("分批整理") {
        return "内容过长，请缩小范围或分批整理";
    }
    if detail.contains("没有从截图") || detail.contains("没有从文字") {
        return "未识别到有效信息，请检查输入内容";
    }
    match crate::line_stats::classify_failure(detail) {
        "内容审核拒绝" => "内容未通过审核，请调整图片或描述",
        "限流" => "请求较多，请稍后再试",
        "超时" => "请求超时，请先确认任务状态，避免重复提交",
        "鉴权/额度" => "服务暂不可用，请联系管理员",
        "连接失败" | "连接中断" => "服务连接中断，请先确认任务状态",
        _ => fallback,
    }
}

#[test]
fn public_failures_never_echo_upstream_details() {
    for detail in ["unknown-engine-v99", "gemini-3.5-flash-lite", "model_not_found: gpt-image-2.6"] {
        assert_eq!(service_failure(detail, "生成失败"), "生成失败");
    }
    assert_eq!(service_failure("content_policy: gpt-image-2", "生成失败"), "内容未通过审核，请调整图片或描述");
}
