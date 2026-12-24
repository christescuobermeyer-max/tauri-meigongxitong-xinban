//! 文案与视觉读图共用专用服务端配置，不使用任何生图凭据。
pub const BASE_URL: &str = "https://api.tk1688.com/v1";
pub const MODEL: &str = "gemini-3.5-flash-lite";

pub fn api_key() -> Result<String, String> {
    std::env::var("TK1688_TEXT_API_KEY")
        .ok()
        .map(|key| key.trim().to_owned())
        .filter(|key| !key.is_empty())
        .ok_or_else(|| "文字识别服务尚未配置，请联系管理员".into())
}
