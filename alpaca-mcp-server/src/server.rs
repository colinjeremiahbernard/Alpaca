use rmcp::{
    ServerHandler,
    handler::server::wrapper::Parameters,
    model::{
        CallToolResult, Content, ServerCapabilities, ServerInfo,
    },
    schemars::{self, JsonSchema},
    tool, tool_handler, tool_router,
    ErrorData as McpError,
};
use serde::Deserialize;

use crate::alpaca::{AlpacaClient, PlaceOrderRequest};

// ---------------------------------------------------------------------------
// The MCP server struct
// ---------------------------------------------------------------------------

#[derive(Clone)]
pub struct AlpacaMcpServer {
    client: AlpacaClient,
}

impl AlpacaMcpServer {
    pub fn new(client: AlpacaClient) -> Self {
        Self { client }
    }
}

// ---------------------------------------------------------------------------
// Helper — turn any serialisable value into a pretty-JSON tool result
// ---------------------------------------------------------------------------

fn ok_json<T: serde::Serialize>(val: &T) -> Result<CallToolResult, McpError> {
    let text = serde_json::to_string_pretty(val)
        .map_err(|e| McpError::internal_error(e.to_string(), None))?;
    Ok(CallToolResult::success(vec![Content::text(text)]))
}

fn err_text(msg: String) -> CallToolResult {
    CallToolResult::error(vec![Content::text(msg)])
}

// ---------------------------------------------------------------------------
// Parameter structs  (all derive JsonSchema so rmcp can generate inputSchema)
// ---------------------------------------------------------------------------

// --- Account / portfolio ---------------------------------------------------

#[derive(Debug, Deserialize, JsonSchema)]
pub struct GetPortfolioHistoryParams {
    /// Time period for history, e.g. "1D", "1W", "1M", "3M", "6M", "1A".
    #[schemars(description = "Time period: 1D | 1W | 1M | 3M | 6M | 1A")]
    pub period: Option<String>,
    /// Bar timeframe: "1Min" | "5Min" | "15Min" | "1H" | "1D"
    #[schemars(description = "Bar timeframe: 1Min | 5Min | 15Min | 1H | 1D")]
    pub timeframe: Option<String>,
}

// --- Positions -------------------------------------------------------------

