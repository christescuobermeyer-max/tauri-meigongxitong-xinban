use super::*;

pub(crate) async fn upload_image_to_oss(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<oss::UploadImageToOssRequest>,
) -> Result<Json<oss::UploadImageToOssResponse>, GatewayError> {
    let _user_id = verify_access_token(&state, &headers).await?;
    oss::upload_image_to_oss(req)
        .await
        .map(Json)
        .map_err(GatewayError::bad_gateway)
}

pub(crate) async fn oss_presigned_urls(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<oss::PresignOssUrlsRequest>,
) -> Result<Json<oss::PresignOssUrlsResponse>, GatewayError> {
    let _user_id = verify_access_token(&state, &headers).await?;
    oss::presign_oss_urls(req)
        .await
        .map(Json)
        .map_err(GatewayError::bad_gateway)
}

pub(crate) async fn admin_create_user(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<admin_user::AdminCreateUserRequest>,
) -> Result<Json<admin_user::AdminCreateUserResponse>, GatewayError> {
    let user_id = verify_access_token(&state, &headers).await?;
    let token = bearer_token(&headers)?;
    ensure_admin_profile(&state, token, &user_id).await?;
    admin_user::admin_create_user(req)
        .await
        .map(Json)
        .map_err(GatewayError::bad_request)
}

pub(crate) async fn admin_soft_delete_user(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<admin_user::AdminSoftDeleteUserRequest>,
) -> Result<Json<admin_user::AdminSoftDeleteUserResponse>, GatewayError> {
    let user_id = verify_access_token(&state, &headers).await?;
    let token = bearer_token(&headers)?;
    ensure_admin_profile(&state, token, &user_id).await?;
    admin_user::admin_soft_delete_user(req)
        .await
        .map(Json)
        .map_err(GatewayError::bad_request)
}

pub(crate) async fn menu_organize(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<menu_design::MenuOrganizeRequest>,
) -> Result<Json<menu_design::MenuOrganizeResponse>, GatewayError> {
    let _user_id = verify_access_token(&state, &headers).await?;
    menu_design::organize(req).await.map(Json)
        .map_err(|error| GatewayError::bad_gateway(service_failure(&error, "菜单整理失败，请检查菜单内容后重试")))
}

pub(crate) async fn product_names_organize(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<product_names::ProductNamesOrganizeRequest>,
) -> Result<Json<product_names::ProductNamesOrganizeResponse>, GatewayError> {
    let _user_id = verify_access_token(&state, &headers).await?;
    product_names::organize(req).await.map(Json)
        .map_err(|error| GatewayError::bad_gateway(service_failure(&error, "产品名称整理失败，请检查输入内容")))
}

pub(crate) async fn store_diagnosis_analyze(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<store_diagnosis::Request>,
) -> Result<Json<serde_json::Value>, GatewayError> {
    let user = verify_access_token(&state, &headers).await?;
    store_diagnosis::run(user, req).await.map(Json).map_err(|code| match code {
        400 => GatewayError { status: StatusCode::BAD_REQUEST, message: "截图格式或尺寸不支持，请重新选择图片".into() },
        422 => GatewayError { status: StatusCode::UNPROCESSABLE_ENTITY, message: "未识别到单店点餐页，请框选一家店的店名和商品区域".into() },
        502 => GatewayError::bad_gateway("云端识图未返回有效分析，可先手动编辑，避免重复提交"),
        429 => GatewayError::too_many_requests("分析请求较多或正在处理中，请稍后再试"),
        _ => GatewayError::bad_gateway("店铺截图分析暂不可用，请稍后再试"),
    })
}

pub(crate) async fn data_analysis_extract(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<data_analysis::DataAnalysisExtractRequest>,
) -> Result<Json<data_analysis::DataAnalysisExtractResponse>, GatewayError> {
    let _user_id = verify_access_token(&state, &headers).await?;
    data_analysis::extract(req).await.map(Json)
        .map_err(|error| GatewayError::bad_gateway(service_failure(&error, "数据识别失败，请检查截图后重试")))
}

pub(crate) async fn brand_story_generate_text(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(req): Json<brand_story::BrandStoryTextRequestInput>,
) -> Result<Json<brand_story::BrandCopy>, GatewayError> {
    let _user_id = verify_access_token(&state, &headers).await?;
    brand_story::brand_story_generate_text(req)
        .await
        .map(Json)
        .map_err(|error| GatewayError::bad_gateway(service_failure(&error, "品牌文案生成失败，请稍后再试")))
}

pub(crate) async fn brand_story_thread_availability() -> Json<brand_story::BrandStoryThreadAvailability> {
    Json(brand_story::brand_story_thread_availability())
}
