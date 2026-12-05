use super::*;

fn test_spec() -> VideoExportSpec {
    VideoExportSpec {
        label: "测试视频",
        width: 692,
        height: 390,
        min_duration_seconds: None,
        max_duration_seconds: None,
        max_file_size_bytes: None,
        max_video_bitrate: None,
        buffer_size: None,
    }
}

fn test_crop() -> CropParams {
    CropParams {
        x: 0,
        y: 0,
        width: 692,
        height: 390,
        start_time: 0.0,
        end_time: 10.0,
    }
}

#[test]
fn muted_export_removes_audio_stream() {
    let args = build_ffmpeg_export_args(
        "input.mp4",
        &PathBuf::from("output.mp4"),
        &test_crop(),
        test_spec(),
        10.0,
        false,
    );

    assert!(args.iter().any(|arg| arg == "-an"));
    assert!(!args.iter().any(|arg| arg == "0:a:0?"));
    assert!(!args.iter().any(|arg| arg == "-c:a"));
}

#[test]
fn audio_export_maps_optional_audio_and_encodes_aac() {
    let args = build_ffmpeg_export_args(
        "input.mp4",
        &PathBuf::from("output.mp4"),
        &test_crop(),
        test_spec(),
        10.0,
        true,
    );

    assert!(!args.iter().any(|arg| arg == "-an"));
    assert!(args.iter().any(|arg| arg == "0:a:0?"));
    assert!(args.iter().any(|arg| arg == "-c:a"));
    assert!(args.iter().any(|arg| arg == "aac"));
    assert!(args.iter().any(|arg| arg == "128k"));
}

#[test]
fn export_history_excludes_preview_source_videos() {
    assert!(!is_exported_video_file_name("preview_123.mp4"));
    assert!(!is_exported_video_file_name("local_preview_123.mp4"));
    assert!(is_exported_video_file_name("门店视频店招.mp4"));
}

#[test]
fn only_preview_videos_inside_cache_dir_are_removable() {
    let root = std::env::temp_dir().join(format!("csgh-video-cleanup-{}", uuid::Uuid::new_v4()));
    let cache_dir = root.join("cache");
    let user_dir = root.join("user");
    std::fs::create_dir_all(&cache_dir).unwrap();
    std::fs::create_dir_all(&user_dir).unwrap();

    assert!(is_removable_preview_file(&cache_dir.join("preview_1.mp4"), &cache_dir));
    assert!(is_removable_preview_file(&cache_dir.join("local_preview_1.mp4"), &cache_dir));
    assert!(!is_removable_preview_file(&cache_dir.join("门店视频店招.mp4"), &cache_dir));
    assert!(!is_removable_preview_file(&cache_dir.join("preview_1.mov"), &cache_dir));
    assert!(!is_removable_preview_file(&user_dir.join("preview_1.mp4"), &cache_dir));

    let _ = std::fs::remove_dir_all(&root);
}

#[test]
fn export_file_name_has_platform_suffix_so_sizes_do_not_overwrite() {
    let meituan = resolve_export_spec("meituan").unwrap();
    let taobao = resolve_export_spec("taobaoFlash").unwrap();
    assert_eq!(export_file_name_for("酸菜鱼", meituan), "酸菜鱼-美团.mp4");
    assert_eq!(export_file_name_for("酸菜鱼.mp4", taobao), "酸菜鱼-淘宝闪购.mp4");
    assert_eq!(export_file_name_for("酸菜鱼-美团", meituan), "酸菜鱼-美团.mp4");
    assert_eq!(export_file_name_for("", meituan), "店招视频-美团.mp4");
}