#[derive(Debug, Deserialize, JsonSchema)]
pub struct GetPositionParams {
    /// Stock symbol or asset ID, e.g. "AAPL" or "BTC/USD".
    pub symbol: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
pub struct ClosePositionParams {
    /// Stock symbol or asset ID to close.
    pub symbol: String,
    /// Quantity to close (leave blank to close everything).
    pub qty: Option<String>,
    /// Percentage of position to close (0–100), alternative to qty.
    pub percentage: Option<String>,
}

// --- Orders ---------------------------------------------------------------

#[derive(Debug, Deserialize, JsonSchema)]
pub struct GetOrdersParams {
    /// "open" (default) | "closed" | "all"
    #[schemars(description = "Filter by status: open | closed | all")]
    pub status: Option<String>,
    /// Maximum number of orders to return (1–500, default 50).
    pub limit: Option<u32>,
}

#[derive(Debug, Deserialize, JsonSchema)]
pub struct GetOrderParams {
    /// Alpaca order UUID.
    pub order_id: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
pub struct CancelOrderParams {
    /// Alpaca order UUID.
    pub order_id: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
pub struct PlaceOrderParams {
    /// Ticker symbol, e.g. "AAPL", "BTC/USD", or OCC option symbol.
    pub symbol: String,
    /// Number of shares / contracts / coins (use qty OR notional, not both).
    pub qty: Option<String>,
    /// Dollar notional amount for fractional orders (use qty OR notional).
    pub notional: Option<String>,
    /// "buy" or "sell"
    pub side: String,
    /// "market" | "limit" | "stop" | "stop_limit" | "trailing_stop"
    pub order_type: String,
    /// "day" | "gtc" | "ioc" | "fok" | "opg" | "cls"
    pub time_in_force: String,
    /// Required for limit / stop_limit orders.
    pub limit_price: Option<String>,
    /// Required for stop / stop_limit orders.
    pub stop_price: Option<String>,
    /// Trailing stop — fixed dollar amount.
    pub trail_price: Option<String>,
    /// Trailing stop — percentage, e.g. "1.5" means 1.5 %.
    pub trail_percent: Option<String>,
    /// Allow the order to fill in extended hours (stocks only).
    pub extended_hours: Option<bool>,
    /// Bracket / OCO take-profit limit price.
    pub take_profit_price: Option<String>,
    /// Bracket stop-loss stop price.
    pub stop_loss_stop_price: Option<String>,
    /// Bracket stop-loss limit price (makes it a stop-limit leg).
    pub stop_loss_limit_price: Option<String>,
}

// --- Assets ---------------------------------------------------------------

#[derive(Debug, Deserialize, JsonSchema)]
pub struct GetAssetsParams {
    /// "us_equity" | "crypto" (default: "us_equity")
    pub asset_class: Option<String>,
    /// "active" (default) | "inactive"
    pub status: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
pub struct GetAssetParams {
    /// Ticker symbol or asset UUID, e.g. "TSLA".
    pub symbol: String,
}

// --- Market data — stocks -------------------------------------------------

#[derive(Debug, Deserialize, JsonSchema)]
pub struct GetLatestQuoteParams {
    /// US stock ticker, e.g. "AAPL".
    pub symbol: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
pub struct GetLatestTradeParams {
    /// US stock ticker, e.g. "MSFT".
    pub symbol: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
pub struct GetBarsParams {
    /// US stock ticker, e.g. "SPY".
    pub symbol: String,
    /// Bar size: "1Min" | "5Min" | "15Min" | "1Hour" | "1Day" | "1Week" | "1Month"
    pub timeframe: String,
    /// ISO 8601 start datetime, e.g. "2024-01-01T00:00:00Z".
    pub start: Option<String>,
    /// ISO 8601 end datetime (defaults to now).
    pub end: Option<String>,
    /// Number of bars to return (max 10 000).
    pub limit: Option<u32>,
}

// --- Market data — crypto -------------------------------------------------

#[derive(Debug, Deserialize, JsonSchema)]
pub struct GetCryptoQuoteParams {
    /// Crypto pair, e.g. "BTC/USD" or "ETH/USD".
    pub symbol: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
pub struct GetCryptoBarsParams {
    /// Crypto pair, e.g. "BTC/USD".
    pub symbol: String,
    /// Bar size: "1Min" | "5Min" | "15Min" | "1Hour" | "1Day"
    pub timeframe: String,
    /// ISO 8601 start datetime.
    pub start: Option<String>,
    /// ISO 8601 end datetime.
    pub end: Option<String>,
    /// Number of bars to return.
    pub limit: Option<u32>,
}

// --- Options --------------------------------------------------------------

#[derive(Debug, Deserialize, JsonSchema)]
pub struct GetOptionChainParams {
    /// Underlying symbol, e.g. "AAPL" or "TSLA".
    pub underlying_symbol: String,
}

// --- Watchlists -----------------------------------------------------------

#[derive(Debug, Deserialize, JsonSchema)]
pub struct GetWatchlistParams {
    /// Watchlist UUID.
    pub watchlist_id: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
pub struct CreateWatchlistParams {
    /// Human-readable name for the watchlist.
    pub name: String,
    /// Comma-separated list of ticker symbols to seed the watchlist with.
    pub symbols: Option<String>,
}

#[derive(Debug, Deserialize, JsonSchema)]
pub struct AddToWatchlistParams {
    /// Watchlist UUID.
    pub watchlist_id: String,
    /// Ticker symbol to add, e.g. "NVDA".
    pub symbol: String,
}

#[derive(Debug, Deserialize, JsonSchema)]
pub struct DeleteWatchlistParams {
    /// Watchlist UUID.
    pub watchlist_id: String,
}

// ---------------------------------------------------------------------------
// Tool implementations
// ---------------------------------------------------------------------------

#[tool_router]
impl AlpacaMcpServer {
    // -----------------------------------------------------------------------
    // Account
    // -----------------------------------------------------------------------

