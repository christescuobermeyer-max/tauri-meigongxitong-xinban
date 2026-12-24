use crate::brand_story_clients::{
    build_openai_chat_completions_url, extract_text_from_response, BrandStoryProtocol,
};
use crate::http_client::build_api_client;
use crate::prompt_templates::render_prompt_from_default_store;
use crate::text_model;
use base64::Engine;
use serde_json::{json, Value};
use std::{
    collections::HashMap,
    sync::{LazyLock, Mutex},
    time::{Duration, Instant},
};

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Request {
    request_id: uuid::Uuid,
    schema_version: u8,
    screenshot: String,
}

// 同账号串行，短时间内相同请求号不再次调用供应商。只保留编号与时间。
static RECENT: LazyLock<Mutex<HashMap<(String, uuid::Uuid), Instant>>> =
    LazyLock::new(Default::default);
const KEYS: [&str; 8] = [
    "banner",
    "avatar",
    "promotion",
    "rating",
    "dishes",
    "categories",
    "combos",
    "pricing",
];
fn validate(req: &Request) -> bool {
    let Some((mime, body)) = req.screenshot.split_once(',') else {
        return false;
    };
    if req.schema_version != 1
        || body.len() > 8 * 1024 * 1024
        || !matches!(
            mime,
            "data:image/jpeg;base64" | "data:image/png;base64" | "data:image/webp;base64"
        )
    {
        return false;
    }
    let Ok(bytes) = base64::engine::general_purpose::STANDARD.decode(body) else {
        return false;
    };
    let Ok(format) = image::guess_format(&bytes) else {
        return false;
    };
    if format!("data:{};base64", format.to_mime_type()) != mime {
        return false;
    }
    matches!(
        image::ImageReader::with_format(std::io::Cursor::new(bytes), format).into_dimensions(),
        Ok((1..=2560, 1..=2560))
    )
}
fn text(v: &Value, limit: usize) -> Option<&str> {
    v.as_str()
        .map(str::trim)
        .filter(|s| !s.is_empty() && s.chars().count() <= limit)
}
fn evidence(v: &Value) -> Option<Value> {
    let b = v["box"].as_array()?;
    if b.len() != 4 {
        return None;
    }
    // Gemini 以行列顺序返回 [y, x, h, w]，客户端协议保持 [x, y, w, h]。
    let (y, x, h, w) = (
        b[0].as_f64()?,
        b[1].as_f64()?,
        b[2].as_f64()?,
        b[3].as_f64()?,
    );
    if x < 0. || y < 0. || w <= 0. || h <= 0. || x + w > 1.00001 || y + h > 1.00001 {
        return None;
    }
    Some(json!({"text":text(&v["text"],100)?,"box":[x,y,w,h]}))
}
fn parse(raw: &str, id: uuid::Uuid) -> Option<Value> {
    if raw.len() > 48000 {
        return None;
    }
    let v: Value = serde_json::from_str(
        raw.trim()
            .trim_start_matches("```json")
            .trim_matches('`')
            .trim(),
    )
    .ok()?;
    let arr = v["items"].as_array()?;
    let mut items = vec![];
    for key in KEYS {
        let mut found = arr.iter().filter(|it| it["key"] == key);
        let it = found.next().filter(|_| found.next().is_none());
        let valid = it.and_then(|i| {
            let status = text(&i["status"], 10)?;
            if !matches!(status, "observed" | "unclear") {
                return None;
            }
            let ev: Vec<_> = i["evidence"]
                .as_array()?
                .iter()
                .filter_map(evidence)
                .take(4)
                .collect();
            if ev.is_empty() {
                return None;
            }
            let current = text(&i["current"], 80)?;
            let advice = text(&i["advice"], 80)?;
            Some(json!({"key":key,"status":status,"current":current,"advice":advice,"evidence":ev}))
        });
        items.push(valid.unwrap_or_else(
            || json!({"key":key,"status":"missing","evidence":[],"current":"","advice":""}),
        ));
    }
    let platform = match v["platform"].as_str() {
        Some(p @ ("meituan" | "taobao")) => p,
        _ => "unknown",
    };
    Some(
        json!({"schemaVersion":1,"requestId":id,"storeName":text(&v["storeName"],64),"platform":platform,"items":items}),
    )
}
pub async fn run(user: String, req: Request) -> Result<Value, u16> {
    if !validate(&req) {
        return Err(422);
    }
    {
        let mut seen = RECENT.lock().map_err(|_| 503u16)?;
        seen.retain(|_, at| at.elapsed().as_secs() < 600);
        if seen.contains_key(&(user.clone(), req.request_id)) || seen.len() > 10000 {
            return Err(429);
        }
        seen.insert((user.clone(), req.request_id), Instant::now());
    }
    static BUSY: LazyLock<Mutex<std::collections::HashSet<String>>> =
        LazyLock::new(Default::default);
    struct Permit(String);
    impl Drop for Permit {
        fn drop(&mut self) {
            if let Ok(mut busy) = BUSY.lock() {
                busy.remove(&self.0);
            }
        }
    }
    if !BUSY.lock().map_err(|_| 503u16)?.insert(user.clone()) {
        return Err(429);
    }
    let _permit = Permit(user);
    let key = text_model::api_key().map_err(|_| 503u16)?;
    let model = text_model::MODEL;
    let system = render_prompt_from_default_store("store_diagnosis.analyze", json!({}))
        .map_err(|_| 503u16)?;
    let payload = json!({
        "model": model, "temperature": 0.1, "stream": false,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": [
                {"type":"text","text":"请分析顾客端店铺截图，按约定返回 JSON。"},
                {"type":"image_url","image_url":{"url":req.screenshot}}
            ]}
        ]
    });
    let resp = build_api_client("store-diagnosis")
        .map_err(|_| 503u16)?
        .post(build_openai_chat_completions_url(text_model::BASE_URL))
        .timeout(Duration::from_secs(90))
        .bearer_auth(key)
        .json(&payload)
        .send()
        .await
        .map_err(|_| 502u16)?;
    if resp.status() == reqwest::StatusCode::TOO_MANY_REQUESTS {
        return Err(429);
    }
    let resp = resp.error_for_status().map_err(|_| 502u16)?;
    let response = resp.text().await.map_err(|_| 502u16)?;
    let raw =
        extract_text_from_response(BrandStoryProtocol::OpenAi, &response).map_err(|_| 502u16)?;
    let report = parse(&raw, req.request_id).ok_or(502u16)?;
    let count = report["items"]
        .as_array()
        .ok_or(502u16)?
        .iter()
        .filter(|item| item["status"] != "missing")
        .count();
    if count < 3 {
        return Err(422);
    }
    Ok(report)
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn renders_diagnosis_template() {
        let store = crate::prompt_templates::PromptTemplateStore::from_path(
            std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
                .join("../prompt-templates/generation-prompts.json"),
        );
        let rendered = store
            .render(&crate::prompt_templates::PromptRenderRequest {
                key: "store_diagnosis.analyze".into(),
                variables: json!({}),
            })
            .unwrap();
        for key in KEYS {
            assert!(rendered.contains(key));
        }
    }
    #[test]
    fn converts_gemini_row_first_boxes() {
        let avatar = evidence(&json!({"text":"巷口","box":[0.18,0.79,0.09,0.17]})).unwrap();
        assert_eq!(avatar["box"], json!([0.79, 0.18, 0.17, 0.09]));
        let price = evidence(&json!({"text":"22","box":[0.57,0.52,0.05,0.09]})).unwrap();
        assert_eq!(price["box"], json!([0.52, 0.57, 0.09, 0.05]));
    }
    #[test]
    fn rejects_remote_urls_and_invalid_boxes() {
        assert!(!validate(&Request {
            request_id: uuid::Uuid::nil(),
            schema_version: 1,
            screenshot: "https://example.com".into()
        }));
        assert!(evidence(&json!({"text":"菜品","box":[0,0,1,2]})).is_none());
        assert!(parse("不是 JSON", uuid::Uuid::nil()).is_none());
    }
    #[test]
    fn stable_order_and_duplicate_guard() {
        let i = json!({"key":"rating","status":"observed","current":"有评价","advice":"及时回复","evidence":[{"box":[0,0,1,1],"text":"评价"}]});
        let process =
            |items: Value| parse(&json!({"items":items}).to_string(), uuid::Uuid::nil()).unwrap();
        let v = process(json!([i]));
        assert_eq!(v["items"].as_array().unwrap().len(), 8);
        assert_eq!(v["items"][3]["status"], "observed");
        assert_eq!(process(json!([i, i]))["items"][3]["status"], "missing");
    }
}
