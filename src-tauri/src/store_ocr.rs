// 截图在本机识别文字和相对位置，中文语言组件不可用时保留云端识图和人工定位。
#[derive(serde::Serialize)]
pub struct Row {
    text: String,
    #[serde(rename = "box")]
    bounds: [f32; 4],
}

#[tauri::command]
pub async fn read_store_screenshot(data: String) -> Result<Vec<Row>, String> {
    #[cfg(not(windows))]
    {
        let _ = data;
        Ok(vec![])
    }
    #[cfg(windows)]
    tauri::async_runtime::spawn_blocking(move || {
        recognize(data).map_err(|_| "请检查 Windows 简体中文 OCR 组件".to_string())
    })
    .await
    .map_err(|_| "本机截图识别失败".to_string())?
}

#[cfg(windows)]
fn recognize(data: String) -> anyhow::Result<Vec<Row>> {
    use base64::Engine;
    use windows::{
        Globalization::Language,
        Graphics::Imaging::{BitmapPixelFormat, SoftwareBitmap},
        Media::Ocr::OcrEngine,
        Security::Cryptography::CryptographicBuffer,
    };
    anyhow::ensure!(data.len() <= 8 * 1024 * 1024, "截图过大");
    let bytes = base64::engine::general_purpose::STANDARD.decode(data)?;
    let reader = image::ImageReader::new(std::io::Cursor::new(&bytes)).with_guessed_format()?;
    let (w, h) = reader.into_dimensions()?;
    anyhow::ensure!(w > 0 && h > 0 && w.max(h) <= 2560, "截图尺寸无效");
    let lang = Language::CreateLanguage(&"zh-Hans-CN".into())?;
    let engine = OcrEngine::TryCreateFromLanguage(&lang)?;
    let limit = OcrEngine::MaxImageDimension()?;
    let img = image::load_from_memory(&bytes)?
        .thumbnail(limit.min(w), limit.min(h))
        .to_luma8();
    let (w, h) = img.dimensions();
    let bitmap = SoftwareBitmap::Create(BitmapPixelFormat::Gray8, w as i32, h as i32)?;
    bitmap.CopyFromBuffer(&CryptographicBuffer::CreateFromByteArray(img.as_raw())?)?;
    let result = engine.RecognizeAsync(&bitmap)?.get()?;
    let (width, height) = (w as f32, h as f32);
    let mut rows = vec![];
    for line in result.Lines()? {
        let (mut x, mut y, mut right, mut bottom) = (width, height, 0f32, 0f32);
        for word in line.Words()? {
            let rect = word.BoundingRect()?;
            x = x.min(rect.X);
            y = y.min(rect.Y);
            right = right.max(rect.X + rect.Width);
            bottom = bottom.max(rect.Y + rect.Height);
        }
        if right > x && bottom > y {
            rows.push(Row {
                text: line.Text()?.to_string(),
                bounds: [
                    x / width,
                    y / height,
                    (right - x) / width,
                    (bottom - y) / height,
                ],
            });
        }
    }
    Ok(rows)
}
