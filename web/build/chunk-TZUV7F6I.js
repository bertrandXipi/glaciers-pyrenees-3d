import{d as m,g as u}from"./chunk-63BFTR2S.js";function Y($,p,f,j,{w:i=300,h:s=92,pad:c=14}={}){let e=u($,p,"area_ha"),_=Math.max(...e.map(t=>t.area_ha)),a=t=>c+(t-1850)/200*(i-2*c),l=t=>s-16-t/_*(s-30),x=2025,r=e.filter(t=>t.year<=2024),F=e.filter(t=>t.year>=2024),n=t=>t.map((o,M)=>`${M?"L":"M"}${a(o.year).toFixed(1)},${l(o.area_ha).toFixed(1)}`).join(""),g=`${n(r)}L${a(r[r.length-1].year)},${s-16}L${a(r[0].year)},${s-16}Z`,v=e.map(t=>{let o=t.status==="mesure"||t.status==="derive"||t.status==="projection";return`<circle cx="${a(t.year).toFixed(1)}" cy="${l(t.area_ha).toFixed(1)}" r="2.6" class="${o?"d-full":"d-hollow"} ${t.status.startsWith("projection")?"d-proj":""}"/>`}).join(""),d=a(f),w=[1850,1900,1950,2e3,2050].map(t=>`<text x="${a(t)}" y="${s-3}" text-anchor="middle">${t}</text>`).join("");return`<svg viewBox="0 0 ${i} ${s}" class="spark" role="img" aria-label="${$.short} : ${m(j,e[0].area_ha,0)} ha en ${e[0].year}">
    <rect x="${a(x)}" y="4" width="${a(2050)-a(x)}" height="${s-20}" class="s-future"/>
    <path d="${g}" class="s-area"/>
    <path d="${n(r)}" class="s-line"/>
    <path d="${n(F)}" class="s-line s-proj"/>
    ${v}
    <line x1="${d}" x2="${d}" y1="4" y2="${s-16}" class="s-now"/>
    ${w}
  </svg>`}export{Y as a};
