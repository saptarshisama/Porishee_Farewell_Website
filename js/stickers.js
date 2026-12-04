/**
 * Minimalist Theme Stickers (Piano, Indian Classical Dance, Filmmaking)
 * & Card Theme Corner Motifs
 */
(function () {
  const HERO_STICKERS = [
    {
      id: 'piano',
      label: 'Piano & Music',
      svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <rect x="6" y="10" width="68" height="60" rx="14" fill="#FFFDF8" stroke="#1E1B18" stroke-width="3"/>
        <path d="M18 32 C18 19, 32 16, 44 20 C54 23, 60 30, 62 38 L62 54 L18 54 Z" fill="#231F20" stroke="#1E1B18" stroke-width="2.5"/>
        <rect x="20" y="42" width="40" height="12" rx="2" fill="#FFFDF8" stroke="#1E1B18" stroke-width="2"/>
        <path d="M25 42 v7 M31 42 v7 M41 42 v7 M47 42 v7 M53 42 v7" stroke="#1E1B18" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M20 49 h40" stroke="#D99B26" stroke-width="1.5"/>
        <circle cx="52" cy="24" r="3" fill="#D99B26"/>
        <path d="M55 24 v-8 l5 2" fill="none" stroke="#C83E2B" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`
    },
    {
      id: 'ghungroo',
      label: 'Indian Classical Dance',
      svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <rect x="8" y="10" width="64" height="60" rx="16" fill="#FFFDF8" stroke="#1E1B18" stroke-width="3"/>
        <path d="M18 32 Q40 20 62 32 L58 41 Q40 31 22 41 Z" fill="#B8292F" stroke="#1E1B18" stroke-width="2.4" stroke-linejoin="round"/>
        <circle cx="24" cy="47" r="6.5" fill="#E8B238" stroke="#1E1B18" stroke-width="2.2"/>
        <circle cx="40" cy="45" r="7.5" fill="#F2C44D" stroke="#1E1B18" stroke-width="2.2"/>
        <circle cx="56" cy="47" r="6.5" fill="#E8B238" stroke="#1E1B18" stroke-width="2.2"/>
        <circle cx="32" cy="57" r="6" fill="#D99B26" stroke="#1E1B18" stroke-width="2.2"/>
        <circle cx="48" cy="57" r="6" fill="#D99B26" stroke="#1E1B18" stroke-width="2.2"/>
        <path d="M22 47 h4 M37 45 h6 M54 47 h4 M30 57 h4 M46 57 h4" stroke="#1E1B18" stroke-width="1.6" stroke-linecap="round"/>
      </svg>`
    },
    {
      id: 'mudra',
      label: 'Abhinaya Mudra',
      svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <circle cx="40" cy="40" r="33" fill="#FFFDF8" stroke="#1E1B18" stroke-width="3"/>
        <circle cx="40" cy="40" r="27" fill="#FBE8E2"/>
        <path d="M33 62 V43 L27 29 C26 26 30 24 32 27 L36 37 V20 C36 17 40 17 40 20 V35 L44 19 C45 16 49 17 48 20 L45 36 L52 24 C53 21 57 23 55 26 L48 44 V62 Z" fill="#F4C7A1" stroke="#1E1B18" stroke-width="2.3" stroke-linejoin="round"/>
        <circle cx="29" cy="27" r="2.2" fill="#C83E2B"/>
        <circle cx="38" cy="19" r="2.2" fill="#C83E2B"/>
        <circle cx="46.5" cy="18.5" r="2.2" fill="#C83E2B"/>
        <circle cx="54" cy="24.5" r="2.2" fill="#C83E2B"/>
        <circle cx="40.5" cy="47" r="4" fill="#C83E2B" opacity="0.85"/>
        <path d="M33 57 H48" stroke="#D99B26" stroke-width="3" stroke-linecap="round"/>
      </svg>`
    },
    {
      id: 'clapper',
      label: 'Filmmaking',
      svg: `<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">
        <rect x="8" y="10" width="64" height="60" rx="14" fill="#FFFDF8" stroke="#1E1B18" stroke-width="3"/>
        <g transform="rotate(-10 20 30)">
          <rect x="17" y="21" width="46" height="10" rx="2" fill="#1E1B18"/>
          <polygon points="22,21 29,21 25,31 18,31" fill="#FFFDF8"/>
          <polygon points="36,21 43,21 39,31 32,31" fill="#FFFDF8"/>
          <polygon points="50,21 57,21 53,31 46,31" fill="#FFFDF8"/>
        </g>
        <rect x="17" y="33" width="46" height="27" rx="3" fill="#231F20" stroke="#1E1B18" stroke-width="2.2"/>
        <line x1="22" y1="42" x2="58" y2="42" stroke="#FBF6EC" stroke-width="1.6"/>
        <line x1="22" y1="50" x2="45" y2="50" stroke="#D99B26" stroke-width="1.8"/>
      </svg>`
    }
  ];

  const THEME_MOTIFS = {
    polaroid: `<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="4" width="22" height="20" rx="4" fill="#F2E4CA" stroke="#1E1B18" stroke-width="2"/><circle cx="14" cy="13" r="4.5" fill="#C83E2B" stroke="#1E1B18" stroke-width="1.6"/></svg>`,
    'sheet-music': `<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg"><path d="M9 21 V7 L21 4 V18" fill="none" stroke="#1E1B18" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="7" cy="21" r="3" fill="#1E1B18"/><circle cx="19" cy="18" r="3" fill="#C83E2B"/></svg>`,
    'dance-parchment': `<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg"><path d="M14 4 C17 10 17 16 14 21 C11 16 11 10 14 4 Z" fill="#E86A7A" stroke="#1E1B18" stroke-width="1.6"/><path d="M14 21 C8 18 5 12 7 7 C11 9 12.5 14 14 21 Z" fill="#F294A0" stroke="#1E1B18" stroke-width="1.6"/><path d="M14 21 C20 18 23 12 21 7 C17 9 15.5 14 14 21 Z" fill="#F294A0" stroke="#1E1B18" stroke-width="1.6"/></svg>`,
    'film-slate': `<svg viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg"><rect x="4" y="10" width="20" height="14" rx="2" fill="#D99B26" stroke="#1E1B18" stroke-width="1.8"/><path d="M4 10 L23 5 L24 9 L5 14 Z" fill="#FBF5E9" stroke="#1E1B18" stroke-width="1.6"/></svg>`
  };

  window.ScrapbookStickers = {
    HERO_STICKERS,
    THEME_MOTIFS
  };
})();
