use crate::error::McpError;

pub enum AuthConfig {
    Bearer(String),
    Basic { user: String, password: String },
}

pub struct Config {
    pub instance_url: String,
    pub auth: AuthConfig,
}

impl Config {
    pub fn from_env() -> Result<Self, McpError> {
        let instance_url = std::env::var("SN_INSTANCE_URL")
            .map_err(|_| McpError::MissingEnv("SN_INSTANCE_URL"))?
            .trim_end_matches('/')
            .to_string();
        let auth = match std::env::var("SN_USER_TOKEN") {
            Ok(t) if !t.trim().is_empty() => AuthConfig::Bearer(t),
            _ => {
                let user =
                    std::env::var("SN_USER").map_err(|_| McpError::MissingEnv("SN_USER"))?;
                let password = std::env::var("SN_PASSWORD")
                    .map_err(|_| McpError::MissingEnv("SN_PASSWORD"))?;
                AuthConfig::Basic { user, password }
            }
        };
        Ok(Self { instance_url, auth })
    }
}
