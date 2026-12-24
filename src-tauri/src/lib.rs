mod env_config;

mod admin_user;
mod api;
mod api_key_billing;
mod api_validation;
mod apimart;
mod apimart_reference;
mod apimart_task;
#[cfg(feature = "tauri-commands")]
mod app_update;
// balance 模块依赖 tauri::AppHandle / tauri::async_runtime（Playwright headed 登录），
// 仅桌面端需要。云端 backend-gateway 用 --no-default-features 编译时排除。
#[cfg(feature = "tauri-commands")]
mod balance;
mod brand_story;
mod brand_story_clients;
mod text_model;
mod gateway_limiter;
mod gateway_pause_state;
mod gateway_queue;
mod gemini_response;
mod http_client;
mod image_api_response;
mod image_generation_payload;
mod image_generation_request;
mod image_proc;
mod image_provider;
mod line_health;
mod manxiaobai_edit;
mod novaeworld_edit;
mod oss;
mod pockgo_chat;
mod pockgo_transport;
mod prompt_templates;
mod product_animation;
mod reference_image;
mod vectorengine_edit;
#[cfg(feature = "tauri-commands")]
mod video_commands;
#[cfg(feature = "tauri-commands")]
mod xiaohongshu_cookie_support;
#[cfg(feature = "tauri-commands")]
mod xiaohongshu_guard;
#[cfg(feature = "tauri-commands")]
mod window_fit;
#[cfg(feature = "tauri-commands")]
mod store_ocr;
mod yunwu_edit;

#[cfg(feature = "tauri-commands")]
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            window_fit::fit_main_window(app);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            admin_user::admin_create_user,
            admin_user::admin_soft_delete_user,
            app_update::install_app_update,
            store_ocr::read_store_screenshot,
            image_proc::compress_generated_image,
            image_proc::select_images,
            image_proc::select_image_folder,
            image_proc::process_images,
            image_proc::open_image_output_folder,
            product_animation::commands::begin_product_animation,
            product_animation::commands::append_product_animation_frame,
            product_animation::commands::finish_product_animation,
            product_animation::commands::cancel_product_animation,
            product_animation::commands::list_product_animations,
            product_animation::commands::save_product_animation,
            product_animation::commands::clear_product_animations,
            product_animation::commands::import_model_animation,
            product_animation::commands::allow_animation_video,
            product_animation::commands::extract_product_animation_video,
            product_animation::commands::read_animation_upload,
            product_animation::commands::mark_animation_uploaded,
            api::generate_image,
            image_proc::resize_and_save_image,
            image_proc::save_base64_image,
            oss::upload_image_to_oss,
            brand_story::brand_story_generate_text,
            brand_story::brand_story_thread_availability,
            balance::balance_login,
            balance::balance_fetch,
            balance::balance_open_console,
            video_commands::parse_douyin,
            video_commands::parse_xiaohongshu,
            video_commands::download_video,
            video_commands::prepare_local_video_preview,
            video_commands::discard_video_preview,
            video_commands::process_video,
            video_commands::process_local_video,
            video_commands::get_video_export_path,
            video_commands::choose_video_export_path,
            video_commands::list_exported_videos,
            video_commands::open_export_folder,
            video_commands::delete_exported_video,
            video_commands::copy_video_file,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
