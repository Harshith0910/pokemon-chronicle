/* ============================================================================
   POKÉCHRONICLE v2 — CHRONICLE (Timeline + Lore) & VAULT (Films + Manga + Roster)
   ============================================================================ */
(function () {
  'use strict';
  const U = window.PC.utils;
  const M = window.PC.modal;
  const TIMELINE = window.PC.TIMELINE_DATA;
  const LORE = window.PC.LORE_DATA;
  const MOVIES = window.PC.MOVIES_DATA;
  const MANGA = window.PC.MANGA_DATA;
  const ROSTER = window.PC.ROSTER_DATA;
  const SOURCES = window.PC.SOURCES_DATA;

  const CAT_LABEL = {
    manga: ['MANGA', 'b-manga'],
    anime: ['ANIME', 'b-anime'],
    movie: ['FILM', 'b-movie'],
    live: ['LIVE-ACTION', 'b-live'],
    special: ['SPECIAL', 'b-special'],
    milestone: ['MILESTONE', 'b-milestone'],
    upcoming: ['2027 SLATE', 'b-upcoming']
  };

  /* --------------------------------------------------------------------------
     GLIDING SUB-TAB HELPER
  -------------------------------------------------------------------------- */
  function setupSubtabs(barId) {
    const bar = document.getElementById(barId);
    if (!bar) return null;
    const glide = bar.querySelector('.subtab-glide');
    const btns = Array.from(bar.querySelectorAll('.subtab-btn'));

    function activate(tabId, skipScroll) {
      btns.forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
      const activeBtn = btns.find(b => b.dataset.tab === tabId) || btns[0];
      if (activeBtn) U.moveGlide(bar, glide, activeBtn);
      btns.forEach(b => {
        const panel = document.getElementById(b.dataset.tab);
        if (panel) panel.classList.toggle('active', b.dataset.tab === tabId);
      });
      if (!skipScroll) bar.offsetHeight;
    }

    btns.forEach(b => b.addEventListener('click', () => activate(b.dataset.tab)));
    requestAnimationFrame(() => activate(btns[0].dataset.tab, true));
    window.addEventListener('resize', () => {
      const act = btns.find(b => b.classList.contains('active'));
      if (act) U.moveGlide(bar, glide, act);
    });
    return { activate };
  }

  const chronicleTabs = setupSubtabs('chronicleSubtabs');
  const vaultTabs = setupSubtabs('vaultSubtabs');

  /* --------------------------------------------------------------------------
     SECTION 02A: TIMELINE (concise initial 14 items with Show All toggle!)
  -------------------------------------------------------------------------- */
  const tlContainer = document.getElementById('timelineContainer');
  const tlCount = document.getElementById('tlCount');
  const tlSearch = document.getElementById('tlSearch');
  const tlToggleWrap = document.getElementById('timelineToggleWrap');
  const tlToggleBtn = document.getElementById('timelineToggleBtn');
  let tlFilter = 'all';
  let tlExpanded = false;

  function renderTimeline() {
    const q = (tlSearch.value || '').trim().toLowerCase();
    const list = TIMELINE.filter(item => {
      const catOk = tlFilter === 'all' || item.cat === tlFilter;
      const qOk = !q || `${item.date} ${item.title} ${item.summary} ${item.meta}`.toLowerCase().includes(q);
      return catOk && qOk;
    });
    tlCount.textContent = `${list.length} ENTRIES`;

    const isFiltered = tlFilter !== 'all' || q.length > 0;
    const shown = (isFiltered || tlExpanded) ? list : list.slice(0, 14);

    if (!shown.length) {
      tlContainer.innerHTML = `<div style="background:#fff;border:3.5px solid #111;border-radius:16px;padding:24px;text-align:center;font-family:var(--font-mono);font-weight:800;">No timeline entries match that filter.</div>`;
      tlToggleWrap.style.display = 'none';
      return;
    }

    tlContainer.innerHTML = shown.map((item, idx) => {
      const [lbl, cls] = CAT_LABEL[item.cat] || ['EVENT', 'b-anime'];
      const side = idx % 2 === 0 ? 'left' : 'right';
      const art = item.labelOverride
        ? U.fallbackHTML(item.labelOverride, '2026', item.iconType)
        : U.imgWithFallback(U.ART(item.artId), item.title, '', item.year, lbl);
      return `
        <article class="tl-item ${side}">
          <span class="tl-dot" style="${item.cat === 'upcoming' ? 'background:var(--red)' : item.cat === 'milestone' ? 'background:var(--purple)' : ''}"></span>
          <div class="tl-card" data-tl-idx="${TIMELINE.indexOf(item)}">
            <div>
              <div class="tl-top">
                <span class="tl-date">${U.esc(item.date)}</span>
                <span class="badge ${cls}">${lbl}</span>
              </div>
              <h3 class="tl-title">${U.esc(item.title)}</h3>
              <p class="tl-summary">${U.esc(item.summary)}</p>
              <div class="tl-meta">${U.esc(item.meta)}</div>
            </div>
            <div class="tl-art">${art}</div>
          </div>
        </article>`;
    }).join('');

    tlContainer.querySelectorAll('.tl-card').forEach(el => {
      el.addEventListener('click', () => {
        const item = TIMELINE[Number(el.dataset.tlIdx)];
        const [lbl, cls] = CAT_LABEL[item.cat] || ['EVENT', 'b-anime'];
        M.openInfoModal({
          title: item.title,
          badges: [{ text: item.date, cls: 'b-milestone' }, { text: lbl, cls }],
          artId: item.labelOverride ? null : item.artId,
          customBadge: item.labelOverride,
          iconType: item.iconType,
          text: item.summary,
          meta: item.meta,
          link: item.src
        });
      });
    });

    if (isFiltered || list.length <= 14) {
      tlToggleWrap.style.display = 'none';
    } else {
      tlToggleWrap.style.display = 'block';
      tlToggleBtn.textContent = tlExpanded
        ? 'SHOW COMPACT VIEW (14)'
        : `SHOW FULL ${list.length}-ENTRY TIMELINE ↓`;
    }
  }

  document.querySelectorAll('[data-tl-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-tl-filter]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      tlFilter = btn.dataset.tlFilter;
      renderTimeline();
    });
  });
  tlSearch.addEventListener('input', renderTimeline);
  tlToggleBtn.addEventListener('click', () => {
    tlExpanded = !tlExpanded;
    renderTimeline();
  });

  /* --------------------------------------------------------------------------
     SECTION 02B: IN-UNIVERSE LORE
  -------------------------------------------------------------------------- */
  document.getElementById('loreContainer').innerHTML = LORE.map(l => `
    <article class="lore-card">
      <span class="lore-era">${U.esc(l.era)}</span>
      <h3>${U.esc(l.title)}</h3>
      <p>${U.esc(l.desc)}</p>
      <div class="lore-ref">${U.esc(l.ref)}</div>
    </article>`).join('');

  /* --------------------------------------------------------------------------
     SECTION 03A: 25 FILMS
  -------------------------------------------------------------------------- */
  const mvContainer = document.getElementById('movieContainer');
  const mvCount = document.getElementById('mvCount');
  let mvFilter = 'all';

  function renderMovies() {
    const list = MOVIES.filter(m => mvFilter === 'all' || m.cat === mvFilter);
    mvCount.textContent = `${list.length} FILM${list.length === 1 ? '' : 'S'}`;
    mvContainer.innerHTML = list.map(m => {
      const tagClass = m.cat === 'upcoming' ? 'b-upcoming' : m.cat === 'alt' ? 'b-anime' : m.cat === 'remake' ? 'b-live' : 'b-movie';
      const tagText = m.cat === 'upcoming' ? '2027' : m.cat === 'alt' ? 'ALT TIMELINE' : m.cat === 'remake' ? 'REMAKE / LIVE' : 'MAINLINE';
      return `
        <article class="poster-card" data-mv-idx="${MOVIES.indexOf(m)}">
          <div class="poster-art" style="background-color:${m.bg};">
            <span class="poster-num">${U.esc(m.num)}</span>
            ${U.imgWithFallback(U.ART(m.artId), m.title, '', m.num, 'FILM')}
            <span class="badge ${tagClass} poster-tag">${tagText}</span>
          </div>
          <div class="poster-body">
            <h3>${U.esc(m.title)}</h3>
            <div class="poster-jp">${U.esc(m.jp)}</div>
            <p>${U.esc(m.hook)}</p>
            <div class="poster-foot"><span>JP: ${U.esc(m.dateJP)}</span><span>NA: ${U.esc(m.dateNA)}</span></div>
          </div>
        </article>`;
    }).join('');

    mvContainer.querySelectorAll('.poster-card').forEach(card => {
      card.addEventListener('click', () => {
        const m = MOVIES[Number(card.dataset.mvIdx)];
        M.openInfoModal({
          title: `${m.num} — ${m.title}`,
          badges: [{ text: `JP: ${m.dateJP}`, cls: 'b-movie' }, { text: `NA: ${m.dateNA}`, cls: 'b-anime' }],
          artId: m.artId,
          text: m.hook,
          meta: `Japanese Title: ${m.jp}`,
          link: m.cat === 'upcoming' ? 'https://press.pokemon.com/en/More-Details-Revealed-for-Pokemon-Wild-Card' : 'https://en.wikipedia.org/wiki/List_of_Pok%C3%A9mon_films'
        });
      });
    });
  }

  document.querySelectorAll('[data-mv-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-mv-filter]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      mvFilter = btn.dataset.mvFilter;
      renderMovies();
    });
  });

  /* --------------------------------------------------------------------------
     SECTION 03B: 18 MANGA ARCS
  -------------------------------------------------------------------------- */
  const mgContainer = document.getElementById('mangaContainer');
  mgContainer.innerHTML = MANGA.map((g, i) => `
    <article class="poster-card" data-mg-idx="${i}">
      <div class="poster-art" style="background-color:${g.bg};">
        <span class="poster-num">${U.esc(g.num)}</span>
        ${U.imgWithFallback(U.ART(g.artId), g.title, '', g.num, 'MANGA')}
        <span class="badge b-manga poster-tag">${U.esc(g.vols)}</span>
      </div>
      <div class="poster-body">
        <h3>${U.esc(g.title)}</h3>
        <div class="poster-jp">Heroes: ${U.esc(g.heroes)}</div>
        <p>${U.esc(g.summary)}</p>
        <div class="poster-foot"><span>${U.esc(g.years)}</span><span>SHOGAKUKAN / VIZ</span></div>
      </div>
    </article>`).join('');

  mgContainer.querySelectorAll('.poster-card').forEach(card => {
    card.addEventListener('click', () => {
      const g = MANGA[Number(card.dataset.mgIdx)];
      M.openInfoModal({
        title: `${g.num}: ${g.title}`,
        badges: [{ text: g.years, cls: 'b-manga' }, { text: g.vols, cls: 'b-special' }],
        artId: g.artId,
        text: g.summary,
        meta: `Featured Leads: ${g.heroes}`,
        link: 'https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9mon_Adventures'
      });
    });
  });

  /* --------------------------------------------------------------------------
     SECTION 03C: CHARACTERS, VILLAINS & ICONIC POKÉMON
  -------------------------------------------------------------------------- */
  const chContainer = document.getElementById('rosterContainer');
  const chCount = document.getElementById('chCount');
  const chSearch = document.getElementById('chSearch');
  let chFilter = 'all';

  function renderRoster() {
    const q = (chSearch.value || '').trim().toLowerCase();
    const list = ROSTER.filter(r => {
      const gOk = chFilter === 'all' || r.group === chFilter;
      const qOk = !q || `${r.name} ${r.role} ${r.dex} ${r.desc} ${r.tags.join(' ')}`.toLowerCase().includes(q);
      return gOk && qOk;
    });
    chCount.textContent = `${list.length} ENTRIES`;

    chContainer.innerHTML = list.map(r => {
      let visualHtml = '';
      if (r.customBadge) {
        visualHtml = U.fallbackHTML(r.customBadge, 'GEN X', r.iconType);
      } else if (r.sprite && !r.noSprite) {
        visualHtml = `<img class="sprite-art" src="${U.TRAINER(r.sprite)}" alt="${U.esc(r.name)} sprite" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove();" />${U.imgWithFallback(U.ART(r.artId), r.name, 'main-art', r.dex, 'PKMN')}`;
      } else {
        visualHtml = U.imgWithFallback(U.ART(r.artId), r.name, 'main-art', r.dex, 'PKMN');
      }
      return `
        <article class="roster-card" data-ch-idx="${ROSTER.indexOf(r)}">
          <div class="roster-visual" style="background-color:${r.bg};">
            <span class="dex-pill">${U.esc(r.dex)}</span>
            <span class="gen-pill">${U.esc(r.gen)}</span>
            ${visualHtml}
          </div>
          <h3>${U.esc(r.name)}</h3>
          <div class="roster-sub">${U.esc(r.role)}</div>
          <p>${U.esc(r.desc)}</p>
          <div class="type-row">${r.tags.map(t => `<span class="type-chip">${U.esc(t)}</span>`).join('')}</div>
        </article>`;
    }).join('');

    chContainer.querySelectorAll('.roster-card').forEach(card => {
      card.addEventListener('click', () => {
        const r = ROSTER[Number(card.dataset.chIdx)];
        if (r.group === 'pokemon' && r.dex && r.dex.startsWith('#')) {
          M.openPokemonModal(Number(r.dex.slice(1)));
          return;
        }
        M.openInfoModal({
          title: r.name,
          badges: [{ text: r.gen, cls: 'b-movie' }, { text: r.dex, cls: 'b-anime' }],
          artId: r.customBadge ? null : r.artId,
          customBadge: r.customBadge,
          iconType: r.iconType,
          text: r.desc,
          meta: `${r.role} • Tags: ${r.tags.join(', ')}`,
          link: `https://bulbapedia.bulbagarden.net/wiki/Special:Search?search=${encodeURIComponent(r.name)}`
        });
      });
    });
  }

  document.querySelectorAll('[data-ch-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-ch-filter]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      chFilter = btn.dataset.chFilter;
      renderRoster();
    });
  });
  chSearch.addEventListener('input', renderRoster);

  /* --------------------------------------------------------------------------
     SOURCES DRAWER (Compact Footer)
  -------------------------------------------------------------------------- */
  document.getElementById('sourcesContainer').innerHTML = SOURCES.map(s => `
    <a class="source-chip" href="${s.url}" target="_blank" rel="noopener noreferrer">
      <strong>${U.esc(s.name)} ↗</strong>
      <span>${U.esc(s.desc)}</span>
    </a>`).join('');

  renderTimeline();
  renderMovies();
  renderRoster();

  window.PC.sections = {
    openChronicleTab(tab) { chronicleTabs && chronicleTabs.activate(tab); },
    openVaultTab(tab) { vaultTabs && vaultTabs.activate(tab); }
  };
})();
