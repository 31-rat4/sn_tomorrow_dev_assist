mod config;
mod error;
mod sn_client;
mod tools;

use std::sync::Arc;

use rmcp::{ServiceExt, transport::stdio};

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| tracing_subscriber::EnvFilter::new("info")),
        )
        .with_writer(std::io::stderr)
        .with_ansi(false)
        .init();

    let cfg = config::Config::from_env()?;
    let client = Arc::new(sn_client::SnClient::new(&cfg));
    let server = tools::SnDevAssistServer::new(client);

    tracing::info!("sn_dev_assist_mcp starting on stdio");

    let service = server.serve(stdio()).await?;
    service.waiting().await?;
    Ok(())
}
