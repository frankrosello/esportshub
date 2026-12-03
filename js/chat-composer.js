'use strict';
(function(){
 const inputs=new Set();
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(entries=>{for(const e of entries)if(e.target.dataset.ehWidth!==String(e.contentRect.width)){e.target.dataset.ehWidth=String(e.contentRect.width);resize(e.target);}}):null;
 function resize(input){
  if(!input||!input.isConnected||!input.getClientRects().length)return;
  const css=getComputedStyle(input),line=parseFloat(css.lineHeight)||20,pad=(parseFloat(css.paddingTop)||0)+(parseFloat(css.paddingBottom)||0),border=(parseFloat(css.borderTopWidth)||0)+(parseFloat(css.borderBottomWidth)||0),min=line+pad+border,max=line*5+pad+border;
  input.style.setProperty('height',Math.ceil(min)+'px','important');const height=Math.max(min,Math.min(max,input.scrollHeight+border));
  input.style.setProperty('height',Math.ceil(height)+'px','important');input.style.overflowY=input.scrollHeight+border>height+1?'auto':'hidden';
 }
 function mount(input){if(!input||inputs.has(input))return;inputs.add(input);input.rows=1;input.addEventListener('input',()=>resize(input));input.addEventListener('focus',()=>requestAnimationFrame(()=>resize(input)));observer?.observe(input);requestAnimationFrame(()=>resize(input));}
 function refresh(){for(const i of inputs){if(!i.isConnected){observer?.unobserve(i);inputs.delete(i);}else resize(i);}}
 window.EsportsHubComposer=Object.freeze({mount,resize,refresh});
 document.addEventListener('eh-page-changed',()=>requestAnimationFrame(refresh));window.addEventListener('resize',refresh);
})();