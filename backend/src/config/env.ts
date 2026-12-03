import dotenv from 'dotenv';

dotenv.config();

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '4000', 10),
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || 'dev-insecure-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  mediaBaseUrl: process.env.MEDIA_BASE_URL || '/media',
  aiExplanationEnabled: process.env.AI_EXPLANATION_ENABLED === 'true',
  aiProvider: process.env.AI_PROVIDER || 'none',
  aiApiKey: process.env.AI_API_KEY || '',
};
