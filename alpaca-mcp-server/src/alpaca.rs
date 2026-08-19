use anyhow::{Context, Result};
use reqwest::{Client, Method, RequestBuilder, StatusCode};
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::config::Config;

// ---------------------------------------------------------------------------
// HTTP client
// ---------------------------------------------------------------------------

#[derive(Clone)]
pub struct AlpacaClient {
    http: Client,
    config: Config,
}

impl AlpacaClient {
    pub fn new(config: Config) -> Result<Self> {
        let http = Client::builder()
            .use_rustls_tls()
            .build()
            .context("failed to build HTTP client")?;
        Ok(Self { http, config })
    }

    fn trading(&self, method: Method, path: &str) -> RequestBuilder {
        let url = format!("{}/v2{}", self.config.trading_base_url, path);
        self.http
            .request(method, url)
            .header("APCA-API-KEY-ID", &self.config.api_key_id)
            .header("APCA-API-SECRET-KEY", &self.config.api_secret_key)
    }

    fn market_data(&self, method: Method, path: &str) -> RequestBuilder {
        let url = format!("{}/v2{}", self.config.market_data_base_url, path);
        self.http
            .request(method, url)
            .header("APCA-API-KEY-ID", &self.config.api_key_id)
            .header("APCA-API-SECRET-KEY", &self.config.api_secret_key)
    }

    /// Send a request and return the response body as `T`, surfacing Alpaca
    /// error messages clearly.
    async fn send<T: for<'de> Deserialize<'de>>(rb: RequestBuilder) -> Result<T> {
        let resp = rb.send().await.context("HTTP request failed")?;
        let status = resp.status();
        if !status.is_success() {
            let body = resp.text().await.unwrap_or_default();
            anyhow::bail!("Alpaca API error {status}: {body}");
        }
        resp.json::<T>().await.context("failed to deserialize response")
    }

    /// Send a request that may return 200 OK with a body OR 204 No Content.
    async fn send_optional<T: for<'de> Deserialize<'de>>(rb: RequestBuilder) -> Result<Option<T>> {
        let resp = rb.send().await.context("HTTP request failed")?;
        let status = resp.status();
        if status == StatusCode::NO_CONTENT {
            return Ok(None);
        }
        if !status.is_success() {
            let body = resp.text().await.unwrap_or_default();
            anyhow::bail!("Alpaca API error {}: {}", status, body);
        }
        let val = resp.json::<T>().await.context("failed to deserialize response")?;
        Ok(Some(val))
    }

    // -----------------------------------------------------------------------
    // Account
    // -----------------------------------------------------------------------

    pub async fn get_account(&self) -> Result<Account> {
        Self::send(self.trading(Method::GET, "/account")).await
    }

    // -----------------------------------------------------------------------
    // Positions
    // -----------------------------------------------------------------------

    pub async fn get_positions(&self) -> Result<Vec<Position>> {
        Self::send(self.trading(Method::GET, "/positions")).await
    }

    pub async fn get_position(&self, symbol_or_asset_id: &str) -> Result<Position> {
        let path = format!("/positions/{}", symbol_or_asset_id);
        Self::send(self.trading(Method::GET, &path)).await
    }

    pub async fn close_position(&self, symbol_or_asset_id: &str, qty: Option<&str>, percentage: Option<&str>) -> Result<Order> {
        let path = format!("/positions/{}", symbol_or_asset_id);
        let mut rb = self.trading(Method::DELETE, &path);
        let mut params: Vec<(&str, &str)> = vec![];
        if let Some(q) = qty {
            params.push(("qty", q));
        }
        if let Some(p) = percentage {
            params.push(("percentage", p));
        }
        if !params.is_empty() {
            rb = rb.query(&params);
        }
        Self::send(rb).await
    }

    // -----------------------------------------------------------------------
    // Orders
    // -----------------------------------------------------------------------

    pub async fn get_orders(&self, status: Option<&str>, limit: Option<u32>) -> Result<Vec<Order>> {
        let mut rb = self.trading(Method::GET, "/orders");
        let status = status.unwrap_or("open");
        rb = rb.query(&[("status", status)]);
        if let Some(l) = limit {
            rb = rb.query(&[("limit", l.to_string())]);
        }
        Self::send(rb).await
    }

