# DC Stock Manager — MVP 0.1

Local single-admin portfolio project for inventory management. JavaScript frontend, Node.js HTTP API, SQLite storage (no npm dependencies). This deliberately uses SQLite and vanilla JavaScript for a runnable initial version; React and PostgreSQL migration are intended later.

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
