# Brimble Deployment Pipeline

Hey there! 👋 Welcome to my submission for the Brimble Engineering Take-Home Task.

I've built a high-performance, single-page deployment pipeline that makes shipping code ridiculously easy. Whether you want to point it at a Git repository or just drag-and-drop a zipped project, this system handles the rest with zero configuration required. It features live log streaming, zero-downtime redeployments, and dynamic Caddy routing under the hood.

If you want the deep dive into exactly how I built this and the bugs I crushed along the way, check out my [Engineering Dev Log (THOUGHT_PROCESS.md)](./THOUGHT_PROCESS.md).

---

## Submission Checklist

- [x] Public GitHub repo link
- [x] `docker-compose.yml` for end-to-end stack launch
- [x] README with setup instructions, architecture notes, and Loom walkthrough
- [x] Sample container app included (`/sample-app`)
- [x] Rough time spent & "Another weekend" improvements
- [x] Link to Brimble deploy

## Loom Walkthrough

Want a guided tour? I recorded a Loom walkthrough demonstrating the core features:

> [Watch the Walkthrough Here](https://www.loom.com/share/b3e86912ef694206954c1ca449e82493)

---

## Quick Start

I wanted this to be as painless to review as possible. Just make sure you have **Docker** and **Docker Compose** installed on your machine.

1. **Clone and Run**:

   ```bash
   git clone https://github.com/nuelScript/brimble-submission.git
   cd brimble-submission
   docker compose up --build
   ```

2. **Access the Dashboard**:
   Once the containers are spinning, open up [http://localhost](http://localhost) in your browser.

3. **Deploy an App**:
   - Hit "New Deployment".
   - You can submit a Git URL or just upload a ZIP file.
   - _Tip:_ I included a `sample-app/` directory in the repo. You can compress it to a `.zip` or push it to a public repo to test the flow!
   - Watch the build logs stream live to your UI.
   - Once the status flips to running, click the link to visit your live app at `http://<id>.localhost`.

---

## Architecture & Key Decisions

Here's a look under the hood at how I structured the stack:

- **Frontend**: Vite + React + TanStack (Router & Query) + Tailwind CSS 4. I went with a clean service-oriented architecture for the API calls and let TanStack Query handle the complex state management.
- **Backend**: Node.js/TypeScript + Express + Prisma (SQLite). I kept the database lightweight but strictly typed.
- **Pipeline**: Railpack (for that sweet zero-config building) + Docker (for the runtime).
- **Ingress**: Caddy (configured dynamically via its Admin API).

### 1. Zero-Downtime Redeploys & Graceful Shutdowns

Nobody likes dropping traffic. When you trigger a redeploy or update your environment variables, I spin up the new container alongside the existing one. Only once the new container is healthy do I surgically update Caddy's upstream route, and _then_ gracefully stop the old container.

### 2. Dynamic Caddy Routing

I didn't want to rely on a massive, hardcoded `Caddyfile`. Instead, the backend talks directly to Caddy's Admin API (`:2019`). When a deployment starts, it provisions an isolated route specifically for `<id>.localhost`. The default `Caddyfile` is strictly bound to `localhost` to prevent it from greedily catching all the subdomains.

### 3. Live Persistent Logs via SSE

Build and runtime logs are streamed live via **Server-Sent Events (SSE)**. For build logs, I efficiently append them to the SQLite database using raw SQL—this means even if you refresh the page mid-build, you won't lose your historical context. Once the app is running, the runtime logs stream directly from the Docker daemon straight to your browser.

### 4. Persistent Build Caching

To ensure lightning-fast redeployments, I implemented a persistent build cache using a dedicated BuildKit volume. This allows the system to reuse intermediate layers (like `node_modules`) across different builds. Combined with my "Smart Recovery" logic for Git repos, subsequent deployments typically finish in a fraction of the time.

### 5. Resource Management & Real-time Metrics

I've integrated strict resource enforcement to prevent "noisy neighbor" scenarios. Users can specify CPU (cores) and Memory (MB) limits during deployment, which are then enforced by the Docker daemon. To provide full observability, I built a live metrics dashboard using SSE that streams real-time CPU, Memory, and Network I/O data directly from the container.

---

## Rough Time Spent

I spent roughly **7-10 hours** on this.
Getting the core pipeline (UI, API, Railpack) talking to each other took about 3-4 hours. I spent the rest of my time hunting down edge cases (like Caddy API routing conflicts and SSE persistence), enforcing strict TypeScript, polishing the UI, and building out the bonus features like zero-downtime deployments and project uploads.

---

## If I had another weekend...

There's always more to build! If I had a few more days, here's what I'd tackle next:

- **WebSocket Transition**: SSE works beautifully for one-way log and stats streaming, but upgrading to WebSockets would open the door for bidirectional communication (imagine an interactive terminal right into the container!).
- **Rollback System**: I'd love to add a feature allowing users to instantly toggle between previous successful image tags if their newest deployment breaks production.

---

## Brimble Feedback

**My Deployed App**: [https://github.com/nuelScript/hello-brimble](https://github.com/nuelScript/hello-brimble)

_Built with ❤️ for the Brimble team._
