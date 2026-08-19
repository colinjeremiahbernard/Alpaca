use std::sync::Arc;

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    response::{IntoResponse, Json, Response},
    routing::{delete, get, post},
    Router,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tower_http::cors::{Any, CorsLayer};
use tower_http::trace::TraceLayer;

use crate::alpaca::{AlpacaClient, PlaceOrderRequest, StopLossLeg, TakeProfitLeg};

// ---------------------------------------------------------------------------
// Shared state
// ---------------------------------------------------------------------------

pub type AppState = Arc<AlpacaClient>;

// ---------------------------------------------------------------------------
// Error wrapper — any anyhow::Error becomes a 500 JSON response
// ---------------------------------------------------------------------------

struct ApiError(anyhow::Error);

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let body = json!({ "error": self.0.to_string() });
        (StatusCode::INTERNAL_SERVER_ERROR, Json(body)).into_response()
    }
}

impl<E: Into<anyhow::Error>> From<E> for ApiError {
    fn from(e: E) -> Self {
        ApiError(e.into())
    }
}

type ApiResult<T> = Result<Json<T>, ApiError>;

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------

pub fn build_router(client: AlpacaClient) -> Router {
    let state: AppState = Arc::new(client);

    let cors = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods(Any)
        .allow_headers(Any);

    Router::new()
        // Account
        .route("/api/account", get(get_account))
        .route("/api/account/portfolio-history", get(get_portfolio_history))
        // Positions
        .route("/api/positions", get(list_positions))
        .route("/api/positions/{symbol}", get(get_position))
        .route("/api/positions/{symbol}", delete(close_position))
        // Orders
        .route("/api/orders", get(list_orders))
        .route("/api/orders", post(place_order))
        .route("/api/orders/{order_id}", get(get_order))
        .route("/api/orders/{order_id}", delete(cancel_order))
        .route("/api/orders", delete(cancel_all_orders))
        // Assets
        .route("/api/assets", get(list_assets))
        .route("/api/assets/{symbol}", get(get_asset))
        // Market data — stocks
        .route("/api/market/stocks/{symbol}/quote", get(get_stock_quote))
        .route("/api/market/stocks/{symbol}/trade", get(get_stock_trade))
        .route("/api/market/stocks/{symbol}/bars", get(get_stock_bars))
        // Market data — crypto
        .route("/api/market/crypto/{symbol}/quote", get(get_crypto_quote))
        .route("/api/market/crypto/{symbol}/bars", get(get_crypto_bars))
        // Options
        .route("/api/market/options/{symbol}/chain", get(get_option_chain))
        // Watchlists
        .route("/api/watchlists", get(list_watchlists))
        .route("/api/watchlists", post(create_watchlist))
        .route("/api/watchlists/{id}", get(get_watchlist))
        .route("/api/watchlists/{id}", delete(delete_watchlist))
        .route("/api/watchlists/{id}/assets", post(add_to_watchlist))
        // Health
        .route("/api/health", get(health))
        .layer(cors)
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}

// ---------------------------------------------------------------------------
// Health
// ---------------------------------------------------------------------------

async fn health() -> Json<Value> {
    Json(json!({ "status": "ok" }))
}

// ---------------------------------------------------------------------------
// Account
// ---------------------------------------------------------------------------

async fn get_account(State(client): State<AppState>) -> ApiResult<Value> {
    let acc = client.get_account().await?;
    Ok(Json(serde_json::to_value(acc)?))
}

#[derive(Deserialize)]
struct PortfolioHistoryQuery {
    period: Option<String>,
    timeframe: Option<String>,
}

async fn get_portfolio_history(
    State(client): State<AppState>,
    Query(q): Query<PortfolioHistoryQuery>,
) -> ApiResult<Value> {
    let data = client
        .get_portfolio_history(q.period.as_deref(), q.timeframe.as_deref())
        .await?;
    Ok(Json(data))
}

// ---------------------------------------------------------------------------
// Positions
// ---------------------------------------------------------------------------

async fn list_positions(State(client): State<AppState>) -> ApiResult<Value> {
    let positions = client.get_positions().await?;
    Ok(Json(serde_json::to_value(positions)?))
}

