# Engineering Dev Log: Building the Brimble Pipeline

This is my personal journal documenting the time I spent building the Brimble deployment pipeline. I wanted to keep track of the specific engineering decisions I made, the weird edge cases I ran into, and how I ultimately solved them.

## Phase 1: Getting the Core Infrastructure Off the Ground

**The Goal**: Just get the API, UI, and Caddy running together, and make sure Railpack can actually build something.

### Blocker: BuildKit Just Wouldn't Connect

**What happened:** Railpack (specifically version 0.23.0) threw a wrench in my plans early on because it requires an external BuildKit daemon. Initially, I tried running it as a sidecar container, but it failed because BuildKit was defaulting to a Unix socket, which the API obviously couldn't reach over the Docker network.
**How I fixed it:** I tweaked the `docker-compose.yml` to force BuildKit to listen on a TCP port (`--addr tcp://0.0.0.0:1234`) and then pointed the API's `BUILDKIT_HOST` environment variable directly to it. Simple enough, but took a minute to figure out.

### Blocker: Railpack CLI Version Differences

**What happened:** I noticed the `railpack build` command kept failing. It turns out I was using the `-t` flag for tagging the image, but version 0.23.0 changed the CLI syntax to expect `--name` instead.
**How I fixed it:** Jumped into the `DeploymentService` and updated the syntax to match the new version.

---

## Phase 2: Fleshing Out the Core Features

**The Goal**: The basics were working, so I needed to add the mandatory features: Environment Variables and Project Uploads.

### Decision: Handling Environment Variables

**My thought process:** Most modern apps (like Next.js) absolutely need environment variables at build time for things like static generation or API keys. I couldn't just pass them at runtime.
**The approach:** I added a text area in the UI to accept env vars and wired the backend to parse them and pass them straight into the Railpack build process using `--env` flags.

### Decision: Supporting Direct Project Uploads

**My thought process:** Only supporting Git URLs felt way too restrictive. What if a user just wants to drag and drop a quick local experiment to see if it works?
**The approach:** I brought in `multer` to handle multipart file uploads on the Express backend, and used `unzipper` to extract those archives directly into the build directory before handing them off to Railpack.

---

## Phase 3: Making it Robust

**The Goal**: The happy path worked, but I needed to handle the edge cases that pop up during real-world usage.

### Blocker: Caddy Routing Conflicts

**What happened:** Whenever I deployed a new app, my entire frontend and API would go down! It turned out my Caddy API call (`PATCH /config/routes`) was passing an array that overwrote _all_ existing routes.
**How I fixed it:** I dug into Caddy's `@id` system. Instead of patching the whole route array, I started using `PUT /config/id/<deployment_id>` to surgically inject or update specific routes without touching the rest of the ingress configuration.

### Blocker: Docker Container Naming Collisions

**What happened:** If I tried to redeploy a project, Docker would yell at me because a container with that name already existed. On top of that, Docker Compose was prefixing my custom network with the folder name, causing a `network brimble_net not found` error.
**How I fixed it:**

1. I updated the `DockerService` to actively "stop-and-remove" any old containers before spinning up the new one.
2. I explicitly named the network `brimble_net` in the `docker-compose.yml` so Compose wouldn't try to get clever with prefixes.

---

## Phase 4: Improving the Developer Experience

**The Goal**: Add a "Retry" button so users don't pull their hair out over transient failures.

### Action: Implementing Retry & Cancel

**My thought process:** If a build fails because of a random npm timeout or network blip, making the user re-enter their Git URL or re-upload their zip is terrible UX.
**The approach:** I built a `retry` endpoint that pulls the existing deployment metadata from the database and re-triggers the build sequence automatically.

---

## Phase 5: Resource Management

**The Goal**: Prevent the server from choking on stuck builds and bloated file systems.

### Blocker: Ghost Builds

**What happened:** If a build got stuck (like hanging on a massive `npm install`), it would just run forever. I had no way to kill it without literally restarting the API container.
**How I fixed it:** I implemented a cancellation mechanism. The API now tracks the active `spawn` processes in a `Map` in memory. If a user clicks the 'Cancel' icon in the UI, it sends a kill signal to that exact process.

### Blocker: The "Already Exists" Error

**What happened:** When retrying a deployment, `simple-git` would throw a fit saying `destination path already exists` because the previous failed attempt left files in the directory.
**How I fixed it:** Added a mandatory "wipe the directory clean" step at the start of the `DeploymentService` to guarantee a fresh slate every time.

---

## Phase 6: Wrangling the Caddy API

**The Goal**: Fix some weird 500 errors and ensure my dynamic routes actually worked.

### Blocker: Caddy 500s and Route Ordering