    pub async fn get_order(&self, order_id: &str) -> Result<Order> {
        let path = format!("/orders/{}", order_id);
        Self::send(self.trading(Method::GET, &path)).await
    }

    pub async fn place_order(&self, req: &PlaceOrderRequest) -> Result<Order> {
        let rb = self
            .trading(Method::POST, "/orders")
            .json(req);
        Self::send(rb).await
    }

    pub async fn cancel_order(&self, order_id: &str) -> Result<()> {
        let path = format!("/orders/{}", order_id);
        let resp = self
            .trading(Method::DELETE, &path)
            .send()
            .await
            .context("HTTP request failed")?;
        let status = resp.status();
        if !status.is_success() && status != StatusCode::NO_CONTENT {
            let body = resp.text().await.unwrap_or_default();
            anyhow::bail!("Alpaca API error {status}: {body}");
        }
        Ok(())
    }

    pub async fn cancel_all_orders(&self) -> Result<Vec<Value>> {
        Self::send(self.trading(Method::DELETE, "/orders")).await
    }

    // -----------------------------------------------------------------------
    // Assets
    // -----------------------------------------------------------------------

    pub async fn get_assets(&self, asset_class: Option<&str>, status: Option<&str>) -> Result<Vec<Asset>> {
        let mut rb = self.trading(Method::GET, "/assets");
        if let Some(cls) = asset_class {
            rb = rb.query(&[("asset_class", cls)]);
        }
        let s = status.unwrap_or("active");
        rb = rb.query(&[("status", s)]);
        Self::send(rb).await
    }

    pub async fn get_asset(&self, symbol_or_id: &str) -> Result<Asset> {
        let path = format!("/assets/{}", symbol_or_id);
        Self::send(self.trading(Method::GET, &path)).await
    }

    // -----------------------------------------------------------------------
    // Watchlists
    // -----------------------------------------------------------------------

    pub async fn get_watchlists(&self) -> Result<Vec<Watchlist>> {
        Self::send(self.trading(Method::GET, "/watchlists")).await
    }

    pub async fn get_watchlist(&self, watchlist_id: &str) -> Result<WatchlistDetail> {
        let path = format!("/watchlists/{}", watchlist_id);
        Self::send(self.trading(Method::GET, &path)).await
    }

    pub async fn create_watchlist(&self, name: &str, symbols: Vec<String>) -> Result<WatchlistDetail> {
        let body = serde_json::json!({ "name": name, "symbols": symbols });
        let rb = self.trading(Method::POST, "/watchlists").json(&body);
        Self::send(rb).await
    }

    pub async fn add_to_watchlist(&self, watchlist_id: &str, symbol: &str) -> Result<WatchlistDetail> {
        let path = format!("/watchlists/{}", watchlist_id);
        let body = serde_json::json!({ "symbol": symbol });
        let rb = self.trading(Method::POST, &path).json(&body);
        Self::send(rb).await
    }

    pub async fn delete_watchlist(&self, watchlist_id: &str) -> Result<()> {
        let path = format!("/watchlists/{}", watchlist_id);
        let resp = self
            .trading(Method::DELETE, &path)
            .send()
            .await
            .context("HTTP request failed")?;
        let status = resp.status();
        if !status.is_success() && status != StatusCode::NO_CONTENT {
            let body = resp.text().await.unwrap_or_default();
            anyhow::bail!("Alpaca API error {status}: {body}");
        }
        Ok(())
    }

    // -----------------------------------------------------------------------
    // Market Data — Stocks
    // -----------------------------------------------------------------------

    /// Latest quote for a US stock symbol.
    pub async fn get_latest_quote(&self, symbol: &str) -> Result<Value> {
        let path = format!("/stocks/{}/quotes/latest", symbol);
        Self::send(self.market_data(Method::GET, &path)).await
    }

    /// Latest trade for a US stock symbol.
    pub async fn get_latest_trade(&self, symbol: &str) -> Result<Value> {
        let path = format!("/stocks/{}/trades/latest", symbol);
        Self::send(self.market_data(Method::GET, &path)).await
    }

