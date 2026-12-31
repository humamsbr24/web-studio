import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const distDir = path.join(__dirname, 'dist');
const serveDir = fs.existsSync(path.join(distDir, 'index.html')) ? distDir : __dirname;

app.use((req, res, next) => {
  if (req.path === '/server.js' || req.path === '/package.json' || req.path === '/package-lock.json') {
    return res.status(404).end();
  }
  next();
});

app.use(express.static(serveDir, { dotfiles: 'ignore' }));

app.use((_req, res) => {
  res.sendFile(path.join(serveDir, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Web Studio running on http://0.0.0.0:${PORT} (serving ${serveDir})`);
});
