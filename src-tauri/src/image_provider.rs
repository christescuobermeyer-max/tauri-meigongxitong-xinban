use serde::Deserialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ReferenceImageJsonField {
    Image,
    ReferenceImages,
}

const LINE2_API_URL: &str = "https://img.zikl.dev/v1/images/generations";
const LINE2_EDIT_API_URL: &str = "https://img.zikl.dev/v1/images/edits";
const LINE2_MODEL: &str = "gpt-image-2.6";
const LINE2_API_KEY_ENV_KEYS: [&str; 2] = ["IMAGE_2_LINE2_API_KEY", "YUNWU_IMAGE_2_LINE2_API_KEY"];

const LINE4_API_URL: &str = "https://api.manxiaobai.online/v1/images/generations";
const LINE4_EDIT_API_URL: &str = "https://api.manxiaobai.online/v1/images/edits";
const LINE4_MODEL: &str = "gpt-image-2.6-flare";
const LINE4_API_KEY_ENV_KEYS: [&str; 3] = [
    "IMAGE_2_LINE4_API_KEY",
    "MANXIAOBAI_IMAGE_2_API_KEY",
    "IMAGE_2_LINE6_API_KEY",
];

const LINE3_API_URL: &str = "https://img.zikl.dev/v1/images/generations";
const LINE3_EDIT_API_URL: &str = "https://img.zikl.dev/v1/images/edits";
const LINE3_MODEL: &str = "gpt-image-2.6";
const LINE3_API_KEY_ENV_KEYS: [&str; 3] = [
    "VECTORENGINE_IMAGE_2_API_KEY",
    "VECTOR_ENGINE_IMAGE_2_API_KEY",
    "IMAGE_2_LINE3_API_KEY",
];

const LINE5_API_URL: &str = "https://api.apib.ai/v1/images/generations";
const LINE5_MODEL: &str = "gpt-image-2";
const LINE5_API_KEY_ENV_KEYS: [&str; 2] = ["APIMART_IMAGE_2_API_KEY", "IMAGE_2_LINE5_API_KEY"];

const LINE6_API_URL: &str = "https://api.manxiaobai.online/v1/images/generations";
const LINE6_EDIT_API_URL: &str = "https://api.manxiaobai.online/v1/images/edits";
const LINE6_MODEL: &str = "gpt-image-2.6-flare";
const LINE6_API_KEY_ENV_KEYS: [&str; 2] = ["MANXIAOBAI_IMAGE_2_API_KEY", "IMAGE_2_LINE6_API_KEY"];

const LINE7_API_URL: &str = "https://api.novaeworld.top/v1/images/generations";
const LINE7_EDIT_API_URL: &str = "https://api.novaeworld.top/v1/images/edits";
const LINE7_MODEL: &str = "gpt-image-2.6";
const LINE7_API_KEY_ENV_KEYS: [&str; 2] = ["NOVA_IMAGE_2_API_KEY", "IMAGE_2_LINE7_API_KEY"];

// line8 = 与 line7 同一个 novaeworld 域名和模型，只是换了一个独立的 API Key（2026-12-05 新增）。
const LINE8_API_KEY_ENV_KEYS: [&str; 1] = ["IMAGE_2_LINE8_API_KEY"];

// line9 = tk1688（2026-12-05 新增），OpenAI 兼容：文生图走 generations，带参考图走 multipart edits（只返回 url）。
const LINE9_API_URL: &str = "https://api.tk1688.com/v1/images/generations";
const LINE9_EDIT_API_URL: &str = "https://api.tk1688.com/v1/images/edits";
const LINE9_MODEL: &str = "gpt-image-2.6";
const LINE9_API_KEY_ENV_KEYS: [&str; 1] = ["IMAGE_2_LINE9_API_KEY"];

// line10 = 与 line9 同一个 tk1688 域名和模型，只是换了一个独立的 API Key（2026-12-05 新增）。
const LINE10_API_KEY_ENV_KEYS: [&str; 1] = ["IMAGE_2_LINE10_API_KEY"];

// line11 = 与 line9 同一个 tk1688 域名，独立的 API Key，模型用 gpt-image-2.5（2026-12-07 新增）。
const LINE11_MODEL: &str = "gpt-image-2.5";
const LINE11_API_KEY_ENV_KEYS: [&str; 1] = ["IMAGE_2_LINE11_API_KEY"];