    #[tool(description = "Get the current Alpaca paper-trading account details: buying power, cash, equity, portfolio value, day-trade count, and account status.")]
    async fn get_account(&self) -> Result<CallToolResult, McpError> {
        match self.client.get_account().await {
            Ok(acc) => ok_json(&acc),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    #[tool(description = "Get portfolio value history over a time period. Useful for evaluating overall P&L and strategy performance.")]
    async fn get_portfolio_history(
        &self,
        Parameters(p): Parameters<GetPortfolioHistoryParams>,
    ) -> Result<CallToolResult, McpError> {
        match self
            .client
            .get_portfolio_history(p.period.as_deref(), p.timeframe.as_deref())
            .await
        {
            Ok(v) => ok_json(&v),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    // -----------------------------------------------------------------------
    // Positions
    // -----------------------------------------------------------------------

    #[tool(description = "List all currently open positions in the portfolio, including symbol, quantity, cost basis, market value, and unrealized P&L.")]
    async fn list_positions(&self) -> Result<CallToolResult, McpError> {
        match self.client.get_positions().await {
            Ok(positions) => ok_json(&positions),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    #[tool(description = "Get details for a single open position by stock symbol (e.g. 'AAPL') or asset ID.")]
    async fn get_position(
        &self,
        Parameters(p): Parameters<GetPositionParams>,
    ) -> Result<CallToolResult, McpError> {
        match self.client.get_position(&p.symbol).await {
            Ok(pos) => ok_json(&pos),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    #[tool(description = "Close an open position fully or partially. Specify either qty (number of shares) or percentage (0–100) to close a fraction. Leave both blank to close the entire position.")]
    async fn close_position(
        &self,
        Parameters(p): Parameters<ClosePositionParams>,
    ) -> Result<CallToolResult, McpError> {
        match self
            .client
            .close_position(&p.symbol, p.qty.as_deref(), p.percentage.as_deref())
            .await
        {
            Ok(order) => ok_json(&order),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    // -----------------------------------------------------------------------
    // Orders
    // -----------------------------------------------------------------------

    #[tool(description = "List orders filtered by status ('open', 'closed', or 'all'). Returns order ID, symbol, side, type, quantity, status, and fill details.")]
    async fn list_orders(
        &self,
        Parameters(p): Parameters<GetOrdersParams>,
    ) -> Result<CallToolResult, McpError> {
        match self.client.get_orders(p.status.as_deref(), p.limit).await {
            Ok(orders) => ok_json(&orders),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    #[tool(description = "Get full details of a single order by its Alpaca order UUID.")]
    async fn get_order(
        &self,
        Parameters(p): Parameters<GetOrderParams>,
    ) -> Result<CallToolResult, McpError> {
        match self.client.get_order(&p.order_id).await {
            Ok(order) => ok_json(&order),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    #[tool(description = "Place a new order. Supports market, limit, stop, stop_limit, and trailing_stop order types for stocks, ETFs, crypto, and options. Use qty for shares/coins or notional for dollar amounts. For bracket orders supply take_profit_price and/or stop_loss_stop_price.")]
    async fn place_order(
        &self,
        Parameters(p): Parameters<PlaceOrderParams>,
    ) -> Result<CallToolResult, McpError> {
        let take_profit = p.take_profit_price.map(|lp| crate::alpaca::TakeProfitLeg {
            limit_price: lp,
        });
        let stop_loss = p.stop_loss_stop_price.map(|sp| crate::alpaca::StopLossLeg {
            stop_price: sp,
            limit_price: p.stop_loss_limit_price,
        });

        let req = PlaceOrderRequest {
            symbol: p.symbol,
            qty: p.qty,
            notional: p.notional,
            side: p.side,
            order_type: p.order_type,
            time_in_force: p.time_in_force,
            limit_price: p.limit_price,
            stop_price: p.stop_price,
            trail_price: p.trail_price,
            trail_percent: p.trail_percent,
            extended_hours: p.extended_hours,
            order_class: None,
            take_profit,
            stop_loss,
        };

        match self.client.place_order(&req).await {
            Ok(order) => ok_json(&order),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    #[tool(description = "Cancel a specific open order by its Alpaca order UUID.")]
    async fn cancel_order(
        &self,
        Parameters(p): Parameters<CancelOrderParams>,
    ) -> Result<CallToolResult, McpError> {
        match self.client.cancel_order(&p.order_id).await {
            Ok(()) => Ok(CallToolResult::success(vec![Content::text(
                format!("Order {} cancelled successfully.", p.order_id),
            )])),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    #[tool(description = "Cancel ALL open orders at once. Use with caution.")]
    async fn cancel_all_orders(&self) -> Result<CallToolResult, McpError> {
        match self.client.cancel_all_orders().await {
            Ok(results) => ok_json(&results),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    // -----------------------------------------------------------------------
    // Assets
    // -----------------------------------------------------------------------

    #[tool(description = "Search available tradable assets. Filter by asset_class ('us_equity' or 'crypto') and status ('active' or 'inactive'). Returns symbol, name, exchange, tradability, and fractionability.")]
    async fn list_assets(
        &self,
        Parameters(p): Parameters<GetAssetsParams>,
    ) -> Result<CallToolResult, McpError> {
        match self
            .client
            .get_assets(p.asset_class.as_deref(), p.status.as_deref())
            .await
        {
            Ok(assets) => ok_json(&assets),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    #[tool(description = "Get details for a specific asset by ticker symbol or asset UUID — confirms it is tradable, marginable, shortable, and fractionable.")]
    async fn get_asset(
        &self,
        Parameters(p): Parameters<GetAssetParams>,
    ) -> Result<CallToolResult, McpError> {
        match self.client.get_asset(&p.symbol).await {
            Ok(asset) => ok_json(&asset),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    // -----------------------------------------------------------------------
    // Market data — stocks / ETFs
    // -----------------------------------------------------------------------

    #[tool(description = "Get the latest real-time bid/ask quote for a US stock or ETF symbol (e.g. 'AAPL', 'SPY'). Returns bid price, ask price, bid size, and ask size.")]
    async fn get_latest_stock_quote(
        &self,
        Parameters(p): Parameters<GetLatestQuoteParams>,
    ) -> Result<CallToolResult, McpError> {
        match self.client.get_latest_quote(&p.symbol).await {
            Ok(v) => ok_json(&v),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    #[tool(description = "Get the latest trade (last sale) for a US stock or ETF. Returns price, size, exchange, and timestamp.")]
    async fn get_latest_stock_trade(
        &self,
        Parameters(p): Parameters<GetLatestTradeParams>,
    ) -> Result<CallToolResult, McpError> {
        match self.client.get_latest_trade(&p.symbol).await {
            Ok(v) => ok_json(&v),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    #[tool(description = "Get OHLCV price bars for a US stock or ETF. Useful for technical analysis and strategy research. Timeframe examples: '1Min', '5Min', '1Hour', '1Day'. Dates are ISO 8601 (e.g. '2024-01-01T00:00:00Z').")]
    async fn get_stock_bars(
        &self,
        Parameters(p): Parameters<GetBarsParams>,
    ) -> Result<CallToolResult, McpError> {
        match self
            .client
            .get_bars(&p.symbol, &p.timeframe, p.start.as_deref(), p.end.as_deref(), p.limit)
            .await
        {
            Ok(bars) => ok_json(&bars),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    // -----------------------------------------------------------------------
    // Market data — crypto
    // -----------------------------------------------------------------------

    #[tool(description = "Get the latest real-time quote for a crypto pair, e.g. 'BTC/USD' or 'ETH/USD'. Returns best bid/ask prices and sizes.")]
    async fn get_latest_crypto_quote(
        &self,
        Parameters(p): Parameters<GetCryptoQuoteParams>,
    ) -> Result<CallToolResult, McpError> {
        match self.client.get_crypto_latest_quote(&p.symbol).await {
            Ok(v) => ok_json(&v),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    #[tool(description = "Get OHLCV price bars for a crypto pair (e.g. 'BTC/USD'). Timeframe examples: '1Min', '5Min', '1Hour', '1Day'. Dates are ISO 8601.")]
    async fn get_crypto_bars(
        &self,
        Parameters(p): Parameters<GetCryptoBarsParams>,
    ) -> Result<CallToolResult, McpError> {
        match self
            .client
            .get_crypto_bars(
                &p.symbol,
                &p.timeframe,
                p.start.as_deref(),
                p.end.as_deref(),
                p.limit,
            )
            .await
        {
            Ok(v) => ok_json(&v),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    // -----------------------------------------------------------------------
    // Options
    // -----------------------------------------------------------------------

    #[tool(description = "Get the full options chain snapshot for an underlying symbol (e.g. 'AAPL'). Returns all available expiries and strikes with Greeks (delta, gamma, theta, vega, IV), bid/ask, and open interest.")]
    async fn get_option_chain(
        &self,
        Parameters(p): Parameters<GetOptionChainParams>,
    ) -> Result<CallToolResult, McpError> {
        match self.client.get_option_chain(&p.underlying_symbol).await {
            Ok(v) => ok_json(&v),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    // -----------------------------------------------------------------------
    // Watchlists
    // -----------------------------------------------------------------------

    #[tool(description = "List all watchlists on the account with their IDs and names.")]
    async fn list_watchlists(&self) -> Result<CallToolResult, McpError> {
        match self.client.get_watchlists().await {
            Ok(wl) => ok_json(&wl),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    #[tool(description = "Get all assets inside a specific watchlist by its UUID.")]
    async fn get_watchlist(
        &self,
        Parameters(p): Parameters<GetWatchlistParams>,
    ) -> Result<CallToolResult, McpError> {
        match self.client.get_watchlist(&p.watchlist_id).await {
            Ok(wl) => ok_json(&wl),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    #[tool(description = "Create a new watchlist with an optional list of seed ticker symbols (comma-separated, e.g. 'AAPL,MSFT,NVDA').")]
    async fn create_watchlist(
        &self,
        Parameters(p): Parameters<CreateWatchlistParams>,
    ) -> Result<CallToolResult, McpError> {
        let symbols: Vec<String> = p
            .symbols
            .unwrap_or_default()
            .split(',')
            .map(|s| s.trim().to_uppercase())
            .filter(|s| !s.is_empty())
            .collect();

        match self.client.create_watchlist(&p.name, symbols).await {
            Ok(wl) => ok_json(&wl),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    #[tool(description = "Add a single ticker symbol to an existing watchlist.")]
    async fn add_to_watchlist(
        &self,
        Parameters(p): Parameters<AddToWatchlistParams>,
    ) -> Result<CallToolResult, McpError> {
        match self
            .client
            .add_to_watchlist(&p.watchlist_id, &p.symbol)
            .await
        {
            Ok(wl) => ok_json(&wl),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }

    #[tool(description = "Delete a watchlist by its UUID. This is irreversible.")]
    async fn delete_watchlist(
        &self,
        Parameters(p): Parameters<DeleteWatchlistParams>,
    ) -> Result<CallToolResult, McpError> {
        match self.client.delete_watchlist(&p.watchlist_id).await {
            Ok(()) => Ok(CallToolResult::success(vec![Content::text(
                format!("Watchlist {} deleted.", p.watchlist_id),
            )])),
            Err(e) => Ok(err_text(e.to_string())),
        }
    }
}

// ---------------------------------------------------------------------------
// ServerHandler — metadata advertised to the MCP client
// ---------------------------------------------------------------------------

const SERVER_INSTRUCTIONS: &str = "You are connected to an Alpaca paper-trading account via \
this MCP server. Use the available tools to research market data, manage positions, place and \
cancel orders, browse the options chain, and maintain watchlists. \
Always check buying_power before placing orders. \
Prefer limit orders over market orders to control fill price. \
The account uses paper (simulated) money — no real capital is at risk.";

#[tool_handler]
impl ServerHandler for AlpacaMcpServer {
    fn get_info(&self) -> ServerInfo {
        use rmcp::model::Implementation;
        ServerInfo::new(
            ServerCapabilities::builder()
                .enable_tools()
                .build(),
        )
        .with_instructions(SERVER_INSTRUCTIONS)
        .with_server_info(Implementation::new("alpaca-mcp-server", "0.1.0"))
    }
}
