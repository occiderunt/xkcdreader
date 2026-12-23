use std::time::Duration;

use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use reqwest::{redirect::Policy, Client, StatusCode, Url};
use serde::{Deserialize, Serialize};
use tauri::State;

const XKCD_HOME: &str = "https://xkcd.com";
const USER_AGENT: &str = "xkcd-reader/0.1.0 (Tauri desktop reader)";
const MAX_IMAGE_BYTES: u64 = 25 * 1024 * 1024;

/// The shape of the JSON returned by https://xkcd.com/<num>/info.0.json.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Comic {
    pub num: u32,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub safe_title: String,
    #[serde(default)]
    pub img: String,
    #[serde(default)]
    pub alt: String,
    #[serde(default)]
    pub year: String,
    #[serde(default)]
    pub month: String,
    #[serde(default)]
    pub day: String,
    #[serde(default)]
    pub news: String,
    #[serde(default)]
    pub link: String,
    #[serde(default)]
    pub transcript: String,
}

/// Errors are serialized as `{ kind, message }` so the UI can respond to the
/// failure type while still showing a helpful message.
#[derive(Debug, Clone, Serialize)]
pub struct ApiError {
    pub kind: &'static str,
    pub message: String,
}

impl ApiError {
    fn new(kind: &'static str, message: impl Into<String>) -> Self {
        Self {
            kind,
            message: message.into(),
        }
    }
}

struct ApiState {
    client: Client,
}

fn is_xkcd_host(host: &str) -> bool {
    let host = host.to_ascii_lowercase();
    host == "xkcd.com" || host.ends_with(".xkcd.com")
}

/// Accept absolute xkcd image URLs and turn protocol-relative or root-relative
/// values into absolute HTTPS URLs. Anything off xkcd.com is rejected so the
/// backend never acts as an open image proxy.
fn normalize_image_url(raw: &str) -> Result<Url, ApiError> {
    let trimmed = raw.trim();

    if trimmed.is_empty() {
        return Err(ApiError::new("invalid", "This comic has no image to load."));
    }

    let candidate = if trimmed.starts_with("//") {
        format!("https:{trimmed}")
    } else if trimmed.starts_with('/') {
        format!("{XKCD_HOME}{trimmed}")
    } else {
        trimmed.to_owned()
    };

    let url = Url::parse(&candidate)
        .map_err(|_| ApiError::new("invalid", "The comic's image address isn't valid."))?;

    if url.scheme() != "https" {
        return Err(ApiError::new(
            "invalid",
            "The comic's image address isn't using a secure connection.",
        ));
    }

    let host = url.host_str().unwrap_or_default();
    if !is_xkcd_host(host) {
        return Err(ApiError::new(
            "invalid",
            "The comic's image is not hosted on xkcd.com.",
        ));
    }

    Ok(url)
}

fn network_error(error: &reqwest::Error) -> ApiError {
    if error.is_timeout() {
        ApiError::new(
            "network",
            "The request timed out. Check your connection and try again.",
        )
    } else if error.is_connect() {
        ApiError::new("network", "Check your internet connection and try again.")
    } else {
        ApiError::new("network", "The request didn't go through. Please try again.")
    }
}

fn build_client() -> Client {
    Client::builder()
        .user_agent(USER_AGENT)
        .connect_timeout(Duration::from_secs(8))
        .timeout(Duration::from_secs(25))
        // xkcd serves comic JSON and images directly; following redirects only
        // within the xkcd.com family keeps the fetchers tightly scoped.
        .redirect(Policy::custom(|attempt| {
            if attempt.previous().len() >= 5 {
                attempt.error("too many redirects")
            } else if attempt.url().host_str().map(is_xkcd_host).unwrap_or(false) {
                attempt.follow()
            } else {
                attempt.error("redirected away from xkcd.com")
            }
        }))
        .build()
        .expect("failed to build the HTTP client")
}

fn status_error(status: StatusCode, num: Option<u32>) -> ApiError {
    if status == StatusCode::NOT_FOUND {
        let message = match num {
            Some(404) => {
                "Issue #404 is famously missing from xkcd. Try another comic number.".to_string()
            }
            Some(id) => format!(
                "Issue #{id} doesn't exist on xkcd.com yet. It may not have been published."
            ),
            None => "The latest comic couldn't be found on xkcd.com. Please try again.".to_string(),
        };
        ApiError::new("notFound", message)
    } else {
        ApiError::new(
            "server",
            format!("xkcd.com replied with an error ({status}). Please try again in a moment."),
        )
    }
}

