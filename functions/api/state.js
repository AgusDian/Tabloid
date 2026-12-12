import { getDb, jsonResponse } from '../_db.js';

export async function onRequestGet({ env }) {
  try {
    const sql = getDb(env);

    let editions = await sql`
      SELECT * FROM editions ORDER BY id DESC
    `;

    if (editions.length === 0) {
      editions = await sql`
        INSERT INTO editions (title, volume_issue, issn, total_pages)
        VALUES ('Tabloid Pendidikan Indonesia', 'Vol. XVII No. 1, Desember 2026', '2087-1651', 32)
        RETURNING *
      `;
    }

    const currentEdition = editions[0];
    const slots = await sql`
      SELECT * FROM page_slots
      WHERE edition_id = ${currentEdition.id}
      ORDER BY page_number ASC
    `;

    const submissions = await sql`
      SELECT * FROM submissions
      WHERE edition_id = ${currentEdition.id}
      ORDER BY target_page ASC NULLS LAST, page_slot_order ASC NULLS LAST, id DESC
    `;

    const photos = await sql`
      SELECT sp.*
      FROM submission_photos sp
      JOIN submissions s ON s.id = sp.submission_id
      WHERE s.edition_id = ${currentEdition.id}
      ORDER BY sp.submission_id ASC, sp.sort_order ASC, sp.id ASC
    `;

    const photosBySubmission = {};
    for (const p of photos) {
      if (!photosBySubmission[p.submission_id]) {
        photosBySubmission[p.submission_id] = [];
      }
      photosBySubmission[p.submission_id].push(p);
    }

    const enrichedSubmissions = submissions.map((s) => ({
      ...s,
      photos: photosBySubmission[s.id] || []
    }));

    return jsonResponse({
      edition: currentEdition,
      editions,
      slots,
      submissions: enrichedSubmissions
    });
  } catch (err) {
    return jsonResponse({ error: err.message || 'Gagal memuat data dari Neon.' }, 500);
  }
}