// line12 = 与 line9 同一个 tk1688 域名，独立的 API Key，模型用 gpt-image-2.6-flare（2026-12-09 新增）。
const LINE12_MODEL: &str = "gpt-image-2.6-flare";
const LINE12_API_KEY_ENV_KEYS: [&str; 1] = ["IMAGE_2_LINE12_API_KEY"];

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
pub enum ImageApiLine {
    #[serde(rename = "auto")]
    Auto,
    #[serde(rename = "line2")]
    Line2,
    #[serde(rename = "line3")]
    Line3,
    #[serde(rename = "line4")]
    Line4,
    #[serde(rename = "line5")]
    Line5,
    #[serde(rename = "line6")]
    Line6,
    #[serde(rename = "line7")]
    Line7,
    #[serde(rename = "line8")]
    Line8,
    #[serde(rename = "line9")]
    Line9,
    #[serde(rename = "line10")]
    Line10,
    #[serde(rename = "line11")]
    Line11,
    #[serde(rename = "line12")]
    Line12,
}

impl Default for ImageApiLine {
    fn default() -> Self {
        Self::Auto
    }
}

impl ImageApiLine {
    pub fn as_str(self) -> &'static str {
        match self {
            ImageApiLine::Auto => "auto",
            ImageApiLine::Line2 => "line2",
            ImageApiLine::Line3 => "line3",
            ImageApiLine::Line4 => "line4",
            ImageApiLine::Line5 => "line5",
            ImageApiLine::Line6 => "line6",
            ImageApiLine::Line7 => "line7",
            ImageApiLine::Line8 => "line8",
            ImageApiLine::Line9 => "line9",
            ImageApiLine::Line10 => "line10",
            ImageApiLine::Line11 => "line11",
            ImageApiLine::Line12 => "line12",
        }
    }

    pub fn from_str(value: &str) -> Option<Self> {
        match value {
            "auto" => Some(ImageApiLine::Auto),
            "line2" => Some(ImageApiLine::Line2),
            "line3" => Some(ImageApiLine::Line3),
            "line4" => Some(ImageApiLine::Line4),
            "line5" => Some(ImageApiLine::Line5),
            "line6" => Some(ImageApiLine::Line6),
            "line7" => Some(ImageApiLine::Line7),
            "line8" => Some(ImageApiLine::Line8),
            "line9" => Some(ImageApiLine::Line9),
            "line10" => Some(ImageApiLine::Line10),
            "line11" => Some(ImageApiLine::Line11),
            "line12" => Some(ImageApiLine::Line12),
            _ => None,
        }
    }
}

pub struct ImageProvider {
    pub api_url: &'static str,
    pub edit_api_url: Option<&'static str>,
    pub model: &'static str,
    pub log_label: &'static str,
    pub user_label: &'static str,
    pub api_key_env_keys: &'static [&'static str],
    pub quality: Option<&'static str>,
    pub format: Option<&'static str>,
    pub reference_image_json_field: ReferenceImageJsonField,
    /// JSON 文生图请求里的 response_format；tk1688 默认只回 url，要 base64 必须显式传 b64_json。
    pub json_response_format: Option<&'static str>,
}

