---
title: "Three services, three servers, one button: how I deploy with Docker on AWS"
date: 2026-12-24
excerpt: I pick a branch, pick dev or prod and press a button. If the new version is broken, the old one comes back. Here's my Docker, AWS and GitHub Actions setup, with the code for every piece so you can copy it.
tags: [Docker, AWS, DevOps, MongoDB]
---

I have a backend made of three Node.js services and a MongoDB database, and I moved all of it to Docker on AWS. I wanted four things from the new setup:

- Every service runs in a container, on dev and on prod.
- I choose when to deploy and whether it goes to dev or prod. Nothing deploys by itself.
- No source code on the servers and no AWS keys stored in GitHub.
- I hear about problems before my users do.

(Curious what runs inside the containers? Here's [how I structure a Node.js backend](/blog/nodejs-backend-structure).)

## The idea in one sentence

**GitHub builds the image, the server only runs it and nothing moves until I press the button.**

Here's the whole setup, one piece at a time.

## The three servers

Each server has one clear job.

| Server        | Runs                                | Size              |
| ------------- | ----------------------------------- | ----------------- |
| `prodserver`  | `repo1`, `repo2`, `repo3`           | 2 vCPU, 2 GB, x86 |
| `mongoserver` | MongoDB for prod                    | 2 vCPU, 4 GB, ARM |
| `devserver`   | All three repos and its own MongoDB | 2 vCPU, 2 GB, ARM |

`repo1` is the public API. `repo2` and `repo3` are internal services that only `repo1` and each other need to reach.

```text
             users
               |
          Cloudflare
               |
  +------ prodserver ------+          mongoserver
  |  nginx (80/443)        |        +-------------+
  |    |                   |        |             |
  |  repo1 :8000 ----------|------->|   MongoDB   |
  |    |                   |        |   :27017    |
  |  repo2 :5050           |        |             |
  |  repo3 :5000 ----------|------->|             |
  +------------------------+        +-------------+

  devserver: the same three services, plus its own MongoDB
```

On prod, the database has its own server so that a busy API can't take its memory. On dev, one server for everything is cheaper and good enough for me.

## Step 1: Write the Dockerfiles

Each repo has a two-stage Dockerfile. The first stage installs everything and builds the TypeScript. The second keeps only what is needed to run.

```dockerfile:Dockerfile
# ---- build ----
FROM node:24-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ---- run ----
FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
USER node
EXPOSE 8000
CMD ["node", "dist/server.js"]
```

I stick to three rules here:

- **Copy `package*.json` first.** Docker can then reuse the installed packages when only the code changes.
- **Run as `node`, not root.**
- **Add a `.dockerignore`** with at least `node_modules`, `.git` and `.env`. Without it, a `COPY . .` can put your secrets inside the image.

I used the Debian-based `slim` image for `repo1` because it has native modules, such as an image library. The Alpine image is smaller and works well for services without them.

## Step 2: Describe the server in one Compose file

`prodserver` has no source code. It has one folder:

```text
/opt/app/
├── compose.yaml
├── deploy.sh
└── env/
    ├── repo1.env
    └── repo3.env
```

The Compose file only runs images that are already on the server:

```yaml:/opt/app/compose.yaml
name: app

services:
  repo1:
    image: app/repo1:prod
    pull_policy: never
    restart: unless-stopped
    init: true
    env_file: env/repo1.env
    environment:
      NODE_ENV: production
      PORT: "8000"
      REPO2_URL: http://repo2:5050
      REPO3_URL: http://repo3:5000
    ports:
      # Only nginx on this machine can reach it.
      - "127.0.0.1:8000:8000"
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://127.0.0.1:8000/').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
      interval: 10s
      timeout: 5s
      start_period: 30s
      retries: 3

  repo2:
    image: app/repo2:prod
    pull_policy: never
    restart: unless-stopped
    environment:
      PORT: "5050"

  repo3:
    image: app/repo3:prod
    pull_policy: never
    restart: unless-stopped
    env_file: env/repo3.env
    environment:
      PORT: "5000"
      REPO1_URL: http://repo1:8000
```

The services find each other by name, so `http://repo2:5050` works without any IP address. Only `repo1` has a port on the host, and it is bound to `127.0.0.1`. That binding is important: a plain `8000:8000` listens on every network interface.

Secrets stay in the env files on the server, with `chmod 600`. They are not in Git or in the images.

### Dev gets its own database

`devserver` uses the same file with `:dev` images and one more service:

```yaml:compose.yaml on devserver
services:
  mongo:
    image: mongo:8.0
    restart: unless-stopped
    command: ["--replSet", "rs0", "--bind_ip_all"]
    volumes:
      - mongo-data:/data/db
    ports:
      - "127.0.0.1:27017:27017"
    healthcheck:
      test:
        - CMD
        - mongosh
        - --quiet
        - --eval
        - "try { rs.status() } catch (e) { rs.initiate({ _id: 'rs0', members: [{ _id: 0, host: 'mongo:27017' }] }) }; db.hello().isWritablePrimary || quit(1)"
      interval: 5s
      timeout: 10s
      start_period: 10s
      retries: 20

volumes:
  mongo-data:
```

MongoDB transactions need a replica set, even if it has only one member. The health check creates it on the first start, so there is no manual step.

I also set the database address in dev's Compose file. Values there override the env file, so a prod address copied into a dev env file by mistake has no effect. That turned out to be useful, as you'll see further down.

## Step 3: Set up MongoDB for prod

`mongoserver` also runs MongoDB in Docker, but with stricter rules:

- **Login is required.** The app has its own user that can only use its own database.
- **Port 27017 accepts connections only from `prodserver`,** using an AWS security group.
- **I connect through an SSH tunnel** to look at data from my laptop:

```bash
ssh -N -L 27018:127.0.0.1:27017 ec2-user@mongoserver
```

I can then open `mongodb://localhost:27018/?directConnection=true` in MongoDB Compass with my username and password.

To move the data, I made a dump on the old server, downloaded it, compared checksums and restored it on the new one. I first tried to dump through an SSH tunnel, but the connection dropped partway. Making the file on the server and then copying it was much more reliable. I also did a trial restore before the real switch.

## Step 4: Deploy from GitHub, only when I say so

This was the most important part for me. In each repo, I open **Actions → Deploy → Run workflow**, pick a branch and choose `dev` or `prod`.

```text
Run workflow
   -> GitHub logs in to AWS with a short-lived token (OIDC)
   -> builds the image and pushes it to ECR
   -> asks AWS Systems Manager to run deploy.sh on the server
   -> the server pulls the image, starts it and waits until it is healthy
```

The workflow has only one trigger, `workflow_dispatch`, so a push or a merge never deploys.

```yaml:.github/workflows/deploy.yml
name: Deploy
run-name: Deploy ${{ github.ref_name }} to ${{ inputs.target }}

on:
  workflow_dispatch:
    inputs:
      target:
        description: Where to deploy
        type: choice
        options: [dev, prod]
        default: dev

concurrency:
  group: deploy-${{ inputs.target }}
  cancel-in-progress: false

permissions:
  contents: read
  id-token: write

env:
  AWS_REGION: your-region
  SERVICE: repo1
  TARGET: ${{ inputs.target }}
  REPOSITORY: ${{ inputs.target }}/repo1
  ROLE_ARN: ${{ inputs.target == 'dev' && vars.DEV_ROLE_ARN || inputs.target == 'prod' && vars.PROD_ROLE_ARN || '' }}
  INSTANCE_ID: ${{ inputs.target == 'dev' && vars.DEV_INSTANCE_ID || inputs.target == 'prod' && vars.PROD_INSTANCE_ID || '' }}

jobs:
  deploy:
    # The image must match the server's processor: dev is ARM, prod is x86.
    runs-on: ${{ inputs.target == 'dev' && 'ubuntu-24.04-arm' || 'ubuntu-latest' }}
    timeout-minutes: 20
    steps:
      - name: Check the choices
        run: |
          if [ "$TARGET" = prod ] && [ "$GITHUB_REF" != refs/heads/production ]; then
            echo "::error::Only the production branch can go to prod."; exit 1
          fi
          if [ -z "$ROLE_ARN" ] || [ -z "$INSTANCE_ID" ]; then
            echo "::error::The $TARGET variables are missing."; exit 1
          fi

      - uses: actions/checkout@v7

      - uses: aws-actions/configure-aws-credentials@v6
        with:
          role-to-assume: ${{ env.ROLE_ARN }}
          aws-region: ${{ env.AWS_REGION }}

      - id: ecr
        uses: aws-actions/amazon-ecr-login@v2

      - name: Build and push
        env:
          IMAGE: ${{ steps.ecr.outputs.registry }}/${{ env.REPOSITORY }}:${{ github.sha }}
        run: |
          docker build -t "$IMAGE" .
          docker push "$IMAGE"

      - name: Deploy on the server
        run: |
          id=$(aws ssm send-command \
            --instance-ids "$INSTANCE_ID" \
            --document-name AWS-RunShellScript \
            --parameters "commands=[\"/opt/app/deploy.sh $SERVICE $GITHUB_SHA $TARGET\"]" \
            --query Command.CommandId --output text)

          status=Pending
          for _ in $(seq 1 120); do
            sleep 5
            status=$(aws ssm get-command-invocation --command-id "$id" \
              --instance-id "$INSTANCE_ID" --query Status --output text || echo Pending)
            case "$status" in Pending|InProgress|Delayed) ;; *) break ;; esac
          done

          aws ssm get-command-invocation --command-id "$id" --instance-id "$INSTANCE_ID" \
            --query '[StandardOutputContent, StandardErrorContent]' --output text
          [ "$status" = Success ]
```

### Why there are no AWS keys

With OIDC, GitHub proves to AWS which repo and branch is running, and AWS returns temporary credentials. The AWS role lists exactly who may use it:

```json
{
  "StringEquals": {
    "token.actions.githubusercontent.com:aud": "sts.amazonaws.com"
  },
  "StringLike": {
    "token.actions.githubusercontent.com:sub": "repo:your-org/repo1:ref:refs/heads/production"
  }
}
```

Dev and prod have separate roles. The prod role only trusts the production branch, so AWS refuses any other branch even if someone edits the check out of the workflow.

Deploys go through AWS Systems Manager, so GitHub never needs SSH access to a server.

### The script on the server

`deploy.sh` pulls the new image, starts it and waits for the health check. If the service doesn't become healthy, it goes back to the previous image and the GitHub run turns red.

```bash:/opt/app/deploy.sh
#!/usr/bin/env bash
set -euo pipefail

service=${1:?service missing}
tag=${2:?commit missing}
target=${3:?target missing}
region=your-region

# Systems Manager starts scripts without HOME, which docker login needs.
export HOME="${HOME:-/root}"
cd "$(dirname "$0")"

# Two repos can deploy at the same moment; let them take turns.
exec 9>.deploy.lock
flock 9

account=$(aws sts get-caller-identity --query Account --output text)
registry="$account.dkr.ecr.$region.amazonaws.com"
aws ecr get-login-password --region "$region" |
  docker login --username AWS --password-stdin "$registry" >/dev/null

docker pull --quiet "$registry/$target/$service:$tag"
previous=$(docker image inspect -f '{{.Id}}' "app/$service:$target" 2>/dev/null || true)
docker tag "$registry/$target/$service:$tag" "app/$service:$target"

start() { docker compose up -d --no-deps --wait --wait-timeout 120 "$service"; }

if ! start; then
  echo "FAILED: $service $tag did not become healthy." >&2
  if [ -n "$previous" ]; then
    docker tag "$previous" "app/$service:$target"
    start || echo "The previous image did not start either." >&2
  fi
  exit 1
fi

docker image prune -af --filter until=336h >/dev/null
echo "Deployed $service $tag to $target"
```

Images are tagged with the commit, so rolling back means re-running an older successful deploy.

This isn't a zero-downtime setup. The container is replaced, so there is a gap of a few seconds. I accept that in return for something this simple.

## Step 5: Add HTTPS with nginx and Cloudflare

Cloudflare handles public HTTPS. nginx on the server uses a Cloudflare origin certificate and passes requests to `repo1`:

```nginx:/etc/nginx/conf.d/api.example.com.conf
map $http_upgrade $connection_upgrade {
  default upgrade;
  ''      close;
}

server {
  listen 443 ssl;
  server_name api.example.com;

  ssl_certificate     /etc/nginx/ssl/api.example.com.pem;
  ssl_certificate_key /etc/nginx/ssl/api.example.com.key;

  # Lists Cloudflare's IP ranges with set_real_ip_from.
  include /etc/nginx/cloudflare-ips.conf;
  real_ip_header CF-Connecting-IP;

  location / {
    proxy_pass http://127.0.0.1:8000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection $connection_upgrade;
  }
}
```

The `real_ip` lines are easy to forget. Without them, every visitor appears to come from Cloudflare's addresses, so they all share the same rate limit. The `Upgrade` headers keep WebSockets working.

## Step 6: Find out when something breaks

No single tool covers everything, so I use three:

| Problem                            | Tool                           |
| ---------------------------------- | ------------------------------ |
| A service or the database stops    | UptimeRobot                    |
| A whole server fails               | AWS CloudWatch alarm, by email |
| CPU, memory or disk is running out | Beszel                         |

**Check the response text, not only the status code.** My health endpoint returns `200` even when an internal service is down, and reports the problem in the body. A normal HTTP monitor would have stayed green, so I use a keyword monitor that alerts when the "everything is ok" text is missing. A second monitor calls an endpoint that reads from MongoDB.

**Beszel** is a small open-source dashboard with an agent on each server. I considered Grafana, but it was more than I needed on 2 GB servers. The dashboard is behind Cloudflare Access, so visitors have to log in before they reach it.

For backups, AWS takes a snapshot of the `mongoserver` disk every day and keeps the last 14.

## Things that tripped me up

**My servers have different processors.** `devserver` is ARM and `prodserver` is x86, and an image built for one doesn't run on the other. That's why the workflow picks a matching GitHub runner.

**A CORS wildcard stopped a deploy.** `repo1` refuses to start in production with `CORS_ORIGIN=*`. The health check caught it, and I replaced the wildcard with the real website addresses.

**A dev env file had the prod database address in it.** The Compose file overrode it, so nothing was harmed, but I removed it. If you copy env files between servers, search them for prod addresses.

**I waited for an alert that was never going to come.** I stopped one container to test my alerts and waited more than ten minutes. The AWS alarm only watches the server, and the server was fine.

> Test an alert by breaking the exact thing it's meant to watch.

**Docker's logs have no size limit by default.** They can grow until the disk is full, so I set one on every server:

```json:/etc/docker/daemon.json
{
  "log-driver": "json-file",
  "log-opts": { "max-size": "20m", "max-file": "5" }
}
```

It only applies to new containers, so I restarted Docker and recreated them afterwards.

**8 GB disks were too small.** Docker images fill them quickly, so I moved to 30 GB. I also added 4 GB of swap to the 2 GB servers.

## What it costs

My estimate is about **$62 a month** before tax, based on AWS's on-demand prices in my region:

| Item                        | Per month |
| --------------------------- | --------- |
| `prodserver`                | $16       |
| `mongoserver`               | $16       |
| `devserver`                 | $8        |
| Three public IP addresses   | $11       |
| Three 30 GB disks           | $8        |
| Snapshots and image storage | about $2  |

Data transfer above the free 100 GB is extra.

## Why not Kubernetes?

For three services, I don't need it. One Compose file, one script and a health check give me repeatable deploys and an automatic way back. If I needed several copies of each service or deploys with no gap at all, I'd look at it again.

I also don't build on the servers. A 2 GB machine shouldn't be compiling TypeScript next to a live API.

## The whole thing at a glance

| Piece                           | What it does                                                         |
| ------------------------------- | -------------------------------------------------------------------- |
| `Dockerfile`                    | Turns each repo into an image                                        |
| `compose.yaml`                  | Says what runs on a server and how the services find each other      |
| `deploy.yml`                    | Builds the image and sends it to dev or prod when I press the button |
| `deploy.sh`                     | Starts the new image and goes back to the old one if it's unhealthy  |
| OIDC role                       | Lets GitHub into AWS without a stored key                            |
| nginx and Cloudflare            | HTTPS and the visitor's real IP address                              |
| UptimeRobot, CloudWatch, Beszel | Tell me when something breaks or is about to                         |
| Daily snapshots                 | Keep 14 days of the prod database                                    |

Next on my list is a full restore from one of those snapshots, because a backup I've never restored is only a hope.

Pick a branch, pick dev or prod, press the button.
