#![allow(clippy::result_large_err)] // Tauri serializes command errors; boxing would ripple through handlers.

use std::collections::{BTreeMap, HashMap};
use std::sync::Mutex;
use std::time::Duration;

use serde::Serialize;
use serde_json::Value;
use tauri::{Manager, State};

const BASE_URL: &str = "https://api.izi.market/api/public/v1";
const KEYCHAIN_SERVICE: &str = "market.izi.desktop";
const LEGACY_KEYCHAIN_SERVICE: &str = "com.a123.izimarket-desktop";
const KEYCHAIN_USER: &str = "api-key";

fn base_url() -> String {
    if cfg!(debug_assertions) {
        std::env::var("IZIMARKET_API_BASE").unwrap_or_else(|_| BASE_URL.to_string())
    } else {
        BASE_URL.to_string()
    }
}

struct AppState {
    client: reqwest::Client,
    key: Mutex<Option<String>>,
    avatar_cache: Mutex<HashMap<u64, Option<String>>>,
}

#[derive(Debug, Default, Clone, Serialize)]
struct RateLimit {
    #[serde(skip_serializing_if = "Option::is_none")]
    limit: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    remaining: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    reset: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    retry_after: Option<u64>,
}

impl RateLimit {
    fn is_empty(&self) -> bool {
        self.limit.is_none()
            && self.remaining.is_none()
            && self.reset.is_none()
            && self.retry_after.is_none()
    }
}

fn header_u64(headers: &reqwest::header::HeaderMap, name: &str) -> Option<u64> {
    headers
        .get(name)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.trim().parse::<u64>().ok())
}

#[derive(Debug, Serialize)]
struct ApiError {
    status: u16,
    code: String,
    message: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    data: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    retry_after: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    rate: Option<RateLimit>,
}

impl ApiError {
    fn new(status: u16, code: &str, message: impl Into<String>) -> Self {
        Self {
            status,
            code: code.to_string(),
            message: message.into(),
            data: None,
            retry_after: None,
            rate: None,
        }
    }

    fn from_body(
        status: u16,
        parsed: &Value,
        raw: &str,
        retry_after: Option<u64>,
        rate: RateLimit,
    ) -> Self {
        let inner = parsed.get("data").unwrap_or(parsed);
        let code = inner
            .get("code")
            .and_then(Value::as_str)
            .or_else(|| parsed.get("code").and_then(Value::as_str))
            .unwrap_or("http_error")
            .to_string();
        let message = inner
            .get("message")
            .and_then(Value::as_str)
            .or_else(|| parsed.get("message").and_then(Value::as_str))
            .unwrap_or(if raw.is_empty() {
                "Ошибка API"
            } else {
                raw
            })
            .to_string();
        let data = parsed.get("data").cloned().or_else(|| {
            if parsed.is_null() {
                None
            } else {
                Some(parsed.clone())
            }
        });
        Self {
            status,
            code,
            message,
            data,
            retry_after,
            rate: if rate.is_empty() { None } else { Some(rate) },
        }
    }
}

fn keyring_entry(service: &str) -> Result<keyring::Entry, keyring::Error> {
    keyring::Entry::new(service, KEYCHAIN_USER)
}

fn store_key_in_keychain(key: &str) -> bool {
    if let Ok(entry) = keyring_entry(KEYCHAIN_SERVICE) {
        match entry.set_password(key) {
            Ok(()) => return true,
            Err(err) => eprintln!("keychain write failed: {err}"),
        }
    }
    false
}

fn load_key_from_keychain() -> Option<String> {
    if let Ok(entry) = keyring_entry(KEYCHAIN_SERVICE) {
        if let Ok(value) = entry.get_password() {
            if !value.trim().is_empty() {
                return Some(value);
            }
        }
    }

    // Migrate keys created by pre-release builds that used the old bundle id.
    let legacy = keyring_entry(LEGACY_KEYCHAIN_SERVICE).ok()?;
    let value = legacy.get_password().ok()?;
    if value.trim().is_empty() {
        return None;
    }
    if store_key_in_keychain(&value) {
        let _ = legacy.delete_credential();
    }
    Some(value)
}

