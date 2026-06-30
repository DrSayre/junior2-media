# Junior 2 Media Hub

Reusable church camp media upload app for counselor-submitted photos and videos.

## Architecture

- `frontend/` - Vite + vanilla JavaScript upload UI.
- `frontend/public/camp.json` - browser-served camp configuration for the current year.
- `config/camp.json` - canonical camp configuration copy for backend/IaC workflows.
- `backend/lambda/presign.py` - AWS Lambda entry point for generating S3 presigned upload data.

## Frontend Flow

1. Counselor scans a QR code with a URL like `/?token=demo-counselor`.
2. The app loads `camp.json`.
3. The current camp day is detected from the configured dates.
4. The counselor token is matched against the config.
5. Selected image/video files are validated before the presign API is called.

Without `VITE_API_BASE_URL`, the app runs in local preview mode and simulates upload preparation.

## Local Development

```sh
cd frontend
npm install
npm run dev
```

Try the demo identity at:

```text
http://localhost:5173/?token=demo-counselor
```

## Next Steps

- Add the API Gateway/Lambda deployment wiring.
- Replace sample counselor tokens with generated QR-code token values.
- Decide whether media uploads should use presigned POSTs or PUT URLs for v1.
- Add a config sync step so `config/camp.json` publishes to `frontend/public/camp.json`.
