// server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

function loadData() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    return { students: [], days: [], slots: [], bookings: {} };
  }
}

function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function sendJSON(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body)
  });
  res.end(body);
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 1e6) {
        req.connection.destroy();
        reject(new Error('Body too large'));
      }
    });
    req.on('end', () => {
      if (!data) {
        resolve({});
      } else {
        try {
          const json = JSON.parse(data);
          resolve(json);
        } catch (err) {
          reject(err);
        }
      }
    });
  });
}

function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.html': return 'text/html; charset=UTF-8';
    case '.css': return 'text/css; charset=UTF-8';
    case '.js': return 'application/javascript; charset=UTF-8';
    case '.json': return 'application/json; charset=UTF-8';
    default: return 'application/octet-stream';
  }
}

const server = http.createServer(async (req, res) => {
  const parsed = url.parse(req.url, true);
  const method = req.method || 'GET';
  const pathname = parsed.pathname || '/';

  // API config
  if (method === 'GET' && pathname === '/api/config') {
    const data = loadData();
    return sendJSON(res, 200, {
      students: data.students || [],
      days: data.days || [],
      slots: data.slots || []
    });
  }

  // API bookings
  if (method === 'GET' && pathname === '/api/bookings') {
    const data = loadData();
    return sendJSON(res, 200, data.bookings || {});
  }

  // API prenotazione singolo slot
  if (method === 'POST' && pathname === '/api/book') {
    try {
      const body = await parseBody(req);
      const day = body.day;
      const slot = body.slot;
      const student = body.student;

      if (!day || !slot) {
        return sendJSON(res, 400, { error: 'day and slot are required' });
      }

      const data = loadData();

      if (!data.days.includes(day) || !data.slots.includes(slot)) {
        return sendJSON(res, 400, { error: 'invalid day or slot' });
      }

      if (student && !data.students.includes(student)) {
        return sendJSON(res, 400, { error: 'invalid student' });
      }

      const key = `${day}|${slot}`;

      if (!student) {
        delete data.bookings[key];
      } else {
        data.bookings[key] = student;
      }

      saveData(data);
      return sendJSON(res, 200, { ok: true });
    } catch (err) {
      return sendJSON(res, 400, { error: 'invalid json body' });
    }
  }

  // API admin per modificare config
  if (method === 'POST' && pathname === '/api/admin/config') {
    try {
      const body = await parseBody(req);
      const data = loadData();

      if (Array.isArray(body.students)) {
        data.students = body.students;
      }
      if (Array.isArray(body.days)) {
        data.days = body.days;
      }
      if (Array.isArray(body.slots)) {
        data.slots = body.slots;
      }

      const allowedDays = new Set(data.days);
      const allowedSlots = new Set(data.slots);
      const allowedStudents = new Set(data.students);

      const bookings = data.bookings || {};
      for (const [key, value] of Object.entries(bookings)) {
        const parts = key.split('|');
        const d = parts[0];
        const s = parts[1];
        if (!allowedDays.has(d) || !allowedSlots.has(s) || (value && !allowedStudents.has(value))) {
          delete bookings[key];
        }
      }

      data.bookings = bookings;
      saveData(data);
      return sendJSON(res, 200, { ok: true });
    } catch (err) {
      return sendJSON(res, 400, { error: 'invalid json body' });
    }
  }

  // statici
  let filePath = pathname;
  if (filePath === '/') {
    filePath = '/prenota.html';
  }
  filePath = path.join(PUBLIC_DIR, path
    .normalize(filePath)
    .replace(/^\\+|^\\/+/, ''));

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    return res.end('Forbidden');
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=UTF-8' });
        res.end('Not found');
      } else {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=UTF-8' });
        res.end('Server error');
      }
      return;
    }

    const contentType = getContentType(filePath);
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  });
});

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
