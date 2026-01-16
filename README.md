# Discord Storage

Store and share files using Discord as a backend storage system. Files are split into chunks and uploaded to Discord messages, then reconstructed on download.

![WebDAV Support](webdav.png)
![Discord Storage](ds.png)

## Features

- **File Upload**: Split files into 5MB chunks and store them in Discord
- **File Download**: Reconstruct files from Discord chunks
- **Share Links**: Generate shareable links for files
- **Dashboard**: Manage your files with a modern web UI
- **Resumable Uploads**: Retry failed uploads from where they left off
- **Request Tracing**: Unique ID per request for debugging
- **WebDAV Support**: Access files via WebDAV clients (Synology, etc.)

## Prerequisites

- Node.js 18+
- PostgreSQL database
- Discord Bot Token

## Setup

1. **Clone and install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and edit:
   ```bash
   cp .env.example .env
   ```

3. **Initialize the database:**
   ```bash
   npm run migrate
   ```

4. **Run the app:**
    ```bash
    npm run dev
    ```

---

## WebDAV Support

Access your Discord Storage files via WebDAV clients like Synology NAS, Cyberduck, Windows WebDAV, or macOS Finder.

### Configuration

Add these environment variables to `.env`:

| Variable | Required | Description | Default |
|----------|----------|-------------|---------|
| `WEBDAV_ENABLED` | Yes | Enable WebDAV server | `false` |
| `WEBDAV_USER` | Yes | WebDAV username | - |
| `WEBDAV_PASS` | Yes | WebDAV password | - |
| `WEBDAV_BASE_PATH` | No | WebDAV URL path | `/dav` |

### Synology NAS Setup

1. **Configure environment variables:**
   ```bash
   WEBDAV_ENABLED=true
   WEBDAV_USER=yourusername
   WEBDAV_PASS=yourpassword
   ```

2. **Restart the application:**
   ```bash
   npm run dev
   ```

3. **Connect Synology NAS:**
   - Open Synology DSM → Control Panel → File Services
   - Enable WebDAV service
   - Map your Discord Storage as a WebDAV server:
     - **Server:** `http://your-server-ip:3000/dav`
     - **Port:** 3000
     - **Username:** your `WEBDAV_USER` value
     - **Password:** your `WEBDAV_PASS` value

4. **Access files:**
   - Files appear in File Station
   - Uploads are automatically chunked and stored in Discord
   - Downloads reconstruct files from Discord chunks

### Supported Operations

| Operation | Support |
|-----------|----------|
| Upload | ✅ Yes |
| Download | ✅ Yes |
| Delete | ✅ Yes |
| Rename | ❌ No |
| Move | ❌ No |
| Create folders | ❌ No |

**Notes:**
- Files are stored with UUIDs internally but displayed with original names
- Spaces in filenames are supported
- Root directory uploads work (files can be uploaded directly to `/dav/`)
- Max file size: 2GB (configurable via `MAX_UPLOAD_SIZE_BYTES`)

---

## Production Runbook

### Required Environment Variables

| Variable | Required | Description | Default |
|----------|----------|-------------|---------|
| `PORT` | Yes | HTTP server port | `3000` |
| `NODE_ENV` | Yes | Environment | `production` |
| `DATABASE_URL` | Yes | PostgreSQL connection string | - |
| `DISCORD_TOKEN` | Yes | Discord Bot Token | - |
| `DISCORD_STORAGE_CHANNEL_ID` | Yes | Discord channel for storage | - |
| `FRONTEND_URL` | No | Frontend URL for CORS | `http://localhost:5173` |
| `CORS_ORIGINS` | No | Comma-separated allowed origins | - |
| `MAX_UPLOAD_SIZE_BYTES` | No | Max upload size in bytes | `2147483648` (2GB) |
| `TEMP_UPLOAD_DIR` | No | Temp file directory | `./tmp/uploads` |

### Setup Steps

1. **Create production `.env`:**
   ```bash
   cp .env.example .env.production
   # Edit .env.production with production values
   ```

2. **Run database migrations:**
   ```bash
   npm run migrate
   ```

