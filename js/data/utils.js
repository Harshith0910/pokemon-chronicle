(function () {
  'use strict';
  window.PC = window.PC || {};

  const ART = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
  const ART_SHINY = id => `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${id}.png`;
  const TRAINER = slug => `https://play.pokemonshowdown.com/sprites/trainers/${slug}.png`;

  function esc(str) {
    return String(str ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  const STARTER_ICON = {
    grass: '<svg viewBox="0 0 24 24" fill="#00C853" stroke="#111" stroke-width="2" stroke-linejoin="round"><path d="M12 3C7 5 4 10 5 16c6 1 11-2 13-7 1-3 0-5-6-6Z"/><path d="M5 16c3-3 6-5 10-7" fill="none"/></svg>',
    fire: '<svg viewBox="0 0 24 24" fill="#FF7B00" stroke="#111" stroke-width="2" stroke-linejoin="round"><path d="M12 2c2.5 4 6 6.5 6 11a6 6 0 1 1-12 0c0-3 2-5 3-7 0 2 1 3 2 3 0-2.5.5-5 1-7Z"/></svg>',
    water: '<svg viewBox="0 0 24 24" fill="#00D1FF" stroke="#111" stroke-width="2" stroke-linejoin="round"><path d="M12 3c4 5.5 7 9 7 12.5a7 7 0 1 1-14 0C5 12 8 8.5 12 3Z"/></svg>'
  };

  function fallbackHTML(label, sub, iconType) {
    const bgMap = { grass: '#C8FFBC', fire: '#FFD2B5', water: '#BFEFFF' };
    const style = iconType && bgMap[iconType] ? ` style="background:${bgMap[iconType]};"` : '';
    const icon = iconType && STARTER_ICON[iconType] ? STARTER_ICON[iconType] : '';
    return `<div class="fallback-badge"${style}>${icon}${esc(label)}<span>${esc(sub || 'OFFICIAL')}</span></div>`;
  }

  function imgWithFallback(src, alt, cls, fbLabel, fbSub) {
    const safeLabel = esc(String(fbLabel || 'PKMN').replace(/['"]/g, ''));
    const safeSub = esc(String(fbSub || 'REF').replace(/['"]/g, ''));
    return `<img src="${src}" alt="${esc(alt)}" class="${cls || ''}" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.outerHTML='<div class=&quot;fallback-badge&quot;>${safeLabel}<span>${safeSub}</span></div>';" />`;
  }

  const TYPE_STYLE = {
    normal:   { bg: '#C6C6A7', fg: '#111' },
    fire:     { bg: '#FF7B29', fg: '#111' },
    water:    { bg: '#3B9DFF', fg: '#fff' },
    electric: { bg: '#FFD60A', fg: '#111' },
    grass:    { bg: '#6CE04D', fg: '#111' },
    ice:      { bg: '#6FE3EC', fg: '#111' },
    fighting: { bg: '#E03C31', fg: '#fff' },
    poison:   { bg: '#B44CE0', fg: '#fff' },
    ground:   { bg: '#E0B961', fg: '#111' },
    flying:   { bg: '#8AA8FF', fg: '#111' },
    psychic:  { bg: '#FF4F93', fg: '#fff' },
    bug:      { bg: '#9DC922', fg: '#111' },
    rock:     { bg: '#C2AA5E', fg: '#111' },
    ghost:    { bg: '#7357A8', fg: '#fff' },
    dragon:   { bg: '#5B3DF5', fg: '#fff' },
    dark:     { bg: '#594A42', fg: '#fff' },
    steel:    { bg: '#B4BFD1', fg: '#111' },
    fairy:    { bg: '#FFA6D5', fg: '#111' }
  };

  function typeChipHTML(t) {
    const st = TYPE_STYLE[t] || { bg: '#FFF8E7', fg: '#111' };
    return `<span class="type-chip" style="background:${st.bg};color:${st.fg};">${esc(t)}</span>`;
  }

  function showToast(msg) {
    const old = document.querySelector('.toast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2300);
  }

  function moveGlide(container, glideEl, activeEl) {
    if (!container || !glideEl || !activeEl) return;
    const cRect = container.getBoundingClientRect();
    const aRect = activeEl.getBoundingClientRect();
    const x = aRect.left - cRect.left;
    glideEl.style.width = `${Math.round(aRect.width)}px`;
    glideEl.style.transform = `translate3d(${Math.round(x)}px, 0, 0)`;
  }

  window.PC.utils = {
    ART, ART_SHINY, TRAINER, esc, fallbackHTML, imgWithFallback,
    TYPE_STYLE, typeChipHTML, showToast, moveGlide
  };
})();