fn parse_comic(body: &str) -> Result<Comic, ApiError> {
    let mut comic: Comic = serde_json::from_str(body).map_err(|_| {
        ApiError::new(
            "server",
            "xkcd.com sent a comic we couldn't read. Please try again.",
        )
    })?;

    if comic.num == 0 || comic.img.trim().is_empty() {
        return Err(ApiError::new(
            "server",
            "xkcd.com sent an incomplete comic. Please try again.",
        ));
    }

    if comic.title.trim().is_empty() {
        comic.title = comic.safe_title.clone();
    }

    Ok(comic)
}

async fn request_comic(client: &Client, url: &str, num: Option<u32>) -> Result<Comic, ApiError> {
    let response = client
        .get(url)
        .header(reqwest::header::ACCEPT, "application/json")
        .send()
        .await
        .map_err(|error| network_error(&error))?;

    let status = response.status();
    if !status.is_success() {
        return Err(status_error(status, num));
    }

    let body = response
        .text()
        .await
        .map_err(|error| network_error(&error))?;

    parse_comic(&body)
}

/// Latest comic: GET https://xkcd.com/info.0.json
#[tauri::command]
async fn fetch_latest_comic(state: State<'_, ApiState>) -> Result<Comic, ApiError> {
    let client = state.client.clone();
    let url = format!("{XKCD_HOME}/info.0.json");
    request_comic(&client, &url, None).await
}

/// Specific comic: GET https://xkcd.com/<comic_id>/info.0.json
#[tauri::command]
async fn fetch_comic(id: u32, state: State<'_, ApiState>) -> Result<Comic, ApiError> {
    if id == 0 {
        return Err(ApiError::new(
            "invalid",
            "Comic numbers start at #1. Pick a positive number.",
        ));
    }

    let client = state.client.clone();
    let url = format!("{XKCD_HOME}/{id}/info.0.json");
    request_comic(&client, &url, Some(id)).await
}

/// Downloads a comic drawing from xkcd.com and returns it as a data URL.
/// Doing this in Rust keeps image loading reliable inside the webview and
/// avoids any cross-origin restrictions.
async fn download_image(client: &Client, raw_url: &str) -> Result<String, ApiError> {
    let url = normalize_image_url(raw_url)?;

    let response = client
        .get(url)
        .header(
            reqwest::header::ACCEPT,
            "image/avif,image/webp,image/png,image/jpeg,image/gif,image/*;q=0.8",
        )
        .send()
        .await
        .map_err(|error| network_error(&error))?;

    let status = response.status();
    if !status.is_success() {
        return Err(ApiError::new(
            "server",
            format!("The comic image couldn't be loaded (xkcd.com replied with {status})."),
        ));
    }

    if let Some(length) = response.content_length() {
        if length > MAX_IMAGE_BYTES {
            return Err(ApiError::new(
                "server",
                "This comic image is too large for the reader to display.",
            ));
        }
    }

    let content_type = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .unwrap_or("image/png")
        .split(';')
        .next()
        .unwrap_or("image/png")
        .trim()
        .to_ascii_lowercase();

    if !content_type.starts_with("image/") {
        return Err(ApiError::new(
            "server",
            "xkcd.com didn't return a valid image for this comic.",
        ));
    }

    let bytes = response
        .bytes()
        .await
        .map_err(|error| network_error(&error))?;

    if bytes.is_empty() {
        return Err(ApiError::new(
            "server",
            "xkcd.com returned an empty image for this comic.",
        ));
    }

    if bytes.len() as u64 > MAX_IMAGE_BYTES {
        return Err(ApiError::new(
            "server",
            "This comic image is too large for the reader to display.",
        ));
    }

    let encoded = BASE64.encode(&bytes);
    Ok(format!("data:{content_type};base64,{encoded}"))
}