pub fn resolve_image_provider(line: ImageApiLine) -> ImageProvider {
    match line {
        ImageApiLine::Auto => panic!("auto image line must be resolved by backend gateway"),
        ImageApiLine::Line2 => ImageProvider {
            api_url: LINE2_API_URL,
            edit_api_url: Some(LINE2_EDIT_API_URL),
            model: LINE2_MODEL,
            log_label: "image-2:line2",
            user_label: "线路2",
            api_key_env_keys: &LINE2_API_KEY_ENV_KEYS,
            quality: Some("low"),
            format: Some("png"),
            reference_image_json_field: ReferenceImageJsonField::Image,
            json_response_format: None,
        },
        ImageApiLine::Line3 => ImageProvider {
            api_url: LINE3_API_URL,
            edit_api_url: Some(LINE3_EDIT_API_URL),
            model: LINE3_MODEL,
            log_label: "image-2:line3-zikl",
            user_label: "线路3 Zikl",
            api_key_env_keys: &LINE3_API_KEY_ENV_KEYS,
            quality: Some("low"),
            format: Some("png"),
            reference_image_json_field: ReferenceImageJsonField::Image,
            json_response_format: None,
        },
        ImageApiLine::Line4 => ImageProvider {
            api_url: LINE4_API_URL,
            edit_api_url: Some(LINE4_EDIT_API_URL),
            model: LINE4_MODEL,
            log_label: "image-2:line4-manxiaobai",
            user_label: "线路4 manxiaobai",
            api_key_env_keys: &LINE4_API_KEY_ENV_KEYS,
            quality: Some("high"),
            format: Some("png"),
            reference_image_json_field: ReferenceImageJsonField::Image,
            json_response_format: None,
        },
        ImageApiLine::Line5 => ImageProvider {
            api_url: LINE5_API_URL,
            edit_api_url: None,
            model: LINE5_MODEL,
            log_label: "image-2:line5-apimart",
            user_label: "线路5 APIMart",
            api_key_env_keys: &LINE5_API_KEY_ENV_KEYS,
            quality: None,
            format: None,
            reference_image_json_field: ReferenceImageJsonField::Image,
            json_response_format: None,
        },
        ImageApiLine::Line6 => ImageProvider {
            api_url: LINE6_API_URL,
            edit_api_url: Some(LINE6_EDIT_API_URL),
            model: LINE6_MODEL,
            log_label: "image-2:line6-manxiaobai",
            user_label: "线路6 manxiaobai",
            api_key_env_keys: &LINE6_API_KEY_ENV_KEYS,
            quality: Some("high"),
            format: Some("png"),
            reference_image_json_field: ReferenceImageJsonField::Image,
            json_response_format: None,
        },
        ImageApiLine::Line7 => ImageProvider {
            api_url: LINE7_API_URL,
            edit_api_url: Some(LINE7_EDIT_API_URL),
            model: LINE7_MODEL,
            log_label: "image-2:line7-novaeworld",
            user_label: "线路7 novaeworld",
            api_key_env_keys: &LINE7_API_KEY_ENV_KEYS,
            quality: None,
            format: None,
            reference_image_json_field: ReferenceImageJsonField::Image,
            json_response_format: None,
        },
        ImageApiLine::Line8 => ImageProvider {
            api_url: LINE7_API_URL,
            edit_api_url: Some(LINE7_EDIT_API_URL),
            model: LINE7_MODEL,
            log_label: "image-2:line8-novaeworld",
            user_label: "线路8 novaeworld",
            api_key_env_keys: &LINE8_API_KEY_ENV_KEYS,
            quality: None,
            format: None,
            reference_image_json_field: ReferenceImageJsonField::Image,
            json_response_format: None,
        },
        ImageApiLine::Line9 => ImageProvider {
            api_url: LINE9_API_URL,
            edit_api_url: Some(LINE9_EDIT_API_URL),
            model: LINE9_MODEL,
            log_label: "image-2:line9-tk1688",
            user_label: "线路9 tk1688",
            api_key_env_keys: &LINE9_API_KEY_ENV_KEYS,
            quality: None,
            format: None,
            reference_image_json_field: ReferenceImageJsonField::Image,
            json_response_format: Some("b64_json"),
        },
        ImageApiLine::Line10 => ImageProvider {
            api_url: LINE9_API_URL,
            edit_api_url: Some(LINE9_EDIT_API_URL),
            model: LINE9_MODEL,
            log_label: "image-2:line10-tk1688",
            user_label: "线路10 tk1688",
            api_key_env_keys: &LINE10_API_KEY_ENV_KEYS,
            quality: None,
            format: None,
            reference_image_json_field: ReferenceImageJsonField::Image,
            json_response_format: Some("b64_json"),
        },
        ImageApiLine::Line11 => ImageProvider {
            api_url: LINE9_API_URL,
            edit_api_url: Some(LINE9_EDIT_API_URL),
            model: LINE11_MODEL,
            log_label: "image-2:line11-tk1688",
            user_label: "线路11 tk1688",
            api_key_env_keys: &LINE11_API_KEY_ENV_KEYS,
            quality: None,
            format: None,
            reference_image_json_field: ReferenceImageJsonField::Image,
            json_response_format: Some("b64_json"),
        },
        ImageApiLine::Line12 => ImageProvider {
            api_url: LINE9_API_URL,
            edit_api_url: Some(LINE9_EDIT_API_URL),
            model: LINE12_MODEL,
            log_label: "image-2:line12-tk1688",
            user_label: "线路12 tk1688",
            api_key_env_keys: &LINE12_API_KEY_ENV_KEYS,
            quality: None,
            format: None,
            reference_image_json_field: ReferenceImageJsonField::Image,
            json_response_format: Some("b64_json"),
        },
    }
}

