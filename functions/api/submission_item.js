import { getDb, jsonResponse, computeAutoFit } from '../_db.js';

export async function onRequestPatch({ request, env, params }) {
  try {
    const sql = getDb(env);
    const id = Number(params.id);
    const body = await request.json();

    const rows = await sql`SELECT * FROM submissions WHERE id = ${id}`;
    if (rows.length === 0) return jsonResponse({ error: 'Berita tidak ditemukan.' }, 404);
    const sub = rows[0];

    const targetPage = body.target_page ? Number(body.target_page) : null;
    const slotOrder = targetPage ? Number(body.page_slot_order) || 1 : null;
    let newsCapacity = 1;

    if (targetPage) {
      const slotRows = await sql`
        SELECT news_capacity FROM page_slots
        WHERE edition_id = ${sub.edition_id} AND page_number = ${targetPage}`;
      if (slotRows.length === 0) return jsonResponse({ error: 'Halaman tujuan tidak ditemukan.' }, 404);
      newsCapacity = slotRows[0].news_capacity;

      if (slotOrder > newsCapacity) {
        return jsonResponse({ error: `Halaman ${targetPage} hanya menampung ${newsCapacity} berita.` }, 400);
      }
      const taken = await sql`
        SELECT id FROM submissions
        WHERE edition_id = ${sub.edition_id} AND target_page = ${targetPage}
          AND page_slot_order = ${slotOrder} AND status <> 'hidden' AND id <> ${id}`;
      if (taken.length > 0) {
        return jsonResponse({ error: `Slot ${slotOrder} di halaman ${targetPage} sudah terisi.` }, 400);
      }
    }

    const pc = await sql`SELECT COUNT(*)::int AS n FROM submission_photos WHERE submission_id = ${id}`;
    const photoCount = pc[0].n;
    const maxPhotos = newsCapacity === 2 ? 3 : 5;
    if (targetPage && photoCount > maxPhotos) {
      return jsonResponse({ error: `Berita punya ${photoCount} foto, melebihi batas ${maxPhotos} foto halaman tujuan.` }, 400);
    }

    const fit = computeAutoFit(sub.body_text, newsCapacity, photoCount, sub.font_size_pt);
    const status = targetPage ? 'draft' : 'hidden';

    const updated = await sql`
      UPDATE submissions
      SET target_page = ${targetPage}, page_slot_order = ${slotOrder}, status = ${status},
          font_size_pt = ${fit.font_size_pt}, photo_scale = ${fit.photo_scale},
          fit_status = ${fit.fit_status}, fit_suggestion = ${fit.fit_suggestion}
      WHERE id = ${id}
      RETURNING *`;
    return jsonResponse({ submission: updated[0] });
  } catch (err) {
    return jsonResponse({ error: err.message || 'Gagal memindahkan berita.' }, 500);
  }
}

export async function onRequestDelete({ env, params }) {
  try {
    const sql = getDb(env);
    const id = Number(params.id);
    await sql`DELETE FROM submission_photos WHERE submission_id = ${id}`;
    await sql`DELETE FROM submissions WHERE id = ${id}`;
    return jsonResponse({ deleted: true, id });
  } catch (err) {
    return jsonResponse({ error: err.message || 'Gagal menghapus berita.' }, 500);
  }
      }
