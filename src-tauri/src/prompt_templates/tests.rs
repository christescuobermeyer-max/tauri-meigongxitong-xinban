use super::*;
use serde_json::json;

#[test]
fn renders_template_with_computed_context() {
    let file = PromptTemplateFile {
        templates: HashMap::from([(
            "product.single".to_string(),
            "{{shop}} {{productNameIntro}} {{layout}} {{appearanceClause}}".to_string(),
        )]),
        theme_color_hints: HashMap::from([("red".to_string(), "红色主题".to_string())]),
        brand_style_hints: HashMap::from([("fresh".to_string(), "清爽风格".to_string())]),
        detail_page_types: Vec::new(),
    };
    let rendered = render_prompt(
        &file,
        &PromptRenderRequest {
            key: "product.single".to_string(),
            variables: json!({
                "shopName": "测试店",
                "productName": "牛肉饭",
                "platform": "meituan",
                "themeColor": "red",
                "brandStyle": "fresh"
            }),
        },
    )
    .expect("render prompt");

    assert!(rendered.contains("测试店"));
    assert!(rendered.contains("产品名称：牛肉饭。"));
    assert!(rendered.contains("横版产品图"));
    assert!(rendered.contains("红色主题；清爽风格。"));
}

#[test]
fn product_batch_bowl_constraint_only_when_selected() {
    let file = PromptTemplateFile {
        templates: HashMap::from([(
            "product.batch".to_string(),
            "生成产品图。{{bowlConsistencyClause}}".to_string(),
        )]),
        theme_color_hints: HashMap::new(),
        brand_style_hints: HashMap::new(),
        detail_page_types: Vec::new(),
    };
    let selected = render_prompt(&file, &PromptRenderRequest {
        key: "product.batch".to_string(),
        variables: json!({ "matchReferenceBowl": true }),
    }).expect("渲染碗一致提示词");
    assert!(selected.contains("第1张参考设计风格图中的碗"));
    assert!(selected.contains("碗的形状、颜色"));

    let default = render_prompt(&file, &PromptRenderRequest {
        key: "product.batch".to_string(),
        variables: json!({}),
    }).expect("渲染默认提示词");
    assert_eq!(default, "生成产品图。");
}

#[test]
fn image_edit_reference_base_reorders_role_text() {
    let file = PromptTemplateFile {
        templates: HashMap::from([(
            "image_edit".to_string(),
            "{{imageEditReferenceText}}{{imageEditOptionalReferenceText}}{{imageEditRoleText}}".to_string(),
        )]),
        theme_color_hints: HashMap::new(),
        brand_style_hints: HashMap::new(),
        detail_page_types: Vec::new(),
    };
    let rendered = render_prompt(
        &file,
        &PromptRenderRequest {
            key: "image_edit".to_string(),
            variables: json!({
                "kind": "product",
                "label": "产品图",
                "instruction": "把参考图中的锅里的食物移除，然后把产品图中的食物替换到参考图的锅中",
                "sourceReferenceUrls": ["https://oss.example.com/product.jpg"],
                "optionalReferenceUrls": ["https://oss.example.com/pot.jpg"]
            }),
        },
    )
    .expect("render prompt");

    assert!(rendered.contains("上传的产品图 OSS 地址（传图顺序第 2 张）"));
    assert!(rendered.contains("可选参考图 OSS 地址共 1 张：第 1 张"));
    assert!(rendered.contains("最终画面的底图/场景图"));
    assert!(rendered.contains("严禁反向操作"));
}

#[test]
fn missing_template_variable_fails_fast() {
    let file = PromptTemplateFile {
        templates: HashMap::from([("x".to_string(), "{{missing}}".to_string())]),
        theme_color_hints: HashMap::new(),
        brand_style_hints: HashMap::new(),
        detail_page_types: Vec::new(),
    };
    let error = render_prompt(
        &file,
        &PromptRenderRequest {
            key: "x".to_string(),
            variables: json!({}),
        },
    )
    .expect_err("missing variable should fail");
    assert!(error.contains("missing"));
}

#[test]
fn three_piece_style_reference_clause_only_when_requested() {
    let file = PromptTemplateFile {
        templates: HashMap::from([(
            "storefront".to_string(),
            "{{styleReferenceClause}}输入的店铺名：{{shop}}。".to_string(),
        )]),
        theme_color_hints: HashMap::new(),
        brand_style_hints: HashMap::new(),
        detail_page_types: Vec::new(),
    };
    let with_style = render_prompt(&file, &PromptRenderRequest {
        key: "storefront".to_string(),
        variables: json!({ "shopName": "测试店", "styleReference": true }),
    }).expect("渲染风格参考提示词");
    assert!(with_style.starts_with("本次请求的第1张参考图是参考设计风格图"));
    assert!(with_style.ends_with("输入的店铺名：测试店。"));

    let default = render_prompt(&file, &PromptRenderRequest {
        key: "storefront".to_string(),
        variables: json!({ "shopName": "测试店" }),
    }).expect("渲染默认提示词");
    assert_eq!(default, "输入的店铺名：测试店。");
}

#[test]
fn repo_three_piece_templates_render_style_reference() {
    let path = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../prompt-templates/generation-prompts.json");
    let store = PromptTemplateStore::from_path(path);
    for key in ["avatar.category", "avatar.image", "storefront", "poster"] {
        let rendered = store.render(&PromptRenderRequest {
            key: key.to_string(),
            variables: json!({ "shopName": "测试店", "category": "盖浇饭", "styleReference": true }),
        }).expect("渲染仓库模板");
        assert!(rendered.starts_with("本次请求的第1张参考图是参考设计风格图"), "{key}");
        let plain = store.render(&PromptRenderRequest {
            key: key.to_string(),
            variables: json!({ "shopName": "测试店", "category": "盖浇饭" }),
        }).expect("渲染仓库模板");
        assert!(plain.starts_with("输入的店铺名：测试店。"), "{key}");
    }
}
