// Only the classic adventure loads Firebase, the v4 writer and Phaser.
let classic=location.hash==='#classic'||new URLSearchParams(location.search).has('oobCode');
try{
 if(location.hash==='#tide')sessionStorage.removeItem('abyss-mode');
 classic ||= sessionStorage.getItem('abyss-mode')==='classic';
 if(classic)sessionStorage.setItem('abyss-mode','classic');
}catch{}
if(classic){
 await import('./main');
 const back=document.createElement('a');
 back.textContent='返回鯨落救援';back.href='#tide';
 back.onclick=e=>{e.preventDefault();location.replace(location.pathname+'#tide');location.reload();};
 document.getElementById('visual-settings')?.prepend(back);
}else await import('./tide/play');
export {};
