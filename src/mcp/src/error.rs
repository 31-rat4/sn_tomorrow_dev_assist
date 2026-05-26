use thiserror::Error;

#[derive(Debug, Error)]
pub enum McpError {
    #[error("missing env var: {0}")]
    MissingEnv(&'static str),

    #[error("http error: {0}")]
    Http(#[from] reqwest::Error),

    #[error("servicenow {status}: {body}")]
    ServiceNow { status: u16, body: String },

    #[error("json error: {0}")]
    Json(#[from] serde_json::Error),
}
