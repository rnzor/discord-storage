<div align="center">
<img width="1200" height="475" alt="Discord Storage Banner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Discord Storage

Store and share files using Discord as a backend storage system. Files are split into chunks and uploaded to Discord messages, then reconstructed on download.

## Features

- **File Upload**: Split files into 5MB chunks and store them in Discord
- **File Download**: Reconstruct files from Discord chunks
- **Share Links**: Generate shareable links for files
- **Dashboard**: Manage your files with a modern web UI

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
   Edit `.env` with your settings:
   ```env
   # Server
   PORT=3000
   FRONTEND_URL=http://localhost:5173
   NODE_ENV=development

   # Database
   DATABASE_URL=postgres://user:password@localhost:5432/ds_storage

   # Discord
   DISCORD_TOKEN=your_bot_token
   DISCORD_STORAGE_CHANNEL_ID=your_channel_id
   ```

3. **Initialize the database:**
   ```bash
   npm run migrate
   ```

4. **Run the app:**
   ```bash
   npm run dev
   ```

## Discord Bot Setup

1. Create a bot at [Discord Developer Portal](https://discord.com/developers/applications)
2. Copy the bot token to `DISCORD_TOKEN`
3. Invite the bot to your server
4. Create a channel for storage and copy its ID to `DISCORD_STORAGE_CHANNEL_ID`
5. Ensure the bot has "Send Messages" and "Attach Files" permissions

## Tech Stack

- **Frontend**: React + Vite + Zustand + TailwindCSS
- **Backend**: Express + TypeScript + PostgreSQL
- **Storage**: Discord Messages (8MB attachment limit → 5MB chunks)

## License

MIT
