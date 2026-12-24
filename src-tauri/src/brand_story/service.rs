use super::*;

#[cfg_attr(feature = "tauri-commands", tauri::command)]
pub async fn brand_story_generate_text(
    req: BrandStoryTextRequestInput,
) -> Result<BrandCopy, String> {
    validate_text_request(&req)?;

    let definition = lookup_definition(req.thread_id);
    let api_key = text_model::api_key()?;

    let system_prompt = compose_system_prompt();
    let request = build_text_request(
        definition.protocol,
        text_model::BASE_URL,
        definition.text_model,
        &api_key,
        req.store_name.trim(),
        req.category.trim(),
        &system_prompt,
    );

    let client = build_api_client("brand-story-text")?;
    let mut builder = client.post(&request.url);
    for (key, value) in &request.headers {
        builder = builder.header(key, value);
    }
    let response = builder.json(&request.body).send().await.map_err(|error| {
        format!(
            "{} 文案接口请求失败：{}",
            definition.name,
            format_reqwest_error(&error)
        )
    })?;

    let status = response.status();
    let body = response
        .text()
        .await
        .map_err(|error| format!("读取 {} 响应失败：{error}", definition.name))?;

    if !status.is_success() {
        return Err(format!("{} 文案接口返回 HTTP {}", definition.name, status.as_u16()));
    }
    let raw_text = extract_text_from_response(definition.protocol, &body)
        .map_err(|_| "未能读取品牌文案，请稍后重试".to_string())?;
    parse_brand_copy(&raw_text).map_err(|_| "品牌文案格式不正确，请稍后重试".to_string())
}

#[cfg_attr(feature = "tauri-commands", tauri::command)]
pub fn brand_story_thread_availability() -> BrandStoryThreadAvailability {
    BrandStoryThreadAvailability {
        thread1: availability_for(BrandStoryThreadId::Thread1),
        thread2: availability_for(BrandStoryThreadId::Thread2),
        thread3: availability_for(BrandStoryThreadId::Thread3),
        thread4: availability_for(BrandStoryThreadId::Thread4),
    }
}

pub(super) fn availability_for(id: BrandStoryThreadId) -> BrandStoryThreadAvailabilityItem {
    let definition = lookup_definition(id);
    let available = text_model::api_key().is_ok();
    BrandStoryThreadAvailabilityItem {
        available,
        name: definition.name,
        description: definition.description,
    }
}

pub(super) fn lookup_definition(id: BrandStoryThreadId) -> BrandStoryThreadDefinition {
    BRAND_STORY_THREAD_DEFINITIONS
        .iter()
        .copied()
        .find(|item| item.id == id)
        .unwrap_or(BRAND_STORY_THREAD_DEFINITIONS[0])
}