fn drop_key_from_keychain() {
    for service in [KEYCHAIN_SERVICE, LEGACY_KEYCHAIN_SERVICE] {
        if let Ok(entry) = keyring_entry(service) {
            let _ = entry.delete_credential();
        }
    }
}

async fn perform(
    client: &reqwest::Client,
    key: &str,
    method: &str,
    path: &str,
    query: Option<BTreeMap<String, String>>,
    body: Option<Value>,
    idempotency_key: Option<String>,
) -> Result<(Value, RateLimit), ApiError> {
    if !path.starts_with('/') {
        return Err(ApiError::new(
            400,
            "bad_request",
            "Путь должен начинаться с /",
        ));
    }

    let http_method = reqwest::Method::from_bytes(method.to_uppercase().as_bytes())
        .map_err(|_| ApiError::new(400, "bad_request", format!("Неизвестный метод {method}")))?;

    let mut req = client
        .request(http_method, format!("{}{path}", base_url()))
        .header("Authorization", format!("Bearer {key}"))
        .header("Accept", "application/json")
        .header("Accept-Language", "ru")
        .header(
            "X-Client",
            format!("izimarket-desktop/{}", env!("CARGO_PKG_VERSION")),
        );

    if let Some(params) = query {
        let clean: Vec<(String, String)> =
            params.into_iter().filter(|(_, v)| !v.is_empty()).collect();
        if !clean.is_empty() {
            req = req.query(&clean);
        }
    }
    if let Some(payload) = body {
        req = req.json(&payload);
    }
    if let Some(idem) = idempotency_key.filter(|s| !s.is_empty()) {
        req = req.header("Idempotency-Key", idem);
    }

    let response = req
        .send()
        .await
        .map_err(|e| ApiError::new(0, "network_error", format!("Нет связи с API: {e}")))?;

    let status = response.status().as_u16();
    let retry_after = response
        .headers()
        .get("retry-after")
        .and_then(|v| v.to_str().ok())
        .and_then(|v| v.parse::<u64>().ok());
    let rate = RateLimit {
        limit: header_u64(response.headers(), "x-ratelimit-limit"),
        remaining: header_u64(response.headers(), "x-ratelimit-remaining"),
        reset: header_u64(response.headers(), "x-ratelimit-reset"),
        retry_after,
    };
    let raw = response.text().await.unwrap_or_default();

    let parsed: Value = if raw.trim().is_empty() {
        Value::Null
    } else {
        serde_json::from_str(&raw).unwrap_or_else(|_| Value::String(raw.clone()))
    };

    if !(200..300).contains(&status) {
        return Err(ApiError::from_body(
            status,
            &parsed,
            &raw,
            retry_after,
            rate,
        ));
    }

    if let Value::Object(mut obj) = parsed {
        if let Some(data) = obj.remove("data") {
            return Ok((data, rate));
        }
        return Ok((Value::Object(obj), rate));
    }
    Ok((parsed, rate))
}

fn current_key(state: &AppState) -> Result<String, ApiError> {
    if let Some(key) = state.key.lock().unwrap().clone() {
        return Ok(key);
    }
    if let Some(key) = load_key_from_keychain() {
        *state.key.lock().unwrap() = Some(key.clone());
        return Ok(key);
    }
    Err(ApiError::new(
        401,
        "api_key_missing",
        "Ключ не задан. Добавьте ключ izp_… в настройках.",
    ))
}

#[tauri::command]
async fn login(state: State<'_, AppState>, key: String) -> Result<Value, ApiError> {
    let key = key.trim().to_string();
    if !key.starts_with("izp_") {
        return Err(ApiError::new(
            422,
            "api_key_format",
            "Ключ должен начинаться с izp_",
        ));
    }

    let (me, _) = perform(&state.client, &key, "GET", "/me", None, None, None).await?;
    *state.key.lock().unwrap() = Some(key.clone());
    let _ = store_key_in_keychain(&key);
    Ok(me)
}