**What happened:** First, the Caddy API started throwing 500 errors (`unknown field "id"`) because my upsert logic was messy. Second, even when the routes _were_ added, they were appended at the bottom of the list. Since the main site had a catch-all route, it was intercepting the traffic before Caddy even checked my new deployed apps!
**How I fixed it:** I completely refactored the `CaddyService`:

1. I explicitly send a `DELETE` request for the old route ID first to clear it out.
2. I use `POST .../routes/0` to forcefully insert the new route at the very top of the list, ensuring it gets evaluated before the catch-all.

---

## Phase 7: Refining the DX and Smart Recovery

**The Goal**: Make the UI clearer and speed up retries.

### Decision: Adding a CANCELED Status

**My thought process:** When I manually killed a build, the UI marked it as `FAILED`. That felt wrong and confusing.
**The approach:** Added a new `CANCELED` status with a muted grey UI so users know _they_ stopped it, not the code.

### Decision: Git Pull vs. Full Clone

**My thought process:** That "wipe the directory clean" fix I added earlier? It meant every retry was re-cloning the entire Git repository from scratch, which took ages.
**The approach:** I built "Smart Recovery". Now, if the working directory already has a `.git` folder, the backend runs a `git pull` instead of a full clone. It drastically cut down the wait time for subsequent builds.

---

## Phase 8: Final Ingress Polish

**The Goal**: Stop the main dashboard from hijacking my deployment subdomains.

### Blocker: The Port 80 Catch-all

**What happened:** The main dashboard was listening on `:80` globally. This meant it was greedily swallowing requests meant for `<id>.localhost` before Caddy could route them.
**How I fixed it:** I updated the `Caddyfile` to strictly bind the dashboard and API to `localhost` and `127.0.0.1`. By doing this, Caddy knows to bypass the dashboard for any other hostnames (like my deployment subdomains), allowing the dynamic routes to finally take over.

---

## Phase 9: Real-time Observability

**The Goal**: Give users a way to debug their apps _after_ they finish building.

### Decision: Build Logs vs. Runtime Logs

**My thought process:** The build logs were cool, but once the app transitioned to "Running", the user was flying blind. If their Node app crashed on startup, they had no way to see the error without SSHing into the server.
**The approach:**

1. I hooked into the Dockerode streaming API to fetch live container logs.
2. I built a new Server-Sent Events (SSE) endpoint to stream those logs directly to the browser.
3. I updated the UI with a slick tab system so you can easily toggle between the historical "Build" logs and the live "Runtime" logs.

---

## Phase 10: Injecting Environment Variables Correctly

**The Goal**: Ensure the deployed apps can actually talk to third-party services.

### Blocker: The Variables Weren't Applying

**What happened:** Even though users were providing environment variables in the UI, their apps were still crashing on missing API keys.
**How I fixed it:** I realized I was passing them to Railpack for the _build_, but forgot to pass them to `DockerService` when actually spinning up the container. I updated the `runContainer` call to inject the parsed JSON variables directly into the Docker environment.

_(Later, I actually updated the UI and API so users could just paste standard `.env` formats directly instead of writing JSON. Much better UX!)_

---

## Phase 11: Fixing the "Blank Page" Issue

**The Goal**: Make sure modern frameworks like Next.js actually render.

### Blocker: Hostname Mismatch

**What happened:** I deployed a Next.js app, and it loaded... as a completely blank white screen. The assets were failing to load because Next.js didn't recognize the dynamic subdomain.
**How I fixed it:** I updated the Caddy proxy configuration to actively inject `Host` and `X-Forwarded-Host` headers into every request. This tells the application exactly what its true public URL is, and the blank pages disappeared.

---

## Phase 12: Zero-Downtime Redeployments

**The Goal**: Redeploy apps without kicking users offline.

### Blocker: Stale Routes and 502 Bad Gateways

**What happened:** I wanted "Smart Redeploys"—spinning up a new container and gracefully killing the old one. But after the swap, the browser would just show a 502 Bad Gateway.
**The Investigation:** I verified the new container was running perfectly. The issue was the Caddy API. I was sending a `DELETE` request to `/config/id/route-<id>`, which was quietly failing with a 500 error. Because it failed, Caddy kept the _old_ route pointing to the dead container and matched it first.
**How I fixed it:** I corrected the API endpoint to `/id/${routeId}`. I also restarted the services to flush Caddy's memory. Now, when an app redeploys, it surgically swaps the upstream pointer to the new container without dropping a single request.

---

## Phase 13: Edge Cases in Static Deployments

**The Goal**: Make sure simple HTML sites work just as well as complex Node apps.

### Blocker: The Static Site 502 Error

**What happened:** I deployed a single `index.html` file. Railpack correctly built it as a static site using its own internal Caddy server. But the live URL returned a 502!
**The Investigation:** My backend was hardcoded to proxy traffic to port 3000, but static sites built by Railpack listen on port 80.
**How I fixed it:** I built "Smart Port Detection." Now, the backend queries the Docker API to inspect the container's metadata and dynamically finds the exposed port.

