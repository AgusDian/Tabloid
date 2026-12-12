import { getDb, jsonResponse } from '../_db.js';

export async function onRequestPost({ request, env }) {
  try {
    const sql = getDb(env);
    const body = await request.json();
    const title = (body.title || 'Tabloid Pendidikan Indonesia').trim();
    const volumeIssue = (body.volume_issue || '').trim();
    const issn = (body.issn || '2087-1651').trim();

    const created = await sql`
      INSERT INTO editions (title, volume_issue, issn, total_pages)
      VALUES (${title}, ${volumeIssue}, ${issn}, 32)
      RETURNING *
    `;

    return jsonResponse({ edition: created[0] }, 201);
  } catch (err) {
    return jsonResponse({ error: err.message || 'Gagal membuat edisi baru.' }, 500);
  }
}
