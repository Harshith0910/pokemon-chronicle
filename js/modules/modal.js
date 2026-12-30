/* ============================================================================
   POKÉCHRONICLE v2 — COMIC DOSSIER & LIVE POKÉAPI MODAL VIEWER
   ============================================================================ */
(function () {
  'use strict';
  const U = window.PC.utils;
  const backdrop = document.getElementById('modalBackdrop');
  const titleEl = document.getElementById('modalTitle');
  const bodyEl = document.getElementById('modalBody');
  const closeBtn = document.getElementById('modalClose');

  let currentModalDexId = null;
  let dexCache = new Map();
  let getDexList = () => [];
  let getGenX = () => window.PC.GEN_X_STARTERS || [];

  const STAT_MAP = [
    ['hp', 'HP', '#EF233C'],
    ['attack', 'ATK', '#FF7B00'],
    ['defense', 'DEF', '#FFD60A'],
    ['special-attack', 'SP.A', '#0A6BFF'],
    ['special-defense', 'SP.D', '#00C853'],
    ['speed', 'SPE', '#FF0F7B']
  ];

  function openModal(title, html, dexId) {
    titleEl.textContent = title;
    bodyEl.innerHTML = html;
    backdrop.classList.add('open');
    document.body.style.overflow = 'hidden';
    currentModalDexId = dexId || null;
  }

  function closeModal() {
    backdrop.classList.remove('open');
    document.body.style.overflow = '';
    currentModalDexId = null;
  }

  closeBtn.addEventListener('click', closeModal);
  backdrop.addEventListener('click', e => {
    if (e.target === backdrop) closeModal();
  });

  document.addEventListener('keydown', e => {
    if (!backdrop.classList.contains('open')) return;
    if (e.key === 'Escape') closeModal();
    if (currentModalDexId) {
      if (e.key === 'ArrowLeft' && currentModalDexId > 1) openPokemonModal(currentModalDexId - 1);
      if (e.key === 'ArrowRight' && currentModalDexId < 1028) openPokemonModal(currentModalDexId + 1);
    }
  });

  function formatName(slug) {
    return String(slug || '').split('-').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
  }

  function openInfoModal({ title, badges = [], artId, customBadge, iconType, text, meta, link }) {
    const artHtml = customBadge
      ? U.fallbackHTML(customBadge, '#1026–28', iconType)
      : (artId ? U.imgWithFallback(U.ART(artId), title, '', title.slice(0, 8), 'REF') : U.fallbackHTML('PKMN', 'ARCHIVE'));
    openModal(title, `
      <div class="modal-art-col">
        <div class="modal-art">${artHtml}</div>
      </div>
      <div class="modal-details">
        <div class="modal-kv">${badges.map(b => `<span class="badge ${b.cls || 'b-movie'}">${U.esc(b.text)}</span>`).join('')}</div>
        <p>${U.esc(text)}</p>
        ${meta ? `<p style="font-family:var(--font-mono);font-size:0.76rem;color:#444;"><strong>Verified Details:</strong> ${U.esc(meta)}</p>` : ''}
        ${link ? `<a class="modal-link" href="${link}" target="_blank" rel="noopener noreferrer">VERIFY SOURCE ↗</a>` : ''}
      </div>
    `);
  }

  async function fetchPokemonDetail(id) {
    if (dexCache.has(id)) return dexCache.get(id);
    const [pRes, sRes] = await Promise.all([
      fetch(`https://pokeapi.co/api/v2/pokemon/${id}`),
      fetch(`https://pokeapi.co/api/v2/pokemon-species/${id}`)
    ]);
    if (!pRes.ok) throw new Error('Pokémon endpoint failed');
    const poke = await pRes.json();
    const spec = sRes.ok ? await sRes.json() : null;

    let flavor = 'No English Pokédex entry returned by PokéAPI.';
    let flavorVer = 'PokéAPI v2';
    let genus = '';
    if (spec) {
      const g = (spec.genera || []).find(x => x.language && x.language.name === 'en');
      if (g) genus = g.genus;
      const entries = (spec.flavor_text_entries || []).filter(x => x.language && x.language.name === 'en');
      if (entries.length) {
        const latest = entries[entries.length - 1];
        flavor = latest.flavor_text.replace(/[\f\n\r]+/g, ' ').replace(/\s+/g, ' ').trim();
        flavorVer = latest.version ? formatName(latest.version.name) : 'Official Entry';
      }
    }

    const detail = {
      id,
      name: formatName(poke.name),
      types: poke.types.sort((a, b) => a.slot - b.slot).map(t => t.type.name),
      heightM: (poke.height / 10).toFixed(1),
      weightKg: (poke.weight / 10).toFixed(1),
      abilities: poke.abilities.map(a => formatName(a.ability.name) + (a.is_hidden ? ' (Hidden)' : '')),
      stats: Object.fromEntries(poke.stats.map(s => [s.stat.name, s.base_stat])),
      bst: poke.stats.reduce((sum, s) => sum + s.base_stat, 0),
      cry: (poke.cries && (poke.cries.latest || poke.cries.legacy)) || '',
      flavor, flavorVer, genus
    };
    dexCache.set(id, detail);
    return detail;
  }

  function navRowHtml(id, externalUrl) {
    return `
      <div class="modal-nav-row">
        <div style="display:flex;gap:6px;">
          <button class="mini-btn" id="dexPrevBtn" ${id <= 1 ? 'disabled' : ''}>← #${String(Math.max(1, id - 1)).padStart(4, '0')}</button>
          <button class="mini-btn" id="dexNextBtn" ${id >= 1028 ? 'disabled' : ''}>#${String(Math.min(1028, id + 1)).padStart(4, '0')} →</button>
        </div>
        ${externalUrl ? `<a class="modal-link" href="${externalUrl}" target="_blank" rel="noopener noreferrer">BULBAPEDIA ↗</a>` : ''}
      </div>
    `;
  }

  function wireNav(id) {
    const p = document.getElementById('dexPrevBtn');
    const n = document.getElementById('dexNextBtn');
    if (p) p.addEventListener('click', () => openPokemonModal(id - 1));
    if (n) n.addEventListener('click', () => openPokemonModal(id + 1));
  }

  async function openPokemonModal(id) {
    const genX = getGenX();
    if (id >= 1026) {
      const gx = genX.find(x => x.id === id);
      if (!gx) return;
      const numStr = `#${String(gx.id).padStart(4, '0')}`;
      openModal(`${numStr} ${gx.name.toUpperCase()}`, `
        <div class="modal-art-col">
          <div class="modal-art">${U.fallbackHTML(gx.name.toUpperCase(), 'GEN X • 2026', gx.types[0])}</div>
        </div>
        <div class="modal-details">
          <div class="modal-kv">
            <span class="badge b-upcoming">GEN X • 2026 REVEAL</span>
            ${gx.types.map(U.typeChipHTML).join('')}
          </div>
          <div class="dex-entry-box">
            <div class="dex-entry-ver">OFFICIAL POKÉMON DAY 2026</div>
            <div>${U.esc(gx.desc)}</div>
          </div>
          <p style="font-family:var(--font-mono);font-size:0.74rem;color:#555;">Stats, abilities & official artwork sprites are withheld until The Pokémon Company publishes them.</p>
          ${navRowHtml(id, 'https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9mon_Winds_and_Waves')}
        </div>
      `, id);
      wireNav(id);
      return;
    }

    const base = getDexList().find(x => x.id === id);
    const numStr = `#${String(id).padStart(4, '0')}`;
    const displayName = base ? base.name : numStr;

    openModal(`${numStr} ${displayName.toUpperCase()}`, `
      <div class="modal-art-col">
        <div class="modal-art" id="modalArtWrap">${U.imgWithFallback(U.ART(id), displayName, '', numStr, 'ART')}</div>
        <div class="modal-art-actions">
          <button class="mini-btn active" id="artNormalBtn">NORMAL</button>
          <button class="mini-btn" id="artShinyBtn">✨ SHINY</button>
        </div>
      </div>
      <div class="modal-details" id="modalDexDetails">
        <p style="font-family:var(--font-mono);font-size:0.8rem;">Loading stats, flavor text &amp; cry from PokéAPI v2…</p>
      </div>
    `, id);

    let shiny = false;
    const normBtn = document.getElementById('artNormalBtn');
    const shinyBtn = document.getElementById('artShinyBtn');
    const artWrap = document.getElementById('modalArtWrap');
    const setArt = isShiny => {
      shiny = isShiny;
      normBtn.classList.toggle('active', !shiny);
      shinyBtn.classList.toggle('active', shiny);
      artWrap.innerHTML = U.imgWithFallback(shiny ? U.ART_SHINY(id) : U.ART(id), displayName, '', numStr, shiny ? 'SHINY' : 'ART');
    };
    normBtn.addEventListener('click', () => setArt(false));
    shinyBtn.addEventListener('click', () => setArt(true));

    try {
      const d = await fetchPokemonDetail(id);
      if (currentModalDexId !== id) return;
      titleEl.textContent = `${numStr} ${d.name.toUpperCase()}`;
      const det = document.getElementById('modalDexDetails');
      const genRom = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'][(base && base.gen) || 1];
      det.innerHTML = `
        <div class="modal-kv">
          <span class="badge b-anime">GEN ${genRom}</span>
          ${d.genus ? `<span class="badge b-movie">${U.esc(d.genus)}</span>` : ''}
          ${d.types.map(U.typeChipHTML).join('')}
        </div>
        <div class="dex-entry-box">
          <div class="dex-entry-ver">${U.esc(d.flavorVer)}</div>
          <div>${U.esc(d.flavor)}</div>
        </div>
        <div class="dex-metrics">
          <div class="metric-box"><small>HEIGHT</small><strong>${d.heightM} m</strong></div>
          <div class="metric-box"><small>WEIGHT</small><strong>${d.weightKg} kg</strong></div>
          <div class="metric-box"><small>BASE TOTAL</small><strong>${d.bst} BST</strong></div>
        </div>
        <div class="stats-box">
          ${STAT_MAP.map(([k, lbl, col]) => {
            const val = d.stats[k] || 0;
            const pct = Math.min(100, Math.round((val / 255) * 100));
            return `<div class="stat-row"><span>${lbl}</span><span>${val}</span><div class="stat-track"><div class="stat-fill" style="width:${pct}%;background:${col};"></div></div></div>`;
          }).join('')}
        </div>
        <p style="font-family:var(--font-mono);font-size:0.74rem;margin-bottom:8px;"><strong>Abilities:</strong> ${U.esc(d.abilities.join(' • '))}</p>
        ${d.cry ? `<button class="mini-btn" id="playCryBtn" style="margin-bottom:8px;">🔊 PLAY CRY</button>` : ''}
        ${navRowHtml(id, `https://bulbapedia.bulbagarden.net/wiki/${encodeURIComponent(d.name.replace(/ /g, '_'))}_(Pok%C3%A9mon)`)}
      `;
      if (d.cry) {
        const cb = document.getElementById('playCryBtn');
        cb.addEventListener('click', () => {
          const audio = new Audio(d.cry);
          audio.volume = 0.45;
          audio.play().catch(() => U.showToast('Audio playback blocked by browser.'));
        });
      }
      wireNav(id);
    } catch (_) {
      if (currentModalDexId !== id) return;
      document.getElementById('modalDexDetails').innerHTML = `
        <p style="color:var(--red-dark);font-family:var(--font-mono);font-size:0.8rem;">Could not reach PokéAPI for live details right now. Check your connection and try again.</p>
        ${navRowHtml(id, `https://bulbapedia.bulbagarden.net/wiki/List_of_Pok%C3%A9mon_by_National_Pok%C3%A9dex_number`)}
      `;
      wireNav(id);
    }
  }

  window.PC.modal = {
    openModal, closeModal, openInfoModal, openPokemonModal,
    setDexProvider(fn) { getDexList = fn; }
  };
})();
