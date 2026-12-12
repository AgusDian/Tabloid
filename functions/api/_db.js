import { neon } from '@neondatabase/serverless';

export function getDb(env) {
  if (!env || !env.DATABASE_URL) {
    throw new Error('DATABASE_URL belum diatur di Environment Variables.');
  }
  return neon(env.DATABASE_URL);
}

export function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}

export function computeAutoFit(bodyText, newsCapacity, photoCount, currentFontPt = 9.5) {
  const cleanLen = (bodyText || '').trim().length;
  const maxPhotos = newsCapacity === 2 ? 3 : 5;
  const targetChars = newsCapacity === 2 ? 1550 : 2800;

  let fontPt = Number(currentFontPt) || 9.5;
  if (fontPt < 8.5) fontPt = 8.5;
  if (fontPt > 11.0) fontPt = 11.0;

  let photoScale = 1.0;
  let fitStatus = 'pas';
  let fitSuggestion = 'Panjang naskah dan jumlah foto sudah sesuai dengan slot halaman.';

  if (cleanLen < targetChars * 0.78) {
    fitStatus = 'kekurangan_teks';
    const deficitRatio = Math.min(1, (targetChars * 0.78 - cleanLen) / (targetChars * 0.78));
    fontPt = Number(Math.min(11.0, Math.max(fontPt, 9.5 + deficitRatio * 1.5)).toFixed(1));
    photoScale = Number((1.0 + deficitRatio * 0.25).toFixed(2));
    fitSuggestion =
      fontPt >= 11.0
        ? 'Font sudah batas maksimal 11pt dan foto diperbesar proporsional. Jika masih ada ruang kosong, tambah foto (sesuai batas slot) atau box kutipan.'
        : `Kekurangan teks: font otomatis disesuaikan ke ${fontPt}pt dan skala foto dinaikkan ke ${photoScale}x agar tidak ada celah kosong.`;
  } else if (cleanLen > targetChars * 1.15) {
    fitStatus = 'kelebihan_teks';
    const excessRatio = Math.min(1, (cleanLen - targetChars * 1.15) / (targetChars * 0.6));
    fontPt = Number(Math.max(8.5, Math.min(fontPt, 9.5 - excessRatio * 1.0)).toFixed(1));
    photoScale = 1.0;

    if (fontPt <= 8.5 && photoCount > 0) {
      fitSuggestion = `Kelebihan teks & font sudah batas minimal 8.5pt (ukuran foto tidak dikecilkan). Disarankan menghapus salah satu foto (saat ini ${photoCount}/${maxPhotos} foto) atau memindahkan kelebihan naskah ke halaman sambungan.`;
    } else {
      fitSuggestion = `Kelebihan teks: font otomatis diturunkan ke ${fontPt}pt (batas minimal 8.5pt) sementara ukuran foto tetap dipertahankan.`;
    }
  }

  return {
    font_size_pt: fontPt,
    photo_scale: photoScale,
    fit_status: fitStatus,
    fit_suggestion: fitSuggestion,
    max_photos: maxPhotos,
    photo_count: photoCount
  };
}
