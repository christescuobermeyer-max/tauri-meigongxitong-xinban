use super::*;

#[derive(Debug, Serialize, Deserialize, Default)]
struct VideoPathConfig {
    cache_path: Option<String>,
    export_path: Option<String>,
}

// 获取配置文件路径
pub(super) fn get_config_path(app: &AppHandle) -> Result<PathBuf, String> {
    let config_dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("无法获取配置目录: {}", e))?;
    std::fs::create_dir_all(&config_dir).map_err(|e| format!("创建配置目录失败: {}", e))?;
    Ok(config_dir.join("video_cache_config.json"))
}

// 读取缓存路径配置
pub(super) fn read_path_config(app: &AppHandle) -> VideoPathConfig {
    let Ok(config_path) = get_config_path(app) else {
        return VideoPathConfig::default();
    };
    let Ok(content) = std::fs::read_to_string(&config_path) else {
        return VideoPathConfig::default();
    };
    serde_json::from_str(&content).unwrap_or_default()
}

pub(super) fn write_path_config(app: &AppHandle, config: &VideoPathConfig) -> Result<(), String> {
    let config_path = get_config_path(app)?;
    let content =
        serde_json::to_string_pretty(config).map_err(|e| format!("序列化配置失败: {}", e))?;
    std::fs::write(&config_path, content).map_err(|e| format!("保存配置失败: {}", e))?;
    Ok(())
}

// 读取缓存路径配置
pub(super) fn read_cache_config(app: &AppHandle) -> Option<String> {
    read_path_config(app).cache_path
}

// 保存缓存路径配置
pub(super) fn save_cache_config(app: &AppHandle, path: &str) -> Result<(), String> {
    let mut config = read_path_config(app);
    config.cache_path = Some(path.to_string());
    write_path_config(app, &config)?;
    println!("✅ [save_cache_config] 已保存缓存路径: {}", path);
    Ok(())
}

pub(super) fn read_export_config(app: &AppHandle) -> Option<String> {
    read_path_config(app).export_path
}

pub(super) fn save_export_config(app: &AppHandle, path: &str) -> Result<(), String> {
    let mut config = read_path_config(app);
    config.export_path = Some(path.to_string());
    write_path_config(app, &config)?;
    println!("✅ [save_export_config] 已保存导出路径: {}", path);
    Ok(())
}

pub(super) fn resolve_export_dir(app: &AppHandle) -> Result<PathBuf, String> {
    if let Some(saved_path) = read_export_config(app) {
        let export_dir = PathBuf::from(saved_path);
        std::fs::create_dir_all(&export_dir).map_err(|e| format!("创建导出目录失败: {}", e))?;
        return Ok(export_dir);
    }

    use tauri_plugin_dialog::DialogExt;

    let selected = app
        .dialog()
        .file()
        .set_title("选择视频导出保存位置")
        .blocking_pick_folder();

    let selected_path = selected
        .ok_or_else(|| "请选择视频导出保存位置后再导出视频".to_string())?
        .to_string();
    let export_dir = PathBuf::from(&selected_path);
    std::fs::create_dir_all(&export_dir).map_err(|e| format!("创建导出目录失败: {}", e))?;
    save_export_config(app, &selected_path)?;
    Ok(export_dir)
}

#[tauri::command]
pub async fn get_video_export_path(app: AppHandle) -> Result<Option<String>, String> {
    Ok(read_export_config(&app))
}

// 更改视频导出保存位置：弹窗定位到当前文件夹，用户取消时返回 None 保持原设置
#[tauri::command]
pub async fn choose_video_export_path(app: AppHandle) -> Result<Option<String>, String> {
    use tauri_plugin_dialog::DialogExt;

    let mut dialog = app.dialog().file().set_title("选择视频导出保存位置");
    if let Some(current_path) = read_export_config(&app) {
        dialog = dialog.set_directory(current_path);
    }
    let Some(selected) = dialog.blocking_pick_folder() else {
        return Ok(None);
    };

    let selected_path = selected.to_string();
    std::fs::create_dir_all(&selected_path).map_err(|e| format!("创建导出目录失败: {}", e))?;
    save_export_config(&app, &selected_path)?;
    Ok(Some(selected_path))
}

// 只允许删除缓存目录里软件自己生成的 preview_ / local_preview_ 视频，绝不删除用户自己的本地视频
pub(super) fn is_removable_preview_file(path: &std::path::Path, cache_dir: &std::path::Path) -> bool {
    let Some(file_name) = path.file_name().and_then(|name| name.to_str()) else {
        return false;
    };
    let lower = file_name.to_ascii_lowercase();
    let is_preview_name = lower.ends_with(".mp4")
        && (lower.starts_with("preview_") || lower.starts_with("local_preview_"));
    if !is_preview_name {
        return false;
    }
    match (
        path.parent().and_then(|dir| dir.canonicalize().ok()),
        cache_dir.canonicalize().ok(),
    ) {
        (Some(parent), Some(cache_dir)) => parent == cache_dir,
        _ => false,
    }
}

// 编辑区预览用的缓存视频还在、且确实是软件在缓存目录里生成的，就可以直接当导出源
pub(super) fn is_existing_preview_cache_file(app: &AppHandle, path: &str) -> bool {
    let path = PathBuf::from(path);
    let Some(cache_dir) = read_cache_config(app) else {
        return false;
    };
    path.is_file() && is_removable_preview_file(&path, std::path::Path::new(&cache_dir))
}

// 删除原始缓存视频；失败只记日志，不影响已经保存好的剪辑视频
pub(super) fn remove_preview_cache_file(app: &AppHandle, path: &str) {
    let path = PathBuf::from(path);
    let Some(cache_dir) = read_cache_config(app) else {
        return;
    };
    if !is_removable_preview_file(&path, std::path::Path::new(&cache_dir)) {
        println!("⚠️ [remove_preview_cache_file] 跳过非缓存视频: {:?}", path);
        return;
    }
    match std::fs::remove_file(&path) {
        Ok(()) => println!("🗑️ [remove_preview_cache_file] 已删除原始视频: {:?}", path),
        Err(error) => println!("⚠️ [remove_preview_cache_file] 删除原始视频失败 {:?}: {}", path, error),
    }
}

// 视频文件信息结构体
