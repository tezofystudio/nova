/**
 * Static SVG icon set. All markup is authored here, never injected from API data.
 */
const base = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';

export const ICONS = {
  play: `<svg ${base}><path d="M7 4.5v15l13-7.5-13-7.5Z" fill="currentColor" stroke="none"/></svg>`,
  pause: `<svg ${base}><path d="M8 5v14M16 5v14"/></svg>`,
  plus: `<svg ${base}><path d="M12 5v14M5 12h14"/></svg>`,
  check: `<svg ${base}><path d="m5 12.5 4.5 4.5L19 7"/></svg>`,
  info: `<svg ${base}><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>`,
  star: `<svg ${base}><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z" fill="currentColor" stroke="none"/></svg>`,
  search: `<svg ${base}><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>`,
  close: `<svg ${base}><path d="M6 6l12 12M18 6 6 18"/></svg>`,
  chevronLeft: `<svg ${base}><path d="m15 5-7 7 7 7"/></svg>`,
  chevronRight: `<svg ${base}><path d="m9 5 7 7-7 7"/></svg>`,
  chevronDown: `<svg ${base}><path d="m6 9 6 6 6-6"/></svg>`,
  arrowRight: `<svg ${base}><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
  bell: `<svg ${base}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M13.7 20a2 2 0 0 1-3.4 0"/></svg>`,
  share: `<svg ${base}><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 10.6 6.8-4M8.6 13.4l6.8 4"/></svg>`,
  bookmark: `<svg ${base}><path d="M6 4h12v17l-6-4-6 4V4Z"/></svg>`,
  trash: `<svg ${base}><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/></svg>`,
  home: `<svg ${base}><path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/></svg>`,
  compass: `<svg ${base}><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/></svg>`,
  film: `<svg ${base}><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/></svg>`,
  tv: `<svg ${base}><rect x="3" y="6" width="18" height="13" rx="2"/><path d="m8 2 4 4 4-4"/></svg>`,
  user: `<svg ${base}><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>`,
  sparkles: `<svg ${base}><path d="m12 3 1.5 4.5L18 9l-4.5 1.5L12 15l-1.5-4.5L6 9l4.5-1.5L12 3Z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/></svg>`,
  calendar: `<svg ${base}><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>`,
  clock: `<svg ${base}><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
  link: `<svg ${base}><path d="M10 14a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1.1 1.1"/><path d="M14 10a5 5 0 0 0-7.1 0l-2 2a5 5 0 0 0 7.1 7.1l1.1-1.1"/></svg>`,
  layers: `<svg ${base}><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/></svg>`
};

export function icon(name) {
  return ICONS[name] || '';
}
