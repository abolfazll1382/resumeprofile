import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const port = Number(process.env.PORT) || 3000;
const host = '0.0.0.0';

const siteDir = path.join(__dirname, 'front-profile');

app.use(express.static(siteDir));
app.use('/resume-profile', express.static(path.join(__dirname, 'resume-profile')));

app.get('/resume.html', (_req, res) => {
  res.sendFile(path.join(__dirname, 'resume.html'));
});

app.get('/', (_req, res) => {
  res.sendFile(path.join(siteDir, 'index.html'));
});

app.listen(port, host, () => {
  console.log(`Server running at http://${host}:${port}`);
});