#[cfg(test)]
mod tests {
    use super::{resolve_image_provider, ImageApiLine, ReferenceImageJsonField};

    #[test]
    fn line2_uses_zikl_gpt_image_2_provider() {
        let provider = resolve_image_provider(ImageApiLine::Line2);

        assert_eq!(
            provider.api_url,
            "https://img.zikl.dev/v1/images/generations"
        );
        assert_eq!(
            provider.edit_api_url,
            Some("https://img.zikl.dev/v1/images/edits")
        );
        assert_eq!(provider.model, "gpt-image-2.6");
        assert_eq!(provider.log_label, "image-2:line2");
        assert_eq!(provider.api_key_env_keys[0], "IMAGE_2_LINE2_API_KEY");
        assert_eq!(provider.quality, Some("low"));
        assert_eq!(provider.format, Some("png"));
    }

    #[test]
    fn line3_uses_zikl_provider() {
        let provider = resolve_image_provider(ImageApiLine::Line3);

        assert_eq!(
            provider.api_url,
            "https://img.zikl.dev/v1/images/generations"
        );
        assert_eq!(
            provider.edit_api_url,
            Some("https://img.zikl.dev/v1/images/edits")
        );
        assert_eq!(provider.model, "gpt-image-2.6");
        assert_eq!(provider.log_label, "image-2:line3-zikl");
        assert_eq!(provider.quality, Some("low"));
        assert_eq!(provider.format, Some("png"));
        assert_eq!(
            provider.reference_image_json_field,
            ReferenceImageJsonField::Image
        );
    }

    #[test]
    fn line4_uses_manxiaobai_provider() {
        let provider = resolve_image_provider(ImageApiLine::Line4);

        assert_eq!(
            provider.api_url,
            "https://api.manxiaobai.online/v1/images/generations"
        );
        assert_eq!(
            provider.edit_api_url,
            Some("https://api.manxiaobai.online/v1/images/edits")
        );
        assert_eq!(provider.model, "gpt-image-2.6-flare");
        assert_eq!(provider.log_label, "image-2:line4-manxiaobai");
        assert_eq!(provider.user_label, "线路4 manxiaobai");
        assert_eq!(provider.api_key_env_keys[0], "IMAGE_2_LINE4_API_KEY");
        assert_eq!(provider.api_key_env_keys[1], "MANXIAOBAI_IMAGE_2_API_KEY");
        assert_eq!(provider.quality, Some("high"));
        assert_eq!(provider.format, Some("png"));
        assert_eq!(
            provider.api_url,
            resolve_image_provider(ImageApiLine::Line6).api_url
        );
        assert_eq!(
            provider.edit_api_url,
            resolve_image_provider(ImageApiLine::Line6).edit_api_url
        );
    }

    #[test]
    fn line5_uses_apimart_provider() {
        let provider = resolve_image_provider(ImageApiLine::Line5);

        assert_eq!(
            provider.api_url,
            "https://api.apib.ai/v1/images/generations"
        );
        assert_eq!(provider.model, "gpt-image-2");
        assert_eq!(provider.log_label, "image-2:line5-apimart");
        assert_eq!(provider.api_key_env_keys[0], "APIMART_IMAGE_2_API_KEY");
    }

    #[test]
    fn line6_uses_manxiaobai_provider() {
        let provider = resolve_image_provider(ImageApiLine::Line6);

        assert_eq!(
            provider.api_url,
            "https://api.manxiaobai.online/v1/images/generations"
        );
        assert_eq!(
            provider.edit_api_url,
            Some("https://api.manxiaobai.online/v1/images/edits")
        );
        assert_eq!(provider.model, "gpt-image-2.6-flare");
        assert_eq!(provider.log_label, "image-2:line6-manxiaobai");
        assert_eq!(provider.api_key_env_keys[0], "MANXIAOBAI_IMAGE_2_API_KEY");
        assert_eq!(provider.quality, Some("high"));
        assert_eq!(provider.format, Some("png"));
    }

