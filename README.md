# DC Stock Manager — MVP 0.1

Local single-admin portfolio project for inventory management. JavaScript frontend, Node.js HTTP API, SQLite storage (no npm dependencies). This deliberately uses SQLite and vanilla JavaScript for a runnable initial version; React and PostgreSQL migration are intended later.

## Technology stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Frontend | HTML5 | Semantic page structure, forms and tables |
| Styling | CSS3 | Responsive dashboard, navigation and print layout |
| Client logic | Vanilla JavaScript / browser APIs | Form handling, search, dashboard rendering and API calls |
| Backend | Node.js 24 (22.13+ supported) | HTTP server, validation and inventory business logic |
| API | REST-style HTTP API, JSON and Fetch API | Communication between the frontend and backend |
| Database | SQLite via built-in `node:sqlite` | Persistent products, suppliers and stock transactions |
| Authentication | Node.js `node:crypto`, server-side in-memory sessions and HttpOnly/SameSite cookies | Local single-admin authentication and session management |
| Export | CSV and browser print stylesheet | Excel-compatible stock report and browser Save as PDF |
| Testing | Node.js built-in `node:test` and `node:assert/strict` | Automated API integration tests |
| Version control | Git and GitHub | Source code history and collaboration |
| Runtime packages | npm scripts | Start and test commands; no external npm packages required |

## Architecture

```mermaid
flowchart TD
    A["Browser: HTML5 / CSS3 / JavaScript"] -->|"Fetch API / JSON"| B["Node.js HTTP API"]
    B --> C["Authentication and inventory logic"]
    C --> D["SQLite: data/inventory.sqlite"]
    B --> E["CSV report"]
    A --> F["Browser print / PDF"]
```

The SQLite database is initialized automatically on startup. It contains `products`, `suppliers` and `movements` tables. Stock quantities are updated in an atomic transaction; database constraints enforce nonnegative stock and unique SKUs/barcodes.

## API overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| POST | /api/login | Create a local admin session |
| POST | /api/logout | End the session |
| GET | /api/state | Retrieve inventory, suppliers and movement history |
| POST | /api/products | Add a product |
| POST | /api/suppliers | Add a supplier |
| POST | /api/movements | Record stock in/out |
| GET | /api/export | Download inventory CSV |

## Project structure

```text
public/
  index.html       Dashboard and login interface
  style.css        Responsive and print styling
  app.js           Frontend logic and API requests
server.mjs         HTTP API, authentication and SQLite logic
test.mjs           API integration test
package.json       Node.js requirements and npm scripts
.gitignore         Excludes local database and environment files
README.md          Project documentation
```

## Automated testing

Run `npm test`. The integration test checks authentication, product and supplier creation, duplicate identifiers, stock in/out, insufficient stock protection, reporting and logout.

## Future roadmap (not implemented)

- React frontend and optionally Express.js backend framework.
- PostgreSQL migration for concurrent and multi-tenant use.
- Secure persistent user accounts, password hashing, role-based access, rate limiting and tenant isolation.
- Ubuntu VPS deployment using systemd, Caddy or Nginx reverse proxy, HTTPS, domain configuration and automated database backups.
- Native XLSX/PDF generation, sales/invoicing and extended barcode integration.

This roadmap describes proposed upgrades, not the current technology stack.

## Run locally
Requires Node.js 22.13+ (Node 24 recommended).
PowerShell:
```powershell
$env:ADMIN_PASSWORD = Read-Host "Set a local admin password"
npm start
```
Linux/macOS:
```bash
read -rsp "Set a local admin password: " ADMIN_PASSWORD; echo
export ADMIN_PASSWORD
npm start
```
Use at least 12 characters. Open http://localhost:3000. No default password. Database persists in data/inventory.sqlite.

## Available features
- Password sign-in, session and sign-out.
- Supplier and product creation, SKU/barcode search and unique identifiers, retail prices in EUR.
- Atomic stock in/out transactions, negative stock prevention, low-stock indicators.
- Stock movement history and dashboard, CSV report (Excel compatible), browser print/PDF.
- Responsive layout, no remote assets.

## Limitations
Local-only prototype (binds to loopback). No real multi-user access, tenant separation, HTTPS, login rate limiting, product editing, purchasing, sales invoicing, or native barcode scanner integration yet. A keyboard-wedge scanner can enter barcode text. CSV is not native XLSX. PDF is browser print, not server generation. Never deploy publicly without security review, persistent user accounts/password hashing, HTTPS, rate limiting, role policies, backups and database migration. No real business/customer data is included.
