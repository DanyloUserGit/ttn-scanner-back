# TTN Scanner — Backend

REST API for a warehouse parcel-scanning station. An operator scans a Nova Poshta waybill (TTN) barcode, the service finds the matching order in **SalesDrive CRM**, marks it as scanned in the CRM and stores the scan in PostgreSQL. Built for a real e-commerce warehouse.

Frontend: [ttn-scanner-front](https://github.com/danylo-manuliak/ttn-scanner-front)

## Features

- **Scan → order lookup**: finds the SalesDrive order that contains the scanned TTN and flags it (`skan = 1`) through the SalesDrive API
- **Returns flow**: a separate endpoint for scanning parcels that come back
- **Duplicate protection**: a TTN can only be scanned once (unique constraint + explicit check)
- **Rate-limit aware cache**: SalesDrive allows ~10 requests/min, so a cron job pre-loads the last 14 days of orders page by page into a file cache with adaptive TTL (5 min for today's orders, up to 24 h for older ones). Lookups read the cache instead of hitting the API
- **Token-bucket limiter** for all outgoing SalesDrive calls
- Paginated scan history and search by TTN
- Structured logging (winston)

## Tech stack

NestJS 11 · TypeScript · TypeORM · PostgreSQL · @nestjs/schedule (cron) · @nestjs/cache-manager · axios · winston

## How it works

```
Scanner ──POST /api/scan {ttn}──▶ ScanService
                                   ├─ already scanned? → 400
                                   ├─ SalesdriveFinderService.findOrderByTTN()  ← file cache
                                   │      ▲
                                   │      └─ cron (every 32 min, 08–23): warm cache, 10 req/min limiter
                                   ├─ SalesDrive API: order.update { skan: 1 }
                                   └─ save Scan(ttn, orderId, status) → PostgreSQL
```

## API

All routes are prefixed with `/api`.

| Method | Route | Description |
|---|---|---|
| `POST` | `/scan` | Register a scan `{ "ttn": "20450..." }` |
| `POST` | `/scan/povernenna` | Register a return scan |
| `GET` | `/scan/page/:page` | Scan history, 20 per page |
| `GET` | `/scan/search?query=` | Search scans by TTN |
| `GET` | `/scan/:ttn` | Get one scan |
| `GET` | `/salesdrive/orders` | Cached order list |
| `GET` | `/salesdrive/ordersByTTN/:ttn` | Find an order by TTN |
| `GET` | `/health` | Health check |

## Getting started

```bash
npm install
# create a .env file with the variables below
npm run start:dev      # http://localhost:8000/api
```

### Environment variables

| Variable | Description |
|---|---|
| `PORT` | HTTP port (default `8000`) |
| `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | PostgreSQL connection |
| `SALESDRIVE_API_KEY` | SalesDrive API key |
| `BASE_URL` | SalesDrive API base URL (`https://<account>.salesdrive.me/api`) |

## Scripts

- `npm run start:dev`: dev server with watch
- `npm run build && npm run start:prod`: production build
- `npm run lint` / `npm run format`