    #[test]
    fn line7_uses_novaeworld_provider() {
        let provider = resolve_image_provider(ImageApiLine::Line7);

        assert_eq!(
            provider.api_url,
            "https://api.novaeworld.top/v1/images/generations"
        );
        assert_eq!(
            provider.edit_api_url,
            Some("https://api.novaeworld.top/v1/images/edits")
        );
        assert_eq!(provider.model, "gpt-image-2.6");
        assert_eq!(provider.log_label, "image-2:line7-novaeworld");
        assert_eq!(provider.api_key_env_keys[0], "NOVA_IMAGE_2_API_KEY");
    }

    #[test]
    fn line8_reuses_line7_endpoint_with_own_key() {
        let line7 = resolve_image_provider(ImageApiLine::Line7);
        let line8 = resolve_image_provider(ImageApiLine::Line8);

        assert_eq!(line8.api_url, line7.api_url);
        assert_eq!(line8.edit_api_url, line7.edit_api_url);
        assert_eq!(line8.model, line7.model);
        assert_eq!(line8.api_key_env_keys, &["IMAGE_2_LINE8_API_KEY"]);
        assert_eq!(ImageApiLine::from_str("line8"), Some(ImageApiLine::Line8));
        assert_eq!(ImageApiLine::Line8.as_str(), "line8");
    }

    #[test]
    fn line9_uses_tk1688_provider() {
        let provider = resolve_image_provider(ImageApiLine::Line9);

        assert_eq!(provider.api_url, "https://api.tk1688.com/v1/images/generations");
        assert_eq!(provider.edit_api_url, Some("https://api.tk1688.com/v1/images/edits"));
        assert_eq!(provider.model, "gpt-image-2.6");
        assert_eq!(provider.api_key_env_keys, &["IMAGE_2_LINE9_API_KEY"]);
        assert_eq!(ImageApiLine::from_str("line9"), Some(ImageApiLine::Line9));
        assert_eq!(provider.json_response_format, Some("b64_json"));
        assert_eq!(resolve_image_provider(ImageApiLine::Line10).json_response_format, Some("b64_json"));
        assert_eq!(resolve_image_provider(ImageApiLine::Line7).json_response_format, None);
    }

    #[test]
    fn line10_reuses_line9_endpoint_with_own_key() {
        let line9 = resolve_image_provider(ImageApiLine::Line9);
        let line10 = resolve_image_provider(ImageApiLine::Line10);

        assert_eq!(line10.api_url, line9.api_url);
        assert_eq!(line10.edit_api_url, line9.edit_api_url);
        assert_eq!(line10.model, line9.model);
        assert_eq!(line10.api_key_env_keys, &["IMAGE_2_LINE10_API_KEY"]);
        assert_eq!(ImageApiLine::from_str("line10"), Some(ImageApiLine::Line10));
        assert_eq!(ImageApiLine::Line10.as_str(), "line10");
    }

    #[test]
    fn line11_reuses_line9_endpoint_with_own_key_and_gpt_image_2_5() {
        let line9 = resolve_image_provider(ImageApiLine::Line9);
        let line11 = resolve_image_provider(ImageApiLine::Line11);

        assert_eq!(line11.api_url, line9.api_url);
        assert_eq!(line11.edit_api_url, line9.edit_api_url);
        assert_eq!(line11.model, "gpt-image-2.5");
        assert_eq!(line11.api_key_env_keys, &["IMAGE_2_LINE11_API_KEY"]);
        assert_eq!(line11.json_response_format, Some("b64_json"));
        assert_eq!(ImageApiLine::from_str("line11"), Some(ImageApiLine::Line11));
        assert_eq!(ImageApiLine::Line11.as_str(), "line11");
    }

    #[test]
    fn line12_reuses_line9_endpoint_with_own_key_and_gpt_image_2_6_flare() {
        let line9 = resolve_image_provider(ImageApiLine::Line9);
        let line12 = resolve_image_provider(ImageApiLine::Line12);

        assert_eq!(line12.api_url, line9.api_url);
        assert_eq!(line12.edit_api_url, line9.edit_api_url);
        assert_eq!(line12.model, "gpt-image-2.6-flare");
        assert_eq!(line12.api_key_env_keys, &["IMAGE_2_LINE12_API_KEY"]);
        assert_eq!(line12.json_response_format, Some("b64_json"));
        assert_eq!(ImageApiLine::from_str("line12"), Some(ImageApiLine::Line12));
        assert_eq!(ImageApiLine::Line12.as_str(), "line12");
    }
}
