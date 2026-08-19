mod alpaca;
mod config;
mod http_server;
mod server;

use anyhow::Result;
use axum;
use rmcp::{ServiceExt, transport::stdio};
use tracing_subscriber::{fmt, EnvFilter};

use crate::{
    alpaca::AlpacaClient,
    config::Config,
    server::AlpacaMcpServer,
};

/// Default port for the dashboard HTTP API.
const HTTP_PORT: u16 = 3001;

#[tokio::main]
async fn main() -> Result<()> {
    // Load .env file if present (silently ignored when absent)
    let _ = dotenvy::dotenv();

    // Tracing goes to stderr so it doesn't pollute the MCP stdio transport
    fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .with_writer(std::io::stderr)
        .init();

    // Load config from env
    let config = Config::from_env()?;

    let port = std::env::var("HTTP_PORT")
        .ok()
        .and_then(|p| p.parse::<u16>().ok())
        .unwrap_or(HTTP_PORT);

    tracing::info!(
        trading_url = %config.trading_base_url,
        http_port = port,
        "Alpaca MCP + HTTP server starting"
    );

    // Build two separate clients — one for MCP, one for HTTP
    let mcp_client = AlpacaClient::new(config.clone())?;
    let http_client = AlpacaClient::new(config)?;

    // Spawn the HTTP dashboard API server
    let http_router = http_server::build_router(http_client);
    let http_addr = format!("0.0.0.0:{port}");
    let listener = tokio::net::TcpListener::bind(&http_addr).await?;
    tracing::info!("Dashboard API listening on http://{http_addr}");

    let http_task = tokio::spawn(async move {
        if let Err(e) = axum::serve(listener, http_router).await {
            tracing::error!("HTTP server error: {e}");
        }
    });

    // Run the MCP stdio server on the main task
    let mcp_service = AlpacaMcpServer::new(mcp_client);
    let mcp_server = mcp_service.serve(stdio()).await?;
    tracing::info!("MCP server initialised, waiting for requests");

    // Wait for either server to finish
    tokio::select! {
        res = mcp_server.waiting() => {
            if let Err(e) = res { tracing::error!("MCP server error: {e}"); }
        }
        res = http_task => {
            if let Err(e) = res { tracing::error!("HTTP task error: {e}"); }
        }
    }

    Ok(())
}