    /// OHLCV bars for a US stock symbol.
    pub async fn get_bars(
        &self,
        symbol: &str,
        timeframe: &str,   // e.g. "1Day", "1Hour", "5Min"
        start: Option<&str>,
        end: Option<&str>,
        limit: Option<u32>,
    ) -> Result<BarsResponse> {
        let path = format!("/stocks/{}/bars", symbol);
        let mut rb = self.market_data(Method::GET, &path);
        rb = rb.query(&[("timeframe", timeframe)]);
        if let Some(s) = start {
            rb = rb.query(&[("start", s)]);
        }
        if let Some(e) = end {
            rb = rb.query(&[("end", e)]);
        }
        if let Some(l) = limit {
            rb = rb.query(&[("limit", l.to_string())]);
        }
        Self::send(rb).await
    }

    // -----------------------------------------------------------------------
    // Market Data — Crypto
    // -----------------------------------------------------------------------

    /// Latest quote for a crypto pair (e.g. "BTC/USD").
    pub async fn get_crypto_latest_quote(&self, symbol: &str) -> Result<Value> {
        let path = format!("/crypto/us/latest/quotes");
        let rb = self
            .market_data(Method::GET, &path)
            .query(&[("symbols", symbol)]);
        Self::send(rb).await
    }

    /// OHLCV bars for a crypto pair.
    pub async fn get_crypto_bars(
        &self,
        symbol: &str,
        timeframe: &str,
        start: Option<&str>,
        end: Option<&str>,
        limit: Option<u32>,
    ) -> Result<Value> {
        let path = "/crypto/us/bars";
        let mut rb = self
            .market_data(Method::GET, path)
            .query(&[("symbols", symbol), ("timeframe", timeframe)]);
        if let Some(s) = start {
            rb = rb.query(&[("start", s)]);
        }
        if let Some(e) = end {
            rb = rb.query(&[("end", e)]);
        }
        if let Some(l) = limit {
            rb = rb.query(&[("limit", l.to_string())]);
        }
        Self::send(rb).await
    }

    // -----------------------------------------------------------------------
    // Market Data — Options snapshot
    // -----------------------------------------------------------------------

    /// Options snapshot for an underlying symbol (e.g. "AAPL").
    pub async fn get_option_chain(&self, underlying_symbol: &str) -> Result<Value> {
        let path = format!("/options/snapshots/{}", underlying_symbol);
        let rb = self.market_data(Method::GET, &path);
        Self::send(rb).await
    }

    // -----------------------------------------------------------------------
    // Portfolio history
    // -----------------------------------------------------------------------

    pub async fn get_portfolio_history(
        &self,
        period: Option<&str>,
        timeframe: Option<&str>,
    ) -> Result<Value> {
        let mut rb = self.trading(Method::GET, "/account/portfolio/history");
        if let Some(p) = period {
            rb = rb.query(&[("period", p)]);
        }
        if let Some(t) = timeframe {
            rb = rb.query(&[("timeframe", t)]);
        }
        Self::send(rb).await
    }
}

// ---------------------------------------------------------------------------
// Response / request types
// ---------------------------------------------------------------------------

