import { Client, GatewayIntentBits, TextChannel, AttachmentBuilder } from 'discord.js';
import axios from 'axios';
import crypto from 'crypto';
import { config } from '../config/env';
import { DiscordUploadQueue } from './DiscordQueue';

interface UploadResult {
  messageId: string;
  attachmentUrl: string;
  checksum: string;
  size: number;
}

export class DiscordStorageService {
  private client: Client;
  private storageChannel: TextChannel | null = null;
  private _isReady: boolean = false;
  private initPromise: Promise<void> | null = null;
  private uploadQueue: DiscordUploadQueue;

  constructor() {
    this.client = new Client({
      intents: [GatewayIntentBits.Guilds, GatewayIntentBits.MessageContent],
    });
    this.uploadQueue = new DiscordUploadQueue(250, 100);
  }

  public async init(): Promise<void> {
    if (this.initPromise) return this.initPromise;

    this.initPromise = this._initInternal();
    return this.initPromise;
  }

  private async _initInternal(): Promise<void> {
    console.log('Initializing Discord Storage Service...');
    console.log('Token present:', !!config.discord.token);
    console.log('Channel ID present:', !!config.discord.storageChannelId);

    if (!config.discord.token) {
      console.warn('DISCORD_TOKEN missing. Discord Storage Service disabled.');
      return;
    }

    return new Promise((resolve, reject) => {
      const cleanup = () => {
        this.client.off('ready', onReady);
        this.client.off('error', onError);
      };

      const onReady = async () => {
        console.log(`Discord ready event fired. Logged in as ${this.client.user?.tag}`);
        cleanup();

        if (!config.discord.storageChannelId) {
          console.warn('DISCORD_STORAGE_CHANNEL_ID not set. Storage will be unavailable.');
          return resolve();
        }

        try {
          const channel = await this.client.channels.fetch(config.discord.storageChannelId);
          if (channel && channel.isTextBased()) {
            this.storageChannel = channel as TextChannel;
            this._isReady = true;
            console.log(`Storage channel connected: #${this.storageChannel.name}`);
            resolve();
          } else {
            console.error('Storage channel is not a text channel or not found');
            resolve();
          }
        } catch (error) {
          console.error('Failed to fetch storage channel:', error);
          resolve();
        }
      };

      const onError = (error: Error) => {
        console.error('Discord client error:', error);
        cleanup();
        reject(error);
      };

      this.client.once('ready', onReady);
      this.client.on('error', onError);

      this.client.login(config.discord.token).catch((err) => {
        console.error('Discord login failed:', err);
        cleanup();
        reject(err);
      });
    });
  }

  public isReady(): boolean {
    return this._isReady && !!this.storageChannel;
  }

  private async _sendToDiscord(
    fileId: string,
    chunkIndex: number,
    buffer: Buffer,
    originalFileName: string
  ): Promise<UploadResult> {
    if (!this.storageChannel) {
      throw new Error('Storage channel not available');
    }

    const attachmentName = `${fileId}_part_${chunkIndex}.bin`;
    const attachment = new AttachmentBuilder(buffer, { name: attachmentName });
    const checksum = crypto.createHash('md5').update(buffer).digest('hex');

    const metadata = {
      fileId,
      chunkIndex,
      originalName: originalFileName,
      checksum,
      timestamp: Date.now()
    };

    const message = await this.storageChannel.send({
      content: `\`\`\`json\n${JSON.stringify(metadata)}\n\`\`\``,
      files: [attachment]
    });

    const attachmentUrl = message.attachments.first()?.url;
    if (!attachmentUrl) {
      await message.delete().catch(() => {});
      throw new Error('Failed to get attachment URL from Discord message');
    }

    return {
      messageId: message.id,
      attachmentUrl,
      checksum,
      size: buffer.length
    };
  }

  private async _uploadChunkWithRetry(
    fileId: string,
    chunkIndex: number,
    buffer: Buffer,
    originalFileName: string,
    maxRetries: number = 3
  ): Promise<UploadResult> {
    const delays = [1000, 3000, 10000];

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        return await this._sendToDiscord(fileId, chunkIndex, buffer, originalFileName);
      } catch (err) {
        const isLastAttempt = attempt === maxRetries - 1;
        if (isLastAttempt) {
          throw err;
        }
        console.warn(`[DiscordStorage] Chunk ${chunkIndex} upload attempt ${attempt + 1} failed, retrying in ${delays[attempt]}ms...`);
        await new Promise(resolve => setTimeout(resolve, delays[attempt]));
      }
    }
    throw new Error('Max retries exceeded');
  }

  public async uploadChunk(
    fileId: string,
    chunkIndex: number,
    buffer: Buffer,
    originalFileName: string
  ): Promise<UploadResult> {
    if (!this.isReady()) {
      throw new Error('Discord Storage Service unavailable');
    }

    return this.uploadQueue.enqueue(() =>
      this._uploadChunkWithRetry(fileId, chunkIndex, buffer, originalFileName)
    );
  }

  public async downloadChunk(messageId: string): Promise<Buffer> {
    if (!this.isReady() || !this.storageChannel) {
      throw new Error('Discord Storage Service unavailable');
    }

    const message = await this.storageChannel.messages.fetch(messageId);
    if (!message) throw new Error(`Message ${messageId} not found`);

    const attachment = message.attachments.first();
    if (!attachment) throw new Error('No attachment found in message');

    const response = await axios.get(attachment.url, { responseType: 'arraybuffer' });
    return Buffer.from(response.data);
  }

  public async deleteChunk(messageId: string): Promise<void> {
    if (!this.isReady() || !this.storageChannel) {
      throw new Error('Discord Storage Service unavailable');
    }

    try {
      await this.storageChannel.messages.delete(messageId);
    } catch (error: any) {
      if (error.code === 10008) return;
      console.warn(`Failed to delete chunk message ${messageId}:`, error.message);
    }
  }

  public async destroy(): Promise<void> {
    console.log('[DiscordStorage] Destroying Discord client...');
    this._isReady = false;
    this.storageChannel = null;
    
    if (this.client) {
      try {
        await this.client.destroy();
        console.log('[DiscordStorage] Discord client destroyed');
      } catch (err) {
        console.error('[DiscordStorage] Error destroying Discord client:', err);
      }
    }
  }
}

export const discordStorage = new DiscordStorageService();
