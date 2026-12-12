# PipGuard

## Local development

Use the same Google **Web application** OAuth client ID for both the client
and server. In Google Cloud Console, add this exact URL under
**Authorized JavaScript origins**:

```text
http://localhost:5175
```

Google may take several minutes or longer to apply OAuth changes.

Create the client and server environment files from their examples, then set a
real MongoDB URI, a long random JWT secret, and the matching Google client ID:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
if (-not (Test-Path server\.env)) { Copy-Item server\.env.example server\.env }
```

The server reads secrets and API credentials from `server/.env`. Vite reads the
root `.env`; only variables prefixed with `VITE_` are exposed to the browser.
Never put server secrets in the root `.env` or use the `VITE_` prefix for them.

Run the API and client in separate terminals:

```powershell
Set-Location server
npm install
npm run dev
```

```powershell
Set-Location client
npm install
npm run dev
```

The client uses `http://localhost:5175` and exits with an error if that port is
already occupied, rather than silently switching to an origin that Google has
not authorized. The API listens on port `5000`.

## Deploying on Vercel

This repository contains two independent applications and intentionally has no
root `package.json`. Create **two Vercel projects from the same Git repository**;
do not set either project's Root Directory to the repository root:

1. **Frontend:** set Root Directory to `client`, Framework Preset to Vite,
   Build Command to `npm run build`, and Output Directory to `dist`.
   `client/vercel.json` proxies `/api/*` to the backend and rewrites SPA paths
   to `index.html`. Keep its API destination set to the backend used by this
   deployment; it currently points to the Render service.
2. **API:** set Root Directory to `server` and Framework Preset to Express.
   Vercel detects the default-exported Express app in `server/app.js`. The
   local-only `server/server.js` starts a listener for development; Vercel
   invokes the exported app as a function.

Set these variables in the corresponding Vercel project settings; do not commit
production `.env` files:

| Project | Environment variable | Value |
| --- | --- | --- |
| Frontend | `VITE_GOOGLE_CLIENT_ID` | Google Web OAuth client ID |
| API | `MONGO_URI` | MongoDB Atlas connection string |
| API | `JWT_SECRET` | Long, random secret |
| API | `GOOGLE_CLIENT_ID` | The same Google Web OAuth client ID |
| API | `CLIENT_URL` | Frontend Vercel origin, without a trailing slash |
| API | `TWELVE_DATA_API_KEY` | Twelve Data key, if using market-data features |
| API | `TWELVE_DATA_FX_DATA_STATUS` | `live` only when licensed; otherwise `delayed` |

For Vercel preview domains, set `CLIENT_URLS` on the API to a comma-separated
list of additional exact allowed frontend origins. Add the frontend production
and preview origins to the Google OAuth client's **Authorized JavaScript
origins**. Confirm MongoDB Atlas network access permits Vercel's outbound
connections; avoid allowing all IPs unless you have accepted that security
trade-off.

`VITE_API_URL` is an optional local-development override. Production requests
use the frontend origin and the `/api/*` rewrite so the browser receives the
HttpOnly auth cookie as a first-party cookie instead of relying on cross-site
cookie support. The API allows credentialed CORS only from configured frontend
origins and production auth cookies use `Secure` and `HttpOnly`.

## Trading features

The authenticated dashboard links to the Trading Journal, Trading Charts, and
Trading Tutors.

### Trading Journal

Journal entries are stored in MongoDB and scoped to the signed-in user. The
server calculates investment, sale proceeds, gross/net profit or loss, and
percentage returns from the submitted trade details. The journal includes
trade filters, summary metrics, monthly performance, and CSV export.

### Trading Charts

Charts use Twelve Data through the server-side market API. Add a Twelve Data
API key to `server/.env`:

```text
TWELVE_DATA_API_KEY=your_twelve_data_api_key
```

The account must have the required NSE/BSE entitlement and rights for your
intended display. The chart identifies this feed as end-of-day/delayed; it does
not substitute sample prices when the key, entitlement, or provider data is
unavailable. Keep this key unprefixed so it is never exposed to the client.

### Forex Charts

The authenticated Forex page uses Twelve Data for EUR/USD, GBP/USD, USD/JPY,
USD/INR, AUD/USD, and USD/CAD candles and quotes. It supports 1-minute,
5-minute, 15-minute, 30-minute, 1-hour, 4-hour, daily, and weekly intervals;
candlestick, line, and area styles; EMA 20/50/200, Bollinger Bands, RSI, MACD,
drawings, and a per-user MongoDB watchlist. Bid/ask values and provider-reported
volume appear only when returned by the provider; spot-Forex volume is not
consolidated across venues.

The Forex API key stays in `server/.env` and is sent only from the backend to
Twelve Data using an authorization header. The feed status defaults to delayed.
Set `TWELVE_DATA_FX_DATA_STATUS=live` only when your Twelve Data plan and
entitlement provide real-time Forex data; this setting does not validate
entitlement. Invalid keys, unavailable symbols, rate limits, and provider
outages are reported instead of substituting invented prices.

Practice trades are explicitly simulated and saved in browser storage under
the signed-in account. Closed trades sync idempotently to that user's Trading
Journal and remain there until deleted. They use provider quotes as
hypothetical entry/exit prices, calculate side-aware P/L in the pair's quote
currency, and do not send orders to a broker. Quotes refresh about every 30 seconds
while the page is visible. Practice bracket orders show entry, stop-loss, and
take-profit lines on the chart; stop-loss and take-profit close virtually when
a refreshed provider quote crosses those levels. Actual quote timing depends
on the provider feed and account entitlement.

### Trading Tutors

Tutor profiles, availability, bookings, and verified booking reviews are stored
in MongoDB. Tutor administration is available only to accounts whose existing
`User.role` is `admin`. Admins can publish a profile with fixed session fees
and available times; there are no seeded or fabricated tutor profiles.
Bookings save the quoted fee and session details, but PipGuard does not collect
payments. Times are shown in India Standard Time. Signed-in users can view only
their own bookings and leave one review after a session.

## Checks

Run the client build and tests:

```powershell
Set-Location client
npm test
npm run build
```

Run the server tests:

```powershell
Set-Location server
npm test
```
