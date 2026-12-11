// The HUD's page structure. Panels find their elements in it by data-role, data-btn and data-modal.
import { AudioSettings } from '../audio/audioEngine';
import { BRIGHTNESS_MAX, BRIGHTNESS_MIN, loadDisplaySettings } from '../displaySettings';
import { FRAME_CAPS } from '../render/framePacing';
import { GameMap, PlayerClass } from '../sim/types';

export function hudHtml(
  map: GameMap,
  portraits: Record<PlayerClass, string>,
  audioSettings: AudioSettings,
  hasSave: boolean,
): string {
  const sortedTravel = [...map.fastTravelPoints].sort((a, b) => (a.minLevel ?? 0) - (b.minLevel ?? 0));
  const travelOptionsHtml = sortedTravel
    .map((pt) => `<option value="${pt.id}">${pt.name} · ${pt.region}</option>`)
    .join('');

  return `
      <div class="mob-hud-layer" data-role="mob-hud-layer"></div>
      <div class="damage-layer" data-role="damage-layer"></div>
      <div class="boss-cataclysm-overlay hidden" data-role="boss-cataclysm-banner"></div>
      <div class="boss-phase-banner hidden" data-role="boss-phase-banner" aria-live="assertive"></div>
      <div class="pickup-feed" data-role="pickup-feed" aria-live="polite"></div>
      <div class="guard-speech-bubble hidden" data-role="guard-bubble"></div>
      <div class="player-pin-arrow hidden" data-role="player-pin-arrow" aria-hidden="true">
        <span class="player-pin-dist" data-role="player-pin-dist">Navigating...</span>
        <svg class="player-pin-chevron" data-role="player-pin-chevron" viewBox="0 0 14 14" width="70" height="70" shape-rendering="crispEdges">
          <path d="M1 5h6V1l6 6-6 6V9H1z" fill="#56f0ff" stroke="#090c14" stroke-width="1.2" stroke-linejoin="miter"/>
          <path d="M2 6h6V3.4L11 7l-3 3.6V8H2z" fill="#b6faff"/>
        </svg>
      </div>

      <!-- TOP-CENTER AUTO-FADING ZONE ARRIVAL BANNER -->
      <div class="pixel-panel zone-banner" data-role="zone-banner" aria-live="polite">
        <div class="zone-banner-region" data-role="zone-banner-region">Region 1 · Verdant Highlands</div>
        <div class="zone-banner-title" data-role="zone-banner-title">Training Meadow</div>
        <div class="zone-banner-sub" data-role="zone-banner-sub">Zone 01 · Starter Grounds</div>
      </div>

      <!-- TOP-CENTER BOSS BAR & COMBO STREAK -->
      <div class="pixel-panel boss-bar-wrap hidden" data-role="boss-wrap">
        <div class="boss-bar-header">
          <span data-role="boss-name">🔥 IGNIS REX · INFERNO OVERLORD</span>
          <span data-role="boss-hp-text">420 / 420</span>
        </div>
        <div class="boss-bar-track"><div class="boss-bar-fill" data-role="boss-fill"></div><i class="boss-tick" data-role="boss-tick"></i><i class="boss-tick" data-role="boss-tick"></i><i class="boss-tick" data-role="boss-tick"></i></div>
        <div class="boss-phase-label" data-role="boss-phase">Opening</div>
      </div>
      <div class="pixel-panel combo-pill hidden" data-role="combo-pill">2x COMBO (+10% XP)</div>

      <!-- SINGLE CLEAN TOP-RIGHT SETTINGS / MENU BUTTON (with flashing yellow ! when AP/SP available) -->
      <div class="hud-top-right-wrap hud-interactive">
        <button type="button" class="pixel-btn" data-btn="journal">📖 Field journal</button>
        <button type="button" class="pixel-btn settings-hub-btn" data-btn="settings">
          ⚙ Settings
          <span class="upgrade-alert-bang hidden" data-role="settings-upgrade-bang" title="Unspent AP or SP available!">!</span>
        </button>
      </div>

      <div class="hud-left-stack">
        <div class="pixel-panel quest-tracker" data-role="quest-tracker">
          <div class="quest-tracker-title">📜 Ongoing Quests</div>
          <div data-role="quest-tracker-body"></div>
        </div>

        <div class="pixel-panel hud-debug hud-interactive hidden" data-role="debug-panel">
          <div class="debug-header-row">
            <span>◆ DEBUG [F3] · TELEMETRY</span>
            <button type="button" class="pixel-btn" data-btn="copy-debug" style="padding:2px 7px;font-size:9px;">📋 Copy</button>
          </div>
          <div data-role="debug-body"></div>
        </div>
      </div>

      <div class="toast-stack" data-role="toast-stack" role="status" aria-live="polite"></div>

      <!-- BOTTOM-LEFT LOCAL DIAGONAL DIAMOND MINI-MAP + TOP-RIGHT DPS METER -->
      <div class="minimap-wrap hud-interactive" data-role="minimap-wrap">
        <canvas class="minimap-canvas" data-role="minimap-canvas"></canvas>
        <div class="pixel-panel minimap-dps" data-role="minimap-dps" title="Live 5-second Player DPS">DPS 0/s</div>
        <time class="pixel-panel minimap-clock" data-role="minimap-clock">☀ 09:00</time>
        <div class="pixel-panel minimap-footer">
          <div class="minimap-identity"><span data-role="minimap-label">Training Meadow</span><small data-role="minimap-level">Lv.1–3</small></div>
          <button type="button" class="pixel-btn" style="padding:1px 5px;font-size:8px;" data-btn="toggle-minimap">[M]</button>
        </div>
        <div class="field-status" data-role="pin-status"></div>
        <div class="field-status" data-role="hunt-status"></div>
      </div>

      <!-- DOOR / NPC INTERACT PROMPT (Anchored at door/NPC in world space!) -->
      <button type="button" class="pixel-panel npc-prompt hud-interactive hidden" data-role="npc-prompt">Press [E] to talk</button>

      <div class="hud-combat-stack">
        <div class="buff-row" data-role="buff-row"></div>
        <div class="hud-debuff-dock hud-interactive" data-role="debuff-dock"></div>
        <div class="hud-skill-dock" data-role="skill-dock"></div>
        <!-- FLAT BOTTOM HERO STATUS BAR (Profile Pic | Class & Level | HP + MP | Longer EXP Bar Underneath!) -->
      <div class="pixel-panel hud-bottom-hero">
        <img class="hud-portrait" data-role="hero-portrait" src="${portraits.Warrior}" alt="Hero portrait" />
        <div class="hud-hero-id">
          <span class="hud-class-name" data-role="class-name">Warrior</span>
          <span class="hud-level-pill" data-role="level-pill">LV.1</span>
          <span class="hud-rank-badge" data-role="rank">Unranked</span>
        </div>
        <div class="hud-bars-stack">
          <div class="hud-hp-mp-row">
            <div class="hud-flat-bar">
              <span class="hud-bar-label">HP</span>
              <div class="hud-bar-track hp">
                <div class="hud-bar-fill" data-role="hp-fill"></div>
                <span class="hud-bar-inner-val" data-role="hp-value">20/20</span>
              </div>
            </div>
            <div class="hud-flat-bar">
              <span class="hud-bar-label">MP</span>
              <div class="hud-bar-track mp">
                <div class="hud-bar-fill" data-role="mp-fill"></div>
                <span class="hud-bar-inner-val" data-role="mp-value">40/40</span>
              </div>
            </div>
          </div>
          <div class="hud-exp-wide-row">
            <span class="hud-bar-label">EXP</span>
            <div class="hud-bar-track xp wide">
              <div class="hud-bar-fill" data-role="xp-fill"></div>
              <span class="hud-bar-inner-val" data-role="xp-value">0/25 EXP (25 remaining)</span>
            </div>
          </div>
        </div>
        <div class="hud-hero-meta">
          <span data-role="gold-value">🪙 60G</span>
          <button type="button" class="hud-ap-link hud-interactive" aria-label="Open Stats and Skills" data-btn="hero-skills" data-role="ap-sp-hint">+3 AP · +1 SP [K]</button>
        </div>
      </div>
      </div>

      <!-- MAIN MENU MODAL (Multi-step: Login/Register FIRST -> Ready or Class Select -> Character Design Studio) -->
      <div class="modal-backdrop hud-interactive" data-modal="menu" role="dialog" aria-modal="true" aria-label="Main Menu">
        <div class="pixel-panel main-menu-card">
          <div class="menu-title">SigmaStory</div>
          <div class="menu-subtitle">The Frontier · Brineglass Reach &amp; Dusk Orrery</div>
          <div class="auth-panel" data-role="menu-auth-box"></div>
          <div class="auth-status" data-role="menu-auth-status"></div>

          <!-- STEP 1: AUTH / GUEST ENTRY -->
          <div data-menu-step="auth" class="menu-step-box">
            <div style="font-size:11px;color:var(--hud-muted);text-align:center;">
              Sign in to continue your saved adventure, or <strong style="color:var(--gold);">Register</strong> a new account to choose your Class &amp; design your Hero!
            </div>
            <div class="menu-actions">
              <button type="button" class="pixel-btn" data-btn="guest-create">Play as Guest</button>
              <button type="button" class="pixel-btn" data-btn="guest-resume" ${hasSave ? '' : 'hidden'}>Continue local hero</button>
              <button type="button" class="pixel-btn" data-btn="open-settings-from-menu">⚙ Settings</button>
            </div>
          </div>

          <!-- STEP 1B: SIGNED-IN ACCOUNT HUB -->
          <div data-menu-step="ready" class="menu-step-box hidden">
            <div class="menu-ready-summary" data-role="menu-ready-summary"></div>
            <div class="menu-actions">
              <button type="button" class="pixel-btn primary" data-btn="continue-game" style="padding:10px 22px;font-size:13px;${hasSave ? '' : 'display:none;'}">⏯ Continue Save</button>
              <button type="button" class="pixel-btn primary" data-btn="goto-class-select" style="padding:10px 22px;font-size:13px;">✨ Create New Character</button>
              <button type="button" class="pixel-btn" data-btn="open-settings-from-menu-ready">⚙ Settings</button>
            </div>
          </div>

          <!-- STEP 2: CLASS SELECTION -->
          <div data-menu-step="class" class="menu-step-box hidden">
            <div class="menu-step-header">Step 1 / 2 · Choose Your Class</div>
            <div class="class-grid">
              <button type="button" class="class-card selected" data-pick-class="Warrior" aria-pressed="true">
                <img class="class-portrait-lg" data-menu-portrait="Warrior" src="${portraits.Warrior}" alt="Warrior class portrait" />
                <div class="class-card-name">Warrior</div>
                <div class="class-card-role">STR Melee Vanguard · High Armor</div>
                <div class="class-card-skills">Sword Slash · Flaming Slash<br>Vanguard Charge · Titan War Cry</div>
              </button>
              <button type="button" class="class-card" data-pick-class="Mage" aria-pressed="false">
                <img class="class-portrait-lg" data-menu-portrait="Mage" src="${portraits.Mage}" alt="Mage class portrait" />
                <div class="class-card-name">Mage</div>
                <div class="class-card-role">INT Arcane Caster · AoE Burst</div>
                <div class="class-card-skills">Arcane Bolt · Fireball Nova<br>Frost Blink · Chain Lightning</div>
              </button>
              <button type="button" class="class-card" data-pick-class="Archer" aria-pressed="false">
                <img class="class-portrait-lg" data-menu-portrait="Archer" src="${portraits.Archer}" alt="Archer class portrait" />
                <div class="class-card-name">Archer</div>
                <div class="class-card-role">DEX Marksman · High Crit & Speed</div>
                <div class="class-card-skills">Quick Shot · Blazing Volley<br>Vault Shot · Rain of Arrows</div>
              </button>
            </div>
            <div class="menu-actions">
              <button type="button" class="pixel-btn" data-btn="back-from-class">← Back</button>
              <button type="button" class="pixel-btn primary" data-btn="goto-design" style="padding:10px 24px;font-size:13px;">Customize Character →</button>
            </div>
          </div>

          <!-- STEP 3: CHARACTER DESIGN STUDIO -->
          <div data-menu-step="design" class="menu-step-box hidden">
            <div class="menu-step-header">Step 2 / 2 · Design Your Hero (Starts in Torn Rags)</div>
            <div data-role="designer-body"></div>
            <div class="menu-actions">
              <button type="button" class="pixel-btn" data-btn="back-to-class">← Back to Classes</button>
              <button type="button" class="pixel-btn primary" data-btn="start-game" style="padding:10px 26px;font-size:13px;">▶ Enter World</button>
            </div>
          </div>
        </div>
      </div>

      <!-- SPLIT PAPERDOLL (LEFT) + 1x1 SQUARE INVENTORY GRID (RIGHT) MODAL -->
      <div class="modal-backdrop inv-modal-backdrop hud-interactive hidden" data-modal="inventory" role="dialog" aria-modal="true" aria-label="Inventory and Equipment">
        <div class="inv-split-shell" data-role="inv-body"></div>
        <div class="pixel-panel inv-hover-tooltip hidden" data-role="inv-tooltip" role="tooltip"></div>
      </div>

      <!-- CHARACTER STATS (AP) & ARCH SIGMA SKILLS (SP) MODAL -->
      <div class="modal-backdrop hud-interactive hidden" data-modal="character" role="dialog" aria-modal="true" aria-label="Stats and Arch Sigma Skills">
        <div class="pixel-panel dialog-card skills-dialog">
          <div class="dialog-header">
            <span class="dialog-title">⭐ Stats (AP) &amp; Arch Sigma Skills (SP)</span>
            <button type="button" class="pixel-btn" data-btn="close-modal">Close [K]</button>
          </div>
          <div data-role="char-body"></div>
        </div>
      </div>

      <!-- QUEST LOG MODAL -->
      <div class="modal-backdrop hud-interactive hidden" data-modal="quests" role="dialog" aria-modal="true" aria-label="Quest Log">
        <div class="pixel-panel dialog-card">
          <div class="dialog-header">
            <span class="dialog-title">📜 Quest Log</span>
            <button type="button" class="pixel-btn" data-btn="close-modal">Close [V]</button>
          </div>
          <div data-role="quest-body"></div>
        </div>
      </div>

      <!-- UNIFIED SETTINGS / GAME MENU / KEYBINDS MODAL -->
      <div class="modal-backdrop hud-interactive hidden" data-modal="settings" role="dialog" aria-modal="true" aria-label="Game Menu and Settings">
        <div class="pixel-panel dialog-card" style="max-width:560px;">
          <div class="dialog-header">
            <span class="dialog-title">⚙ Menu &amp; Settings</span>
            <button type="button" class="pixel-btn" data-btn="close-settings">Done [ESC]</button>
          </div>
          <div class="tab-bar">
            <button type="button" class="tab-btn active" data-settings-tab="menu">🧭 Menu</button>
            <button type="button" class="tab-btn" data-settings-tab="keybinds">⌨ Keybinds</button>
            <button type="button" class="tab-btn" data-settings-tab="audio">🔊 Audio</button>
            <button type="button" class="tab-btn" data-settings-tab="video">🖥 Video</button>
          </div>

          <div data-role="settings-pane-menu" class="menu-hub-grid">
            <button type="button" class="pixel-btn hub-tile-btn" data-btn="inventory">🎒 Bag & Equipment</button>
            <button type="button" class="pixel-btn hub-tile-btn" data-btn="character">
              ⭐ Stats (AP) & Skills (SP)
              <span class="upgrade-alert-bang hidden" data-role="stats-upgrade-bang" title="Unspent AP or SP available!">!</span>
            </button>
            <button type="button" class="pixel-btn hub-tile-btn" data-btn="quests">📜 Quest Log</button>
            <button type="button" class="pixel-btn hub-tile-btn" data-btn="town">🏘 Fast-Travel Havenbrook</button>
            <button type="button" class="pixel-btn primary hub-tile-btn hidden" data-btn="open-admin-settings">👑 Admin Database (SQLite)</button>
            <button type="button" class="pixel-btn primary hub-tile-btn" data-btn="save-now">💾 Save Progress to DB</button>
            <div class="admin-travel-bar hidden" data-role="settings-admin-travel-wrap" style="grid-column:1 / -1;">
              <span style="font-size:10px;font-weight:900;color:var(--gold);white-space:nowrap;">👑 Admin Fast Travel</span>
              <select class="pixel-input" data-role="settings-admin-travel-select" style="flex:1;min-width:170px;">${travelOptionsHtml}</select>
              <button type="button" class="pixel-btn primary" data-btn="settings-admin-travel-go">⚡ Warp</button>
            </div>
            <button type="button" class="pixel-btn hub-tile-btn" data-btn="return-main-menu" style="grid-column:1 / -1;">🏠 Return to Main Menu</button>
          </div>

          <div data-role="settings-pane-keybinds" class="hidden"></div>

          <div data-role="settings-pane-audio" class="hidden" style="display:flex;flex-direction:column;gap:10px;">
            <label class="settings-row">
              <span>Master Volume</span>
              <input type="range" min="0" max="100" value="${Math.round(audioSettings.master * 100)}" data-setting="master" />
            </label>
            <label class="settings-row">
              <span>BGM Music Volume</span>
              <input type="range" min="0" max="100" value="${Math.round(audioSettings.bgm * 100)}" data-setting="bgm" />
            </label>
            <label class="settings-row">
              <span>Hit & Combat SFX</span>
              <input type="range" min="0" max="100" value="${Math.round(audioSettings.sfx * 100)}" data-setting="sfx" />
            </label>
          </div>

          <div data-role="settings-pane-video" class="hidden" style="display:flex;flex-direction:column;gap:10px;">
            <div class="settings-row">
              <span>Display Mode</span>
              <div style="display:flex;gap:6px;">
                <button type="button" class="pixel-btn primary" data-setting-display="windowed">Windowed</button>
                <button type="button" class="pixel-btn" data-setting-display="fullscreen">Full Screen</button>
              </div>
            </div>
            <label class="settings-row">
              <span>Render Resolution</span>
              <select data-setting="resolution" class="pixel-input">
                <option value="auto" selected>Auto (Fit Window)</option>
                <option value="1920x1080">1920 × 1080 (Full HD)</option>
                <option value="1600x900">1600 × 900 (HD+)</option>
                <option value="1280x720">1280 × 720 (HD)</option>
                <option value="1024x576">1024 × 576 (Compact)</option>
                <option value="960x540">960 × 540 (Retro)</option>
                <option value="800x600">800 × 600 (Classic)</option>
              </select>
            </label>
            <label class="settings-row">
              <span>Pixel Filter Scale</span>
              <select data-setting="pixelScale" class="pixel-input">
                <option value="1">1x Sharp (Native)</option>
                <option value="2" selected>2x Crisp Pixel (Recommended)</option>
                <option value="2.5">2.5x Retro Pixel</option>
                <option value="3">3x Chunky Retro</option>
              </select>
            </label>
            <label class="settings-row">
              <span>Frame Rate</span>
              <select data-setting="frameCap" class="pixel-input">
                ${FRAME_CAPS.map(c => `<option value="${c}"${c === loadDisplaySettings().frameCap ? ' selected' : ''}>${c === 0 ? 'Unlimited' : `${c} FPS`}</option>`).join('')}
              </select>
            </label>
            <div class="settings-hint">Unlimited runs at your display's refresh rate.</div>
            <label class="settings-row">
              <span>Brightness <strong data-role="brightness-value">${loadDisplaySettings().brightness}%</strong></span>
              <input type="range" min="${BRIGHTNESS_MIN}" max="${BRIGHTNESS_MAX}" step="5" value="${loadDisplaySettings().brightness}" data-setting="brightness" />
            </label>
            <div class="settings-row">
              <span>Dynamic Soft Shadows</span>
              <button type="button" class="pixel-btn" data-setting-toggle="shadows">ON</button>
            </div>
            <div class="settings-row">
              <span>Combat Screen Shake</span>
              <button type="button" class="pixel-btn" data-setting-toggle="shake">ON</button>
            </div>
          </div>

          <div class="settings-apply-bar hidden" data-role="settings-apply-bar">
            <span class="settings-apply-status" data-role="settings-apply-status">Adjust settings, then click Apply.</span>
            <button type="button" class="pixel-btn primary" data-btn="apply-settings">✓ Apply</button>
          </div>
        </div>
      </div>

      <!-- ADMIN DATABASE CONSOLE MODAL (admin role only) -->
      <div class="modal-backdrop hud-interactive hidden" data-modal="journal" role="dialog" aria-modal="true" aria-label="Field journal">
        <div class="pixel-panel dialog-card field-guide">
          <div class="dialog-header"><span class="dialog-title">Field journal</span><button type="button" class="pixel-btn" data-btn="close-modal">Close</button></div>
          <div data-role="field-guide"></div>
        </div>
      </div>
      <div class="modal-backdrop hud-interactive hidden" data-modal="admin" role="dialog" aria-modal="true" aria-label="Admin Database Console">
        <div class="pixel-panel dialog-card admin-dialog">
          <div class="dialog-header">
            <span class="dialog-title">👑 Admin Database Console (SQLite)</span>
            <div style="display:flex;gap:6px;">
              <button type="button" class="pixel-btn" data-btn="refresh-admin">↻ Refresh DB</button>
              <button type="button" class="pixel-btn" data-btn="close-admin">Close [F9]</button>
            </div>
          </div>
          <div data-role="admin-body"></div>
        </div>
      </div>

      <!-- NPC DIALOGUE, QUESTS & SHOP MODAL -->
      <div class="modal-backdrop hud-interactive hidden" data-modal="npc" role="dialog" aria-modal="true" aria-label="Town NPC Dialogue">
        <div class="pixel-panel dialog-card">
          <div class="dialog-header">
            <span class="dialog-title" data-role="npc-title">Town NPC</span>
            <button type="button" class="pixel-btn" data-btn="close-modal">Leave [ESC]</button>
          </div>
          <div data-role="npc-body"></div>
        </div>
      </div>

      <!-- MINECRAFT-STYLE DEATH SCREEN (Faded Background + Pirate Skull + Respawn / Main Menu) -->
      <div class="modal-backdrop death-backdrop hud-interactive hidden" data-modal="dead" role="dialog" aria-modal="true" aria-label="You Died">
        <div class="pixel-panel death-card">
          <div class="death-skull-wrap" aria-hidden="true">
            <svg class="pirate-skull-svg" viewBox="0 0 64 64" width="84" height="84">
              <!-- Crossbones -->
              <path d="M10 14 L54 50 M54 14 L10 50" stroke="#11131a" stroke-width="9" stroke-linecap="square"/>
              <path d="M10 14 L54 50 M54 14 L10 50" stroke="#e9eef7" stroke-width="5" stroke-linecap="square"/>
              <circle cx="9" cy="13" r="4.5" fill="#e9eef7" stroke="#11131a" stroke-width="2"/>
              <circle cx="55" cy="13" r="4.5" fill="#e9eef7" stroke="#11131a" stroke-width="2"/>
              <circle cx="9" cy="51" r="4.5" fill="#e9eef7" stroke="#11131a" stroke-width="2"/>
              <circle cx="55" cy="51" r="4.5" fill="#e9eef7" stroke="#11131a" stroke-width="2"/>
              <!-- Pirate Skull Cranium -->
              <rect x="17" y="10" width="30" height="26" rx="6" fill="#f4f7ff" stroke="#11131a" stroke-width="3"/>
              <!-- Red Pirate Bandana -->
              <path d="M16 17 L48 17 L46 10 L18 10 Z" fill="#d92b3a" stroke="#11131a" stroke-width="2.5"/>
              <rect x="46" y="13" width="6" height="4" fill="#d92b3a" stroke="#11131a" stroke-width="1.5"/>
              <!-- Jaw & Teeth -->
              <rect x="22" y="34" width="20" height="10" rx="2" fill="#f4f7ff" stroke="#11131a" stroke-width="3"/>
              <rect x="27" y="37" width="2" height="6" fill="#11131a"/>
              <rect x="31" y="37" width="2" height="6" fill="#11131a"/>
              <rect x="35" y="37" width="2" height="6" fill="#11131a"/>
              <!-- Eye Patch & Glowing Socket -->
              <rect x="22" y="21" width="7" height="7" fill="#11131a"/>
              <line x1="17" y1="18" x2="36" y2="25" stroke="#11131a" stroke-width="2.5"/>
              <rect x="35" y="21" width="7" height="7" fill="#11131a"/>
              <rect x="37" y="23" width="3" height="3" fill="#ff4d5a"/>
              <!-- Nose cavity -->
              <rect x="30" y="29" width="4" height="4" fill="#11131a"/>
            </svg>
          </div>
          <div class="death-title">YOU DIED!</div>
          <div class="death-cause" data-role="death-cause">Slain in battle</div>
          <div class="death-actions">
            <button type="button" class="pixel-btn primary death-btn" data-btn="death-respawn">↺ Respawn</button>
            <button type="button" class="pixel-btn death-btn" data-btn="death-menu">🏠 Main Menu</button>
          </div>
        </div>
      </div>
    `;
}
