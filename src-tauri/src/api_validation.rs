use crate::image_generation_request::GenerateRequest;
use crate::image_provider::ImageApiLine;

const MAX_REFERENCE_IMAGES: usize = 7;

pub fn validate_generate_request(req: &GenerateRequest) -> Result<(), String> {
    for reference in &req.product_images {
        if reference.starts_with("http://") || reference.starts_with("https://") {
            crate::reference_image::download::validate_url(reference)?;
        }
    }
    if req.product_images.len() > MAX_REFERENCE_IMAGES {
        return Err(format!(
            "产品图最多支持 {MAX_REFERENCE_IMAGES} 张，请删除多余图片后重试"
        ));
    }
    if !is_supported_size_for_line(req) {
        return Err(format!("不支持的尺寸：{}", req.size));
    }
    Ok(())
}

fn is_supported_size_for_line(req: &GenerateRequest) -> bool {
    match req.api_line {
        ImageApiLine::Auto => false,
        ImageApiLine::Line5 => matches!(
            req.size.as_str(),
            "1:1" | "16:9" | "21:9" | "4:3" | "3:4" | "3:2" | "2:3" | "1024x1536" | "auto"
        ),
        ImageApiLine::Line4 => matches!(
            req.size.as_str(),
            "1024x1024"
                | "1536x1024"
                | "1024x1536"
                | "1824x1024"
                | "1024x1824"
                | "1360x1024"
                | "1024x1360"
                | "2384x1024"
        ),
        // supports 表必须和 gateway_limiter::supports_provider_size 保持一致，
        // 否则 limiter 选中线路+映射 size 后，validation 又拒绝，产生 "不支持的尺寸" 内部错误。
        ImageApiLine::Line2 => matches!(
            req.size.as_str(),
            "1024x1024" | "1024x1536" | "1536x1024" | "16:9" | "21:9" | "1792x768"
        ),
        ImageApiLine::Line6 => matches!(
            req.size.as_str(),
            "1024x1024"
                | "1536x1024"
                | "1024x1536"
                | "1824x1024"
                | "1024x1824"
                | "1360x1024"
                | "1024x1360"
                | "2384x1024"
        ),
        ImageApiLine::Line3 => matches!(
            req.size.as_str(),
            "1024x1024" | "1024x1536" | "1536x1024" | "21:9" | "3:4"
        ),
        ImageApiLine::Line7 | ImageApiLine::Line8 | ImageApiLine::Line9 | ImageApiLine::Line10 | ImageApiLine::Line11 | ImageApiLine::Line12 => matches!(
            req.size.as_str(),
            "1024x1024" | "1024x1536" | "1536x1024" | "1792x1024" | "1792x768"
        ),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reject_more_than_seven_reference_images() {
        let req = GenerateRequest {
            prompt: "测试".into(),
            size: "1024x1024".into(),
            product_images: vec!["x".into(); 8],
            api_line: ImageApiLine::Line2,
        };

        let err = validate_generate_request(&req).unwrap_err();

        assert_eq!(err, "产品图最多支持 7 张，请删除多余图片后重试");
    }

    #[test]
    fn allow_generate_without_reference_images() {
        let req = GenerateRequest {
            prompt: "测试".into(),
            size: "1024x1024".into(),
            product_images: vec![],
            api_line: ImageApiLine::Line2,
        };

        assert!(validate_generate_request(&req).is_ok());
    }

    #[test]
    fn allow_poster_wide_ratio_size() {
        let req = GenerateRequest {
            prompt: "测试".into(),
            size: "21:9".into(),
            product_images: vec!["https://example.com/storefront.png".into()],
            api_line: ImageApiLine::Line3,
        };

        assert!(validate_generate_request(&req).is_ok());
    }

    #[test]
    fn allow_yunwu_poster_pixel_size() {
        let req = GenerateRequest {
            prompt: "测试".into(),
            size: "1792x768".into(),
            product_images: vec!["https://example.com/storefront.png".into()],
            api_line: ImageApiLine::Line2,
        };

        assert!(validate_generate_request(&req).is_ok());
    }

    #[test]
    fn allow_manxiaobai_wide_pixel_size() {
        let req = GenerateRequest {
            prompt: "测试".into(),
            size: "2384x1024".into(),
            product_images: vec!["https://example.com/storefront.png".into()],
            api_line: ImageApiLine::Line6,
        };

        assert!(validate_generate_request(&req).is_ok());
    }

    #[test]
    fn allow_novaeworld_poster_pixel_size() {
        let req = GenerateRequest {
            prompt: "测试".into(),
            size: "1792x768".into(),
            product_images: vec!["https://example.com/storefront.png".into()],
            api_line: ImageApiLine::Line7,
        };

        assert!(validate_generate_request(&req).is_ok());
    }

    #[test]
    fn reject_legacy_wide_size_for_manxiaobai() {
        let req = GenerateRequest {
            prompt: "测试".into(),
            size: "1792x768".into(),
            product_images: vec!["https://example.com/storefront.png".into()],
            api_line: ImageApiLine::Line6,
        };

        assert!(validate_generate_request(&req).is_err());
    }

    #[test]
    fn allow_manxiaobai_wide_pixel_size_for_line4() {
        let req = GenerateRequest {
            prompt: "测试".into(),
            size: "1824x1024".into(),
            product_images: vec!["https://example.com/avatar.png".into()],
            api_line: ImageApiLine::Line4,
        };

        assert!(validate_generate_request(&req).is_ok());
    }

    #[test]
    fn reject_1792_storefront_size_for_image_generation_lines() {
        for api_line in [
            ImageApiLine::Line2,
            ImageApiLine::Line3,
            ImageApiLine::Line4,
            ImageApiLine::Line5,
        ] {
            let req = GenerateRequest {
                prompt: "测试".into(),
                size: "1792x1024".into(),
                product_images: vec!["https://example.com/avatar.png".into()],
                api_line,
            };

            assert!(validate_generate_request(&req).is_err());
        }
    }

    #[test]
    fn allow_1792x1024_for_novaeworld_lines() {
        for api_line in [
            ImageApiLine::Line7,
            ImageApiLine::Line8,
            ImageApiLine::Line9,
            ImageApiLine::Line10,
            ImageApiLine::Line11,
            ImageApiLine::Line12,
        ] {
            let req = GenerateRequest {
                prompt: "测试".into(),
                size: "1792x1024".into(),
                product_images: vec!["https://example.com/storefront.png".into()],
                api_line,
            };

            assert!(validate_generate_request(&req).is_ok());
        }
    }

    #[test]
    fn default_to_auto_when_api_line_is_missing() {
        let req: GenerateRequest =
            serde_json::from_str(r#"{"prompt":"测试","size":"1024x1024","product_images":[]}"#)
                .unwrap();

        assert_eq!(req.api_line, ImageApiLine::Auto);
    }

    #[test]
    fn allow_apimart_ratio_sizes() {
        for size in [
            "1:1",
            "16:9",
            "21:9",
            "4:3",
            "3:4",
            "3:2",
            "2:3",
            "1024x1536",
            "auto",
        ] {
            let req = GenerateRequest {
                prompt: "测试".into(),
                size: size.into(),
                product_images: vec![],
                api_line: ImageApiLine::Line5,
            };

            assert!(validate_generate_request(&req).is_ok(), "应允许 {size}");
        }
    }

    #[test]
    fn allow_seven_reference_images_for_apimart() {
        let req = GenerateRequest {
            prompt: "测试".into(),
            size: "1:1".into(),
            product_images: vec!["x".into(); 7],
            api_line: ImageApiLine::Line5,
        };

        assert!(validate_generate_request(&req).is_ok());
    }
}
