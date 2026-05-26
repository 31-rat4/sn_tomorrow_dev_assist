//! MCP tool definitions for the ServiceNow dev-assist server.
//!
//! Exposes two tools over MCP:
//! - `execute_script` — submits a JavaScript snippet to ServiceNow and returns
//!   `{ sys_id, status }` from the script_runner REST API.
//! - `get_execution`  — fetches the full execution record for a previously
//!   submitted script by its sys_id.
//!
//! Both tools share a single [`SnClient`] kept inside the [`SnDevAssistServer`].

use std::sync::Arc;

use rmcp::{
    ErrorData, ServerHandler,
    handler::server::{
        router::tool::ToolRouter,
        wrapper::{Json, Parameters},
    },
    model::{ServerCapabilities, ServerInfo},
    tool, tool_handler, tool_router,
};
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

use crate::sn_client::{ExecutionResponse, SnClient};

fn to_mcp_err(e: crate::error::McpError) -> ErrorData {
    let msg = e.to_string();
    let data = match &e {
        crate::error::McpError::ServiceNow { status, body } => Some(serde_json::json!({
            "kind": "servicenow",
            "status": status,
            "body": body,
        })),
        crate::error::McpError::Http(_) => Some(serde_json::json!({ "kind": "http" })),
        crate::error::McpError::Json(_) => Some(serde_json::json!({ "kind": "json" })),
        crate::error::McpError::MissingEnv(name) => {
            Some(serde_json::json!({ "kind": "config", "var": name }))
        }
    };
    ErrorData::internal_error(msg, data)
}

/// Arguments accepted by the `execute_script` tool.
#[derive(Debug, Serialize, Deserialize, JsonSchema)]
pub struct ExecuteArgs {
    /// JavaScript to evaluate on the ServiceNow instance.
    pub script: String,
    /// Target scope (default "global"). Use a scoped app's prefix (e.g.
    /// "x_my_app") to run inside that scope.
    #[serde(default = "default_scope")]
    pub scope: String,
}

fn default_scope() -> String {
    "global".to_string()
}

/// Result returned by `execute_script` (mirrors the script_runner submit
/// response: a sys_id plus the initial status).
#[derive(Debug, Serialize, Deserialize, JsonSchema)]
pub struct ExecuteOk {
    pub sys_id: String,
    pub status: String,
}

/// Arguments accepted by the `get_execution` tool.
#[derive(Debug, Serialize, Deserialize, JsonSchema)]
pub struct GetArgs {
    /// sys_id returned by a prior `execute_script` call.
    pub sys_id: String,
}

/// MCP server state. Owns an [`Arc<SnClient>`] so tool handlers (`&self`) can
/// share the same HTTP client.
#[derive(Clone)]
pub struct SnDevAssistServer {
    client: Arc<SnClient>,
    tool_router: ToolRouter<Self>,
}

impl SnDevAssistServer {
    /// Build a new server around an existing [`SnClient`].
    pub fn new(client: Arc<SnClient>) -> Self {
        Self {
            client,
            tool_router: Self::tool_router(),
        }
    }
}

#[tool_router(router = tool_router)]
impl SnDevAssistServer {
    /// Submit a JavaScript snippet to ServiceNow for asynchronous execution.
    #[tool(
        name = "execute_script",
        description = "Submit a JavaScript snippet to ServiceNow's script_runner for asynchronous execution. Returns the sys_id and initial status; poll get_execution with that sys_id to retrieve the result."
    )]
    pub async fn execute_script(
        &self,
        Parameters(args): Parameters<ExecuteArgs>,
    ) -> Result<Json<ExecuteOk>, ErrorData> {
        let resp = self
            .client
            .submit(&args.script, &args.scope)
            .await
            .map_err(to_mcp_err)?;
        Ok(Json(ExecuteOk {
            sys_id: resp.sys_id,
            status: resp.status,
        }))
    }

    /// Fetch the execution record for a previously submitted script.
    #[tool(
        name = "get_execution",
        description = "Fetch the full execution record (status, result, logs, timing) for a previously submitted script by its sys_id."
    )]
    pub async fn get_execution(
        &self,
        Parameters(args): Parameters<GetArgs>,
    ) -> Result<Json<ExecutionResponse>, ErrorData> {
        let resp = self
            .client
            .get(&args.sys_id)
            .await
            .map_err(to_mcp_err)?;
        Ok(Json(resp))
    }
}

#[tool_handler(router = self.tool_router)]
impl ServerHandler for SnDevAssistServer {
    fn get_info(&self) -> ServerInfo {
        let mut info = ServerInfo::default();
        info.capabilities = ServerCapabilities::builder().enable_tools().build();
        info.instructions = Some(
            "ServiceNow dev-assist: run JavaScript on your instance via \
             `execute_script`, then fetch the result with `get_execution`."
                .to_string(),
        );
        info
    }
}
