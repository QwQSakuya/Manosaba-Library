// 0203Adv14, Narrative094–103. The foam follows the painted area, then clears.
// Keep the site's existing portrait, gilding and lettering in separate layers.
const clamp=(x:number)=>Math.min(1,Math.max(0,x));
const ease=(x:number)=>clamp(x)**2*(3-2*clamp(x));
const {sin,cos}=Math;

export function flood(layer:HTMLElement, photo:HTMLImageElement) {
  const canvas=layer.querySelector('canvas')!;
  const c=canvas.getContext('2d')!;
  const card=photo.closest<HTMLElement>('.print');
  const sheet=document.createElement('canvas');
  const ink=sheet.getContext('2d')!;
  let frame=0, last=0, held=false, level=0, time=0;
  let w=0,h=0,x=0,y=0,pw=0,ph=0, unit=1;
  let still=false, gone=false;
  const pearls=Array.from({length:290},()=>({
    u:Math.random(),v:Math.random(),r:.6+Math.random()**3*4,s:.12+Math.random()*.45
  }));

  function size() {
    const rect=layer.getBoundingClientRect();
    const img=photo.getBoundingClientRect();
    if(!rect.width || !rect.height || !img.width) return;
    w=rect.width; h=rect.height;
    x=img.left-rect.left; y=img.top-rect.top;
    pw=img.width; ph=img.height;
    unit=Math.min(1.25,Math.max(.45,h/690));
    const pixels=Math.min(devicePixelRatio,1.6,1350/Math.max(w,h));
    canvas.width=Math.round(w*pixels);canvas.height=Math.round(h*pixels);
    c.setTransform(pixels,0,0,pixels,0,0);
    sheet.width=Math.round(pw*pixels);sheet.height=Math.round(ph*pixels);
    ink.setTransform(pixels,0,0,pixels,0,0);
    Object.assign(sheet.style,{
      position:'absolute',top:card?'7%':'0',left:card?'-19.5%':'0',width:card?'139%':'100%',
      height:'auto',maskImage:getComputedStyle(photo).maskImage,pointerEvents:'none',
    });
    if(!card) Object.assign(sheet.style,{left:x+'px',top:y+'px',width:pw+'px',height:ph+'px'});
  }

  function paint() {
    const t=still?0:time;
    const surface=still?-35:h+20-(h+55)*ease(level/.4);
    const wave=(u:number)=>unit*(7*sin(u*.021+t*2.6)+3*sin(u*.048-t*3)+1.4*sin(u*.115+t*5));
    // At full depth the print stays intact for 1.45 seconds.
    const melt=ease((level-.65)/.29);
    if(still)sheet.style.opacity=String(1-melt);
    const erosion=y+ph+55-(ph+120)*melt;
    if(!gone){
      ink.clearRect(0,0,pw,ph);
      ink.globalAlpha=1;
      ink.drawImage(photo,0,0,pw,ph);
      if(melt>0 && !still) {
        ink.globalCompositeOperation='destination-out';
        ink.fillStyle='#000';
        const edge=(u:number)=>erosion-y+wave(x+u)+unit*(10*cos(u*.086+t)+5*sin(u*.62-t*2)+14*sin(u*.034-t*2));
        ink.beginPath(); ink.moveTo(0,ph);
        for(let i=0;i<=pw+3;i+=3) ink.lineTo(i,edge(i));
        ink.lineTo(pw,ph); ink.fill();
        ink.globalCompositeOperation='source-over';
        const sx=photo.naturalWidth/pw,sy=photo.naturalHeight/ph;
        for(let i=0;i<pw;i+=3){
          const end=edge(i);
          if(end<1 || end>ph) continue;
          const drop=unit*(28+32*sin(i*.13+t*3)**2+55*sin(i*.57+t)**6);
          for(let k=0;k<4;k++){
            ink.globalAlpha=.78-k*.22;
            ink.drawImage(photo,i*sx,Math.max(0,end-5)*sy,3*sx,5*sy,
              i+sin(k*.7+t*3+i*.06)*k*1.4,end-2+drop*k*.25,3.5,drop*.26+2);
          }
        }
      }
      ink.globalAlpha=1;
    }
    c.clearRect(0,0,w,h);
    c.save(); c.beginPath();c.moveTo(0,h+1);
    for(let i=0;i<w+6;i+=5)c.lineTo(i,surface+wave(i));
    c.lineTo(w,h+1); c.closePath(); c.clip();
    const sea=c.createLinearGradient(0,surface,0,Math.max(surface+1,h+1));
    sea.addColorStop(0,'#a0f6ffbc');sea.addColorStop(.022,'#44cce382');
    sea.addColorStop(.23,'#0c849d75');sea.addColorStop(.7,'#07365880');sea.addColorStop(1,'#04162bb0');
    c.fillStyle=sea; c.fillRect(0,0,w,h);
    c.globalCompositeOperation='screen';
    for(let j=0;j<10;j++){
      const start=w*(j*.115-.08)+20*cos(j+t*.6);
      const band=c.createLinearGradient(start,surface,start-w*.12,surface-h*.06);
      band.addColorStop(0,'#89eff800');band.addColorStop(.42,'#a4fdff0e');band.addColorStop(1,'#89eff800');
      c.fillStyle=band;c.fillRect(0,0,w,h);
    }
    for(let j=0;j<7;j++){
      c.beginPath();
      for(let i=0;i<w+7;i+=6)c.lineTo(i,surface+wave(i)+unit*(j*2+sin(i*.053-j+t*2)*j*1.45));
      c.lineWidth=j?1:3; c.strokeStyle=j?'#b2fbff4a':'#e7ffff';c.stroke();
    }
    c.globalCompositeOperation='source-over';
    const foam=gone?0:ease((level-.64)/.07)*(1-ease((level-.88)/.12));
    for(const {u,v,r,s} of pearls) {
      const f=(v+t*s)%1;
      const fizz=v<.71;
      const a=fizz?x+pw*(.16+u*.68):u*w;
      const bx=a+unit*(sin(f*11+u*26)*7+sin(t*4+v*31)*3);
      const by=fizz?erosion+(1-f)*ph*.32+wave(a+35)-unit*12:surface+(1-f)*(h-surface);
      if(by<0 || by>h || (fizz&&!foam))continue;
      c.globalAlpha=(fizz?foam:.65)*sin(f*Math.PI)**.5;
      const radius=r*unit*(1+.25*sin(t*6+u*10));
      c.beginPath();c.arc(bx,by,radius,0,Math.PI*2);
      c.fillStyle='#ffffff09'; c.fill();
      c.strokeStyle='#ffffffaa'; c.lineWidth=.75;c.stroke();
      c.beginPath();c.arc(bx,by,radius*.72,3.55,5.5);c.strokeStyle='white';c.stroke();
    }
    c.restore();
    if(level===1 && !gone){
      gone=true;
      document.documentElement.setAttribute('data-noah-gone','');
      sheet.remove();
    }
    layer.dataset.active=level===1?'washed':!held?'draining':level<.4?'rising':level<.65?'submerged':'melting';
  }

  function clear() {
    cancelAnimationFrame(frame);frame=0;
    photo.style.removeProperty('visibility');
    sheet.remove();
    delete layer.dataset.active;
    canvas.width=sheet.width=1;
    window.removeEventListener('resize',size);
  }
  function tick(now:number) {
    frame=0;
    const dt=Math.max(0,Math.min(.1,(now-last)/1000));
    last=now;time+=dt;
    level=clamp(level+dt*(held?1/5.8:-1/1.35));
    if (!level&&!held) {clear();return;}
    paint();
    if(!still || level<1) frame=requestAnimationFrame(tick);
  }
  return {
    hold(){
      held=true;
      if(frame || gone)return;
      still=!!layer.closest('[data-motion=off],[data-mode=fast]');
      size();photo.after(sheet);
      photo.style.visibility='hidden';
      window.addEventListener('resize',size);
      last=performance.now();
      tick(last);
    },
    release(){
      held=false;
      if(still) {level=0;clear();}
      else if(level===1 && !frame) {last=performance.now();frame=requestAnimationFrame(tick);}
    },
    dispose:clear,
  };
}
