//! 表格批量生成 · 输入文字模式：把用户随手粘贴的产品名称文字交给文字模型整理成规整的产品名单。
use crate::brand_story_clients::{build_openai_chat_completions_url, extract_text_from_response, BrandStoryProtocol};
use crate::env_config::read_required_env;
use crate::http_client::build_api_client;
use crate::prompt_templates::render_prompt_from_default_store;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use regex::Regex;
use std::collections::{HashMap, HashSet};

pub const MAX_TEXT_CHARS: usize = 8000;
pub const MAX_ITEMS: usize = 100;
const MAX_NAME_CHARS: usize = 40;
const MAX_CATEGORY_CHARS: usize = 20;

#[derive(Deserialize)]
pub struct ProductNamesOrganizeRequest {
    pub text: String,
    #[serde(default)]
    pub shop_name: String,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct ProductNameItem {
    pub name: String,
    pub category: String,
}

#[derive(Serialize, Debug)]
pub struct ProductNamesOrganizeResponse {
    pub items: Vec<ProductNameItem>,
}

fn validate(req: &ProductNamesOrganizeRequest) -> Result<(), String> {
    if req.text.trim().is_empty() {
        return Err("请先输入产品名称".into());
    }
    if req.text.chars().count() > MAX_TEXT_CHARS {
        return Err(format!("产品名称文字最多 {MAX_TEXT_CHARS} 字，请分批整理"));
    }
    if req.shop_name.chars().count() > 60 {
        return Err("店铺名称最多 60 个字符".into());
    }
    Ok(())
}

/// 从模型回复里取出 JSON：兼容 ```json 代码块、前后多余说明文字，以及直接返回数组的情况。
fn extract_json(reply: &str) -> Result<Value, String> {
    let start = reply.find(['{', '[']).ok_or("AI 没有返回产品名单，请调整文字后重试")?;
    let end = reply.rfind(['}', ']']).filter(|end| *end >= start).ok_or("AI 返回的产品名单格式不完整，请重试")?;
    serde_json::from_str(&reply[start..=end]).map_err(|_| "AI 返回的产品名单格式不正确，请重试".to_string())
}

fn clean(value: &str, max_chars: usize) -> String {
    let collapsed = value.split_whitespace().collect::<Vec<_>>().join(" ");
    collapsed.chars().take(max_chars).collect()
}

/// 括号里是不是「大小、份量、数量」类规格（大/中/小、中杯、10串、4只装、3串/份……）。口味、温度、做法不算。
fn is_size_spec(spec: &str) -> bool {
    let pattern = Regex::new(
        r"^[0-9一二三四五六七八九十两半]*\s*(超大|特大|加大|大|中|小|标准)?\s*(份|杯|碗|盘|号|串|只|个|块|片|斤|两|克|g|G|ml|ML|毫升|升|L|人份|人|支|根|瓶|罐|听)?(装|份)?(/份)?$",
    )
    .expect("规格正则有效");
    let spec = spec.trim();
    !spec.is_empty() && pattern.is_match(spec)
}

fn split_spec(name: &str) -> (&str, Option<&str>) {
    for (open, close) in [('（', '）'), ('(', ')')] {
        if let (Some(start), true) = (name.find(open), name.ends_with(close)) {
            let base = name[..start].trim_end();
            if !base.is_empty() {
                return (base, Some(&name[start + open.len_utf8()..name.len() - close.len_utf8()]));
            }
        }
    }
    (name, None)
}

/// 同一个产品只差大小份量的多个条目（薯条（大）/薯条（中））合并成一个「薯条」，保留第一次出现的位置；
/// 每个名称会单独生成一张图，不合并会出几张一模一样的图。模型对这条规则不稳定，所以程序再兜一次。
fn merge_size_variants(items: Vec<ProductNameItem>) -> Vec<ProductNameItem> {
    let mut groups: HashMap<String, (usize, bool)> = HashMap::new();
    for item in &items {
        let (base, spec) = split_spec(&item.name);
        let entry = groups.entry(base.to_string()).or_insert((0, true));
        entry.0 += 1;
        entry.1 &= spec.map_or(true, is_size_spec);
    }
    let mut seen = HashSet::new();
    let mut merged = Vec::new();
    for item in items {
        let base = split_spec(&item.name).0.to_string();
        let (count, all_size) = groups[&base];
        if count < 2 || !all_size {
            merged.push(item);
        } else if seen.insert(base.clone()) {
            merged.push(ProductNameItem { name: base, category: item.category });
        }
    }
    merged
}

/// 解析并校验模型返回的名单：去空、按名称去重、截断过长字段、最多 MAX_ITEMS 个。
pub fn parse_items(reply: &str) -> Result<Vec<ProductNameItem>, String> {
    let value = extract_json(reply)?;
    let list = match &value {
        Value::Array(list) => list,
        Value::Object(map) => map.get("items").and_then(Value::as_array).ok_or("AI 返回的产品名单缺少 items 字段，请重试")?,
        _ => return Err("AI 返回的产品名单格式不正确，请重试".into()),
    };
    let mut seen = HashSet::new();
    let mut items = Vec::new();
    for entry in list {
        let (name, category) = match entry {
            Value::String(name) => (name.as_str(), ""),
            Value::Object(map) => (
                map.get("name").and_then(Value::as_str).unwrap_or(""),
                map.get("category").and_then(Value::as_str).unwrap_or(""),
            ),
            _ => continue,
        };
        let name = clean(name, MAX_NAME_CHARS);
        if name.is_empty() || !seen.insert(name.clone()) {
            continue;
        }
        items.push(ProductNameItem { name, category: clean(category, MAX_CATEGORY_CHARS) });
    }
    let mut items = merge_size_variants(items);
    items.truncate(MAX_ITEMS);
    if items.is_empty() {
        return Err("没有从文字里识别到产品名称，请检查输入内容".into());
    }
    Ok(items)
}

pub async fn organize(req: ProductNamesOrganizeRequest) -> Result<ProductNamesOrganizeResponse, String> {
    validate(&req)?;
    let key = read_required_env(&["MENU_TEXT_API_KEY", "BRAND_STORY_THREAD1_TEXT_API_KEY", "TEXT_API_KEY", "IMAGE_2_API_KEY"])?;
    let base = std::env::var("MENU_TEXT_BASE_URL")
        .or_else(|_| std::env::var("BRAND_STORY_THREAD1_BASE_URL"))
        .or_else(|_| std::env::var("API_BASE_URL"))
        .unwrap_or_else(|_| "https://api.zhongzhuan.vip".into());
    let model = std::env::var("MENU_TEXT_MODEL").unwrap_or_else(|_| "gemini-3.1-flash-lite".into());
    let system = render_prompt_from_default_store("product_table.organize_names", json!({ "maxItems": MAX_ITEMS }))?;
    let shop = req.shop_name.trim();
    let user = format!(
        "店铺名称：{}\n用户粘贴的产品资料：\n{}",
        if shop.is_empty() { "未填写" } else { shop },
        req.text.trim()
    );
    let response = build_api_client("product-names-organize")?
        .post(build_openai_chat_completions_url(&base))
        .bearer_auth(key)
        .json(&json!({
            "model": model,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "temperature": 0.1,
            "stream": false
        }))
        .send()
        .await
        .map_err(|_| "产品名称整理请求失败，请稍后重试")?;
    if !response.status().is_success() {
        return Err(format!("产品名称整理接口返回 HTTP {}，请稍后重试", response.status().as_u16()));
    }
    let body = response.text().await.map_err(|_| "读取产品名称整理结果失败")?;
    let reply = extract_text_from_response(BrandStoryProtocol::OpenAi, &body)?;
    Ok(ProductNamesOrganizeResponse { items: parse_items(&reply)? })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn names(items: &[ProductNameItem]) -> Vec<&str> {
        items.iter().map(|item| item.name.as_str()).collect()
    }

    #[test]
    fn parses_object_with_code_fence_and_dedupes() {
        let reply = "好的，整理如下：\n```json\n{\"items\":[{\"name\":\"烤羊肉串（10串）\",\"category\":\"烧烤\"},{\"name\":\" 可乐 \",\"category\":\"饮料\"},{\"name\":\"可乐\",\"category\":\"饮料\"},{\"name\":\"\"}]}\n```";
        let items = parse_items(reply).unwrap();
        assert_eq!(names(&items), vec!["烤羊肉串（10串）", "可乐"]);
        assert_eq!(items[1].category, "饮料");
    }

    #[test]
    fn merges_size_variants_but_keeps_flavors() {
        let reply = r#"["薯条（大）","鸡米花","薯条(中)","薯条（小）","可口可乐（中杯）","可口可乐（大杯）","豆浆（冰）","豆浆（温）","烤羊肉串（10串）","蛋挞（4只装）","烤鸡翅（3串/份）"]"#;
        assert_eq!(
            names(&parse_items(reply).unwrap()),
            vec!["薯条", "鸡米花", "可口可乐", "豆浆（冰）", "豆浆（温）", "烤羊肉串（10串）", "蛋挞（4只装）", "烤鸡翅（3串/份）"]
        );
        // 带规格和不带规格的同名产品也合并
        assert_eq!(names(&parse_items(r#"["牛肉粉","牛肉粉（大份）"]"#).unwrap()), vec!["牛肉粉"]);
    }

    #[test]
    fn accepts_plain_string_array() {
        let items = parse_items("[\"酸辣土豆丝\",\"拍黄瓜\"]").unwrap();
        assert_eq!(names(&items), vec!["酸辣土豆丝", "拍黄瓜"]);
        assert_eq!(items[0].category, "");
    }

    #[test]
    fn caps_item_count_and_name_length() {
        let list: Vec<String> = (0..150).map(|i| format!("\"菜{i}\"")).collect();
        assert_eq!(parse_items(&format!("[{}]", list.join(","))).unwrap().len(), MAX_ITEMS);
        let long = "长".repeat(80);
        assert_eq!(parse_items(&format!("[\"{long}\"]")).unwrap()[0].name.chars().count(), MAX_NAME_CHARS);
    }

    #[test]
    fn rejects_empty_or_invalid_replies() {
        assert!(parse_items("没有识别到").is_err());
        assert!(parse_items("{\"items\":[]}").is_err());
        assert!(parse_items("{\"items\":[").is_err());
    }

    #[test]
    fn validates_request_text() {
        assert!(validate(&ProductNamesOrganizeRequest { text: "  ".into(), shop_name: String::new() }).is_err());
        assert!(validate(&ProductNamesOrganizeRequest { text: "字".repeat(MAX_TEXT_CHARS + 1), shop_name: String::new() }).is_err());
        assert!(validate(&ProductNamesOrganizeRequest { text: "烤鸡翅".into(), shop_name: "老张烧烤".into() }).is_ok());
    }

    #[test]
    fn renders_organize_template() {
        let store = crate::prompt_templates::PromptTemplateStore::from_path(
            std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../prompt-templates/generation-prompts.json"),
        );
        let rendered = store
            .render(&crate::prompt_templates::PromptRenderRequest {
                key: "product_table.organize_names".into(),
                variables: json!({ "maxItems": MAX_ITEMS }),
            })
            .unwrap();
        assert!(rendered.contains("100"));
        assert!(!rendered.contains("{{maxItems}}"));
    }
}
