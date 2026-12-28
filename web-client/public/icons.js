/**
 * Custom SVG Icon System — Werewolf Game
 * All icons are vector-based with hover animations and glow effects
 * NO EMOJI used — pure SVG/CSS art
 */

const Icons = {

  /**
   * 🐺 Werewolf Icon — Sharp, aggressive, glowing red eyes
   */
  werewolf: (size = 28, glowing = false) => {
    const glow = glowing ? 'filter: drop-shadow(0 0 10px #ff1e4d);' : '';
    return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg" style="${glow}" class="icon-wolf">
      <!-- Outer fur/mane backdrop -->
      <path d="M16 2 Q22 6 26 14 Q28 22 24 28 Q20 31 16 30 Q12 31 8 28 Q4 22 6 14 Q10 6 16 2Z" fill="#0f0505" stroke="#3a0a0a" stroke-width="1"/>
      <!-- Ears -->
      <path d="M12 4 L6 2 L9 10Z" fill="#1a0a0a" stroke="#4a0d0d" stroke-width="0.5"/>
      <path d="M20 4 L26 2 L23 10Z" fill="#1a0a0a" stroke="#4a0d0d" stroke-width="0.5"/>
      <path d="M11 5 L7 3 L9 9Z" fill="#8b0000"/>
      <path d="M21 5 L25 3 L23 9Z" fill="#8b0000"/>
      <!-- Inner Head structure -->
      <path d="M16 8 L10 14 L12 20 L16 24 L20 20 L22 14 Z" fill="#1a0a0a"/>
      <!-- Brow / angry arches -->
      <path d="M16 11 Q12 9 8 13" stroke="#8b0000" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M16 11 Q20 9 24 13" stroke="#8b0000" stroke-width="1.5" stroke-linecap="round"/>
      <!-- Eyes — glowing red and menacing -->
      <path d="M10 14 L14 15 L11 16 Z" fill="#ff1e4d"/>
      <path d="M22 14 L18 15 L21 16 Z" fill="#ff1e4d"/>
      <circle cx="12.5" cy="15" r="1" fill="#fff" opacity="0.6"/>
      <circle cx="19.5" cy="15" r="1" fill="#fff" opacity="0.6"/>
      <!-- Snout -->
      <path d="M14 17 L16 24 L18 17 Z" fill="#2a0a0a"/>
      <!-- Nose -->
      <path d="M15 23 Q16 22 17 23 L16 25 Z" fill="#ff1e4d" opacity="0.5"/>
      <!-- Fangs protruding -->
      <path d="M13 22 L12 28 L14 24Z" fill="#e8d5b7" stroke="#000" stroke-width="0.5"/>
      <path d="M19 22 L20 28 L18 24Z" fill="#e8d5b7" stroke="#000" stroke-width="0.5"/>
      <!-- Blood drip -->
      <path d="M12.5 28 Q12.5 30 12.5 31" stroke="#ff1e4d" stroke-width="1" stroke-linecap="round"/>
      <!-- Sharp fur lines around neck -->
      <path d="M8 20 L6 24 L10 23" fill="#1a0a0a"/>
      <path d="M24 20 L26 24 L22 23" fill="#1a0a0a"/>
    </svg>`;
  },

  /**
   * 🧑 Villager Icon — Simple silhouette with torch
   */
  villager: (size = 28, glowing = false) => {
    const glow = glowing ? 'filter: drop-shadow(0 0 6px #e8d5b7);' : '';
    return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg" style="${glow}" class="icon-villager">
      <!-- Head -->
      <circle cx="16" cy="8" r="5.5" fill="#c4a882" stroke="#a08060" stroke-width="0.75"/>
      <!-- Body -->
      <path d="M9 28 Q9 18 16 18 Q23 18 23 28Z" fill="#5a4030" stroke="#3a2820" stroke-width="0.75"/>
      <!-- Cloak -->
      <path d="M10 20 Q8 24 9 28 L23 28 Q24 24 22 20" fill="#3a2820" opacity="0.6"/>
      <!-- Torch -->
      <line x1="25" y1="10" x2="25" y2="24" stroke="#8b6040" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="25" cy="9" rx="2.5" ry="3" fill="#ff8800" opacity="0.9"/>
      <ellipse cx="25" cy="8" rx="1.5" ry="2" fill="#ffdd00" opacity="0.9"/>
      <!-- Flame glow -->
      <circle cx="25" cy="9" r="4" fill="#ff4400" opacity="0.15"/>
    </svg>`;
  },

  /**
   * 🩺 Doctor Icon — Cross symbol with healing aura
   */
  doctor: (size = 28, glowing = false) => {
    const glow = glowing ? 'filter: drop-shadow(0 0 8px #4eff9f);' : '';
    return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg" style="${glow}" class="icon-doctor">
      <!-- Background circle -->
      <circle cx="16" cy="16" r="13" fill="#0a1a10" stroke="#2a6040" stroke-width="1"/>
      <!-- Healing aura -->
      <circle cx="16" cy="16" r="13" fill="url(#healGrad)" opacity="0.3"/>
      <defs>
        <radialGradient id="healGrad"><stop offset="0%" stop-color="#4eff9f" stop-opacity="0.5"/><stop offset="100%" stop-color="transparent"/></radialGradient>
      </defs>
      <!-- Cross -->
      <rect x="13" y="8" width="6" height="16" rx="2" fill="#4eff9f" opacity="0.9"/>
      <rect x="8" y="13" width="16" height="6" rx="2" fill="#4eff9f" opacity="0.9"/>
      <!-- Center glow -->
      <circle cx="16" cy="16" r="3" fill="#fff" opacity="0.4"/>
    </svg>`;
  },

  /**
   * 👁️ Seer Icon — Eye with mystical aura and magical rays
   */
  seer: (size = 28, glowing = false) => {
    const glow = glowing ? 'filter: drop-shadow(0 0 10px #a080ff);' : '';
    return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg" style="${glow}" class="icon-seer">
      <!-- Mystical rays -->
      <line x1="16" y1="2" x2="16" y2="6" stroke="#a080ff" stroke-width="1" opacity="0.6"/>
      <line x1="16" y1="26" x2="16" y2="30" stroke="#a080ff" stroke-width="1" opacity="0.6"/>
      <line x1="2" y1="16" x2="6" y2="16" stroke="#a080ff" stroke-width="1" opacity="0.6"/>
      <line x1="26" y1="16" x2="30" y2="16" stroke="#a080ff" stroke-width="1" opacity="0.6"/>
      <line x1="6" y1="6" x2="9" y2="9" stroke="#a080ff" stroke-width="1" opacity="0.4"/>
      <line x1="23" y1="23" x2="26" y2="26" stroke="#a080ff" stroke-width="1" opacity="0.4"/>
      <line x1="26" y1="6" x2="23" y2="9" stroke="#a080ff" stroke-width="1" opacity="0.4"/>
      <line x1="6" y1="26" x2="9" y2="23" stroke="#a080ff" stroke-width="1" opacity="0.4"/>
      <!-- Eye white -->
      <path d="M4 16 Q16 6 28 16 Q16 26 4 16Z" fill="#1a1040" stroke="#7060c0" stroke-width="1"/>
      <!-- Iris -->
      <circle cx="16" cy="16" r="5.5" fill="#6040c0"/>
      <circle cx="16" cy="16" r="4" fill="#4020a0"/>
      <!-- Pupil -->
      <circle cx="16" cy="16" r="2.5" fill="#100820"/>
      <!-- Shine -->
      <circle cx="17.5" cy="14.5" r="1.5" fill="#fff" opacity="0.6"/>
      <!-- Glow ring -->
      <circle cx="16" cy="16" r="5.5" fill="none" stroke="#a080ff" stroke-width="0.5" opacity="0.7"/>
    </svg>`;
  },

  /**
   * 🌙 Moon Icon — Crescent with blue/purple glow
   */
  moon: (size = 40, animated = false) => {
    const anim = animated ? 'class="icon-moon-animated"' : '';
    return `<svg viewBox="0 0 80 80" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg" ${anim}>
      <!-- Outer glow -->
      <circle cx="40" cy="40" r="36" fill="rgba(64,96,255,0.06)"/>
      <circle cx="40" cy="40" r="28" fill="rgba(64,96,255,0.08)"/>
      <!-- Moon body -->
      <path d="M50 18 Q70 28 68 48 Q66 66 48 70 Q28 74 18 58 Q26 66 42 60 Q58 54 60 38 Q62 24 50 18Z" fill="#1a2060"/>
      <path d="M50 18 Q70 28 68 48 Q66 66 48 70 Q28 74 18 58 Q26 66 42 60 Q58 54 60 38 Q62 24 50 18Z" fill="none" stroke="#4060ff" stroke-width="1.5" opacity="0.8"/>
      <!-- Surface detail -->
      <circle cx="38" cy="42" r="4" fill="rgba(64,96,255,0.15)" stroke="rgba(64,96,255,0.2)" stroke-width="0.5"/>
      <circle cx="50" cy="54" r="2.5" fill="rgba(64,96,255,0.1)"/>
      <circle cx="30" cy="50" r="3" fill="rgba(64,96,255,0.1)"/>
      <!-- Stars -->
      <circle cx="20" cy="25" r="1.5" fill="#a0c0ff" opacity="0.8"/>
      <circle cx="12" cy="40" r="1" fill="#a0c0ff" opacity="0.6"/>
      <circle cx="62" cy="20" r="1" fill="#a0c0ff" opacity="0.5"/>
      <circle cx="68" cy="60" r="1.5" fill="#a0c0ff" opacity="0.4"/>
      <!-- Inner highlight -->
      <path d="M52 22 Q64 30 63 46" stroke="rgba(160,180,255,0.3)" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
  },

  /**
   * ☀️ Sun Icon — Bright golden radial burst
   */
  sun: (size = 40, animated = false) => {
    const anim = animated ? 'class="icon-sun-animated"' : '';
    return `<svg viewBox="0 0 80 80" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg" ${anim}>
      <!-- Outer glow -->
      <circle cx="40" cy="40" r="36" fill="rgba(255,170,0,0.05)"/>
      <!-- Radial rays -->
      <g stroke="#ffaa00" stroke-width="2" stroke-linecap="round" opacity="0.7">
        <line x1="40" y1="8" x2="40" y2="16"/>
        <line x1="40" y1="64" x2="40" y2="72"/>
        <line x1="8" y1="40" x2="16" y2="40"/>
        <line x1="64" y1="40" x2="72" y2="40"/>
        <line x1="17" y1="17" x2="22" y2="22"/>
        <line x1="58" y1="58" x2="63" y2="63"/>
        <line x1="63" y1="17" x2="58" y2="22"/>
        <line x1="17" y1="63" x2="22" y2="58"/>
      </g>
      <!-- Long rays -->
      <g stroke="#ffdd00" stroke-width="1" stroke-linecap="round" opacity="0.4">
        <line x1="40" y1="4" x2="40" y2="10"/>
        <line x1="40" y1="70" x2="40" y2="76"/>
        <line x1="4" y1="40" x2="10" y2="40"/>
        <line x1="70" y1="40" x2="76" y2="40"/>
      </g>
      <!-- Warming glow -->
      <circle cx="40" cy="40" r="22" fill="rgba(255,170,0,0.12)"/>
      <!-- Sun body -->
      <circle cx="40" cy="40" r="16" fill="#ffaa00"/>
      <circle cx="40" cy="40" r="13" fill="#ffdd00"/>
      <!-- Surface gradient -->
      <circle cx="34" cy="34" r="8" fill="rgba(255,255,200,0.3)"/>
      <!-- Core -->
      <circle cx="40" cy="40" r="8" fill="#fff4a0"/>
    </svg>`;
  },

  /**
   * 💀 Skull — Dead player indicator
   */
  skull: (size = 28) => {
    return `<svg viewBox="0 0 32 32" width="${size}" height="${size}" fill="none" xmlns="http://www.w3.org/2000/svg" class="icon-skull" opacity="0.5">
      <!-- Skull body -->
      <path d="M6 18 Q6 8 16 8 Q26 8 26 18 L26 22 L6 22Z" fill="#1a1a1a" stroke="#4a4a4a" stroke-width="1"/>
      <!-- Jaw -->
      <rect x="10" y="22" width="12" height="5" rx="1" fill="#1a1a1a" stroke="#4a4a4a" stroke-width="0.75"/>
      <!-- Teeth gap -->
      <line x1="14" y1="22" x2="14" y2="27" stroke="#0a0a0a" stroke-width="2"/>
      <line x1="18" y1="22" x2="18" y2="27" stroke="#0a0a0a" stroke-width="2"/>
      <!-- Eye sockets -->
      <ellipse cx="12" cy="17" rx="3.5" ry="3" fill="#0a0a0a"/>
      <ellipse cx="20" cy="17" rx="3.5" ry="3" fill="#0a0a0a"/>
      <!-- Nose cavity -->
      <path d="M14.5 20 L16 18.5 L17.5 20Z" fill="#0a0a0a"/>
      <!-- Crack detail -->
      <path d="M16 8 L15 12 L17 14" stroke="#3a3a3a" stroke-width="0.5" stroke-linecap="round" opacity="0.6"/>
    </svg>`;
  },

  /**
   * Render icon by role name
   */
  byRole: (role, size = 28, options = {}) => {
    const { glowing = false } = options;
    switch (role?.toUpperCase()) {
      case 'WEREWOLF':   return Icons.werewolf(size, glowing);
      case 'VILLAGER':   return Icons.villager(size, glowing);
      case 'DOCTOR':     return Icons.doctor(size, glowing);
      case 'SEER':       return Icons.seer(size, glowing);
      default:           return Icons.villager(size, glowing);
    }
  },
};

// Inject animation styles for icons
const iconStyles = document.createElement('style');
iconStyles.textContent = `
  .icon-moon-animated {
    animation: moonFloat 4s ease-in-out infinite, moonGlow 3s ease-in-out infinite alternate;
    color: #4060ff;
  }
  .icon-sun-animated {
    animation: sunSpin 20s linear infinite, sunGlow 2s ease-in-out infinite alternate;
    color: #ffaa00;
  }
  @keyframes moonFloat {
    0%, 100% { transform: translateY(0); }
    50%       { transform: translateY(-8px); }
  }
  @keyframes moonGlow {
    from { filter: drop-shadow(0 0 15px rgba(64,96,255,0.4)); }
    to   { filter: drop-shadow(0 0 30px rgba(64,96,255,0.7)); }
  }
  @keyframes sunSpin {
    from { transform: rotate(0deg); }
    to   { transform: rotate(360deg); }
  }
  @keyframes sunGlow {
    from { filter: drop-shadow(0 0 15px rgba(255,170,0,0.5)); }
    to   { filter: drop-shadow(0 0 35px rgba(255,220,0,0.8)); }
  }
  .icon-wolf { transition: filter 0.3s; }
  .icon-wolf:hover { filter: drop-shadow(0 0 12px #ff1e4d) !important; }
  .icon-seer { transition: filter 0.3s; }
  .icon-seer:hover { filter: drop-shadow(0 0 12px #a080ff) !important; }
  .icon-doctor { transition: filter 0.3s; }
  .icon-doctor:hover { filter: drop-shadow(0 0 12px #4eff9f) !important; }
`;
document.head.appendChild(iconStyles);
