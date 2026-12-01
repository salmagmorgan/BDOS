// The BDOS app icon designs. make-icons.mjs renders the chosen one (ICON_DESIGN, default below)
// in every size; preview-options.mjs puts them side by side for choosing.
//
// Each design is a function returning an SVG (512 x 512 viewBox):
//   rounded – rounded tile (browsers, desktop) or a full-bleed square (iOS/Android round it themselves)
//   bleed   – shrink the artwork into the maskable safe zone (Android adaptive icons)
//   small   – a simplified version for 16/32 px favicons, where fine detail blurs
const FONT = "'Helvetica Neue', Arial, 'DejaVu Sans', sans-serif";
const wrap = (inner, { rounded = true, bleed = false, bg }) => {
  const s = bleed ? 0.82 : 1, t = (512 - 512 * s) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${bg(rounded ? 112 : 0)}<g transform="translate(${t} ${t}) scale(${s})">${inner}</g></svg>`;
};

export const DESIGNS = {
  // A. Monogram: a consulting-firm mark. Bold "BD" over a TBC-red rule, "OS" spaced out beneath.
  monogram: ({ rounded, bleed, small } = {}) => wrap(small
    ? `<text x="256" y="330" text-anchor="middle" font-family="${FONT}" font-size="250" font-weight="800" letter-spacing="-10" fill="#FFFFFF">BD</text><rect x="120" y="372" width="272" height="34" rx="17" fill="#ED2429"/>`
    : `<text x="256" y="300" text-anchor="middle" font-family="${FONT}" font-size="230" font-weight="800" letter-spacing="-8" fill="#FFFFFF">BD</text>
       <rect x="132" y="336" width="248" height="20" rx="10" fill="#ED2429"/>
       <text x="262" y="438" text-anchor="middle" font-family="${FONT}" font-size="66" font-weight="700" letter-spacing="26" fill="#B1A7DA">OS</text>`,
  { rounded, bleed, bg: (rx) => `<defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#262A6B"/><stop offset="1" stop-color="#0A0D18"/></linearGradient></defs><rect width="512" height="512" rx="${rx}" fill="url(#a)"/>` }),

  // B. Peak: two rising chevrons (growth, direction), white over TBC red, with the BDOS wordmark.
  peak: ({ rounded, bleed, small } = {}) => wrap(small
    ? `<path d="M96 356 L256 160 L416 356" fill="none" stroke="#FFFFFF" stroke-width="64" stroke-linecap="round" stroke-linejoin="round"/><path d="M190 410 L256 330 L322 410" fill="none" stroke="#ED2429" stroke-width="52" stroke-linecap="round" stroke-linejoin="round"/>`
    : `<path d="M112 300 L256 132 L400 300" fill="none" stroke="#FFFFFF" stroke-width="44" stroke-linecap="round" stroke-linejoin="round"/>
       <path d="M182 340 L256 254 L330 340" fill="none" stroke="#ED2429" stroke-width="36" stroke-linecap="round" stroke-linejoin="round"/>
       <text x="262" y="446" text-anchor="middle" font-family="${FONT}" font-size="74" font-weight="800" letter-spacing="16" fill="#FFFFFF">BDOS</text>`,
  { rounded, bleed, bg: (rx) => `<defs><radialGradient id="b" cx="0.5" cy="0.05" r="0.95"><stop offset="0" stop-color="#4A4FB8"/><stop offset="0.6" stop-color="#1B1F4A"/><stop offset="1" stop-color="#0A0D18"/></radialGradient></defs><rect width="512" height="512" rx="${rx}" fill="url(#b)"/>` }),

  // C. Bright "BD": a white tile with a geometric B and D in TBC indigo and a TBC-red dot,
  // matching the bright sign-in page.
  bright: ({ rounded, bleed, small } = {}) => wrap(`
       <rect x="72" y="136" width="${small ? 56 : 46}" height="240" rx="12" fill="#2B2D6E"/>
       <rect x="72" y="136" width="${small ? 150 : 142}" height="114" rx="57" fill="#6C68D6"/>
       <rect x="72" y="262" width="${small ? 170 : 162}" height="114" rx="57" fill="#2B2D6E"/>
       <rect x="262" y="136" width="${small ? 56 : 46}" height="240" rx="12" fill="#2B2D6E"/>
       <path d="M262 136 H316 A120 120 0 0 1 316 376 H262 Z" fill="#6C68D6"/>
       <rect x="${small ? 262 : 262}" y="136" width="${small ? 56 : 46}" height="240" rx="12" fill="#2B2D6E"/>
       <circle cx="${small ? 446 : 450}" cy="${small ? 112 : 108}" r="${small ? 34 : 24}" fill="#ED2429"/>`,
  { rounded, bleed, bg: (rx) => `<rect width="512" height="512" rx="${rx}" fill="#FFFFFF"/>${rx ? `<rect x="3" y="3" width="506" height="506" rx="${rx - 3}" fill="none" stroke="#E3E3EF" stroke-width="6"/>` : ''}` }),
};

export const LABELS = {
  monogram: 'A · Monogram',
  peak: 'B · Peak',
  bright: 'C · Bright BD (in use)',
};
