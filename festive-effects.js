/* Western Spritz — Christmas atmosphere ONLY. No Advent calendar or badges. */
(() => {
  "use strict";
  const START=Date.parse("2026-11-30T00:00:00+01:00");
  const END=Date.parse("2027-01-07T00:00:00+01:00");
  const now=Date.now();
  if(now<START||now>=END)return;
  document.body.classList.add("ws-holiday");
  const reduceMotion=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  if(reduceMotion)return;
  const container=document.createElement("div");
  container.id="wsHolidaySnow";
  container.setAttribute("aria-hidden","true");
  container.style.pointerEvents="none";
  const glyphs=["❄️","🎄","☃️","❅","🎁","❄️","❄️","🎅🏻"];
  for(let i=0;i<60;i++){
    const glyph=glyphs[i%glyphs.length];
    const particle=document.createElement("span");
    particle.className="ws-snowflake";
    particle.textContent=glyph;
    const values={
      "--x":(Math.random()*99).toFixed(1)+"%",
      "--size":(glyph==="🎅🏻"||glyph==="🎁"||glyph==="🎄"?17+Math.random()*14:9+Math.random()*14).toFixed(0)+"px",
      "--opacity":(.23+Math.random()*.49).toFixed(2),
      "--duration":(10+Math.random()*16).toFixed(1)+"s",
      "--delay":(-Math.random()*24).toFixed(1)+"s",
      "--drift":(Math.random()*160-80).toFixed(0)+"px"
    };
    Object.entries(values).forEach(([key,value])=>particle.style.setProperty(key,value));
    container.appendChild(particle);
  }
  document.body.appendChild(container);
})();
