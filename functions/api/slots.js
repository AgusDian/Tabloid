import { getDb, jsonResponse } from '../_db.js';

export async function onRequestPatch({ request, env }) {
  try {
    const sql = getDb(env);
    const body = await request.json();

    const editionId = Number(body.edition_id);
    const pageNumber = Number(body.page_number);
    const colorMode = body.color_mode === 'color' ? 'color' : 'bw';
    const newCapacity = Number(body.news_capacity) === 1 ? 1 : 2;
    const sectionLabel = (body.section_label || '').trim();
    const keepSubmissionId = body.keep_submission_id ? Number(body.keep_submission_id) : null;
    const otherAction = body.other_action === 'delete' ? 'delete' : 'hide';

    if (!editionId || !pageNumber || pageNumber < 1 || pageNumber > 32) {
      return jsonResponse({ error: 'edition_id dan page_number (1-32) wajib valid.' }, 400);
    }

    const existingSlots = await sql`
      SELECT * FROM page_slots
      WHERE edition_id = ${editionId} AND page_number = ${pageNumber}
    `;
    const oldCapacity = existingSlots[0]?.news_capacity || 2;

    const assignedSubs = await sql`
      SELECT * FROM submissions
      WHERE edition_id = ${editionId}
        AND target_page = ${pageNumber}
        AND status <> 'hidden'
      ORDER BY page_slot_order ASC NULLS LAST, id ASC
    `;

    if (oldCapacity === 2 && newCapacity === 1 && assignedSubs.length > 1) {
      if (!keepSubmissionId) {
        return jsonResponse({
          requires_resolution: true,
          message: `Halaman ${pageNumber} diturunkan dari 2 berita menjadi 1 berita. Pilih berita yang dipertahankan dan tindakan untuk berita lainnya (sembunyikan/simpan atau hapus).`,
          submissions: assignedSubs
        }, 409);
      }

      const others = assignedSubs.filter((s) => s.id !== keepSubmissionId);
      for (const item of others) {
        if (otherAction === 'delete') {
          await sql`DELETE FROM submissions WHERE id = ${item.id}`;
        } else {
          await sql`
            UPDATE submissions
            SET status = 'hidden', target_page = NULL, page_slot_order = NULL,
                fit_suggestion = COALESCE(fit_suggestion, '') || ' [Disembunyikan otomatis karena kapasitas halaman diturunkan menjadi 1 berita]'
            WHERE id = ${item.id}
          `;
        }
      }

      await sql`
        UPDATE submissions
        SET page_slot_order = 1
        WHERE id = ${keepSubmissionId}
      `;
    }

    const updatedSlot = await sql`
      UPDATE page_slots
      SET color_mode = ${colorMode},
          news_capacity = ${newCapacity},
          section_label = ${sectionLabel}
      WHERE edition_id = ${editionId} AND page_number = ${pageNumber}
      RETURNING *
    `;

    const maxPhotos = newCapacity === 1 ? 5 : 3;
    const remainingSubs = await sql`
      SELECT s.*, COUNT(sp.id)::int AS photo_count
      FROM submissions s
      LEFT JOIN submission_photos sp ON sp.submission_id = s.id
      WHERE s.edition_id = ${editionId}
        AND s.target_page = ${pageNumber}
        AND s.status <> 'hidden'
      GROUP BY s.id
    `;

    const photoWarnings = remainingSubs
      .filter((s) => s.photo_count > maxPhotos)
      .map((s) => ({
        submission_id: s.id,
        headline: s.headline,
        photo_count: s.photo_count,
        max_photos: maxPhotos,
        suggestion: `Berita "${s.headline}" memiliki ${s.photo_count} foto, melebihi batas maksimal ${maxPhotos} foto untuk halaman berkapasitas ${newCapacity} berita (${colorMode.toUpperCase()}). Kurangi foto yang berlebih.`
      }));

    return jsonResponse({
      slot: updatedSlot[0],
      photo_warnings: photoWarnings
    });
  } catch (err) {
    return jsonResponse({ error: err.message || 'Gagal memperbarui pengaturan halaman.' }, 500);
  }
}
