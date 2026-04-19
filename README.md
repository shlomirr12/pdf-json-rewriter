# PDF JSON Rewriter

Project for replacing an embedded PDF Base64 value inside a JSON file.

## What it does
- Upload a source JSON file.
- The backend decodes the outer Base64 content.
- It finds the inner PDF Base64 field automatically.
- Upload a new PDF file.
- The backend replaces the embedded PDF.
- It encodes the inner JSON back to Base64.
- You download the updated JSON.

## Project structure
- `backend/` – Express server
- `frontend/` – React + Vite UI

## Requirements
- Node.js 16+
- npm

## Clean install
From the project root:

```bash
rm -rf node_modules package-lock.json
rm -rf backend/node_modules backend/package-lock.json
rm -rf frontend/node_modules frontend/package-lock.json
```

## Install
```bash
npm install
cd backend && npm install
cd ../frontend && npm install
cd ..
```

## Run backend
```bash
npm run dev:backend
```

Expected output:
```bash
Server is running on http://localhost:3001
```

## Run frontend
Open a second terminal in the project root:

```bash
npm run dev:frontend
```

Expected output includes:
```bash
Local:   http://localhost:5173/
```

## Run both together
After both dependencies are installed:

```bash
npm run dev
```

## API endpoints
### Health check
`GET /api/health`

### Inspect JSON
`POST /api/inspect-json`
Form field:
- `jsonFile`

### Rewrite JSON
`POST /api/rewrite-json`
Form fields:
- `jsonFile`
- `pdfFile`

## Notes
- Backend is written in CommonJS for compatibility with older Node versions.
- Frontend calls backend at `http://localhost:3001`.
