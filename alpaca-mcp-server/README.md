# Alpaca MCP Server

A Rust [Model Context Protocol](https://modelcontextprotocol.io) server that connects VS Code (and any MCP-compatible client) to [Alpaca's paper trading API](https://alpaca.markets). Once configured, an LLM agent can autonomously research markets, manage positions, and place orders — all on simulated money with no real capital at risk.

## Features

- **23 tools** covering the full trading lifecycle
- Stocks, ETFs, crypto, and options in one server
- Real market data via Alpaca's Market Data API v2
- Paper trading only — safe to let the agent run aggressively
- Stdio transport — works out of the box with VS Code, Kiro, Cursor, and Claude Desktop
- Single self-contained binary, no runtime dependencies

## Tools

| Category | Tools |
|---|---|
| Account | `get_account`, `get_portfolio_history` |
| Positions | `list_positions`, `get_position`, `close_position` |
| Orders | `list_orders`, `get_order`, `place_order`, `cancel_order`, `cancel_all_orders` |
| Assets | `list_assets`, `get_asset` |
| Stocks & ETFs | `get_latest_stock_quote`, `get_latest_stock_trade`, `get_stock_bars` |
| Crypto | `get_latest_crypto_quote`, `get_crypto_bars` |
| Options | `get_option_chain` |
| Watchlists | `list_watchlists`, `get_watchlist`, `create_watchlist`, `add_to_watchlist`, `delete_watchlist` |

## Prerequisites

- [Rust](https://rustup.rs) 1.70 or later
- A free [Alpaca Markets](https://alpaca.markets) account with paper trading API keys

## Getting started

### 1. Get your paper trading API keys

1. Sign up at [alpaca.markets](https://alpaca.markets) (free, no card required)
2. In the dashboard, switch to **Paper Trading**
3. Go to **API Keys** → **Generate New Key**
4. Copy the key ID and secret key — the secret is only shown once

### 2. Configure credentials

```bash
cp .env.example .env
```

Edit `.env` and fill in your keys:

```env
ALPACA_API_KEY_ID=PKXXXXXXXXXXXXXXXXXXXXXXXX
ALPACA_API_SECRET_KEY=XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
```

### 3. Build the release binary

```bash
cargo build --release
```

The binary will be at `target/release/alpaca-mcp-server.exe` (Windows) or `target/release/alpaca-mcp-server` (macOS/Linux).

### 4. Connect VS Code

The `.vscode/mcp.json` file is already included. VS Code picks it up automatically when you open this folder. The server reads your API keys from the environment variables set in your `.env` file.

Open the MCP panel in VS Code and you should see **alpaca-trader** listed and ready.

> **Tip:** If the server doesn't appear, reload the VS Code window (`Ctrl+Shift+P` → *Developer: Reload Window*).

### 5. Start trading

Open a chat with your AI assistant and try:

- *"What's my current buying power?"*
- *"Show me the last 30 daily bars for AAPL"*
- *"Buy 5 shares of MSFT at market"*
- *"What are my open positions?"*
- *"Show me the options chain for TSLA"*
- *"Get the latest BTC/USD price"*

## Project structure

```
alpaca-mcp-server/
├── src/
│   ├── main.rs       # Entry point — loads config, starts stdio MCP server
│   ├── config.rs     # Environment variable loading (API keys, base URLs)
│   ├── alpaca.rs     # Alpaca HTTP client — all API calls and response types
│   └── server.rs     # MCP tool definitions (23 tools via #[tool] macros)
├── .env.example      # Credential template
├── .gitignore        # Excludes .env and build artifacts
├── .vscode/
│   └── mcp.json      # VS Code MCP server registration
└── Cargo.toml
```

## Environment variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `ALPACA_API_KEY_ID` | Yes | — | Paper trading API key ID |
| `ALPACA_API_SECRET_KEY` | Yes | — | Paper trading API secret key |
| `ALPACA_TRADING_BASE_URL` | No | `https://paper-api.alpaca.markets` | Trading API base URL |
| `ALPACA_MARKET_DATA_BASE_URL` | No | `https://data.alpaca.markets` | Market Data API base URL |

To use live trading instead of paper trading, set `ALPACA_TRADING_BASE_URL=https://api.alpaca.markets` and supply live API keys. **Do this only if you understand the risks.**

## Other MCP clients

The server speaks standard MCP over stdio, so it works with any compatible client.

**Claude Desktop** (`claude_desktop_config.json`):
```json
{
  "mcpServers": {
    "alpaca-trader": {
      "command": "C:/path/to/alpaca-mcp-server/target/release/alpaca-mcp-server.exe",
      "env": {
        "ALPACA_API_KEY_ID": "your-key-id",
        "ALPACA_API_SECRET_KEY": "your-secret-key"
      }
    }
  }
}
```

**Cursor / other stdio clients**: follow the same pattern — point `command` at the binary and pass the two env vars.

## Disclaimer

This software is for educational and research purposes. Paper trading uses simulated funds — no real money changes hands. If you switch to live trading keys, orders execute against real markets and real capital. Always review AI-generated orders before confirming. Past performance of any strategy does not guarantee future results.
