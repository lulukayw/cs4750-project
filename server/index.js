import express from 'express';
import 'express-async-errors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pool from './db.js';
import authRouter from './auth.js';
import requireAuth from './requireAuth.js';
import groupsRouter from './groups.js'
import usersRouter from './users.js';
import invitesRouter from './invites.js';
import labelsRouter from './labels.js';
import tasksRouter from './tasks.js';

const app = express();
app.use(express.json());

app.use('/api/auth', authRouter);

// DB connectivity check: returns the database name and its tables
app.get('/api/health', async (req, res) => {
  try {
    const [[info]] = await pool.query('SELECT DATABASE() AS db, NOW() AS serverTime');
    const [tables] = await pool.query(
      'SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE() ORDER BY table_name'
    );
    res.json({ ok: true, ...info, tables: tables.map((t) => t.name) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, error: err.code || err.message });
  }
});

app.use('/api', requireAuth);
app.use('/api/groups', groupsRouter);
app.use('/api/users', usersRouter);
app.use('/api/invites', invitesRouter);
app.use('/api/labels', labelsRouter);
app.use('/api/tasks', tasksRouter);

// Unknown API routes get a JSON 404 instead of the React page
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Serve the built React app
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(dist));
app.use((req, res) => res.sendFile(path.join(dist, 'index.html')));

const port = process.env.PORT || 8080;
app.listen(port, () => console.log(`Listening on ${port}`));

// Anything a route throws lands here instead of crashing the server
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status ?? 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Internal server error' : 'Invalid request' });
});