/* ============================================================
   Cloudflare Pages Function: /api/leaderboard
   Supports 1,00,000+ (1 lakh+) players with Cloudflare D1 (SQLite)!

   Ranking rule:
     1. Highest score (DESC)
     2. LOWEST tries  (ASC)
     3. Closest distance (ASC)

   Quick Cloudflare Setup:
   1. Create D1 database "skydiving-db" in Workers & Pages -> D1
   2. Run db/schema.sql in the D1 console (or via wrangler)
   3. Pages project -> Settings -> Bindings -> Add D1 binding:
        Variable name: DB
        D1 database:   skydiving-db
   4. (Optional) Add secret env var IP_SALT for hashed IP rate limiting.
   5. Redeploy — the game auto-switches to GLOBAL · TOP 100!
   ============================================================ */

const MAX_LIMIT = 100;
const RATE_LIMIT_MS = 4000;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept',
    },
  });
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Accept',
    },
  });
}

async function hashIp(ip, salt) {
  const input = new TextEncoder().encode(`${salt}:${ip}`);
  const buf = await crypto.subtle.digest('SHA-256', input);
  return Array.from(new Uint8Array(buf))
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function sanitizeName(raw) {
  return String(raw || '')
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase()
    .slice(0, 16);
}

function mapRow(row) {
  return {
    id: row.id,
    name: row.name,
    score: row.score,
    tries: row.tries,
    totalTries: row.total_tries,
    distance: row.distance,
    sinkSpeed: row.sink_speed,
    country: row.country || '',
    updatedAt: row.updated_at,
  };
}

async function getBoardPayload(db, playerId, limit = MAX_LIMIT) {
  const safeLimit = Math.min(MAX_LIMIT, Math.max(1, limit));

  const [topRes, statsRow, myRow] = await Promise.all([
    db.prepare(
      `SELECT id, name, score, tries, total_tries, distance, sink_speed, country, updated_at
       FROM scores
       ORDER BY score DESC, tries ASC, distance ASC
       LIMIT ?`
    ).bind(safeLimit).all(),

    db.prepare(`SELECT pilots, attempts, perfects FROM stats WHERE id = 1`).first(),

    playerId
      ? db.prepare(
          `SELECT id, name, score, tries, total_tries, distance, sink_speed, country, updated_at
           FROM scores WHERE id = ?`
        ).bind(playerId).first()
      : Promise.resolve(null),
  ]);

  let myRank = null;
  let myEntry = null;
  if (myRow) {
    myEntry = mapRow(myRow);
    // Exact rank out of 1,00,000+ players via composite index idx_scores_rank
    const rankRow = await db.prepare(
      `SELECT COUNT(*) + 1 AS rank FROM scores
       WHERE score > ?
          OR (score = ? AND tries < ?)
          OR (score = ? AND tries = ? AND distance < ?)`
    ).bind(myRow.score, myRow.score, myRow.tries, myRow.score, myRow.tries, myRow.distance).first();
    myRank = rankRow ? Number(rankRow.rank) : null;
  }

  return {
    entries: (topRes.results || []).map(mapRow),
    stats: statsRow
      ? {
          pilots: Number(statsRow.pilots) || 0,
          attempts: Number(statsRow.attempts) || 0,
          perfects: Number(statsRow.perfects) || 0,
        }
      : { pilots: 0, attempts: 0, perfects: 0 },
    myRank,
    myEntry,
  };
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) {
    return json({ error: 'D1 binding DB not configured. See db/schema.sql.' }, 503);
  }
  const url = new URL(request.url);
  const limit = parseInt(url.searchParams.get('limit') || '100', 10) || 100;
  const playerId = (url.searchParams.get('playerId') || '').trim().slice(0, 64);
  const payload = await getBoardPayload(env.DB, playerId, limit);
  return json(payload);
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) {
    return json({ error: 'D1 binding DB not configured. See db/schema.sql.' }, 503);
  }

  const now = Date.now();
  const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
  const ipHash = await hashIp(clientIp, env.IP_SALT || 'skydiving-default-salt');

  // Privacy-safe rate limit using hashed IP only (zero raw IPs stored)
  const rlRow = await env.DB.prepare(`SELECT last_ts FROM rate_limits WHERE ip_hash = ?`).bind(ipHash).first();
  if (rlRow && now - Number(rlRow.last_ts) < RATE_LIMIT_MS) {
    return json({ error: 'Please wait a moment before submitting again.' }, 429);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }

  const id = String(body.id || '').trim().slice(0, 64);
  const name = sanitizeName(body.name);
  const score = Math.round(Number(body.score));
  const tries = Math.max(1, Math.round(Number(body.tries) || 1));
  const distance = Number(body.distance);
  const sinkSpeed = Number(body.sinkSpeed);

  if (!id || id.length < 6 || !name) {
    return json({ error: 'Valid player id and name required' }, 400);
  }
  if (!Number.isFinite(score) || score < 0 || score > 1000) {
    return json({ error: 'Invalid score' }, 400);
  }
  if (!Number.isFinite(tries) || tries < 1 || tries > 1000000) {
    return json({ error: 'Invalid tries count' }, 400);
  }
  if (!Number.isFinite(distance) || distance < 0 || distance > 1000) {
    return json({ error: 'Invalid distance' }, 400);
  }
  if (!Number.isFinite(sinkSpeed) || sinkSpeed < 0 || sinkSpeed > 60) {
    return json({ error: 'Invalid landing speed' }, 400);
  }

  const bodyCountry = typeof body.country === 'string' && body.country.trim().length === 2
    ? body.country.trim().toUpperCase()
    : '';
  const country = (request.cf && typeof request.cf.country === 'string' && request.cf.country.length === 2)
    ? request.cf.country.toUpperCase()
    : bodyCountry;

  const prev = await env.DB.prepare(
    `SELECT score, tries, total_tries, distance FROM scores WHERE id = ?`
  ).bind(id).first();

  const stmts = [
    env.DB.prepare(
      `INSERT INTO rate_limits (ip_hash, last_ts) VALUES (?, ?)
       ON CONFLICT(ip_hash) DO UPDATE SET last_ts = excluded.last_ts`
    ).bind(ipHash, now),
  ];

  const cleanDist = Number(distance.toFixed(1));
  const cleanSink = Number(sinkSpeed.toFixed(1));

  if (!prev) {
    // New player!
    stmts.push(
      env.DB.prepare(
        `INSERT INTO scores (id, name, score, tries, total_tries, distance, sink_speed, country, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(id, name, score, tries, tries, cleanDist, cleanSink, country, now),
      env.DB.prepare(
        `UPDATE stats SET pilots = pilots + 1, attempts = attempts + 1, perfects = perfects + ? WHERE id = 1`
      ).bind(score >= 1000 ? 1 : 0)
    );
  } else {
    // Existing player: highest score -> LOWEST tries -> closest distance
    const isBetter =
      score > prev.score ||
      (score === prev.score && tries < prev.tries) ||
      (score === prev.score && tries === prev.tries && cleanDist < prev.distance);

    const becamePerfect = prev.score < 1000 && score >= 1000 ? 1 : 0;

    if (isBetter) {
      stmts.push(
        env.DB.prepare(
          `UPDATE scores
           SET name = ?, score = ?, tries = ?, total_tries = MAX(total_tries, ?), distance = ?, sink_speed = ?, country = ?, updated_at = ?
           WHERE id = ?`
        ).bind(name, score, tries, tries, cleanDist, cleanSink, country, now, id)
      );
    } else {
      stmts.push(
        env.DB.prepare(
          `UPDATE scores SET name = ?, total_tries = MAX(total_tries, ?), updated_at = ? WHERE id = ?`
        ).bind(name, tries, now, id)
      );
    }

    stmts.push(
      env.DB.prepare(
        `UPDATE stats SET attempts = attempts + 1, perfects = perfects + ? WHERE id = 1`
      ).bind(becamePerfect)
    );
  }

  await env.DB.batch(stmts);
  const payload = await getBoardPayload(env.DB, id, MAX_LIMIT);
  return json(payload);
}