_Wait, another edge case!_ Railpack actually doesn't expose port 80 in the Docker image metadata for static sites. So my smart detection was falling back to 3000 anyway. To fix _that_, I added a heuristic: if the container's startup command includes `caddy run`, the backend instantly knows it's a static site and defaults to port 80.

### Blocker: The Great Wipe (Routing Loss on Restart)

**What happened:** I noticed that if I completely restarted the API/Docker Compose stack, all my previously successful deployments would show a white page. Caddy had amnesia.
**How I fixed it:** Caddy only persists what's in the `Caddyfile`. So, I built a "Route Synchronization" routine. Every time the API boots up, it queries the database for all `RUNNING` deployments, checks if their containers are actually alive, and aggressively re-registers their routes with Caddy. Now the system is self-healing.

### Blocker: The "Empty Zip" Retry Bug

**What happened:** While testing ZIP uploads, I hit "Retry" on a failed deployment, and it instantly crashed saying the directory was empty.
**How I fixed it:** When you upload a zip, the backend extracts it and deletes the zip to save space. When I clicked "Retry", my cleanup logic wiped the directory clean, but since the zip was gone, it had nothing to extract! I updated the logic to _never_ wipe the directory on an upload retry, and instead just rerun the build on the already-extracted files.

### Blocker: The macOS ZIP Extraction Trap

**What happened:** When I tested the upload feature with a zipped project from a Mac, Railpack instantly failed, claiming it couldn't find any code to build.
**The Investigation:** It turns out that when you zip a folder on macOS, it often nests everything inside a parent directory and throws in a hidden `__MACOSX` metadata folder. Because of this, Railpack was scanning the root directory, seeing only those two folders, and giving up because it couldn't find a `package.json` or source files.
**How I fixed it:** I built a "ZIP Flattening" algorithm into the extraction process. Now, after unzipping, the backend automatically deletes the `__MACOSX` folder. Then, if it detects that all your files are hidden inside a single nested folder, it surgically moves everything up to the root level. Now users can just right-click "Compress" on their Mac and upload it without Railpack ever getting confused.

---

## Phase 14: Supercharging Build Speeds

**The Goal**: Make subsequent deployments feel instantaneous by implementing build caching.

### Decision: Persistent BuildKit Caching

**My thought process**: Every time I triggered a build, Railpack was starting from scratch. For a large Node.js project, waiting for `npm install` to download the world every single time is a massive bottleneck. BuildKit is great at caching layers, but in a standard Docker setup, that cache is lost the moment the container stops.
**The approach**: I created a dedicated `buildkit_cache` volume in the `docker-compose.yml` and mounted it to `/var/lib/buildkit`. This gives the BuildKit daemon a persistent brain. Now, when you redeploy a project, it recognizes the existing layers (like your dependencies) and skips the heavy lifting. Combined with the "Smart Recovery" (using `git pull`) I built earlier, the pipeline now feels incredibly snappy.

---

## Phase 15: Resource Limits & Live Metrics

**The Goal**: Stop apps from hogging all the RAM and actually see what’s happening inside the container once it’s live.

### Blocker: The "Noisy Neighbor" Problem

**What happened:** I realized that if a user deployed a buggy app with a memory leak, it could literally take down my entire host machine. I had no way to say "hey, you only get 512MB of RAM."
**How I fixed it:** I had to read the Docker `HostConfig` options. I updated the backend to accept `memoryLimit` and `cpuLimit` and then translated those into `Memory` (bytes) and `NanoCpus`. Now, if an app tries to overreach, Docker just shuts it down. It makes the whole platform feel more stable.

### Blocker: Flying Blind on Performance

**What happened:** "Running" is a great status, but it's binary. I wanted to know _how_ it was running. Is it pegged at 100% CPU? Is the RAM creeping up?
**How I fixed it:** I built a real-time metrics dashboard. I hooked into Docker’s `container.stats()` stream and piped it through a new SSE endpoint.
**The "Aha!" moment:** Calculating the CPU percentage was a nightmare because Docker gives you these raw deltas. I had to implement the standard formula (delta total / delta system \* cores) to get a human-readable 0-100% number. I also added a "Stats" tab to the UI with smooth animating bars. It looks premium and actually tells you if your app is healthy.

### Blocker: TypeScript and JSX Gremlins

**What happened:** While building the metrics UI, I hit a wall with some really annoying "any" types and a JSX syntax error that broke the whole modal. I accidentally deleted a closing `</div>` while inserting the new inputs, and TypeScript was yelling at me because I was passing strings where it expected numbers.
**How I fixed it:** I spent some time cleaning house. I created a centralized `types/deployment.ts` file to properly define the Docker stats and Deployment objects. Once the types were solid, I fixed the broken JSX and suddenly everything just clicked.
