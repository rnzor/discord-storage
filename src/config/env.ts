import dotenv from 'dotenv';
import Joi from 'joi';

dotenv.config();

const envSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().default(3000),
  FRONTEND_URL: Joi.string().uri().default('http://localhost:5173'),
  DATABASE_URL: Joi.string().required().description('PostgreSQL Connection String'),
  DISCORD_TOKEN: Joi.string().optional().allow('').description('Discord Bot Token'),
  DISCORD_STORAGE_CHANNEL_ID: Joi.string().optional().allow('').description('Channel ID for file chunks'),
}).unknown();

const { error, value } = envSchema.validate(process.env);

if (error) {
  throw new Error(`Config validation error: ${error.message}`);
}

export const config = {
  env: value.NODE_ENV,
  port: value.PORT,
  frontendUrl: value.FRONTEND_URL,
  databaseUrl: value.DATABASE_URL,
  discord: {
    token: value.DISCORD_TOKEN,
    storageChannelId: value.DISCORD_STORAGE_CHANNEL_ID,
  },
};