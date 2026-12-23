import { DEFAULT_SCENES } from '../data/scenes.js';
import { LOCALES, getLocale } from '../i18n/index.js';
import { loadScenes, saveScenes, resetScenes, exportJSON, exportCSV } from './storage.js';

let lang = 'pt';
let viewMode = 'grid';
let scenes = loadScenes(DEFAULT_SCENES);
let editingNum = null;
let sceneManifest = {};

const els = {
  langSelect: document.getElementById('lang-select'),
  siteTitle: document.getElementById('site-title'),
  siteSubtitle: document.getElementById('site-subtitle'),
  disclaimer: document.getElementById('tup-disclaimer'),
  search: document.getElementById('search-input'),
  campaign: document.getElementById('campaign-filter'),
  status: document.getElementById('status-filter'),
  toggleView: document.getElementById('toggle-view'),
  kpis: document.getElementById('kpis'),
  content: document.getElementById('content'),
  modal: document.getElementById('edit-modal'),
  form: document.getElementById('edit-form'),
  mTitle: document.getElementById('modal-title'),
  mSceneTitle: document.getElementById('m-title'),
  mStatus: document.getElementById('m-status'),
  mImgType: document.getElementById('m-img-type'),
  mSpiral: document.getElementById('m-spiral'),
  mUrl: document.getElementById('m-url'),
  mNotes: document.getElementById('m-notes'),
  closeModal: document.getElementById('close-modal'),
  exportJson: document.getElementById('export-json'),
  exportCsv: document.getElementById('export-csv'),
  resetBtn: document.getElementById('reset-btn')
};

