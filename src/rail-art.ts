// A tiny cut-paper theatre. Scenery uses its own deterministic sequence.
const colors=[
 ['#151e49','#af627b','#ffce94','#664573','#403662'],
 ['#071735','#227189','#8ffadf','#17536e','#133957'],
 ['#310f39','#cb4744','#ffd683','#823445','#531f40'],
 ['#434f99','#ffab79','#fff7bc','#b16974','#724767']
];
export function panorama(scene:number,battle=false){
 const [sky,haze,light,far,near]=colors[scene];
 const repeat=(n:number,draw:(i:number)=>string)=>Array.from({length:n},(_,i)=>draw(i)).join('');
 const city=(offset:number)=>repeat(26,i=>{
  const h=8+(i*17+offset*13)%31+(i%6===0?22:0);
  return `<g transform="translate(${i*17} ${102-h})"><path d="M0 0h4l3 -14 3 14h4v${h}H0Z"/><path fill="${light}" opacity=".64" d="M3 4h2v4H3zM9 4h2v4H9zM3 12h2v3H3z"/></g>`;
 });
 const foes=[
 '<path d="M-9-18h18l5 15-6 14H-8L-14-3Z M-17-9l-12 1-4-16 8 6 7-9 1 14 8 4M17-9l12 1 4-16-8 6-7-9-1 14-8 4"/><circle r="8" cy="-4"/><path d="M0-11v7l5 3"/>',
 '<path d="M0-6l-14-12-30-8 10 9-6 1 14 7-4 3 20 6 10 16 10-16 20-6-4-3 14-7-6-1 10-9-30 8-14 12 M-6-5l7-11 12 8-9 1L0 5Z"/>',
 '<path d="M-20-24l12 6 8-14 8 14 12-6-5 18L0 12-15-6Z"/><circle r="23" cy="-7" fill="none" stroke-dasharray="7 3" stroke-width="4"/><path d="M-12-11L0-6l12-5M0-6V5"/>'
 ];
 return `<svg aria-hidden="true" viewBox="0 0 420 142" preserveAspectRatio="xMidYMid slice">
 <defs><linearGradient id="railSky${scene}${+battle}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".72" stop-color="${haze}"/><stop offset="1" stop-color="${light}"/></linearGradient></defs>
 <path fill="url(#railSky${scene}${+battle})" d="M0 0h420v142H0z"/>
 <g fill="${light}">${repeat(60,i=>`<circle cx="${(i*137)%420}" cy="${(i**3+7*i)%73}" r="${i%7===0?1:.48}"/>`)}
 <circle cx="308" cy="50" r="44" opacity=".12"/><circle cx="308" cy="50" r="33"/>
 <ellipse cx="308" cy="50" rx="61" ry="8" fill="none" stroke="${light}" transform="rotate(-21 308 50)"/></g>
 <path fill="${far}" d="M0 50L40 60 92 25 100 41 134 61 162 45 214 83 234 62 269 72 339 64 385 40 420 63V142H0Z"/>
 <g fill="${near}">${city(scene)}</g>
 <path fill="${sky}" d="M0 95h420v47H0z"/>
 <g fill="${light}" opacity=".48">${repeat(50,i=>`<path d="M${i*83%420} ${97+i*13%44}h${i%14+2}v1h-10z"/>`)}</g>
 <g fill="#0b1023"><path d="M0 110h420v6H0Z"/>${repeat(10,i=>`<path d="M${i*48} 142v-27h48v27h-3q0-23-21-23t-21 23z"/>`)}
 <g transform="translate(67 108)"><path d="M-70 0v-16h160v16Z"/>${repeat(16,i=>`<path fill="${light}" d="M${i*10-68}-13h6v7h-6z"/>`)}
 <path d="M94 0v-23h-4v-3h33v3h-3v6h23v-10h-3v-3h14v3h-3v10h7V-5l7 5Z"/>
 <path fill="${light}" d="M99-21h7v9h-7zM109-21h7v9h-7zM121-8h35v2h-35zM158-12h3v5h-3z"/>
 ${repeat(5,i=>`<circle cx="${99+i*13}" cy="-1" r="4" stroke="#ad824f"/>`)}
 <g fill="#fff4db" opacity=".38">${repeat(14,i=>`<circle cx="${147-i*8}" cy="${-35-Math.sqrt(i)*6}" r="${4+i*.46}"/>`)}</g></g>
 <path d="M16 118V28h4v90M5 34h31v3H5zM395 118V16h4v102M380 21h31v3h-31z"/>
 <path stroke="#0b1023" d="M0 26Q17 39 32 34Q195 108 394 22L420 16" fill="none"/></g>
 ${battle?`<g transform="translate(308 56)" fill="#111326" stroke="${light}" stroke-width="1.3">${foes[scene]}<circle fill="${light}" r="2" cy="-5"/></g>`:''}</svg>`;
}
