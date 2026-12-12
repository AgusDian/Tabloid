import { getDb, jsonResponse, computeAutoFit } from '../_db.js';

export async function onRequestPost({ request, env }) {
  try {
    const sql = getDb(env);
    const body = await request.json();

    const submissionId = Number(body.submission_id);
    const photoUrl = (body.photo_url || '').trim();
    const photoCaption = (body.photo_caption || '').trim();
    const photoCredit = (body.photo_credit || '').trim();

    if (!submissionId || !photoUrl) {
      return jsonResponse({ error: 'submission_id dan photo_url wajib diisi.' }, 400);
    }

    const subRows = await sql`SELECT * FROM submissions WHERE id = ${submissionId}`;
    if (subRows.length === 0) {
      return jsonResponse({ error: 'Berita tidak ditemukan.' }, 404);
    }
    const sub = subRows[0];

    const existingPhotos = await sql`
      SELECT * FROM submission_photos WHERE submission_id = ${submissionId} ORDER BY sort_order ASC, id ASC
    `;

    let newsCapacity = 1;
    if (sub.target_page) {
      const slotRows = await sql`
        SELECT news_capacity FROM page_slots
        WHERE edition_id = ${sub.edition_id} AND page_number = ${sub.target_page}
      `;
      if (slotRows.length > 0) newsCapacity = slotRows[0].news_capacity;
    }

    const maxPhotos = newsCapacity === 2 ? 3 : 5;
    if (existingPhotos.length >= maxPhotos) {
      return jsonResponse({
        error: `Batas maksimal foto untuk berita ini adalah ${maxPhotos} foto (kapasitas halaman: ${newsCapacity} berita).`
      }, 400);
    }

    const nextOrder = existingPhotos.length + 1;
    const insertedPhoto = await sql`
      INSERT INTO submission_photos (submission_id, photo_url, photo_caption, photo_credit, sort_order)
      VALUES (${submissionId}, ${photoUrl}, ${photoCaption}, ${photoCredit}, ${nextOrder})
      RETURNING *
    `;

    const allPhotos = [...existingPhotos, insertedPhoto[0]];
    const fit = computeAutoFit(sub.body_text, newsCapacity, allPhotos.length, sub.font_size_pt);

    await sql`
      UPDATE submissions
      SET font_size_pt = ${fit.font_size_pt},
          photo_scale = ${fit.photo_scale},
          fit_status = ${fit.fit_status},
          fit_suggestion = ${fit.fit_suggestion}
      WHERE id = ${submissionId}
    `;

    return jsonResponse({ photo: insertedPhoto[0], photos: allPhotos }, 201);
  } catch (err) {
    return jsonResponse({ error: err.message || 'Gagal menambah foto.' }, 500);
  }
}

export async function onRequestDelete({ request, env }) {
  try {
    const sql = getDb(env);
    const url = new URL(request.url);
    const photoId = Number(url.searchParams.get('id'));

    if (!photoId) {
      return jsonResponse({ error: 'Parameter id foto wajib diisi.' }, 400);
    }

    const rows = await sql`SELECT * FROM submission_photos WHERE id = ${photoId}`;
    if (rows.length === 0) {
      return jsonResponse({ error: 'Foto tidak ditemukan.' }, 404);
    }
    const submissionId = rows[0].submission_id;

    await sql`DELETE FROM submission_photos WHERE id = ${photoId}`;

    const remaining = await sql`
      SELECT * FROM submission_photos WHERE submission_id = ${submissionId} ORDER BY sort_order ASC, id ASC
    `;

    for (let i = 0; i < remaining.length; i++) {
      await sql`
        UPDATE submission_photos SET sort_order = ${i + 1} WHERE id = ${remaining[i].id}
      `;
      remaining[i].sort_order = i + 1;
    }

    const subRows = await sql`SELECT * FROM submissions WHERE id = ${submissionId}`;
    if (subRows.length > 0) {
      const sub = subRows[0];
      let newsCapacity = 1;
      if (sub.target_page) {
        const slotRows = await sql`
          SELECT news_capacity FROM page_slots
          WHERE edition_id = ${sub.edition_id} AND page_number = ${sub.target_page}
        `;
        if (slotRows.length > 0) newsCapacity = slotRows[0].news_capacity;
      }
      const fit = computeAutoFit(sub.body_text, newsCapacity, remaining.length, sub.font_size_pt);
      await sql`
        UPDATE submissions
        SET font_size_pt = ${fit.font_size_pt},
            photo_scale = ${fit.photo_scale},
            fit_status = ${fit.fit_status},
            fit_suggestion = ${fit.fit_suggestion}
        WHERE id = ${submissionId}
      `;
    }

    return jsonResponse({ deleted: true, id: photoId, photos: remaining });
  } catch (err) {
    return jsonResponse({ error: err.message || 'Gagal menghapus foto.' }, 500);
  }
}