function applyLocale() {
  const loc = getLocale(lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = loc.meta.dir;
  document.title = loc.site.title;
  if (els.siteTitle) els.siteTitle.textContent = 'SPIR155';
  if (els.siteSubtitle) els.siteSubtitle.textContent = loc.site.subtitle;

  if (els.disclaimer) {
    if (loc.meta.disclaimer) {
      els.disclaimer.hidden = false;
      els.disclaimer.textContent = loc.meta.disclaimer;
    } else {
      els.disclaimer.hidden = true;
    }
  }

  if (els.campaign?.options?.[0]) els.campaign.options[0].textContent = 'Todas as campanhas';
  if (els.campaign?.options?.[1]) els.campaign.options[1].textContent = loc.campaigns.dacian_war_1;
  if (els.campaign?.options?.[2]) els.campaign.options[2].textContent = loc.campaigns.dacian_war_2;

  for (const opt of els.status?.options || []) {
    if (opt.value !== 'ALL' && loc.status[opt.value]) opt.textContent = loc.status[opt.value];
  }
  for (const opt of els.mStatus?.options || []) {
    if (loc.status[opt.value]) opt.textContent = loc.status[opt.value];
  }
}

function renderKPIs() {
  if (!els.kpis) return;
  const loc = getLocale(lang);
  const counts = { PENDENTE: 0, CONFERIR: 0, EM_REVISAO: 0, APROVADO: 0, ARQUIVADO: 0 };
  for (const s of scenes) counts[s.status] = (counts[s.status] || 0) + 1;
  els.kpis.innerHTML = [
    ['Total', scenes.length],
    [loc.status.CONFERIR, counts.CONFERIR],
    [loc.status.PENDENTE, counts.PENDENTE],
    [loc.status.APROVADO, counts.APROVADO]
  ].map(([label, val]) => `<div class="kpi"><strong>${val}</strong><span>${label}</span></div>`).join('');
}

function filteredScenes() {
  const q = (els.search?.value || '').trim().toLowerCase();
  const c = els.campaign?.value || 'ALL';
  const st = els.status?.value || 'ALL';
  const terms = q ? q.split(/[,;\s]+/).map(t => t.replace(/^#/, '').trim()).filter(Boolean) : [];
  return scenes.filter(s => {
    if (c !== 'ALL' && s.campaign !== c) return false;
    if (st !== 'ALL' && s.status !== st) return false;
    if (!q) return true;
    const numStr = String(s.num).padStart(3, '0');
    const mEntry = sceneManifest[numStr] || {};
    const hay = [
      numStr,
      String(s.num),
      s.roman || '',
      s.title || '',
      s.notes || '',
      mEntry.title || '',
      mEntry.license || ''
    ].join(' ').toLowerCase();
    if (terms.length > 1 && terms.every(t => /^\d+$/.test(t))) {
      return terms.some(t => numStr === t.padStart(3, '0') || String(s.num) === t);
    }
    return hay.includes(q);
  });
}

async function loadSceneManifest() {
  try {
    const res = await fetch('./images/scenes/manifest.json', { cache: 'no-store' });
    if (!res.ok) return {};
    const data = await res.json();
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function getSceneImage(scene) {
  const num = Number(scene.num ?? scene.id ?? 0);
  const key = String(num).padStart(3, '0');
  const entry = sceneManifest[key];

  if (entry && entry.status === 'ok' && entry.file) {
    const cleanPath = String(entry.file).replace(/^\.?\//, '');
    return {
      src: `./${cleanPath}`,
      title: entry.title || `Cena ${num}`,
      license: entry.license || 'Wikimedia Commons',
      isLocal: true
    };
  }

  if (scene.source_url) {
    return { src: scene.source_url, title: `Cena ${num}`, license: '', isLocal: false };
  }

  return null;
}

function renderSceneThumb(scene) {
  const img = getSceneImage(scene);
  if (!img) return '';
  const alt = String(img.title).replace(/"/g, '&quot;');
  return `<img class="scene-thumb" src="${img.src}" alt="${alt}" loading="lazy" onerror="this.remove()" />`;
}

function render() {
  applyLocale();
  renderKPIs();
  if (!els.content) return;
  const loc = getLocale(lang);
  const list = filteredScenes();

  if (viewMode === 'grid') {
    els.content.innerHTML = `<div class="grid">${list.map(s => `
      <article class="card" data-num="${s.num}">
        ${renderSceneThumb(s)}
        <div class="card-top"><span>#${String(s.num).padStart(3,'0')} / ${s.roman}</span><span class="badge">${loc.status[s.status] || s.status}</span></div>
        <p><strong>${s.title || '—'}</strong></p>
        <small>${loc.campaigns[s.campaign]}</small>
      </article>
    `).join('')}</div>`;
  } else {
    els.content.innerHTML = `<table><thead><tr><th>Nº</th><th>Romano</th><th>Campanha</th><th>Título</th><th>Status</th></tr></thead><tbody>${
      list.map(s => `<tr data-num="${s.num}"><td>${String(s.num).padStart(3,'0')}</td><td>${s.roman}</td><td>${loc.campaigns[s.campaign]}</td><td>${s.title || '—'}</td><td>${loc.status[s.status] || s.status}</td></tr>`).join('')
    }</tbody></table>`;
  }

  els.content.querySelectorAll('[data-num]').forEach(el => {
    el.addEventListener('click', () => openModal(Number(el.dataset.num)));
  });
}

function openModal(num) {
  const s = scenes.find(x => x.num === num);
  if (!s || !els.modal) return;
  editingNum = num;
  els.mTitle.textContent = `Cena ${String(s.num).padStart(3,'0')} (${s.roman})`;
  els.mSceneTitle.value = s.title;
  els.mStatus.value = s.status;
  els.mImgType.value = s.img_type;
  els.mSpiral.value = s.spiral_turn ?? '';
  els.mUrl.value = s.source_url;
  els.mNotes.value = s.notes;
  els.modal.showModal();
}

els.form?.addEventListener('submit', e => {
  e.preventDefault();
  const s = scenes.find(x => x.num === editingNum);
  if (!s) return;
  s.title = els.mSceneTitle.value.trim();
  s.status = els.mStatus.value;
  s.img_type = els.mImgType.value;
  const sp = Number(els.mSpiral.value);
  s.spiral_turn = (sp >= 1 && sp <= 23) ? sp : null;
  s.source_url = els.mUrl.value.trim() || 'https://www.trajans-column.org/';
  s.notes = els.mNotes.value.trim();
  saveScenes(scenes);
  els.modal.close();
  render();
});

els.closeModal?.addEventListener('click', () => els.modal.close());
els.langSelect?.addEventListener('change', () => { lang = els.langSelect.value; render(); });
els.search?.addEventListener('input', render);
els.campaign?.addEventListener('change', render);
els.status?.addEventListener('change', render);
els.toggleView?.addEventListener('click', () => {
  viewMode = viewMode === 'grid' ? 'table' : 'grid';
  els.toggleView.textContent = viewMode === 'grid' ? 'Tabela' : 'Grade';
  render();
});
els.exportJson?.addEventListener('click', () => exportJSON(scenes));
els.exportCsv?.addEventListener('click', () => exportCSV(scenes));
els.resetBtn?.addEventListener('click', () => {
  scenes = resetScenes(DEFAULT_SCENES);
  render();
});

window.SPIR155_MEDIA = Object.assign(window.SPIR155_MEDIA || {}, {
  loadSceneManifest,
  getSceneImage,
  renderSceneThumb
});

render();

(async function bootSceneManifest() {
  sceneManifest = await loadSceneManifest();
  window.SPIR155_MEDIA.manifest = sceneManifest;
  window.dispatchEvent(new Event('SPIR155:manifest-loaded'));
  render();
})();


// SPIR155: ficha de sala, navegação sequencial e confirmação de reset
(function enhanceSpir155Modal() {
  const prevBtn = document.getElementById('prev-scene');
  const nextBtn = document.getElementById('next-scene');
  const mediaBox = document.getElementById('modal-media');
  const dialog = document.getElementById('edit-modal');
  const titleEl = document.getElementById('modal-title');
  const resetBtn = document.getElementById('reset-btn');

  function stripTags(html) {
    const div = document.createElement('div');
    div.innerHTML = String(html || '');
    return (div.textContent || '').trim();
  }

  function currentSceneNum() {
    const m = (titleEl?.textContent || '').match(/Cena\s+(\d+)/i);
    return m ? Number(m[1]) : null;
  }

  function renderModalMedia(num) {
    if (!mediaBox || !num) return;
    const key = String(num).padStart(3, '0');
    const manifest = window.SPIR155_MEDIA?.manifest || {};
    const entry = manifest[key] || {};
    const img = window.SPIR155_MEDIA?.getSceneImage?.({ num });
    const artist = stripTags(entry.artist);
    const note = entry.review_note ? `<p class="review-alert">${entry.review_note}</p>` : '';
    const meta = [
      entry.status ? `Manifesto: ${entry.status}` : 'Manifesto: ausente',
      entry.license ? `Licença: ${entry.license}` : '',
      artist ? `Autoria: ${artist}` : ''
    ].filter(Boolean).join(' • ');

    mediaBox.innerHTML = `
      ${img ? `<img class="modal-thumb" src="${img.src}" alt="${String(img.title).replace(/"/g, '&quot;')}" onerror="this.remove()" />` : '<div class="scene-placeholder">Sem mídia local</div>'}
      <small class="modal-meta">${meta}</small>
      ${note}
    `;
  }

  function stepScene(delta) {
    const num = currentSceneNum();
    const cards = Array.from(document.querySelectorAll('#content .card[data-num]'));
    const nums = cards.map(c => Number(c.dataset.num)).filter(Boolean);
    if (!nums.length) return;
    const idx = nums.indexOf(num);
    const nextNum = nums[(idx === -1 ? 0 : idx + delta + nums.length) % nums.length];
    document.querySelector(`#content .card[data-num="${nextNum}"]`)?.click();
  }

  prevBtn?.addEventListener('click', () => stepScene(-1));
  nextBtn?.addEventListener('click', () => stepScene(1));

  if (dialog) {
    new MutationObserver(() => {
      if (dialog.open) renderModalMedia(currentSceneNum());
    }).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  }

  resetBtn?.addEventListener('click', (e) => {
    if (!window.confirm('Restaurar todas as 155 cenas para o estado padrão e apagar alterações locais?')) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }, true);
})();
