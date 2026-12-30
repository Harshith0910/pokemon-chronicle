# PokéChronicle

An interactive, Neo-Brutalist comic-style Pokémon archive (1996–2027) featuring a **60,000-particle WebGL2 Transform Feedback 3D Poké Ball**, a vibrant always-moving anime-inspired dynamic background, a floating **pill-shaped navigation bar** with instant global search, and a live **National Pokédex (#0001–#1028)** powered by PokéAPI v2.

Zero build step. Zero npm dependencies. Works offline out of the box (live PokéAPI data requires internet) and deploys straight to **GitHub Pages**.

---

## Highlights

- **60,000-Particle Interactive 3D Poké Ball (`js/modules/pokeball.js`)**
  - Pure WebGL2 Transform Feedback GPU physics (`gl.transformFeedbackVaryings`) with persistent 3D positions, velocities, curl-noise vortex ribbons, capsule cursor-sweep detection, spring recovery, depth-tested solid sculptural shell, and additive bloom pass for flying sparks.
  - Switchable **5 Poké Ball skins** (*Poké, Great, Ultra, Master, Premier*) with radial morph bursts.
  - Density selector (**30K / 60K / 90K** GPU particles), **Sweep / Orbit** modes, click **shockwave bursts**, live FPS HUD, and automatic **WebGL1 fallback** for older GPUs/browsers.
- **Vibrant Dynamic Anime Background (`js/modules/background.js`)**
  - Flowing comic-energy aura waves, animated Ben-Day halftone sheen, floating 4-point shiny sparkles, and smooth palette transitions tied to the active section.
- **Floating Pill Navigation Bar**
  - Centered glass-comic pill bar with a gliding active indicator across the **4 core sections** and a morphing search pill (`/` or `Ctrl+K`) that searches all 1,028 Pokémon, timeline milestones, films, manga arcs, and characters simultaneously.
- **4 Concise Sections**
  1. **Home** — Hero showcase + 60K-particle interactive Poké Ball stage & verified stats.
  2. **Chronicle** — Tabbed **Master Release Timeline** (1996–2027) & **In-Universe Lore** events.
  3. **Vault** — Tabbed archive of **25 Films**, **18 Manga Arcs** (16 *Pokémon Adventures* + 2 pioneers), and **Heroes, Villains & Iconic Pokémon**.
  4. **Pokédex** — Complete National Pokédex (**#0001–#1025** live from PokéAPI v2 with official artwork, shiny toggle, cries, base stats & flavor texts + **2026 Gen X starters #1026 Browt, #1027 Pombon, #1028 Gecqua**).

---

## Project Structure

```text
pokemon-chronicle/
├── index.html
├── README.md
├── LICENSE
├── .gitignore
├── .nojekyll
├── assets/
│   └── favicon.svg
├── css/
│   ├── tokens.css          # Color palette, typography, shadows & radii
│   ├── animations.css      # Keyframes, comic pop effects & transitions
│   └── styles.css          # Pill nav, 4 sections, Pokédex grid & modal
└── js/
    ├── data/
    │   ├── timeline.js     # Real-world 1996–2027 release ledger
    │   ├── lore.js         # Canonical in-universe anime backstory
    │   ├── movies.js       # M01–M23, Detective Pikachu & 2027 Wild Card
    │   ├── manga.js        # 16 Adventures arcs + pioneer series
    │   ├── roster.js       # Curated heroes, holders, villains & icons
    │   └── sources.js      # Credible public reference sources
    ├── modules/
    │   ├── background.js   # Vibrant flowing comic/anime canvas engine
    │   ├── pokeball.js     # 60K-particle WebGL2 TF (+ WebGL1 fallback)
    │   ├── modal.js        # Comic dossier & Pokédex modal viewer
    │   ├── sections.js     # Chronicle & Vault tabbed renderers
    │   └── pokedex.js      # Live PokéAPI v2 1,028-entry engine + cache
    └── app.js              # Pill nav indicator, global search & bootstrap
```

---

## Run Locally (VS Code)

1. Extract `pokemon-chronicle/` and open the folder in VS Code.
2. Either double-click `index.html` (all classic `<script defer>` scripts work directly over `file://`), **or** launch via the **Live Server** extension / Python:
   ```bash
   python -m http.server 8000
   ```
   and visit `http://localhost:8000`.

---

## Push Directly to GitHub & Enable GitHub Pages

```bash
cd pokemon-chronicle
git init
git add .
git commit -m "Initial commit: PokéChronicle v2 with 60K-particle WebGL2 Poké Ball"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

To host it live for free:
1. Open your GitHub repository → **Settings** → **Pages**.
2. Under **Build and deployment → Source**, pick **Deploy from a branch**, select **`main`** and **`/ (root)`**, then click **Save**.
3. Wait ~60 seconds (`.nojekyll` is already included) and your site is live at `https://<your-username>.github.io/<your-repo>/`.

---

## Data Sources & Credits

- **PokéAPI v2** (`pokeapi.co`) — live species data, base stats, cries, types & English flavor text for #0001–#1025.
- **PokeAPI Official Sprites** (`github.com/PokeAPI/sprites`) — Ken Sugimori normal & shiny official artwork.
- **Pokémon Showdown Sprites** (`play.pokemonshowdown.com/sprites/trainers/`) — classic game Trainer sprites.
- **Bulbapedia, Wikipedia, The Pokémon Company Press Site, PokémonDB, Serebii & Crunchyroll** — chronology, film slate & Adventures arc verification.

Unofficial fan reference archive. Pokémon © Nintendo / Creatures Inc. / GAME FREAK inc.
