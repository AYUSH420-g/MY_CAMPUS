import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import authRoutes from './routes/authRoutes.js';
import marketplaceRoutes from './routes/marketplaceRoutes.js';
import lostFoundRoutes from './routes/lostFoundRoutes.js';
import statsRoutes from './routes/statsRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { securityHeaders } from './middleware/securityHeaders.js';
import { getDbStatus } from './config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistPath = path.resolve(__dirname, '../../client/dist');

const app = express();

// Build CORS origin allowlist from env + local dev defaults
const defaultDevOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://localhost:5001',
];

const configuredOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

if (process.env.CLIENT_URL) {
  configuredOrigins.push(process.env.CLIENT_URL.trim());
}
if (process.env.VERCEL_URL) {
  configuredOrigins.push(`https://${process.env.VERCEL_URL.trim()}`);
}

const allowedOrigins = new Set([...defaultDevOrigins, ...configuredOrigins]);

app.use(securityHeaders);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow same-origin/non-browser tools (curl, server-to-server, Postman)
      if (!origin) return callback(null, true);
      if (allowedOrigins.has(origin)) return callback(null, true);
      // Allow Vercel/Render preview deployments when CORS_ORIGINS is not locked down
      if (
        configuredOrigins.length === 0 &&
        (origin.endsWith('.vercel.app') || origin.endsWith('.onrender.com'))
      ) {
        return callback(null, true);
      }
      return callback(new Error(`CORS blocked for origin: ${origin}`));
    },
    credentials: false,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Origin', 'Accept'],
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Health check with live DB mode
app.get(['/api/health', '/health'], (req, res) => {
  const database = getDbStatus();
  res.status(database.connected ? 200 : 503).json({
    status: database.connected ? 'ok' : 'degraded',
    app: 'CampusCircle API',
    database,
    timestamp: new Date().toISOString(),
  });
});

// Mount Routes (supporting both /api/* and root /* for Vercel Serverless)
app.use(['/api/auth', '/auth'], authRoutes);
app.use(['/api/marketplace', '/marketplace'], marketplaceRoutes);
app.use(['/api/lost-found', '/lost-found'], lostFoundRoutes);
app.use(['/api/stats', '/stats'], statsRoutes);

// Serve frontend static assets if client/dist exists (Fullstack production deployments)
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));

  app.get('*', (req, res, next) => {
    if (req.originalUrl.startsWith('/api')) {
      return next();
    }
    res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

// 404 handler for unknown API routes
app.use('/api/*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API route not found: ${req.originalUrl}`,
  });
});

// Centralized Error Handler
app.use(errorHandler);

export default app;
