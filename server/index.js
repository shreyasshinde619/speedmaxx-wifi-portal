import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import apiRouter from './routes/api.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.resolve(__dirname, '../dist');
const PORT = Number(process.env.PORT) || 3001;

const app = express();

app.use((req, res, next) => {
  res.setHeader('X-Powered-By', 'Speedmaxx Digital Networks');
  next();
});

app.use('/api', express.json({ limit: '2mb' }));
app.use('/api', apiRouter);

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) {
      return next();
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Speedmaxx Portal Backend running on http://localhost:${PORT}`);
});