async fn get_position(
    State(client): State<AppState>,
    Path(symbol): Path<String>,
) -> ApiResult<Value> {
    let pos = client.get_position(&symbol).await?;
    Ok(Json(serde_json::to_value(pos)?))
}

#[derive(Deserialize)]
struct ClosePositionQuery {
    qty: Option<String>,
    percentage: Option<String>,
}

async fn close_position(
    State(client): State<AppState>,
    Path(symbol): Path<String>,
    Query(q): Query<ClosePositionQuery>,
) -> ApiResult<Value> {
    let order = client
        .close_position(&symbol, q.qty.as_deref(), q.percentage.as_deref())
        .await?;
    Ok(Json(serde_json::to_value(order)?))
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

#[derive(Deserialize)]
struct ListOrdersQuery {
    status: Option<String>,
    limit: Option<u32>,
}

async fn list_orders(
    State(client): State<AppState>,
    Query(q): Query<ListOrdersQuery>,
) -> ApiResult<Value> {
    let orders = client.get_orders(q.status.as_deref(), q.limit).await?;
    Ok(Json(serde_json::to_value(orders)?))
}

async fn get_order(
    State(client): State<AppState>,
    Path(order_id): Path<String>,
) -> ApiResult<Value> {
    let order = client.get_order(&order_id).await?;
    Ok(Json(serde_json::to_value(order)?))
}

/// Request body for POST /api/orders
#[derive(Deserialize, Serialize)]
struct PlaceOrderBody {
    symbol: String,
    qty: Option<String>,
    notional: Option<String>,
    side: String,
    order_type: String,
    time_in_force: String,
    limit_price: Option<String>,
    stop_price: Option<String>,
    trail_price: Option<String>,
    trail_percent: Option<String>,
    extended_hours: Option<bool>,
    take_profit_price: Option<String>,
    stop_loss_stop_price: Option<String>,
    stop_loss_limit_price: Option<String>,
}

async fn place_order(
    State(client): State<AppState>,
    Json(body): Json<PlaceOrderBody>,
) -> ApiResult<Value> {
    let take_profit = body
        .take_profit_price
        .map(|lp| TakeProfitLeg { limit_price: lp });
    let stop_loss = body.stop_loss_stop_price.map(|sp| StopLossLeg {
        stop_price: sp,
        limit_price: body.stop_loss_limit_price,
    });

    let req = PlaceOrderRequest {
        symbol: body.symbol,
        qty: body.qty,
        notional: body.notional,
        side: body.side,
        order_type: body.order_type,
        time_in_force: body.time_in_force,
        limit_price: body.limit_price,
        stop_price: body.stop_price,
        trail_price: body.trail_price,
        trail_percent: body.trail_percent,
        extended_hours: body.extended_hours,
        order_class: None,
        take_profit,
        stop_loss,
    };

    let order = client.place_order(&req).await?;
    Ok(Json(serde_json::to_value(order)?))
}

async fn cancel_order(
    State(client): State<AppState>,
    Path(order_id): Path<String>,
) -> ApiResult<Value> {
    client.cancel_order(&order_id).await?;
    Ok(Json(json!({ "cancelled": order_id })))
}

async fn cancel_all_orders(State(client): State<AppState>) -> ApiResult<Value> {
    let results = client.cancel_all_orders().await?;
    Ok(Json(serde_json::to_value(results)?))
}

// ---------------------------------------------------------------------------
// Assets
// ---------------------------------------------------------------------------

#[derive(Deserialize)]
struct ListAssetsQuery {
    asset_class: Option<String>,
    status: Option<String>,
}

async fn list_assets(
    State(client): State<AppState>,
    Query(q): Query<ListAssetsQuery>,
) -> ApiResult<Value> {
    let assets = client
        .get_assets(q.asset_class.as_deref(), q.status.as_deref())
        .await?;
    Ok(Json(serde_json::to_value(assets)?))
}

async fn get_asset(
    State(client): State<AppState>,
    Path(symbol): Path<String>,
) -> ApiResult<Value> {
    let asset = client.get_asset(&symbol).await?;
    Ok(Json(serde_json::to_value(asset)?))
}

// ---------------------------------------------------------------------------
// Market data — stocks
// ---------------------------------------------------------------------------

async fn get_stock_quote(
    State(client): State<AppState>,
    Path(symbol): Path<String>,
) -> ApiResult<Value> {
    let data = client.get_latest_quote(&symbol).await?;
    Ok(Json(data))
}

async fn get_stock_trade(
    State(client): State<AppState>,
    Path(symbol): Path<String>,
) -> ApiResult<Value> {
    let data = client.get_latest_trade(&symbol).await?;
    Ok(Json(data))
}

#[derive(Deserialize)]
struct BarsQuery {
    timeframe: Option<String>,
    start: Option<String>,
    end: Option<String>,
    limit: Option<u32>,
}

async fn get_stock_bars(
    State(client): State<AppState>,
    Path(symbol): Path<String>,
    Query(q): Query<BarsQuery>,
) -> ApiResult<Value> {
    let tf = q.timeframe.as_deref().unwrap_or("1Day");
    let bars = client
        .get_bars(&symbol, tf, q.start.as_deref(), q.end.as_deref(), q.limit)
        .await?;
    Ok(Json(serde_json::to_value(bars)?))
}

// ---------------------------------------------------------------------------
// Market data — crypto
// ---------------------------------------------------------------------------

async fn get_crypto_quote(
    State(client): State<AppState>,
    Path(symbol): Path<String>,
) -> ApiResult<Value> {
    // URL path uses '-' separator to avoid '/' routing issues: BTC-USD → BTC/USD
    let sym = symbol.replace('-', "/");
    let data = client.get_crypto_latest_quote(&sym).await?;
    Ok(Json(data))
}

async fn get_crypto_bars(
    State(client): State<AppState>,
    Path(symbol): Path<String>,
    Query(q): Query<BarsQuery>,
) -> ApiResult<Value> {
    let sym = symbol.replace('-', "/");
    let tf = q.timeframe.as_deref().unwrap_or("1Day");
    let data = client
        .get_crypto_bars(&sym, tf, q.start.as_deref(), q.end.as_deref(), q.limit)
        .await?;
    Ok(Json(data))
}

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

async fn get_option_chain(
    State(client): State<AppState>,
    Path(symbol): Path<String>,
) -> ApiResult<Value> {
    let data = client.get_option_chain(&symbol).await?;
    Ok(Json(data))
}

// ---------------------------------------------------------------------------
// Watchlists
// ---------------------------------------------------------------------------

async fn list_watchlists(State(client): State<AppState>) -> ApiResult<Value> {
    let wl = client.get_watchlists().await?;
    Ok(Json(serde_json::to_value(wl)?))
}

#[derive(Deserialize)]
struct CreateWatchlistBody {
    name: String,
    symbols: Option<Vec<String>>,
}

async fn create_watchlist(
    State(client): State<AppState>,
    Json(body): Json<CreateWatchlistBody>,
) -> ApiResult<Value> {
    let wl = client
        .create_watchlist(&body.name, body.symbols.unwrap_or_default())
        .await?;
    Ok(Json(serde_json::to_value(wl)?))
}

async fn get_watchlist(
    State(client): State<AppState>,
    Path(id): Path<String>,
) -> ApiResult<Value> {
    let wl = client.get_watchlist(&id).await?;
    Ok(Json(serde_json::to_value(wl)?))
}

async fn delete_watchlist(
    State(client): State<AppState>,
    Path(id): Path<String>,
) -> ApiResult<Value> {
    client.delete_watchlist(&id).await?;
    Ok(Json(json!({ "deleted": id })))
}

#[derive(Deserialize)]
struct AddToWatchlistBody {
    symbol: String,
}

async fn add_to_watchlist(
    State(client): State<AppState>,
    Path(id): Path<String>,
    Json(body): Json<AddToWatchlistBody>,
) -> ApiResult<Value> {
    let wl = client.add_to_watchlist(&id, &body.symbol).await?;
    Ok(Json(serde_json::to_value(wl)?))
}