#[derive(Debug, Deserialize, Serialize)]
pub struct Account {
    pub id: String,
    pub account_number: Option<String>,
    pub status: String,
    #[serde(default)]
    pub crypto_status: Option<String>,
    pub currency: String,
    pub buying_power: String,
    #[serde(default)]
    pub effective_buying_power: Option<String>,
    #[serde(default)]
    pub non_marginable_buying_power: Option<String>,
    #[serde(default)]
    pub options_buying_power: Option<String>,
    pub cash: String,
    pub portfolio_value: String,
    pub equity: String,
    pub last_equity: String,
    pub long_market_value: String,
    pub short_market_value: String,
    #[serde(default)]
    pub position_market_value: Option<String>,
    pub initial_margin: String,
    pub maintenance_margin: String,
    #[serde(default)]
    pub last_maintenance_margin: Option<String>,
    #[serde(default)]
    pub daytrade_count: Option<i64>,
    #[serde(default)]
    pub pattern_day_trader: Option<bool>,
    pub trading_blocked: bool,
    pub transfers_blocked: bool,
    pub account_blocked: bool,
    pub trade_suspended_by_user: bool,
    pub multiplier: String,
    pub shorting_enabled: bool,
    pub sma: String,
    #[serde(default)]
    pub daytrading_buying_power: Option<String>,
    pub regt_buying_power: String,
    #[serde(default)]
    pub options_approved_level: Option<i64>,
    #[serde(default)]
    pub options_trading_level: Option<i64>,
    #[serde(default)]
    pub accrued_fees: Option<String>,
    #[serde(default)]
    pub pending_reg_taf_fees: Option<String>,
    #[serde(default)]
    pub intraday_adjustments: Option<String>,
    pub created_at: Option<String>,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Position {
    pub asset_id: String,
    pub symbol: String,
    pub exchange: String,
    pub asset_class: String,
    pub avg_entry_price: String,
    pub qty: String,
    pub side: String,
    pub market_value: String,
    pub cost_basis: String,
    pub unrealized_pl: String,
    pub unrealized_plpc: String,
    pub unrealized_intraday_pl: String,
    pub unrealized_intraday_plpc: String,
    pub current_price: String,
    pub lastday_price: String,
    pub change_today: String,
}

#[derive(Debug, Deserialize, Serialize, Clone)]
pub struct Order {
    pub id: String,
    pub client_order_id: String,
    pub created_at: String,
    pub updated_at: Option<String>,
    pub submitted_at: Option<String>,
    pub filled_at: Option<String>,
    pub symbol: String,
    pub asset_class: String,
    pub qty: Option<String>,
    pub notional: Option<String>,
    pub filled_qty: String,
    pub order_type: String,
    pub side: String,
    pub time_in_force: String,
    pub limit_price: Option<String>,
    pub stop_price: Option<String>,
    pub trail_price: Option<String>,
    pub trail_percent: Option<String>,
    pub filled_avg_price: Option<String>,
    pub status: String,
    pub extended_hours: bool,
    pub legs: Option<Vec<Order>>,
}

/// Request body for POST /v2/orders.
/// All optional fields are omitted when None so the JSON stays clean.
#[derive(Debug, Serialize, Deserialize)]
pub struct PlaceOrderRequest {
    pub symbol: String,
    /// Fractional or whole quantity (stocks / crypto).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub qty: Option<String>,
    /// Notional dollar amount (fractional stocks / crypto).
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notional: Option<String>,
    pub side: String,          // "buy" | "sell"
    #[serde(rename = "type")]
    pub order_type: String,    // "market" | "limit" | "stop" | "stop_limit" | "trailing_stop"
    pub time_in_force: String, // "day" | "gtc" | "ioc" | "fok" | "opg" | "cls"
    #[serde(skip_serializing_if = "Option::is_none")]
    pub limit_price: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stop_price: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub trail_price: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub trail_percent: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub extended_hours: Option<bool>,
    /// For option orders: the option symbol (OCC format), e.g. "AAPL230616C00150000"
    #[serde(skip_serializing_if = "Option::is_none")]
    pub order_class: Option<String>,
    /// Bracket / OCO legs
    #[serde(skip_serializing_if = "Option::is_none")]
    pub take_profit: Option<TakeProfitLeg>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub stop_loss: Option<StopLossLeg>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct TakeProfitLeg {
    pub limit_price: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct StopLossLeg {
    pub stop_price: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub limit_price: Option<String>,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Asset {
    pub id: String,
    pub class: String,
    pub exchange: String,
    pub symbol: String,
    pub name: Option<String>,
    pub status: String,
    pub tradable: bool,
    pub marginable: bool,
    pub shortable: bool,
    pub easy_to_borrow: bool,
    pub fractionable: bool,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Watchlist {
    pub id: String,
    pub name: String,
    pub account_id: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct WatchlistDetail {
    pub id: String,
    pub name: String,
    pub account_id: String,
    pub created_at: String,
    pub updated_at: String,
    pub assets: Option<Vec<Asset>>,
}

#[derive(Debug, Deserialize, Serialize)]
pub struct Bar {
    pub t: String,  // timestamp (RFC 3339)
    pub o: f64,     // open
    pub h: f64,     // high
    pub l: f64,     // low
    pub c: f64,     // close
    pub v: f64,     // volume
    pub n: Option<f64>, // number of trades
    pub vw: Option<f64>, // volume-weighted average price
}

#[derive(Debug, Deserialize, Serialize)]
pub struct BarsResponse {
    pub bars: Vec<Bar>,
    pub symbol: Option<String>,
    pub next_page_token: Option<String>,
}
