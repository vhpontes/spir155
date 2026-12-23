import { DEFAULT_SCENES } from '../data/scenes.js';
import { LOCALES, getLocale } from '../i18n/index.js';
import { loadScenes, saveScenes, resetScenes, exportJSON, exportCSV } from './storage.js';

let lang = 'pt';
let viewMode = 'grid';
let scenes = loadScenes(DEFAULT_SCENES);
let editingNum = null;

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
  els.siteTitle.textContent = 'SPIR155';
  els.siteSubtitle.textContent = loc.site.subtitle;

  if (loc.meta.disclaimer) {
    els.disclaimer.hidden = false;
    els.disclaimer.textContent = loc.meta.disclaimer;
  } else {
    els.disclaimer.hidden = true;
  }

  els.campaign.options[0].textContent = 'Todas as campanhas';
  els.campaign.options[1].textContent = loc.campaigns.dacian_war_1;
  els.campaign.options[2].textContent = loc.campaigns.dacian_war_2;

  for (const opt of els.status.options) {
    if (opt.value !== 'ALL' && loc.status[opt.value]) opt.textContent = loc.status[opt.value];
  }
  for (const opt of els.mStatus.options) {
    if (loc.status[opt.value]) opt.textContent = loc.status[opt.value];
  }
}

function renderKPIs() {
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
  const q = els.search.value.trim().toLowerCase();
  const c = els.campaign.value;
  const st = els.status.value;
  return scenes.filter(s => {
    if (c !== 'ALL' && s.campaign !== c) return false;
    if (st !== 'ALL' && s.status !== st) return false;
    if (!q) return true;
    const numStr = String(s.num).padStart(3, '0');
    return numStr.includes(q) || s.roman.toLowerCase().includes(q) ||
           s.title.toLowerCase().includes(q) || s.notes.toLowerCase().includes(q);
  });
}

function render() {
  applyLocale();
  renderKPIs();
  const loc = getLocale(lang);
  const list = filteredScenes();

  if (viewMode === 'grid') {
    els.content.innerHTML = `<div class="grid">${list.map(s => `
      <article class="card" data-num="${s.num}">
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
  if (!s) return;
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

els.form.addEventListener('submit', e => {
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

els.closeModal.addEventListener('click', () => els.modal.close());
els.langSelect.addEventListener('change', () => { lang = els.langSelect.value; render(); });
els.search.addEventListener('input', render);
els.campaign.addEventListener('change', render);
els.status.addEventListener('change', render);
els.toggleView.addEventListener('click', () => {
  viewMode = viewMode === 'grid' ? 'table' : 'grid';
  els.toggleView.textContent = viewMode === 'grid' ? 'Tabela' : 'Grade';
  render();
});
els.exportJson.addEventListener('click', () => exportJSON(scenes));
els.exportCsv.addEventListener('click', () => exportCSV(scenes));
els.resetBtn.addEventListener('click', () => {
  scenes = resetScenes(DEFAULT_SCENES);
  render();
});

render();


let sceneManifest = {};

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


// duplicate sceneManifest removed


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

window.SPIR155_MEDIA = Object.assign(window.SPIR155_MEDIA || {}, {
  loadSceneManifest,
  getSceneImage,
  renderSceneThumb(scene) {
    const img = getSceneImage(scene);
    if (!img) {
      return `<div class="scene-placeholder">SPIRAL ${scene.spiral ?? '?'}</div>`;
    }
    const alt = String(img.title).replace(/"/g, '&quot;');
    return `<img class="scene-thumb" src="${img.src}" alt="${alt}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'scene-placeholder',textContent:'SPIRAL ${scene.spiral ?? '?'}'}))" />`;
  }
});


(async function bootSceneManifest() {
  if (typeof window.SPIR155_MEDIA?.loadSceneManifest === 'function') {
    sceneManifest = await window.SPIR155_MEDIA.loadSceneManifest();
    window.SPIR155_MEDIA.manifest = sceneManifest;
    window.dispatchEvent(new Event('SPIR155:manifest-loaded'));
    if (typeof render === 'function') {
      render();
    }
  }
})();

// Auto-bind de miniaturas do manifest.json sem depender da assinatura interna de render()
(function attachManifestThumbs() {
  const ROMAN_MAP = {
    I: 1, IX: 9, XXV: 25, XXXII: 32, XLVI: 46, LXXVIII: 78, LXXXVI: 86, CXLVI: 146, CLV: 155
  };

  function parseSceneNumber(el) {
    const attr = el.dataset.scene || el.dataset.num || el.dataset.id;
    if (attr && /^\d+$/.test(attr)) return Number(attr);
    const text = (el.textContent || '').trim();
    const numMatch = text.match(/\b(15[0-5]|1[0-4]\d|[1-9]\d?)\b/);
    if (numMatch) return Number(numMatch[1]);
    for (const [rom, val] of Object.entries(ROMAN_MAP)) {
      if (new RegExp(`\\b${rom}\\b`).test(text)) return val;
    }
    return 0;
  }

  function decorateContent() {
    const content = document.getElementById('content');
    if (!content || !window.SPIR155_MEDIA?.getSceneImage) return;
    const cards = content.querySelectorAll('.card');
    cards.forEach((card) => {
      if (card.querySelector('.scene-thumb')) return;
      const num = parseSceneNumber(card);
      if (!num) return;
      const media = window.SPIR155_MEDIA.getSceneImage({ num });
      if (!media) return;
      const img = document.createElement('img');
      img.className = 'scene-thumb';
      img.src = media.src;
      img.alt = media.title;
      img.loading = 'lazy';
      img.onerror = () => img.remove();
      card.prepend(img);
    });
  }

  const target = document.getElementById('content');
  if (target) {
    new MutationObserver(decorateContent).observe(target, { childList: true, subtree: true });
  }
  window.addEventListener('SPIR155:manifest-loaded', decorateContent);
  setTimeout(decorateContent, 300);
})();
