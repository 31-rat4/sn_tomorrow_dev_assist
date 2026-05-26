use crate::error::McpError;

pub struct Config {
    pub instance_url: String,
    pub user: String,
    pub password: String,
}

impl Config {
    pub fn from_env() -> Result<Self, McpError> {
        Ok(Self {
            instance_url: std::env::var("SN_INSTANCE_URL")
                .map_err(|_| McpError::MissingEnv("SN_INSTANCE_URL"))?
                .trim_end_matches('/')
                .to_string(),
            user: std::env::var("SN_USER").map_err(|_| McpError::MissingEnv("SN_USER"))?,
            password: std::env::var("SN_PASSWORD")
                .map_err(|_| McpError::MissingEnv("SN_PASSWORD"))?,
        })
    }
}
