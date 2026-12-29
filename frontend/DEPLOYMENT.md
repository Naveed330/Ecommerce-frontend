# Hostinger deployment

## Managed Node.js web app

When importing the repository containing both projects, set the project root to `frontend`. If Hostinger uses the repository root, the root package scripts also delegate installation, build and startup to `frontend`. Use `npm ci`, `npm run build` and `npm start` for that configuration. Avoid running `next build` directly from the repository root, which contains an older app.

Use Node.js 22, install with `npm ci`, build with `npm run build`, and start with `npm start`. Configure `NEXT_PUBLIC_API_URL` in the hosting environment before building. Use the API URL expected by the frontend, including the API path if required.

The reported `GLIBC_2.29 not found` warning means the host's system C library is too old for the native SWC binary. Next.js can fall back to WASM with the existing webpack build command. If the build completes, the warning alone does not indicate failure. If it fails, inspect the final error and deployment exit code. Ask Hostinger to provide a runtime with a compatible glibc, or use the container option on a VPS that supports Docker. Changing Node.js alone does not upgrade glibc.

## VPS with Docker

The included Dockerfile builds and runs on Debian Bookworm, which provides a newer glibc. Build from the frontend directory with the public API URL for your deployment.

```sh
docker build --build-arg NEXT_PUBLIC_API_URL=https://api.example.com/api -t ecommerce-frontend .
docker run -d --restart unless-stopped -p 3000:3000 --name ecommerce-frontend ecommerce-frontend
```

Configure your HTTPS reverse proxy to forward traffic to port 3000. Deploy the backend separately. Never put secret keys in `NEXT_PUBLIC_API_URL` or Docker build arguments.
