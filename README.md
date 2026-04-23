# Brimble Deployment Pipeline 🚀

A high-performance, one-page deployment pipeline built for the Brimble Engineering Take-Home Task. This system allows users to deploy containerized applications from a Git URL or direct file upload with zero configuration, featuring live log streaming, zero-downtime redeployments, and dynamic routing.

## 📋 Submission Checklist
- [x] Public GitHub repo link
- [x] `docker-compose.yml` for end-to-end stack launch
- [x] README with setup instructions, architecture notes, and Loom walkthrough
- [x] Sample container app included (`/sample-app`)
- [x] Rough time spent & "Another weekend" improvements
- [x] Link to Brimble deploy + written feedback

## 🎬 Loom Walkthrough
> **[Insert Loom Walkthrough Link Here]**

## 🚀 Quick Start

Ensure you have **Docker** and **Docker Compose** installed.

1. **Clone and Run**:
   ```bash
   git clone <repo-url>
   cd brimble-pipeline
   docker compose up --build
   ```

2. **Access the Dashboard**:
   Open [http://localhost](http://localhost) in your browser.

3. **Deploy an App**:
   - Click "New Deployment".
   - Submit a Git URL or upload a ZIP file.
   - For testing, you can use the included `sample-app/` directory (compress it to a `.zip` or push it to a public repo).
   - Watch the live build logs stream to your UI.
   - Once running, click the link to visit your deployed app at `http://<id>.localhost`.

## 🏗️ Architecture & Key Decisions

- **Frontend**: Built with Vite + React + TanStack (Router & Query) + Tailwind CSS 4. Uses a clean service-oriented architecture for API calls and TanStack Query for state management.
- **Backend**: Node.js/TypeScript + Express + Prisma (SQLite).
- **Pipeline**: Railpack (Zero-config Build) + Docker (Runtime).
- **Ingress**: Caddy (Dynamic configuration).

### 1. Zero-Downtime Redeploys & Graceful Shutdowns
When a user triggers a redeploy or updates environment variables, the system utilizes a zero-downtime strategy. A new container is spun up alongside the existing one. Once the new container is healthy, Caddy's API is used to surgically update the upstream route, and only then is the old container gracefully stopped and removed.

### 2. Dynamic Caddy Routing
Instead of relying on a static `Caddyfile`, the backend communicates directly with Caddy's Admin API (`:2019`). When a deployment starts, an isolated route is created for `<id>.localhost`. The default `Caddyfile` is strictly bound to `localhost` to prevent catch-all conflicts.

### 3. Live Persistent Logs via SSE
Build and runtime logs are streamed live via **Server-Sent Events (SSE)**. Build logs are efficiently appended to SQLite using raw SQL, ensuring historical context is preserved even if the user refreshes the page mid-build. Runtime logs stream directly from the Docker daemon to the browser.

## ⏱️ Rough Time Spent
Approximately **12-15 hours** (spread over a weekend). 
The core pipeline (UI, API, Railpack) took roughly 6 hours. The remaining time was spent on edge cases (Caddy API routing conflicts, SSE persistence, strict TypeScript enforcement, UI polish) and implementing the bonus features (Zero-downtime deployments, Project Uploads, Environment Variables, and Runtime Logs).

## 🔮 If I had another weekend...
- **Build Caching**: I would mount a persistent volume for Railpack's build cache. Currently, every build is fresh, which is safe but slow for large Node projects.
- **WebSocket Fallback**: While SSE works beautifully for one-way log streaming, I would upgrade to WebSockets to support bidirectional communication (e.g., an interactive terminal into the container).
- **Resource Limits & Metrics**: I'd use the Docker API to enforce CPU/Memory limits per container and stream real-time memory usage back to the UI.
- **Rollback System**: Allow users to instantly toggle between previous successful image tags if a new deployment breaks.

## 🔗 Brimble Feedback
**My Deployed App**: [Insert link to app deployed on Brimble here]

*Written feedback on the platform experience can be found in the accompanying `BRIMBLE_FEEDBACK.md` file or submitted via email.*

---
Built with ❤️ for Brimble.
# brimble-submission
