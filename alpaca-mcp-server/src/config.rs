use anyhow::{Context, Result};

/// Runtime configuration loaded from environment variables.
///
/// Set these in a `.env` file next to the binary, or export them directly:
///   ALPACA_API_KEY_ID     — your paper-trading API key ID
///   ALPACA_API_SECRET_KEY — your paper-trading API secret key
///
/// Paper-trading base URLs (defaults — no need to override unless Alpaca changes them):
///   ALPACA_TRADING_BASE_URL    — https://paper-api.alpaca.markets
///   ALPACA_MARKET_DATA_BASE_URL — https://data.alpaca.markets
#[derive(Debug, Clone)]
pub struct Config {
    pub api_key_id: String,
    pub api_secret_key: String,
    pub trading_base_url: String,
    pub market_data_base_url: String,
}

impl Config {
    /// Load configuration from the process environment (after `dotenvy` has loaded `.env`).
    pub fn from_env() -> Result<Self> {
        Ok(Self {
            api_key_id: std::env::var("ALPACA_API_KEY_ID")
                .context("ALPACA_API_KEY_ID not set")?,
            api_secret_key: std::env::var("ALPACA_API_SECRET_KEY")
                .context("ALPACA_API_SECRET_KEY not set")?,
            trading_base_url: std::env::var("ALPACA_TRADING_BASE_URL")
                .unwrap_or_else(|_| "https://paper-api.alpaca.markets".to_string()),
            market_data_base_url: std::env::var("ALPACA_MARKET_DATA_BASE_URL")
                .unwrap_or_else(|_| "https://data.alpaca.markets".to_string()),
        })
    }
}
