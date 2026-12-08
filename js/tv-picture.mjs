// TV picture geometry shared by the 3D glass and standalone phone player.
export function pictureRect(sw, sh, tw, th, fill = true) {
  if (![sw,sh,tw,th].every(n=>Number.isFinite(n)&&n>0)) return null;
  const scale=(fill?Math.max:Math.min)(tw/sw,th/sh);
  const w=sw*scale,h=sh*scale;
  return {x:(tw-w)/2,y:(th-h)/2,w,h};
}
export function fitMedia(host, fill) {
  if (!host) return;
  host.querySelectorAll('video').forEach(v=>v.style.objectFit=fill?'cover':'contain');
  host.querySelectorAll('iframe').forEach(f=>{
    const r=pictureRect(16,9,host.clientWidth,host.clientHeight,fill);
    if(!r)return;
    // YouTube uses a 16:9 player. Crop its outer player when filling the 4:3 glass.
    // Leave other providers' interactive pages untouched.
    if(!/youtube(-nocookie)?\.com/.test(f.src))return;
    Object.assign(f.style,{position:'absolute',left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px',maxWidth:'none'});
  });
}
