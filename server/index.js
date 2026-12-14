import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;
const DATA_FILE = path.resolve(__dirname, 'data.json');

function loadData() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    }
  } catch {
    // Fallback si el JSON está corrupto
  }
  return {
    totalKm: 0,
    highscores: [],
  };
}

function saveData(data) {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch {
    // noop
  }
}

let storeData = loadData();

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'ruta2-node-server',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/telemetry', (_req, res) => {
  res.json({ totalKm: storeData.totalKm });
});

app.post('/api/telemetry', (req, res) => {
  const deltaKm = Number(req.body?.deltaKm ?? 0);
  if (Number.isFinite(deltaKm) && deltaKm > 0 && deltaKm < 50) {
    storeData.totalKm = Number((storeData.totalKm + deltaKm).toFixed(2));
    saveData(storeData);
  }
  res.json({ totalKm: storeData.totalKm });
});

app.get('/api/highscores', (_req, res) => {
  res.json({ highscores: storeData.highscores });
});

app.post('/api/highscores', (req, res) => {
  const timeSec = Number(req.body?.timeSec);
  const driver = String(req.body?.driver || 'Conductor Ruta 2').slice(0, 28);
  if (Number.isFinite(timeSec) && timeSec > 5) {
    storeData.highscores.push({
      driver,
      timeSec: Number(timeSec.toFixed(1)),
      date: new Date().toISOString(),
    });
    storeData.highscores.sort((a, b) => a.timeSec - b.timeSec);
    storeData.highscores = storeData.highscores.slice(0, 8);
    saveData(storeData);
  }
  res.json({ highscores: storeData.highscores });
});

const distPath = path.resolve(__dirname, '../dist');
app.use(express.static(distPath));

app.listen(PORT, () => {
  console.log(`Servidor Node.js escuchando en http://localhost:${PORT}`);
});
