use super::*;

pub(crate) fn resolve_gateway_prompt(
    state: &AppState,
    req: &GatewayGenerateImageRequest,
) -> Result<String, GatewayError> {
    if let Some(prompt_config) = req.prompt_config.as_ref() {
        let mut prompt = state.prompt_templates.render(prompt_config).map_err(|error| {
            GatewayError::bad_gateway(format!("云端 prompt 渲染失败：{error}"))
        })?;
        if prompt.trim().is_empty() {
            return Err(GatewayError::bad_gateway("云端 prompt 渲染为空"));
        }
        if prompt_config.key == "image_edit" {
            if let Some(guide) = prompt_config.variables.get("canvasGuide") {
                prompt.push_str(&image_edit_canvas_guide(guide, req.product_images.len())?);
            }
        }
        return Ok(prompt);
    }

    let prompt = req.prompt.as_deref().unwrap_or("");
    if prompt.trim().is_empty() {
        return Err(GatewayError::bad_request(
            "缺少 prompt 或 prompt_config，无法生成图片",
        ));
    }
    Ok(prompt.to_string())
}

pub(crate) fn image_edit_canvas_guide(
    guide: &serde_json::Value,
    reference_count: usize,
) -> Result<String, GatewayError> {
    let guide_index = guide.get("guideIndex").and_then(|value| value.as_u64());
    let target_index = guide.get("targetIndex").and_then(|value| value.as_u64());
    let last = reference_count as u64;
    match (guide_index, target_index) {
        (Some(index), Some(target)) if index == last && (1..index).contains(&target) && last <= 6 => {
            Ok(format!("第 {index} 张是第 {target} 张的圈选引导图，只用红色标记定位用户要求修改的区域。保留干净底图及其他素材原有角色，成图中不要绘制标记。"))
        }
        _ => Err(GatewayError::bad_request("圈选引导图或对应底图的顺序无效")),
    }
}

pub(crate) fn validate_result_delivery_request(req: &GatewayGenerateImageRequest) -> Result<(), GatewayError> {
    if req.result_delivery == ResultDelivery::OssUrl && req.archive.is_none() {
        return Err(GatewayError::bad_request(
            "result_delivery=oss_url 时必须提供 archive 归档参数",
        ));
    }
    Ok(())
}

pub(crate) fn select_result_delivery(
    requested: ResultDelivery,
    image: String,
    archive_url: Option<String>,
) -> DeliveredImage {
    let usable_archive_url = archive_url.filter(|url| !url.trim().is_empty());
    if requested == ResultDelivery::OssUrl {
        if let Some(image_url) = usable_archive_url {
            return DeliveredImage {
                image: None,
                image_url: Some(image_url),
                result_delivery: ResultDelivery::OssUrl,
            };
        }
    }

    DeliveredImage {
        image: Some(image),
        image_url: None,
        result_delivery: ResultDelivery::InlineBase64,
    }
}

pub(crate) struct GeneratedImageOutcome {
    pub(crate) image: String,
    pub(crate) apimart_task_id: Option<String>,
    pub(crate) _task_claim: Option<crate::apimart_task_store::ActiveApimartTask>,
}

pub(crate) fn log_gateway_generate_request(req: &api::GenerateRequest, log_label: &str) {
    let refs = req
        .product_images
        .iter()
        .map(|image| {
            format!(
                "{}:{}",
                reference_image::reference_image_type(image),
                image.len()
            )
        })
        .collect::<Vec<_>>()
        .join(",");
    eprintln!(
        "[{}] image_count={} image_refs=[{}] prompt_chars={} size={}",
        log_label,
        req.product_images.len(),
        refs,
        req.prompt.chars().count(),
        req.size
    );
}

#[cfg(test)]
mod canvas_guide_tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn places_the_guide_after_originals_and_keeps_the_target_role() {
        let text = image_edit_canvas_guide(&json!({ "guideIndex": 6, "targetIndex": 2 }), 6)
            .ok().expect("valid guide order");
        assert!(text.contains("第 6 张是第 2 张的圈选引导图"));
    }

    #[test]
    fn rejects_ambiguous_guide_order_and_excess_references() {
        for (guide, count) in [
            (json!({ "guideIndex": 3, "targetIndex": 3 }), 3),
            (json!({ "guideIndex": 2, "targetIndex": 1 }), 3),
            (json!({ "guideIndex": 3, "targetIndex": 0 }), 3),
            (json!({ "guideIndex": 7, "targetIndex": 1 }), 7),
        ] {
            assert!(image_edit_canvas_guide(&guide, count).is_err());
        }
    }
}