3. **Build and start:**
   ```bash
   npm run build
   npm start
   ```

4. **Verify with health checks:**
   ```bash
   # Basic health check
   curl http://localhost:3000/api/v1/health

   # System status (includes dbReady, discordReady)
   curl http://localhost:3000/api/v1/status

   # Storage statistics
   curl http://localhost:3000/api/v1/stats
   ```

### Expected Status Response

```json
{
  "api": "ok",
  "requestId": "550e8400-e29b-41d4-a716-446655440000",
  "dbReady": true,
  "discordReady": true,
  "uptimeSeconds": 3600,
  "version": "1.0.0",
  "timestamp": "2026-01-15T00:00:00.000Z"
}
```

### Graceful Shutdown

The server handles shutdown signals gracefully:

```bash
# Kubernetes/Heroku shutdown (SIGTERM)
kill -TERM <pid>

# Docker/Local shutdown (SIGINT)
kill -INT <pid>

# Or Ctrl+C in terminal
```

**During shutdown, the server:**
1. Stops accepting new HTTP connections
2. Destroys Discord bot connection
3. Closes database connection pool
4. Exits with code 0 on success, 1 on timeout/error

**Timeout:** 30 seconds. If shutdown takes longer, process exits with code 1.

**Force shutdown:** Press Ctrl+C twice or send a second signal.

### Discord Limits & Chunk Size

- **Discord attachment limit:** 8MB per message
- **Our chunk size:** 5MB (leaves room for metadata)
- **Max file size:** 2GB (configurable via `MAX_UPLOAD_SIZE_BYTES`)
- **Example:** A 10MB file → 2 chunks uploaded as 2 Discord messages

### Health Check Commands

```bash
# Basic health (fast)
curl -s http://localhost:3000/api/v1/health | jq .

# Full status (includes dbReady, discordReady)
curl -s http://localhost:3000/api/v1/status | jq .

# Storage stats
curl -s http://localhost:3000/api/v1/stats | jq .
```

### Troubleshooting

| Symptom | Likely Cause | Solution |
|---------|--------------|----------|
| `dbReady: false` | PostgreSQL unavailable | Check `DATABASE_URL`, ensure PostgreSQL is running |
| `discordReady: false` | Bot not connected | Verify `DISCORD_TOKEN`, check bot has permissions |
| Upload returns 503 | Discord service unavailable | Wait for connection, check bot token |
| CORS errors | Origin not in allowlist | Add origin to `CORS_ORIGINS` |
| Upload 413 | File too large | Check `MAX_UPLOAD_SIZE_BYTES` |
| Slow uploads | Discord rate limiting | Normal behavior, 250ms between chunks |

---

## Security

- **CORS:** Strict allowlist via `CORS_ORIGINS` (comma-separated)
- **Rate Limiting:** 100 requests per 15 minutes per IP
- **Upload Limit:** Max 2GB per file (configurable)
- **Request ID:** Each request gets a unique ID for tracing (`X-Request-ID` header)

## Monitoring

Logs include request IDs for correlation:

```
550e8400-e29b-41d4-a716-446655440000 POST /api/v1/upload 201 15000 ms
550e8400-e29b-41d4-a716-446655440000 Upload: test.pdf (5242880 bytes)
550e8400-e29b-41d4-a716-446655440000 Chunk 1 uploaded
550e8400-e29b-41d4-a716-446655440000 Complete: test.pdf (1 chunks)
```

## Discord Bot Setup

1. Create a bot at [Discord Developer Portal](https://discord.com/developers/applications)
2. Copy the bot token to `DISCORD_TOKEN`
3. Invite the bot to your server
4. Create a channel for storage and copy its ID to `DISCORD_STORAGE_CHANNEL_ID`
5. Ensure the bot has "Send Messages" and "Attach Files" permissions

## Tech Stack

- **Frontend:** React + Vite + Zustand + TailwindCSS
- **Backend:** Express + TypeScript + PostgreSQL
- **Storage:** Discord Messages (8MB attachment limit → 5MB chunks)
- **WebDAV:** Basic Auth + XML Protocol (RFC 4918)

## License

MIT