#[tauri::command]
fn logout(state: State<'_, AppState>) -> Result<(), ApiError> {
    *state.key.lock().unwrap() = None;
    drop_key_from_keychain();
    Ok(())
}

#[tauri::command]
fn has_key(state: State<'_, AppState>) -> bool {
    if state.key.lock().unwrap().is_some() {
        return true;
    }
    match load_key_from_keychain() {
        Some(key) => {
            *state.key.lock().unwrap() = Some(key);
            true
        }
        None => false,
    }
}

#[tauri::command]
async fn api_request(
    state: State<'_, AppState>,
    method: String,
    path: String,
    query: Option<BTreeMap<String, String>>,
    body: Option<Value>,
    idempotency_key: Option<String>,
) -> Result<Value, ApiError> {
    let key = current_key(&state)?;
    let (data, rate) = perform(
        &state.client,
        &key,
        &method,
        &path,
        query,
        body,
        idempotency_key,
    )
    .await?;
    Ok(serde_json::json!({ "__izi": 1, "data": data, "rate": rate }))
}

fn extract_avatar_url(html: &str) -> Option<String> {
    let marker = "https://cdn.izi.market/avatar/";
    let start = html.find(marker)?;
    let tail = &html[start..];
    let end = tail
        .find(['"', '\'', '\\', '<', '>', ' ', '\n', '\r', '\t'])
        .unwrap_or(tail.len());
    let url = &tail[..end];
    let lower = url.to_ascii_lowercase();
    if lower.ends_with(".webp")
        || lower.ends_with(".png")
        || lower.ends_with(".jpg")
        || lower.ends_with(".jpeg")
    {
        Some(url.to_string())
    } else {
        None
    }
}

/// Resolves a public user avatar from the user's public profile page.
/// The seller API does not expose avatars of other users, so this is the
/// only real-photo source. Responses are cached for the app session.
#[tauri::command]
async fn public_avatar(state: State<'_, AppState>, number: u64) -> Result<Option<String>, String> {
    if let Some(cached) = state.avatar_cache.lock().unwrap().get(&number).cloned() {
        return Ok(cached);
    }

    let url = format!("https://izi.market/users/{number}");
    let response = state
        .client
        .get(&url)
        .header("Accept", "text/html,application/xhtml+xml")
        .send()
        .await
        .map_err(|error| error.to_string())?;

    if !response.status().is_success() {
        return Ok(None);
    }

    let html = response.text().await.map_err(|error| error.to_string())?;
    let avatar = extract_avatar_url(&html);
    state
        .avatar_cache
        .lock()
        .unwrap()
        .insert(number, avatar.clone());
    Ok(avatar)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(40))
        .connect_timeout(Duration::from_secs(10))
        .user_agent(concat!("izimarket-desktop/", env!("CARGO_PKG_VERSION")))
        .build()
        .expect("failed to build http client");

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .manage(AppState {
            client,
            key: Mutex::new(None),
            avatar_cache: Mutex::new(HashMap::new()),
        })
        .setup(|app| {
            if let Some(key) = load_key_from_keychain() {
                if let Some(state) = app.try_state::<AppState>() {
                    *state.key.lock().unwrap() = Some(key);
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            login,
            logout,
            has_key,
            api_request,
            public_avatar
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn extracts_first_avatar_webp() {
        let html = r#"<html><head><link rel="preload" as="image" href="https://cdn.izi.market/avatar/2026/11/user/medium.webp"></head></html>"#;
        assert_eq!(
            extract_avatar_url(html).as_deref(),
            Some("https://cdn.izi.market/avatar/2026/11/user/medium.webp")
        );
    }

    #[test]
    fn ignores_non_image_avatar_urls() {
        let html = r#"<script>const x = "https://cdn.izi.market/avatar/2026/11/user/medium.webp.js";</script>"#;
        assert_eq!(extract_avatar_url(html), None);
    }

    #[test]
    fn rejects_pages_without_avatar() {
        assert_eq!(
            extract_avatar_url("<html><body>no avatar</body></html>"),
            None
        );
    }
}
