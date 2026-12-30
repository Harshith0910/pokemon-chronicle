/* ============================================================================
   POKÉCHRONICLE v2 — APP BOOTSTRAP, PILL NAV & GLOBAL SEARCH
   ============================================================================ */
(function () {
  'use strict';
  const U = window.PC.utils;
  const M = window.PC.modal;

  const navTabs = document.getElementById('navTabs');
  const navGlide = document.getElementById('navGlide');
  const navLinks = Array.from(document.querySelectorAll('.nav-link'));
  const sectionIds = ['home', 'chronicle', 'vault', 'pokedex'];
  const sections = sectionIds.map(id => document.getElementById(id)).filter(Boolean);
  const progressBar = document.getElementById('scrollProgress');

  let activeIdx = 0;

  function setActiveSection(idx) {
    if (idx < 0 || idx >= navLinks.length) return;
    activeIdx = idx;
    navLinks.forEach((lnk, i) => lnk.classList.toggle('active', i === idx));
    U.moveGlide(navTabs, navGlide, navLinks[idx]);
    if (window.PC.setBackgroundTheme) window.PC.setBackgroundTheme(idx);
  }

  navLinks.forEach((lnk, idx) => {
    lnk.addEventListener('click', () => setActiveSection(idx));
  });

  // Smooth scroll progress + section theme tracking
  function onScroll() {
    const scrollMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (progressBar) {
      progressBar.style.transform = `scaleX(${Math.min(1, Math.max(0, window.scrollY / scrollMax))})`;
    }
    const probe = window.scrollY + window.innerHeight * 0.34;
    let pick = 0;
    for (let i = 0; i < sections.length; i++) {
      if (probe >= sections[i].offsetTop) pick = i;
    }
    if (pick !== activeIdx) setActiveSection(pick);
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => U.moveGlide(navTabs, navGlide, navLinks[activeIdx]));

  // Initial measure after webfonts load
  requestAnimationFrame(() => setActiveSection(0));
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => U.moveGlide(navTabs, navGlide, navLinks[activeIdx]));
  }

  // Morphing Expand-on-Click Global Search Pill
  const searchPill = document.getElementById('searchPill');
  const searchTrigger = document.getElementById('searchTrigger');
  const searchInput = document.getElementById('globalSearchInput');
  const searchClear = document.getElementById('searchClear');
  const searchDrop = document.getElementById('searchDrop');

  function openSearch() {
    searchPill.classList.add('open');
    setTimeout(() => searchInput.focus(), 120);
  }

  function closeSearch() {
    searchPill.classList.remove('open');
    searchInput.value = '';
    searchDrop.classList.remove('visible');
    searchDrop.innerHTML = '';
  }

  function runGlobalSearch() {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) {
      searchDrop.classList.remove('visible');
      searchDrop.innerHTML = '';
      return;
    }

    const hits = [];

    // 1. Live 1,028 Pokédex hits
    if (window.PC.pokedex) {
      window.PC.pokedex.searchQuick(q, 5).forEach(p => {
        hits.push({
          title: `#${String(p.id).padStart(4, '0')} ${p.name}`,
          meta: `National Pokédex • Gen ${p.gen}`,
          tag: 'DEX',
          action: () => {
            document.getElementById('pokedex').scrollIntoView({ behavior: 'smooth' });
            M.openPokemonModal(p.id);
          }
        });
      });
    }

    // 2. Movies
    window.PC.MOVIES_DATA.filter(m => `${m.num} ${m.title} ${m.hook}`.toLowerCase().includes(q)).slice(0, 3).forEach(m => {
      hits.push({
        title: `${m.num}: ${m.title}`,
        meta: `JP: ${m.dateJP}`,
        tag: 'FILM',
        action: () => {
          document.getElementById('vault').scrollIntoView({ behavior: 'smooth' });
          window.PC.sections.openVaultTab('vaultMoviesPanel');
          M.openInfoModal({
            title: `${m.num} — ${m.title}`,
            badges: [{ text: `JP: ${m.dateJP}`, cls: 'b-movie' }],
            artId: m.artId, text: m.hook, meta: `Japanese: ${m.jp}`,
            link: 'https://en.wikipedia.org/wiki/List_of_Pok%C3%A9mon_films'
          });
        }
      });
    });

    // 3. Manga Arcs
    window.PC.MANGA_DATA.filter(g => `${g.num} ${g.title} ${g.heroes}`.toLowerCase().includes(q)).slice(0, 2).forEach(g => {
      hits.push({
        title: `${g.num}: ${g.title}`,
        meta: g.years,
        tag: 'MANGA',
        action: () => {
          document.getElementById('vault').scrollIntoView({ behavior: 'smooth' });
          window.PC.sections.openVaultTab('vaultMangaPanel');
          M.openInfoModal({
            title: `${g.num}: ${g.title}`,
            badges: [{ text: g.years, cls: 'b-manga' }],
            artId: g.artId, text: g.summary, meta: `Leads: ${g.heroes}`,
            link: 'https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9mon_Adventures'
          });
        }
      });
    });

    // 4. Timeline Events
    window.PC.TIMELINE_DATA.filter(t => `${t.date} ${t.title} ${t.summary}`.toLowerCase().includes(q)).slice(0, 3).forEach(t => {
      hits.push({
        title: t.title,
        meta: t.date,
        tag: 'ERA',
        action: () => {
          document.getElementById('chronicle').scrollIntoView({ behavior: 'smooth' });
          window.PC.sections.openChronicleTab('chronicleTimelinePanel');
          M.openInfoModal({
            title: t.title,
            badges: [{ text: t.date, cls: 'b-milestone' }],
            artId: t.labelOverride ? null : t.artId,
            customBadge: t.labelOverride, iconType: t.iconType,
            text: t.summary, meta: t.meta, link: t.src
          });
        }
      });
    });

    // 5. Heroes & Icons
    window.PC.ROSTER_DATA.filter(r => `${r.name} ${r.role} ${r.tags.join(' ')}`.toLowerCase().includes(q)).slice(0, 3).forEach(r => {
      hits.push({
        title: r.name,
        meta: r.role,
        tag: 'ICON',
        action: () => {
          document.getElementById('vault').scrollIntoView({ behavior: 'smooth' });
          window.PC.sections.openVaultTab('vaultRosterPanel');
          if (r.group === 'pokemon' && r.dex.startsWith('#')) M.openPokemonModal(Number(r.dex.slice(1)));
          else M.openInfoModal({ title: r.name, badges: [{ text: r.gen, cls: 'b-movie' }], artId: r.customBadge ? null : r.artId, customBadge: r.customBadge, iconType: r.iconType, text: r.desc, meta: r.role });
        }
      });
    });

    if (!hits.length) {
      searchDrop.innerHTML = `<div style="padding:12px;text-align:center;font-family:var(--font-mono);font-size:0.74rem;font-weight:700;color:#555;">No matches for "${U.esc(searchInput.value.trim())}"</div>`;
    } else {
      searchDrop.innerHTML = hits.map((h, i) => `
        <button class="sdrop-item" data-hit="${i}">
          <div>
            <div class="sdrop-name">${U.esc(h.title)}</div>
            <div class="sdrop-meta">${U.esc(h.meta)}</div>
          </div>
          <span class="sdrop-tag">${U.esc(h.tag)}</span>
        </button>`).join('');
      searchDrop.querySelectorAll('.sdrop-item').forEach(btn => {
        btn.addEventListener('click', () => {
          const hit = hits[Number(btn.dataset.hit)];
          closeSearch();
          hit.action();
        });
      });
    }
    searchDrop.classList.add('visible');
  }

  searchTrigger.addEventListener('click', () => {
    if (!searchPill.classList.contains('open')) openSearch();
    else searchInput.focus();
  });
  searchClear.addEventListener('click', closeSearch);
  searchInput.addEventListener('input', runGlobalSearch);

  document.addEventListener('click', e => {
    if (!searchPill.contains(e.target) && !searchDrop.contains(e.target)) {
      if (!searchInput.value.trim()) searchPill.classList.remove('open');
      searchDrop.classList.remove('visible');
    }
  });

  document.addEventListener('keydown', e => {
    if ((e.key === '/' || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) && document.activeElement.tagName !== 'INPUT') {
      e.preventDefault();
      openSearch();
    } else if (e.key === 'Escape' && searchPill.classList.contains('open')) {
      closeSearch();
    }
  });

  // Footer Verified Sources toggle drawer
  const sourcesBtn = document.getElementById('sourcesToggleBtn');
  const sourcesDrawer = document.getElementById('sourcesDrawer');
  if (sourcesBtn && sourcesDrawer) {
    sourcesBtn.addEventListener('click', () => {
      const open = sourcesDrawer.classList.toggle('open');
      sourcesBtn.textContent = open ? 'HIDE SOURCES ▴' : 'VERIFIED SOURCES ▾';
    });
  }
})();
