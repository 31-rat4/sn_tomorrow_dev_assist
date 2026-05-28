use crate::config::{AuthConfig, Config};
use crate::error::McpError;
use base64::{engine::general_purpose, Engine as _};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};
use serde_json::Value;

#[derive(Debug, Serialize)]
pub struct SubmitBody<'a> {
    pub script: &'a str,
    pub scope: &'a str,
}

#[derive(Debug, Deserialize)]
pub struct SubmitResponse {
    pub sys_id: String,
    pub status: String,
}

#[derive(Debug, Deserialize, Serialize, JsonSchema)]
pub struct ExecutionResponse {
    pub sys_id: String,
    pub status: String,
    pub target_scope: String,
    /// The script's outcome. `null` while pending; `{returnValue, logs}` on
    /// success; a raw string if the result column couldn't be parsed as JSON.
    #[schemars(schema_with = "result_field_schema")]
    pub result: Option<Value>,
    pub error_message: String,
    pub started_at: String,
    pub finished_at: String,
    pub duration_ms: f64,
}

// Claude Code's MCP validator rejects properties whose schema is the bare
// literal `true` (schemars' default for serde_json::Value). Override with an
// explicit union schema that signals "object | array | scalar | null".
fn result_field_schema(_gen: &mut schemars::SchemaGenerator) -> schemars::Schema {
    schemars::Schema::try_from(serde_json::json!({
        "description": "Script outcome: typically {returnValue, logs} on success, null while pending, or a raw string fallback.",
        "type": ["object", "array", "string", "number", "boolean", "null"]
    })).expect("static schema is valid")
}

/// ServiceNow's Scripted REST endpoints wrap every successful body in `{ "result": ... }`.
#[derive(Debug, Deserialize)]
struct SnEnvelope<T> {
    result: T,
}

pub struct SnClient {
    http: reqwest::Client,
    base_url: String,
    auth_header: String,
}

impl SnClient {
    pub fn new(cfg: &Config) -> Self {
        let auth_header = match &cfg.auth {
            AuthConfig::Bearer(token) => format!("Bearer {}", token),
            AuthConfig::Basic { user, password } => {
                let token =
                    general_purpose::STANDARD.encode(format!("{}:{}", user, password));
                format!("Basic {}", token)
            }
        };
        Self {
            http: reqwest::Client::new(),
            base_url: format!(
                "{}/api/x_tmr_dev_assist/v1/script_runner",
                cfg.instance_url
            ),
            auth_header,
        }
    }

    pub async fn submit(&self, script: &str, scope: &str) -> Result<SubmitResponse, McpError> {
        let body = SubmitBody { script, scope };
        let resp = self
            .http
            .post(format!("{}/scripts", self.base_url))
            .header("Authorization", &self.auth_header)
            .json(&body)
            .send()
            .await?;
        let envelope: SnEnvelope<SubmitResponse> = self.parse_or_error(resp).await?;
        Ok(envelope.result)
    }

    pub async fn get(&self, sys_id: &str) -> Result<ExecutionResponse, McpError> {
        let resp = self
            .http
            .get(format!("{}/scripts/{}", self.base_url, sys_id))
            .header("Authorization", &self.auth_header)
            .send()
            .await?;
        let envelope: SnEnvelope<ExecutionResponse> = self.parse_or_error(resp).await?;
        Ok(envelope.result)
    }