#[tauri::command]
async fn fetch_image(url: String, state: State<'_, ApiState>) -> Result<String, ApiError> {
    let client = state.client.clone();
    download_image(&client, &url).await
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let client = build_client();

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(ApiState { client })
        .invoke_handler(tauri::generate_handler![
            fetch_latest_comic,
            fetch_comic,
            fetch_image
        ])
        .run(tauri::generate_context!())
        .expect("error while running xkcd reader");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_xkcd_image_urls() {
        let url = normalize_image_url("https://imgs.xkcd.com/comics/landing_rockets.png")
            .expect("valid xkcd image url");
        assert_eq!(url.host_str(), Some("imgs.xkcd.com"));
        assert_eq!(url.scheme(), "https");
    }

    #[test]
    fn normalizes_relative_image_urls() {
        let protocol_relative =
            normalize_image_url("//imgs.xkcd.com/comics/foo.png").expect("protocol-relative url");
        assert_eq!(
            protocol_relative.as_str(),
            "https://imgs.xkcd.com/comics/foo.png"
        );

        let root_relative = normalize_image_url("/comics/foo.png").expect("root-relative url");
        assert_eq!(root_relative.as_str(), "https://xkcd.com/comics/foo.png");
    }

    #[test]
    fn rejects_images_from_other_hosts() {
        assert!(normalize_image_url("https://example.com/comic.png").is_err());
        assert!(normalize_image_url("https://xkcd.com.evil.example/comic.png").is_err());
        assert!(normalize_image_url("https://evil-xkcd.com/comic.png").is_err());
        assert!(normalize_image_url("http://imgs.xkcd.com/comics/foo.png").is_err());
        assert!(normalize_image_url("file:///etc/passwd").is_err());
        assert!(normalize_image_url("").is_err());
    }

    #[test]
    fn parses_comic_json_from_the_api() {
        let raw = r#"{
            "month": "7", "num": 614, "link": "", "year": "2009",
            "news": "", "safe_title": "Woodpecker", "transcript": "",
            "alt": "If you don't have an extension cord I can get that too.",
            "img": "https://imgs.xkcd.com/comics/woodpecker.png",
            "title": "Woodpecker", "day": "24"
        }"#;

        let comic = parse_comic(raw).expect("sample comic should parse");
        assert_eq!(comic.num, 614);
        assert_eq!(comic.title, "Woodpecker");
        assert_eq!(comic.year, "2009");
        assert_eq!(comic.img, "https://imgs.xkcd.com/comics/woodpecker.png");
    }

    #[test]
    fn falls_back_to_safe_title_when_title_is_empty() {
        let raw = r#"{
            "num": 7, "title": "", "safe_title": "Safe title",
            "img": "https://imgs.xkcd.com/comics/foo.png", "alt": "Alt"
        }"#;

        let comic = parse_comic(raw).expect("comic with missing fields should parse");
        assert_eq!(comic.title, "Safe title");
        assert_eq!(comic.news, "");
    }

    #[test]
    fn rejects_incomplete_comic_json() {
        assert!(parse_comic(r#"{"num": 0, "img": "https://imgs.xkcd.com/x.png"}"#).is_err());
        assert!(parse_comic(r#"{"num": 5, "img": ""}"#).is_err());
        assert!(parse_comic("not json").is_err());
    }

    // Live checks for the two xkcd mechanisms. Run with:
    //   cargo test --manifest-path src-tauri/Cargo.toml -- --ignored
    #[tokio::test]
    #[ignore = "hits the live xkcd.com API"]
    async fn live_latest_comic_and_image() {
        let client = build_client();
        let comic = request_comic(&client, "https://xkcd.com/info.0.json", None)
            .await
            .expect("latest comic should load from xkcd.com");

        assert!(comic.num > 0);
        assert!(!comic.title.trim().is_empty());
        assert!(!comic.alt.trim().is_empty());

        let image = download_image(&client, &comic.img)
            .await
            .expect("latest comic image should load from xkcd.com");
        assert!(image.starts_with("data:image/"));
        assert!(image.len() > 1_000);
    }

    #[tokio::test]
    #[ignore = "hits the live xkcd.com API"]
    async fn live_specific_comic_and_image() {
        let client = build_client();
        let comic = request_comic(&client, "https://xkcd.com/614/info.0.json", Some(614))
            .await
            .expect("comic #614 should load from xkcd.com");

        assert_eq!(comic.num, 614);
        assert_eq!(comic.title, "Woodpecker");

        let image = download_image(&client, &comic.img)
            .await
            .expect("comic #614 image should load from xkcd.com");
        assert!(image.starts_with("data:image/"));
        assert!(image.len() > 1_000);
    }

    #[tokio::test]
    #[ignore = "hits the live xkcd.com API"]
    async fn live_missing_issue_returns_not_found() {
        let client = build_client();
        let error = request_comic(&client, "https://xkcd.com/404/info.0.json", Some(404))
            .await
            .expect_err("comic #404 should not exist");

        assert_eq!(error.kind, "notFound");
        assert!(error.message.contains("#404"));
    }
}
