/* ============================================================================
   POKÉCHRONICLE v2 — COMPLETE NATIONAL POKÉDEX (#0001–#1028)
   Live PokéAPI v2 + Official Ken Sugimori Artwork + localStorage Caching
   + 2026 Gen X First Partners (#1026 Browt, #1027 Pombon, #1028 Gecqua)
   ============================================================================ */
(function () {
  'use strict';
  const U = window.PC.utils;
  const M = window.PC.modal;
  const GEN_X = window.PC.GEN_X_STARTERS || [];

  const DEX_CACHE_KEY = 'pokechronicle_dex_1025_v2';
  const TYPE_CACHE_PREFIX = 'pokechronicle_type_v2_';
  const TYPES_LIST = ['normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'];
  const GEN_ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  const PAGE_SIZE = 36;

  let fullDex = [];
  let dexReady = false;
  let dexGen = 'all';
  let dexType = 'all';
  let dexSort = 'id-asc';
  let dexPage = 1;
  const typeMembers = new Map();

  const statusEl = document.getElementById('dexStatus');
  const statusText = document.getElementById('dexStatusText');
  const retryBtn = document.getElementById('dexRetryBtn');
  const countEl = document.getElementById('dexCount');
  const gridEl = document.getElementById('dexGrid');
  const pagerEl = document.getElementById('dexPagination');
  const searchEl = document.getElementById('dexSearch');
  const sortEl = document.getElementById('dexSort');
  const typeRow = document.getElementById('typeFilterRow');
  const randomBtn = document.getElementById('dexRandomBtn');

  M.setDexProvider(() => fullDex);

  function getGenById(id) {
    if (id <= 151) return 1;
    if (id <= 251) return 2;
    if (id <= 386) return 3;
    if (id <= 493) return 4;
    if (id <= 649) return 5;
    if (id <= 721) return 6;
    if (id <= 809) return 7;
    if (id <= 905) return 8;
    if (id <= 1025) return 9;
    return 10;
  }

  function formatName(slug) {
    return String(slug || '').split('-').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
  }

  function setStatus(msg, isError) {
    statusText.textContent = msg;
    statusEl.classList.toggle('error', !!isError);
    retryBtn.style.display = isError ? 'inline-block' : 'none';
  }

  // Build Type Pills
  const allTypeBtn = document.createElement('button');
  allTypeBtn.className = 'pill active';
  allTypeBtn.textContent = 'ALL';
  allTypeBtn.dataset.type = 'all';
  typeRow.appendChild(allTypeBtn);

  TYPES_LIST.forEach(t => {
    const st = U.TYPE_STYLE[t];
    const b = document.createElement('button');
    b.className = 'type-pill';
    b.dataset.type = t;
    b.textContent = t;
    b.style.background = st.bg;
    b.style.color = st.fg;
    typeRow.appendChild(b);
  });

  typeRow.addEventListener('click', async e => {
    const btn = e.target.closest('button[data-type]');
    if (!btn) return;
    typeRow.querySelectorAll('button').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    dexType = btn.dataset.type;
    dexPage = 1;
    if (dexType !== 'all' && !typeMembers.has(dexType)) {
      await loadTypeMembers(dexType);
    }
    render();
  });

  async function loadTypeMembers(type) {
    // Check localStorage cache first for instant filter switches
    try {
      const cached = localStorage.getItem(TYPE_CACHE_PREFIX + type);
      if (cached) {
        typeMembers.set(type, new Set(JSON.parse(cached)));
        return;
      }
    } catch (_) {}

    setStatus(`FILTERING ${type.toUpperCase()}-TYPE SPECIES FROM POKÉAPI…`, false);
    try {
      const res = await fetch(`https://pokeapi.co/api/v2/type/${type}`);
      if (!res.ok) throw new Error('Type lookup failed');
      const data = await res.json();
      const ids = [];
      for (const p of data.pokemon) {
        const m = p.pokemon.url.match(/\/pokemon\/(\d+)\//);
        if (m) {
          const id = Number(m[1]);
          if (id >= 1 && id <= 1025) ids.push(id);
        }
      }
      GEN_X.forEach(gx => { if (gx.types.includes(type)) ids.push(gx.id); });
      const set = new Set(ids);
      typeMembers.set(type, set);
      try { localStorage.setItem(TYPE_CACHE_PREFIX + type, JSON.stringify(ids)); } catch (_) {}
      setStatus(`SHOWING ${ids.length} ${type.toUpperCase()}-TYPE POKÉMON • CACHE SAVED`, false);
    } catch (_) {
      setStatus(`Could not load ${type.toUpperCase()} filter from PokéAPI.`, true);
      typeMembers.set(type, new Set());
    }
  }

  function filteredDex() {
    const q = (searchEl.value || '').trim().toLowerCase().replace(/^#/, '');
    const tSet = dexType !== 'all' ? (typeMembers.get(dexType) || new Set()) : null;
    const arr = fullDex.filter(p => {
      if (dexGen !== 'all' && p.gen !== Number(dexGen)) return false;
      if (tSet && !tSet.has(p.id)) return false;
      if (!q) return true;
      const numPad = String(p.id).padStart(4, '0');
      return p.name.toLowerCase().includes(q) || numPad.includes(q) || String(p.id) === q;
    });
    if (dexSort === 'id-asc') arr.sort((a, b) => a.id - b.id);
    else if (dexSort === 'id-desc') arr.sort((a, b) => b.id - a.id);
    else if (dexSort === 'name-asc') arr.sort((a, b) => a.name.localeCompare(b.name));
    else if (dexSort === 'name-desc') arr.sort((a, b) => b.name.localeCompare(a.name));
    return arr;
  }

  function render() {
    const list = filteredDex();
    countEl.textContent = `${list.length} / ${fullDex.length} POKÉMON`;

    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    if (dexPage > totalPages) dexPage = totalPages;
    const start = (dexPage - 1) * PAGE_SIZE;
    const slice = list.slice(start, start + PAGE_SIZE);

    if (!slice.length) {
      gridEl.innerHTML = `<div style="grid-column:1/-1;background:#fff;border:3.5px solid #111;border-radius:16px;padding:24px;text-align:center;font-family:var(--font-mono);font-weight:800;">${dexReady ? 'No Pokémon match those filters.' : 'Waiting for PokéAPI connection…'}</div>`;
      pagerEl.innerHTML = '';
      return;
    }

    gridEl.innerHTML = slice.map(p => {
      const numStr = `#${String(p.id).padStart(4, '0')}`;
      const isGx = p.id >= 1026;
      const artHtml = isGx
        ? U.fallbackHTML(p.name.toUpperCase(), 'GEN X', p.types[0])
        : U.imgWithFallback(U.ART(p.id), p.name, '', numStr, 'PKMN');
      const cardTypeBg = isGx ? (p.types[0] === 'grass' ? '#C8FFBC' : p.types[0] === 'fire' ? '#FFD2B5' : '#BFEFFF') : '';
      return `
        <article class="dex-card" data-dex-id="${p.id}">
          <div class="dex-card-art"${cardTypeBg ? ` style="background-color:${cardTypeBg};"` : ''}>
            <span class="dex-pill">${numStr}</span>
            <span class="gen-pill">G${GEN_ROMAN[p.gen]}</span>
            ${artHtml}
          </div>
          <h3>${U.esc(p.name)}</h3>
          <div class="type-row">
            ${isGx ? p.types.map(U.typeChipHTML).join('') : `<span class="type-chip" style="background:var(--paper);">VIEW DOSSIER</span>`}
          </div>
        </article>`;
    }).join('');

    gridEl.querySelectorAll('.dex-card').forEach(card => {
      card.addEventListener('click', () => M.openPokemonModal(Number(card.dataset.dexId)));
    });

    // Smart pagination controls
    if (totalPages <= 1) {
      pagerEl.innerHTML = '';
      return;
    }
    const btns = [];
    btns.push(`<button class="page-btn" data-pg="${dexPage - 1}" ${dexPage === 1 ? 'disabled' : ''}>← PREV</button>`);
    const pages = new Set([1, totalPages, dexPage, dexPage - 1, dexPage + 1]);
    const sorted = Array.from(pages).filter(x => x >= 1 && x <= totalPages).sort((a, b) => a - b);
    let prev = 0;
    sorted.forEach(pg => {
      if (prev && pg - prev > 1) btns.push(`<span style="font-family:var(--font-mono);font-weight:800;">…</span>`);
      btns.push(`<button class="page-btn ${pg === dexPage ? 'active' : ''}" data-pg="${pg}">${pg}</button>`);
      prev = pg;
    });
    btns.push(`<button class="page-btn" data-pg="${dexPage + 1}" ${dexPage === totalPages ? 'disabled' : ''}>NEXT →</button>`);
    btns.push(`<span class="page-info">PAGE ${dexPage} / ${totalPages}</span>`);
    pagerEl.innerHTML = btns.join('');

    pagerEl.querySelectorAll('.page-btn[data-pg]').forEach(b => {
      b.addEventListener('click', () => {
        const pg = Number(b.dataset.pg);
        if (pg >= 1 && pg <= totalPages && pg !== dexPage) {
          dexPage = pg;
          render();
          document.getElementById('pokedex').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });
  }

  async function loadIndex(forceFresh) {
    setStatus('CONNECTING TO POKÉAPI v2 FOR ALL 1,025 OFFICIAL POKÉMON…', false);
    if (!forceFresh) {
      try {
        const cached = localStorage.getItem(DEX_CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length >= 1025) {
            fullDex = parsed.concat(GEN_X);
            dexReady = true;
            setStatus('LOADED 1,025 POKÉMON (CACHED) + 3 GEN X STARTERS = 1,028 TOTAL • CLICK ANY CARD FOR STATS, SHINY & CRY', false);
            render();
            return;
          }
        }
      } catch (_) {}
    }

    try {
      const res = await fetch('https://pokeapi.co/api/v2/pokemon?limit=1025&offset=0');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const baseList = data.results.map((entry, idx) => {
        const id = idx + 1;
        return { id, slug: entry.name, name: formatName(entry.name), gen: getGenById(id) };
      });
      try { localStorage.setItem(DEX_CACHE_KEY, JSON.stringify(baseList)); } catch (_) {}
      fullDex = baseList.concat(GEN_X);
      dexReady = true;
      setStatus('SYNCED LIVE: 1,025 OFFICIAL POKÉMON + 3 GEN X STARTERS = 1,028 TOTAL • CLICK ANY CARD FOR STATS, SHINY & CRY', false);
      render();
    } catch (_) {
      fullDex = GEN_X.slice();
      dexReady = false;
      setStatus('PokéAPI offline or rate-limited — showing Gen X starters (#1026–#1028). Click RETRY API when online.', true);
      render();
    }
  }

  document.querySelectorAll('[data-gen]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-gen]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      dexGen = btn.dataset.gen;
      dexPage = 1;
      render();
    });
  });

  sortEl.addEventListener('change', () => { dexSort = sortEl.value; dexPage = 1; render(); });
  searchEl.addEventListener('input', () => { dexPage = 1; render(); });
  retryBtn.addEventListener('click', () => loadIndex(true));
  if (randomBtn) {
    randomBtn.addEventListener('click', () => {
      const pick = fullDex.length > 3
        ? fullDex[Math.floor(Math.random() * fullDex.length)].id
        : (1026 + Math.floor(Math.random() * 3));
      M.openPokemonModal(pick);
    });
  }

  window.PC.pokedex = {
    searchQuick(query, limit = 6) {
      const q = query.trim().toLowerCase().replace(/^#/, '');
      if (!q) return [];
      const out = [];
      for (let i = 0; i < fullDex.length && out.length < limit; i++) {
        const p = fullDex[i];
        const pad = String(p.id).padStart(4, '0');
        if (p.name.toLowerCase().includes(q) || pad.includes(q) || String(p.id) === q) {
          out.push(p);
        }
      }
      return out;
    }
  };

  loadIndex(false);
})();