    async fn parse_or_error<T: serde::de::DeserializeOwned>(
        &self,
        resp: reqwest::Response,
    ) -> Result<T, McpError> {
        let status = resp.status();
        if !status.is_success() {
            let body = resp.text().await.unwrap_or_default();
            return Err(McpError::ServiceNow {
                status: status.as_u16(),
                body,
            });
        }
        Ok(resp.json().await?)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn submit_serializes_and_parses() {
        let mut srv = mockito::Server::new_async().await;
        let m = srv
            .mock(
                "POST",
                "/api/x_tmr_dev_assist/v1/script_runner/scripts",
            )
            .match_header("authorization", mockito::Matcher::Regex("^Basic .+".into()))
            .match_body(mockito::Matcher::JsonString(
                r#"{"script":"1+1","scope":"global"}"#.into(),
            ))
            .with_status(201)
            .with_header("content-type", "application/json")
            .with_body(r#"{"result":{"sys_id":"ABC","status":"pending"}}"#)
            .create_async()
            .await;
        let cfg = Config {
            instance_url: srv.url(),
            auth: AuthConfig::Basic {
                user: "admin".into(),
                password: "pw".into(),
            },
        };
        let client = SnClient::new(&cfg);
        let r = client.submit("1+1", "global").await.unwrap();
        assert_eq!(r.sys_id, "ABC");
        assert_eq!(r.status, "pending");
        m.assert_async().await;
    }

    #[tokio::test]
    async fn get_parses_full_payload() {
        let mut srv = mockito::Server::new_async().await;
        let m = srv
            .mock("GET", "/api/x_tmr_dev_assist/v1/script_runner/scripts/ABC")
            .with_status(200)
            .with_header("content-type", "application/json")
            .with_body(
                r#"{"result":{
                "sys_id":"ABC","status":"success","target_scope":"global",
                "result":{"returnValue":2,"logs":[]},
                "error_message":"","started_at":"2026-05-26 12:00:00",
                "finished_at":"2026-05-26 12:00:01","duration_ms":1000
            }}"#,
            )
            .create_async()
            .await;
        let cfg = Config {
            instance_url: srv.url(),
            auth: AuthConfig::Basic {
                user: "admin".into(),
                password: "pw".into(),
            },
        };
        let r = SnClient::new(&cfg).get("ABC").await.unwrap();
        assert_eq!(r.status, "success");
        assert_eq!(r.duration_ms, 1000.0);
        m.assert_async().await;
    }

    #[tokio::test]
    async fn submit_surfaces_servicenow_error() {
        let mut srv = mockito::Server::new_async().await;
        srv.mock("POST", "/api/x_tmr_dev_assist/v1/script_runner/scripts")
            .with_status(401)
            .with_body("nope")
            .create_async()
            .await;
        let cfg = Config {
            instance_url: srv.url(),
            auth: AuthConfig::Basic {
                user: "x".into(),
                password: "y".into(),
            },
        };
        let r = SnClient::new(&cfg).submit("1", "global").await;
        match r {
            Err(McpError::ServiceNow { status, body }) => {
                assert_eq!(status, 401);
                assert!(body.contains("nope"));
            }
            other => panic!("expected ServiceNow error, got {:?}", other),
        }
    }

    #[tokio::test]
    async fn trailing_slash_in_url_is_trimmed_by_config() {
        // Config trims trailing slash. SnClient does NOT add an extra one.
        let cfg = Config {
            instance_url: "https://example.com".into(),
            auth: AuthConfig::Basic {
                user: "u".into(),
                password: "p".into(),
            },
        };
        let client = SnClient::new(&cfg);
        assert!(client.base_url.starts_with("https://example.com/api/"));
        assert!(!client.base_url.contains("//api/"));
    }

    #[tokio::test]
    async fn submit_uses_bearer_when_token_set() {
        let mut srv = mockito::Server::new_async().await;
        let m = srv
            .mock(
                "POST",
                "/api/x_tmr_dev_assist/v1/script_runner/scripts",
            )
            .match_header(
                "authorization",
                mockito::Matcher::Regex("^Bearer tok-123$".into()),
            )
            .with_status(201)
            .with_header("content-type", "application/json")
            .with_body(r#"{"result":{"sys_id":"XYZ","status":"pending"}}"#)
            .create_async()
            .await;
        let cfg = Config {
            instance_url: srv.url(),
            auth: AuthConfig::Bearer("tok-123".into()),
        };
        let client = SnClient::new(&cfg);
        let r = client.submit("gs.info('hi')", "global").await.unwrap();
        assert_eq!(r.sys_id, "XYZ");
        assert_eq!(r.status, "pending");
        m.assert_async().await;
    }
}
