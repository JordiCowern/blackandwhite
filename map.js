// The town map. Every crime scene in game.js has a fixed spot here, and there are far
// more locations than players, so an unmarked location tells you nothing. A pin drops
// on a location once you know whose crime happened there.
(function () {
'use strict';
const W = 1000, H = 600;

// [x, y, glyph, area]. Main Street runs through the middle, the edge of town wraps
// around it, and the territory fills the outer map.
const LOCATIONS = {
  'The saloon': [315, 252, 'saloon', 'main'],
  'The bank': [430, 252, 'bank', 'main'],
  'The sheriff’s office': [545, 252, 'building', 'main'],
  'The general store': [660, 252, 'building', 'main'],
  'The hotel': [315, 362, 'hotel', 'main'],
  'The church': [430, 362, 'church', 'main'],
  'The barber shop': [545, 362, 'building', 'main'],
  'The undertaker’s': [660, 362, 'building', 'main'],
  'The railroad depot': [470, 150, 'depot', 'edge'],
  'The stable': [190, 305, 'barn', 'edge'],
  'The blacksmith': [235, 445, 'building', 'edge'],
  'The telegraph office': [740, 190, 'building', 'edge'],
  'The water tower': [745, 450, 'tower', 'edge'],
  'The gold mine': [135, 120, 'mine', 'wild'],
  'The river crossing': [858, 300, 'bridge', 'wild'],
  'The cattle ranch': [140, 520, 'ranch', 'wild'],
  'The canyon pass': [860, 520, 'canyon', 'wild'],
  'The abandoned fort': [885, 110, 'fort', 'wild']
};

// Simple outline glyphs, drawn around (0, 0). Kept to a few shapes each so the map
// stays easy to read at small sizes.
const house = (w = 34, h = 22) => `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="2"/><path d="M${-w / 2 - 3} ${-h / 2}L0 ${-h / 2 - 12}L${w / 2 + 3} ${-h / 2}Z"/>`;
const GLYPHS = {
  building: house(),
  saloon: `<rect x="-20" y="-16" width="40" height="28" rx="2"/><rect x="-14" y="-24" width="28" height="8" rx="1"/><path class="d" d="M-6 12V0h12v12"/>`,
  bank: `<rect x="-19" y="-10" width="38" height="22" rx="2"/><path d="M-23 -10L0 -24L23 -10Z"/><path class="d" d="M-11 -6v14M0 -6v14M11 -6v14"/>`,
  hotel: `<rect x="-17" y="-24" width="34" height="36" rx="2"/><path class="d" d="M-10 -16h6M4 -16h6M-10 -6h6M4 -6h6"/>`,
  church: `${house(28, 22)}<rect x="-4" y="-34" width="8" height="12"/><path class="d" d="M0 -44v8M-4 -40h8"/>`,
  depot: `<rect x="-30" y="-10" width="60" height="22" rx="2"/><path d="M-34 -10h68l-6 -10h-56Z"/>`,
  barn: `<path d="M-20 12V-6L0 -20L20 -6V12Z"/><path class="d" d="M-8 12V0h16v12M-8 0l16 12M8 0l-16 12"/>`,
  tower: `<rect x="-14" y="-28" width="28" height="16" rx="7"/><path class="d" d="M-10 -12L-14 14M10 -12L14 14M-12 0h24"/>`,
  mine: `<path d="M-28 14L-4 -22L8 -6L14 -14L30 14Z"/><path class="dark" d="M-8 14v-8a6 6 0 0 1 12 0v8Z"/>`,
  bridge: `<path class="d" d="M-26 -6h52M-26 6h52M-18 -6v12M-6 -6v12M6 -6v12M18 -6v12"/>`,
  ranch: `${house(26, 18)}<path class="d" d="M-34 14h68M-30 6v10M-14 6v10M14 6v10M30 6v10M-34 9h68"/>`,
  canyon: `<path d="M-32 14L-22 -16L-8 -12L-4 14Z"/><path d="M4 14L10 -18L24 -10L32 14Z"/>`,
  fort: `<path d="M-22 14V-10h6v-6h6v6h6v-6h8v6h6v-6h6v6h6V14Z"/><path class="dark" d="M-5 14V4h10v10Z"/>`
};

function terrain() {
  const peaks = [[70, 175, 60], [190, 70, 70], [260, 150, 46], [815, 60, 50], [950, 190, 44]]
    .map(([x, y, s]) => `<path class="m-hill" d="M${x - s} ${y + s * .55}L${x} ${y - s * .55}L${x + s} ${y + s * .55}Z"/>`).join('');
  const cacti = [[95, 330], [175, 610 - 140], [330, 520], [690, 535], [930, 400], [560, 470], [380, 470]]
    .map(([x, y]) => `<path class="m-cactus" d="M${x} ${y + 14}V${y - 10}M${x} ${y}h-7v-7M${x} ${y - 3}h7v-6"/>`).join('');
  return `
    <rect class="m-land" x="0" y="0" width="${W}" height="${H}" rx="14"/>
    ${peaks}
    <path class="m-river" d="M985 0C910 120 870 205 858 300S760 470 640 600"/>
    <path class="m-rail" d="M0 112H1000"/>
    <path class="m-ties" d="M0 112H1000"/>
    <path class="m-trail" d="M135 140C160 220 180 270 190 305M190 305C180 400 165 470 140 500M705 305C790 300 830 300 858 300M745 470C800 490 830 500 860 505M470 162V288M725 205C760 160 840 120 880 115"/>
    <rect class="m-road" x="255" y="292" width="460" height="26" rx="6"/>
    <path class="m-road-edge" d="M190 305H255M715 305H780"/>
    ${cacti}`;
}

// pins: [{ loc, id, initial, kind: 'them'|'you'|'jailed', posted, selected }]
function render(svg, pins, onPick) {
  const byLoc = new Map(pins.map(p => [p.loc, p]));
  const places = Object.entries(LOCATIONS).map(([name, [x, y, glyph, area]]) => {
    const pin = byLoc.get(name);
    const label = name.replace(/^The /, '');
    return `<g class="loc${pin ? ' pinned' : ''} a-${area}" transform="translate(${x} ${y})" data-loc="${esc(name)}">
      <title>${esc(name)}</title>
      <g class="glyph">${GLYPHS[glyph] || GLYPHS.building}</g>
      <text class="m-label" y="${glyph === 'hotel' ? 34 : 36}" text-anchor="middle">${esc(label)}</text>
      ${pin ? pinSVG(pin) : ''}
    </g>`;
  }).join('');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.innerHTML = terrain() + places;
  svg.querySelectorAll('[data-pin]').forEach(el => el.addEventListener('click', e => { e.stopPropagation(); onPick(el.dataset.pin); }));
}
function pinSVG(p) {
  const cls = `pin k-${p.kind}${p.selected ? ' sel' : ''}`;
  return `<g class="${cls}" data-pin="${esc(p.id)}" role="button" tabindex="0" aria-label="${esc(p.label)}">
    <g class="drop">
      <path class="pin-body" d="M0 -26C-10 -38 -18 -46 -18 -56A18 18 0 1 1 18 -56C18 -46 10 -38 0 -26Z"/>
      <text class="pin-text" y="-50" text-anchor="middle">${esc(p.initial)}</text>
      ${p.posted ? '<rect class="pin-post" x="10" y="-76" width="14" height="12" rx="2"/>' : ''}
    </g>
  </g>`;
}
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

window.LeverageMap = { LOCATIONS, render };
})();
