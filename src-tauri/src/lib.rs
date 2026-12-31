use std::fs::File;
use std::io::{Read, Seek, SeekFrom};

#[tauri::command]
fn read_file_chunk(path: String, offset: u64, length: usize) -> Result<Vec<u8>, String> {
    let mut file = File::open(&path).map_err(|e| format!("Failed to open file: {}", e))?;
    file.seek(SeekFrom::Start(offset))
        .map_err(|e| format!("Seek failed: {}", e))?;
    let mut buffer = vec![0u8; length.min(16 * 1024 * 1024)];
    let n = file
        .read(&mut buffer)
        .map_err(|e| format!("Read failed: {}", e))?;
    buffer.truncate(n);
    Ok(buffer)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![read_file_chunk])
        .run(tauri::generate_context!())
        .expect("error while running Web Studio Desktop");
}
