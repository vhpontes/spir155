const STORAGE_KEY = 'spir155_catalog_v1';

export function loadScenes(defaultScenes) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultScenes);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length === 155 ? parsed : structuredClone(defaultScenes);
  } catch {
    return structuredClone(defaultScenes);
  }
}

export function saveScenes(scenes) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(scenes));
}

export function resetScenes(defaultScenes) {
  localStorage.removeItem(STORAGE_KEY);
  return structuredClone(defaultScenes);
}

export function exportJSON(scenes) {
  const blob = new Blob([JSON.stringify({ project: 'SPIR155', scenes }, null, 2)], { type: 'application/json' });
  downloadBlob(blob, 'spir155_catalog.json');
}

export function exportCSV(scenes) {
  const headers = ['num_arabico','num_romano','campanha','titulo','tipo_imagem','volta_espiral','fonte_url','status_revisao','observacoes'];
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [headers.join(',')];
  for (const s of scenes) {
    lines.push([
      String(s.num).padStart(3, '0'), s.roman, s.campaign, s.title,
      s.img_type, s.spiral_turn ?? '', s.source_url, s.status, s.notes
    ].map(esc).join(','));
  }
  downloadBlob(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' }), 'spir155_catalog.csv');
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
