import { getDb, jsonResponse, computeAutoFit } from '../_db.js';

export async function onRequestPost({ request, env }) {
  try {
    const sql = getDb(env);
    const body = await request.json();

    const editionId = Number(body.edition_id);
    const reporterName = (body.reporter_name || '').trim();
    const regionOrRubric = (body.region_or_rubric || '').trim();
    const headline = (body.headline || '').trim();
    const bodyText = (body.body_text || '').trim();
    const targetPage = body.target_page ? Number(body.target_page) : null;
    const pageSlotOrder = body.page_slot_order ? Number(body.page_slot_order) : 1;
    const continuesToPage = body.continues_to_page ? Number(body.continues_to_page) : null;
    const continuedFromPage = body.continued_from_page ? Number(body.continued_from_page) : null;
    const layoutNotes = (body.layout_notes || '').trim();
    const photos = Array.isArray(body.photos) ? body.photos : [];

    if (!editionId || !reporterName || !headline || !bodyText) {
      return jsonResponse({ error: 'Edisi, nama wartawan, judul, dan isi berita wajib diisi.' }, 400);
    }

    let newsCapacity = 1;
    if (targetPage) {
      const slotRows = await sql`
        SELECT news_capacity FROM page_slots
        WHERE edition_id = ${editionId} AND page_number = ${targetPage}
      `;
      if (slotRows.length > 0) {
        newsCapacity = slotRows[0].news_capacity;
      }
    }

    const maxPhotos = newsCapacity === 2 ? 3 : 5;
    if (photos.length > maxPhotos) {
      return jsonResponse({
        error: `Jumlah foto (${photos.length}) melebihi batas maksimal ${maxPhotos} foto untuk halaman ini.`
      }, 400);
    }

    const fit = computeAutoFit(bodyText, newsCapacity, photos.length, 9.5);

    const inserted = await sql`
      INSERT INTO submissions (
        edition_id, reporter_name, region_or_rubric, headline, body_text,
        target_page, page_slot_order, continues_to_page, continued_from_page,
        status, layout_notes, font_size_pt, auto_fit_enabled, photo_scale,
        fit_status, fit_suggestion
      ) VALUES (
        ${editionId}, ${reporterName}, ${regionOrRubric}, ${headline}, ${bodyText},
        ${targetPage}, ${targetPage ? pageSlotOrder : null}, ${continuesToPage}, ${continuedFromPage},
        'draft', ${layoutNotes}, ${fit.font_size_pt}, true, ${fit.photo_scale},
        ${fit.fit_status}, ${fit.fit_suggestion}
      )
      RETURNING *
    `;

    const sub = inserted[0];
    const savedPhotos = [];

    for (let i = 0; i < photos.length; i++) {
      const p = photos[i];
      if (!p || !p.photo_url) continue;
      const pRows = await sql`
        INSERT INTO submission_photos (submission_id, photo_url, photo_caption, photo_credit, sort_order)
        VALUES (${sub.id}, ${p.photo_url.trim()}, ${(p.photo_caption || '').trim()}, ${(p.photo_credit || '').trim()}, ${i + 1})
        RETURNING *
      `;
      savedPhotos.push(pRows[0]);
    }

    return jsonResponse({
      submission: { ...sub, photos: savedPhotos }
    }, 201);
  } catch (err) {
    return jsonResponse({ error: err.message || 'Gagal menyimpan setoran berita.' }, 500);
  }
}
