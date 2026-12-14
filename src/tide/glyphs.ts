// Small enamel instrument faces, drawn in their own 48 × 48 coordinate space.
const art={
 boat:`<g fill="#dc7233" stroke="#562f25" stroke-width="1.2"><path d="M14 19L5 10l14 4 4 6M12 29L4 39l15-4 5-6"/><path d="M20 16V9h7v6M24 11V5h5" stroke="#eeb34d"/><ellipse cx="4" cy="24" rx="2" ry="8" fill="#ffce76"/><path d="M3 24h10" stroke="#efb965" stroke-width="3"/></g><ellipse cx="25" cy="24" rx="17" ry="14" fill="#b15820" stroke="#ffe59b" stroke-width="1.6"/><path d="M10 24Q14 6 33 13L35 29Q19 33 10 24Z" fill="#ffba3e"/><path d="M14 19l9-4M16 33h12" stroke="#fff3af" stroke-width="2"/><circle cx="33" cy="23" r="10" fill="#40232a" stroke="#fc9"/><circle cx="33" cy="23" r="7" fill="#1acbc6" stroke="#ffda75" stroke-width="2"/><path d="M29 21Q32 17 36 20" stroke="white" fill="none" stroke-width="2"/>`,
 home:`<path fill="#ffbf56" d="M5 22h39l-8 10H13zM12 19v-7h17v7zM30 19v-6h5v6Z"/><path stroke="#ffe5ac" d="M22 12V4h7m-19 24h30M5 37q5-4 10 0t10 0 10 0 9 0" fill="none" stroke-width="2.5"/><path stroke="#1b4a59" stroke-width="4" d="M15 16h8"/>`,
 human:`<path d="M12 38V25a12 12 0 1 1 24 0v13Z" fill="#145364" stroke="#91f9e8" stroke-width="2"/><circle cx="24" cy="21" r="6" fill="#ffd9a1"/><path fill="#5de6d7" d="M15 35q9-16 18 0z"/><path d="M4 21a20 20 0 0 1 9-16m22 0a20 20 0 0 1 9 16M7 38h34" fill="none" stroke="#ecffef" stroke-width="2.3"/>`,
 rock:`<path d="M2 37l6-18 8 9L26 5l9 19 4-7 7 20-21 6Z" fill="#0b1926" stroke="#597480"/><path d="M6 35l3-14 7 10 10-23-3 21 5-4-8 13M35 26l4-6-4 14" fill="#325568"/>`,
 tank:`<g transform="rotate(26 24 24)"><rect x="14" y="10" width="20" height="32" rx="7" fill="#296baa" stroke="#a7dfff" stroke-width="2"/><path d="M24 5v5m-5-5h10M17 34h14M24 16v12m-6-6h12" stroke="#ecfcff" stroke-width="3.5"/></g>`,
 disc:`<g fill="none" stroke="#edbbff" stroke-width="2"><path d="M24 3l19 21-19 21L5 24Z" fill="#592763"/><path d="M13 23v3m5-9v14m6-19v24m6-18v13m5-10v5" stroke-width="3"/></g>`,
 jelly:`<path d="M13 23c10 9-9 9 1 17m6-17c10 8-6 12 2 21m6-21c-9 10 10 11 2 20m5-20c-8 7 9 11 1 15" stroke="#ff787c" stroke-width="2.3" fill="none"/><path d="M6 24A18 18 0 1 1 42 24Q32 19 24 25Q15 19 6 24" stroke="#ffb196" fill="#db405c" stroke-width="2"/><path d="M14 16q9-11 16-5M18 18v2m10-2v2" fill="none" stroke="#ffeac8" stroke-width="3"/>`,
 warn:'<path fill="#ff6b65" d="M24 4L46 42H2Z"/><path stroke="#380e27" stroke-width="5" d="M24 14v15m0 4v4"/>',
 jet:'<path d="M9 6l18 18L9 42m16-36l18 18-18 18" fill="none" stroke="currentColor" stroke-width="5"/>',
 echo:'<path d="M6 8v15h16M7 22A17 17 0 1 1 12 36" fill="none" stroke="currentColor" stroke-width="4"/>',
 wait:'<g stroke="currentColor" stroke-width="4" fill="none"><circle cx="24" cy="24" r="19"/><path d="M24 11v14l9 5"/></g>',
 menu:'<path stroke="currentColor" stroke-width="3" d="M6 12h36M6 24h36M6 36h36"/>',
 heart:'<path fill="currentColor" d="M24 43Q-8 22 6 9Q15 1 24 13Q33 1 42 9Q56 22 24 43"/>',
 mute:'<g stroke="currentColor" stroke-width="3" fill="none"><path d="M4 17H12L23 7v34L12 31H4Zm25 1 14 14m0-14L29 32"/></g>',
 sound:'<g stroke="currentColor" stroke-width="3" fill="none"><path d="M4 17H12L23 7v34L12 31H4Zm25-1q9 8 0 16m6-23q15 15 0 30"/></g>'
};
export function icon(k:keyof typeof art){return `<svg class="g g-${k}" viewBox="0 0 48 48" aria-hidden="true">${art[k]}</svg>`;}
