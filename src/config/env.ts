import dotenv from 'dotenv';
import Joi from 'joi';
import path from 'path';

dotenv.config();

const envSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().default(3000),
  FRONTEND_URL: Joi.alternatives().try(Joi.string().uri(), Joi.array().items(Joi.string().uri())).default('http://localhost:5173'),
  CORS_ORIGINS: Joi.string().optional().allow('').description('Comma-separated CORS origins'),
  MAX_UPLOAD_SIZE_BYTES: Joi.number().integer().min(1).max(2147483648).default(2147483648).description('Max upload size in bytes (default: 2GB = 2147483648)'),
  MAX_UPLOAD_SIZE: Joi.number().integer().min(1).max(2147483648).default(2147483648).description('Max upload size in bytes (deprecated, use MAX_UPLOAD_SIZE_BYTES)'),
  DATABASE_URL: Joi.string().required().description('PostgreSQL Connection String'),
  DISCORD_TOKEN: Joi.string().optional().allow('').description('Discord Bot Token'),
  DISCORD_STORAGE_CHANNEL_ID: Joi.string().optional().allow('').description('Channel ID for file chunks'),
  TEMP_UPLOAD_DIR: Joi.string().default('./tmp/uploads').description('Temporary directory for file uploads'),
}).unknown();

const { error, value } = envSchema.validate(process.env);

if (error) {
  throw new Error(`Config validation error: ${error.message}`);
}

// Parse MAX_UPLOAD_SIZE_BYTES (use new env var, fall back to MAX_UPLOAD_SIZE)
const maxUploadSizeBytes = value.MAX_UPLOAD_SIZE_BYTES || value.MAX_UPLOAD_SIZE || 2147483648;

// Parse CORS_ORIGINS if provided, otherwise use empty array
const corsOriginsList: string[] = value.CORS_ORIGINS
  ? value.CORS_ORIGINS.split(',').map((o: string) => o.trim()).filter((o: string) => o.length > 0)
  : [];

interface Config {
  env: string;
  port: number;
  frontendUrl: string | string[];
  corsOrigins: string[];
  maxUploadSizeBytes: number;
  databaseUrl: string;
  tempUploadDir: string;
  discord: {
    token: string;
    storageChannelId: string;
  };
}

export const config: Config = {
  env: value.NODE_ENV,
  port: value.PORT,
  frontendUrl: value.FRONTEND_URL,
  corsOrigins: corsOriginsList,
  maxUploadSizeBytes: maxUploadSizeBytes,
  databaseUrl: value.DATABASE_URL,
  tempUploadDir: path.resolve(value.TEMP_UPLOAD_DIR),
  discord: {
    token: value.DISCORD_TOKEN,
    storageChannelId: value.DISCORD_STORAGE_CHANNEL_ID,
  },
};
