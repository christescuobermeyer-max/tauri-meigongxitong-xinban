use super::*;

pub(super) fn build_context(file: &PromptTemplateFile, req: &PromptRenderRequest) -> HashMap<String, String> {
    let mut context = HashMap::new();
    if let Some(object) = req.variables.as_object() {
        for (key, value) in object {
            context.insert(key.clone(), value_to_prompt_string(value));
        }
    }

    let shop = first_non_empty(&req.variables, &["shopName", "storeName"])
        .unwrap_or_else(|| "未命名店铺".to_string());
    let store_name = str_var(&req.variables, "storeName").unwrap_or_else(|| shop.clone());
    let category = str_var(&req.variables, "category").unwrap_or_default();
    let product = str_var(&req.variables, "productName").unwrap_or_default();
    let platform = str_var(&req.variables, "platform").unwrap_or_default();
    let theme_color = str_var(&req.variables, "themeColor").unwrap_or_default();
    let brand_style = str_var(&req.variables, "brandStyle").unwrap_or_default();

    context.insert("shop".to_string(), shop.clone());
    context.insert("storeName".to_string(), store_name.clone());
    context.insert("categoryName".to_string(), category.clone());
    context.insert(
        "categoryDisplay".to_string(),
        if category.is_empty() {
            "该".to_string()
        } else {
            category.clone()
        },
    );
    context.insert(
        "categoryText".to_string(),
        if category.is_empty() {
            String::new()
        } else {
            format!("店铺经营品类：{category}。")
        },
    );
    context.insert("product".to_string(), product.clone());
    context.insert("layout".to_string(), platform_layout(&platform));
    context.insert(
        "appearanceClause".to_string(),
        build_appearance_clause(file, &theme_color, &brand_style),
    );

    let include_product_name = bool_var(&req.variables, "includeProductName").unwrap_or(true);
    context.insert(
        "productNameIntro".to_string(),
        if include_product_name {
            format!("产品名称：{product}。")
        } else {
            "生成时产品名称为空。".to_string()
        },
    );
    context.insert(
        "productNameInstruction".to_string(),
        if include_product_name {
            format!("并写入产品名称“{product}”在图中。")
        } else {
            "不要写入产品名称文字，也不要保留参考产品图中的原产品名或其他产品名称文字。".to_string()
        },
    );
    context.insert(
        "copyReplacement".to_string(),
        if include_product_name {
            format!("请把第1张图中的店铺名、产品名或其他原有产品文案替换为店铺名“{shop}”和产品名称“{product}”，并自然融入原参考图的文案排版区域。")
        } else {
            format!("请把第1张图中的店铺名、产品名或其他原有产品文案替换为店铺名“{shop}”；生成时产品名称为空，不要写入产品名称文字，也不要保留参考设计风格图里的原产品名。")
        },
    );
    let match_reference_bowl = bool_var(&req.variables, "matchReferenceBowl").unwrap_or(false);
    context.insert(
        "bowlConsistencyClause".to_string(),
        if match_reference_bowl {
            "若第1张参考设计风格图中有碗，最终图必须沿用第1张参考设计风格图中的碗，保持碗的形状、颜色、材质和边缘轮廓一致，不得改成其他碗或改变碗的颜色；只替换碗中的食物为第2张产品图中的真实食物，不要保留第1张图的原食物。若第1张图没有碗，不要额外添加碗。".to_string()
        } else {
            String::new()
        },
    );
    // 三件套参考设计风格图（2026-12-09），须与 src/lib/three-piece-style-reference.ts 逐字一致
    let style_reference = bool_var(&req.variables, "styleReference").unwrap_or(false);
    context.insert(
        "styleReferenceClause".to_string(),
        if style_reference {
            "本次请求的第1张参考图是参考设计风格图，第2张参考图才是产品图；下文所说的“上传的产品图”都只指第2张产品图，不包括第1张。最终画面的整体设计风格必须以第1张参考设计风格图为准：沿用它的配色方向、背景氛围、字体设计风格、装饰元素、光影质感和版式结构，让人一眼能看出和第1张图是同一套设计风格；下文关于摄影风格和构图的描述只作补充，与第1张图冲突时以第1张图为准。第1张图只学设计风格，不能照搬其中的食物、店铺名、LOGO、文案和水印：画面中的食物必须来自第2张产品图，文字只写本店店铺名和围绕本店自拟的文案。画布比例按下文要求，不要沿用第1张图的比例。".to_string()
        } else {
            String::new()
        },
    );

    add_package_context(&mut context, &req.variables);
    add_detail_page_context(&mut context, file, &req.variables);
    add_image_edit_context(&mut context, &req.variables);
    context
}

pub(super) fn add_package_context(context: &mut HashMap<String, String>, variables: &Value) {
    let names = string_array_var(variables, "productNames")
        .into_iter()
        .map(|name| name.trim().to_string())
        .filter(|name| !name.is_empty())
        .take(6)
        .collect::<Vec<_>>();
    let count = usize_var(variables, "productImageCount")
        .unwrap_or(names.len())
        .clamp(1, 6);
    let product_range_text = if count == 1 {
        "第2张".to_string()
    } else {
        format!("第2张到第{}张", count + 1)
    };
    context.insert("productRangeText".to_string(), product_range_text);
    context.insert(
        "packageNameText".to_string(),
        if names.is_empty() {
            String::new()
        } else {
            format!("套餐包含产品：{}。", names.join("、"))
        },
    );
}

pub(super) fn add_detail_page_context(
    context: &mut HashMap<String, String>,
    file: &PromptTemplateFile,
    variables: &Value,
) {
    let page_index = usize_var(variables, "pageIndex").unwrap_or(0);
    let fallback = DetailPageType {
        name: "主KV视觉".to_string(),
        english: "Hero Shot".to_string(),
        desc: "产品主图展示，突出店铺和核心卖点".to_string(),
    };
    let page_type = file
        .detail_page_types
        .get(page_index)
        .or_else(|| file.detail_page_types.first())
        .unwrap_or(&fallback);
    context.insert("pageNumber".to_string(), (page_index + 1).to_string());
    context.insert("detailPageName".to_string(), page_type.name.clone());
    context.insert("detailPageEnglish".to_string(), page_type.english.clone());
    context.insert("detailPageDesc".to_string(), page_type.desc.clone());
}
