"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const config = window.gift;
  const {effect,enter,leaving,setWriting}=window.giftSound;
  $("creator-name").textContent=config.creator.name;
  $("creator-intro").textContent=config.creator.intro;
  const portfolio=new URL(config.creator.portfolio);
  $("portfolio").href=portfolio.href;
  $("portfolio-domain").textContent=portfolio.hostname;
  $("portfolio").onclick=()=>effect("tap");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const stage = $("stage"), fx = $("effects");
  let active = "welcome", busy = false, digits = "", noteIndex = 0, opened = false;
  const forward = { greeting:"party", wish:"gallery", gallery:"pull" };
  const backward = {greeting:"bloom",party:"greeting",cake:"party",wish:"cake",gallery:"wish",pull:"gallery",notes:"pull",envelope:"notes"};
  const memory = $("memory");
  $("cats").src=config.cats;
  $("front").src=config.portrait;
  $("memory-text").textContent=config.photoMessage;
  $("notes-title").textContent=config.notesTitle.replace(/21 /g,"21\u00a0");
  let photoSeen=false;

  // The distant landscape and the close petals move at different speeds.
  const world=$("world"), field=$("petals"), view=$("view");
  let motionFrame=0,px=0,py=0;
  function aim(x,y){
    if(reduced.matches)return;
    px=x;py=y;
    if(motionFrame)return;
    motionFrame=requestAnimationFrame(()=>{
      motionFrame=0;
      world.style.setProperty("--dx",px.toFixed(3));
      world.style.setProperty("--dy",py.toFixed(3));
    });
  }
  const point=e=>aim(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1);
  window.addEventListener("pointermove",point,{passive:true});
  window.addEventListener("pointerdown",point,{passive:true});
  window.addEventListener("pointerup",e=>{if(e.pointerType!=="mouse")aim(0,0)});
  document.documentElement.addEventListener("pointerleave",()=>aim(0,0));
  function startWind(){
    field.replaceChildren();
    if(reduced.matches){world.removeAttribute("style");return}
    for(let i=0;i<30;i++){
      const petal=document.createElement("i");
      const depth=Math.random();
      petal.style.cssText="left:"+(Math.random()*121-5)+"%;--z:"+(depth*210-100)+"px;--size:"+(6+depth*13)+"px;--curve:"+(Math.random()*150+35)+"px;animation-duration:"+(19-depth*8+Math.random()*7)+"s;animation-delay:-"+Math.random()*23+"s";
      field.append(petal);
    }
  }
  startWind();
  reduced.addEventListener("change",startWind);
  function sprinkle(host,x,y,heart=false){
    if(reduced.matches)return;
    for(let i=0;i<(heart?11:6);i++){
      const el=document.createElement("i"),theta=i*2.4;
      el.className=heart?"little-heart":"twinkle";
      el.textContent=heart?"♥":"✦";
      el.style.cssText="top:"+y+"px;left:"+x+"px;font-size:"+(10+Math.random()*12)+"px";
      host.append(el);
      const distance=32+Math.random()*63;
      const animation=el.animate([
        {opacity:0,transform:"translate(-50%,-50%) scale(.3)"},
        {opacity:1,offset:.22},
        {opacity:0,transform:"translate("+Math.cos(theta)*distance+"px,"+(Math.sin(theta)*distance-(heart?70:0))+"px) scale(.6) rotate("+theta*3+"deg)"}
      ],{duration:heart?870:480,easing:"ease-out"});
      animation.onfinish=()=>el.remove();
    }
  }
  stage.addEventListener("click",e=>{
    const b=e.target.closest("button");
    if(!b || b.id==="like" || b.classList.contains("gesture") || !e.detail)return;
    sprinkle(fx,e.clientX,e.clientY);
  },true);
  $("like").onclick=()=>{
    if(busy)return;
    const liked=$("like").getAttribute("aria-pressed")!=="true";
    $("like").setAttribute("aria-pressed",String(liked));
    $("like").setAttribute("aria-label",liked?"Unlike this photo":"Like this photo");
    const b=$("like").getBoundingClientRect();
    effect("tap");
    if(liked)sprinkle(fx,b.left+b.width/2,b.top+b.height/2,true);
  };
  const sleep = time => new Promise(resolve => setTimeout(resolve, time));
  const play = (el, frames, duration, delay=0, easing="cubic-bezier(.45,0,.2,1)") =>
    el.animate(frames,{duration,delay,easing,fill:"both"});
  const images = new Map();
  function preload(src) {
    if (!images.has(src)) {
      const img = new Image();
      img.src = src;
      images.set(src,img.decode().catch(() => undefined));
    }
    return images.get(src);
  }
  const flowerPaths = Array.from({length:9},(_,i) => "assets/images/flower-"+i+".webp");
  const flowersReady = Promise.all(flowerPaths.map(preload));
  preload(config.portrait);
  preload(config.cats);
  $("birthday").textContent = config.heading;
  for (const str of ["My "+config.recipient+",", ...config.greeting]) {
    const p = document.createElement("p");
    p.textContent = str;
    $("intro").append(p);
  }
  for(const section of stage.querySelectorAll("section")) section.tabIndex = -1;
  function lock(value) {
    busy = value;
    stage.classList.toggle("busy",value);
  }
  function navigation() {
    $("back").hidden = !backward[active] || busy;
    $("next").hidden = !forward[active] || busy || (active==="gallery" && !photoSeen);
  }
  let stopConfetti = () => {};
  function showScene(name) {
    $(active).hidden = true;
    active = name;
    stage.dataset.scene=name;
    world.classList.toggle("soft",name!=="welcome");
    if(name!=="welcome")view.style.setProperty("--zoom",String(1.04+Array.from(stage.querySelectorAll("section")).indexOf($(name))*.004));
    $(name).hidden = false;
    $(name).scrollTop = 0;
    if(name==="pin") resetPin();
    enter(name);
    if(name==="notes") renderNote();
    if(name==="cake") clearCut();
    navigation();
  }
  async function go(to,kind="slide",direction=1) {
    if (busy || !to || $("letter").open || memory.open) return;
    lock(true);
    stopConfetti();
    leaving(to);
    if(kind==="wave" || kind==="radial") effect("soft");
    if(kind==="unlock") effect("latch");
    if(kind==="slide") effect("tap");
    if(kind==="pop" && reduced.matches) effect("pop");
    navigation();
    const old = $(active), target = $(to);
    const running = [];
    const animate = (...args) => {
      const anim = play(...args);
      running.push(anim);
      return anim.finished;
    };
    try {
      if(to==="gallery") await preload(config.portrait);
      if (reduced.matches) {
        showScene(to);
      } else if (kind==="wave" || kind==="radial") {
        await flowers(kind==="wave",to,animate);
      } else if(kind==="pop") {
        await pop(to,animate);
      } else if(kind==="unlock") {
        const node = old.querySelector("img");
        const rect = node.getBoundingClientRect();
        const clone = node.cloneNode();
        clone.className="";
        Object.assign(clone.style,{left:rect.x+"px",top:rect.y+"px",width:rect.width+"px"});
        fx.append(clone);
        node.style.visibility="hidden";
        await animate(old,[{opacity:1},{opacity:0}],245);
        node.style.visibility="";
        showScene(to);
        const dst = target.querySelector("img");
        dst.style.visibility="hidden";
        const r = dst.getBoundingClientRect();
        await animate(clone,[{}, {top:r.y+"px",left:r.x+"px",width:r.width+"px"}],610);
        dst.style.visibility="";
      } else if(kind==="wish") {
        showScene(to);
        animate($("birthday"),[{opacity:0,transform:"translateY(25px) scale(.92)"},{opacity:1,transform:"none"}],470);
        const piece=target.querySelector(".piece");
        await Promise.all([wobble(target.querySelector(".jelly"),.63),
          animate(piece,[
            {transform:"translate(0,0) scale(.94)"},
            {transform:"translate(15%,-21%) rotate(-12deg) scale(1.08)",offset:.34},
            {transform:"translate(19%,11%) rotate(3deg) scale(1.04,.94)",offset:.68},
            {transform:"translate(19%,5%) rotate(-2deg)",offset:.83},
            {transform:"translate(19%,9%)"}
          ],840,0,"ease-in-out")]);
      } else if(kind==="fade") {
        await animate(old,[{opacity:1},{opacity:0}],360);
        showScene(to);
        await animate(target,[{opacity:0},{opacity:1}],410);
      } else {
        target.hidden=false;
        if(to==="notes") renderNote();
        const shift = n => "translateX("+(n*direction*100)+"%)";
        await Promise.all([animate(old,[{transform:shift(0)},{transform:shift(-1)}],590),
          animate(target,[{transform:shift(1)},{transform:shift(0)}],590)]);
        showScene(to);
      }
    } finally {
      running.forEach(a => a.cancel());
      fx.replaceChildren();
      lock(false);
      navigation();
      $(active).focus({preventScroll:true});
    }
    if(kind==="wish" && !reduced.matches) confetti();
  }
  function goBack(){
    if(busy || memory.open || $("letter").open) return;
    if(active==="notes" && noteIndex>0) {
      effect("turn");
      noteIndex--;
      renderNote();
      return;
    }
    go(backward[active],"slide",-1);
  }
  $("back").onclick=goBack;
  $("next").onclick = () => go(forward[active]);
  $("begin").onclick = () => go("pin","wave");
  $("open-bloom").onclick = () => go("greeting","radial");
  $("popper").onclick = () => go("cake","pop");

  // Position overlapping cutouts on a jittered grid. Distance from the
  // chosen origin controls the order in which the flowers open.
  async function flowers(wave,to,animate) {
    const w=innerWidth,h=innerHeight;
    if(wave) {
      const node = $("begin").querySelector("img"), r=node.getBoundingClientRect();
      animate($("begin").querySelector("span"),[{opacity:1},{opacity:0}],300);
      await animate(node,[{transform:"none"},{transform:"translate("+(w*.13-r.x-r.width/2)+"px,"+(h*.87-r.y-r.height/2)+"px) scale(1.3) rotate(110deg)"}],870);
    }
    await flowersReady;
    const step = Math.max(61,Math.max(w,h)/12,Math.min(w,h)/7);
    const pieces=[], opening=[];
    const x0=wave?w*.13:w/2, y0=wave?h*.87:h/2;
    const limit=Math.hypot(w,h)*(wave?.89:.51);
    for(let i=0;i<=Math.ceil(w/step);i++) {
      for(let j=0;j<=Math.ceil(h/step);j++) {
        const x=i*step+(Math.random()-.5)*step*.23, y=j*step+(Math.random()-.5)*step*.23;
        const size=step*(1.72+Math.random()*.54);
        const img=new Image();
        img.src=flowerPaths[(i*4+j*5+Math.floor(Math.random()*4))%9];
        const d=Math.hypot(x-x0,y-y0)/limit;
        Object.assign(img.style,{left:x-size/2+"px",top:y-size/2+"px",width:size+"px",zIndex:Math.round((1-d)*100)+40});
        fx.append(img);
        const angle=Math.random()*320;
        opening.push(animate(img,[{transform:"scale(0) rotate("+(angle-48)+"deg)"},{transform:"scale(1) rotate("+angle+"deg)"}],520,d*(wave?1310:1020),"cubic-bezier(.18,.75,.22,1.08)"));
        pieces.push({img,x,d});
      }
    }
    await Promise.all(opening);
    await sleep(220);
    showScene(to);
    if(wave) await animate(fx,[{opacity:1},{opacity:0}],540);
    else await Promise.all(pieces.map(({img,x,d}) => animate(img,[
      {translate:"0px 0px"},{translate:(x<w/2?-1:1)*(w*.63+step*2)+"px 0px"}
    ],760,Math.max(0,d*95))));
  }

  // Keypad. The fourth digit automatically checks the entry.
  const dots = [...document.querySelectorAll(".dots i")];
  function updateDots(){
    dots.forEach((dot,i) => dot.classList.toggle("filled",i<digits.length));
    $("digit-count").textContent=digits.length+" of 4 digits";
  }
  function resetPin(){
    digits=""; $("feedback").textContent=""; updateDots();
  }
  async function key(value) {
    if (busy || active!=="pin") return;
    if(value==="Backspace" || digits.length<3) effect("key");
    $("feedback").textContent="";
    digits = value==="Backspace" ? digits.slice(0,-1) : digits+value;
    updateDots();
    if(digits.length!==4) return;
    if(digits===config.pin) return go("bloom","unlock");
    lock(true);
    effect("tap");
    $("pin").classList.add("error");
    $("feedback").textContent="Try again";
    await sleep(490);
    $("pin").classList.remove("error");
    digits="";updateDots();lock(false);
  }
  for(const value of [..."1234567890","Backspace"]){
    const button=document.createElement("button");
    button.textContent = value==="Backspace"?"←":value;
    button.setAttribute("aria-label",value);
    button.onclick=()=>key(value);
    $("keys").append(button);
  }
  document.addEventListener("keydown",event=>{
    if(event.altKey || event.ctrlKey || event.metaKey || memory.open || $("letter").open) return;
    if(active==="pin" && /^(\d|Backspace)$/.test(event.key)){
      event.preventDefault();
      if(!event.repeat) key(event.key);
    } else if(event.key==="Escape" && backward[active]) goBack();
  });

  // The popper launches paper strips in an arc. The cake appears as they fall.
  async function pop(to,animate) {
    const button=$("popper"), box=button.querySelector("img").getBoundingClientRect();
    const x0=box.left+box.width*.55, y0=box.top+box.height*.45;
    await animate(button,[{transform:"none"},{transform:"scale(.83) rotate(-7deg)"}],160);
    effect("pop");
    animate(button,[{opacity:1,transform:"scale(.83)"},{opacity:1,transform:"scale(1.16) translate(-6%,6%)"},{opacity:0,transform:"scale(.65) translate(-20%,20%)"}],390);
    const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
    const W=innerWidth,H=innerHeight,dpr=Math.min(2,devicePixelRatio||1);
    canvas.width=W*dpr;canvas.height=H*dpr;
    canvas.style.cssText="inset:0;width:100%;height:100%";
    ctx.scale(dpr,dpr);
    fx.append(canvas);
    const colors=["#f27996","#ffc453","#db5682","#a588d6","#83cab7","#ff9868"];
    const flakes=Array.from({length:Math.min(230,Math.floor(90+W/7))},(_,i)=>({
      vx:(Math.random()-.48)*W*1.72,vy:H*(.56+Math.random()*.78),
      g:H*(.97+Math.random()*.43),phi:Math.random()*Math.PI*2,
      size:4+Math.random()*6,spin:(.5-Math.random())*12,
      color:colors[i%colors.length],ribbon:i%9===0
    }));
    const start=performance.now();
    const falling=new Promise(resolve=>{
      function paint(now) {
        const t=Math.max(0,(now-start)/1000);
        ctx.clearRect(0,0,W,H);
        ctx.globalAlpha=Math.max(0,Math.min(1,(2.85-t)/.52));
        for(const f of flakes){
          const x=x0+f.vx*(1-Math.exp(-2.2*t))*.67+Math.min(t,1)*24*Math.sin(t*4+f.phi);
          const y=y0-f.vy*t+.5*f.g*t*t;
          ctx.save();ctx.translate(x,y);ctx.rotate(f.phi+f.spin*t);
          const bright=Math.sin(t*f.spin+f.phi);
          ctx.fillStyle=ctx.strokeStyle=bright>.94?"#fff7cf":f.color;
          ctx.scale(1+.32*Math.sin(f.phi),1+.32*Math.sin(f.phi));
          if(f.ribbon){
            ctx.beginPath();ctx.lineWidth=3;
            for(let i=0;i<46;i++)ctx.lineTo(5*Math.sin(i*.30+t*7),i);
            ctx.stroke();
          }else ctx.fillRect(-f.size/2,-3,f.size*1.55,7*Math.cos(f.phi+t*9));
          ctx.restore();
        }
        if(t<2.85)requestAnimationFrame(paint);else resolve();
      }
      requestAnimationFrame(paint);
    });
    await sleep(720);
    showScene(to);
    await Promise.all([falling,animate($("cake").firstElementChild,[
      {opacity:0,transform:"translateY(30px) scale(.95)"},{opacity:1,transform:"none"}
    ],1520)]);
  }
  // Damped squash and stretch, anchored at the base of the jelly.
  const jelly=$("slice").querySelector(".jelly");
  let bounce;
  async function wobble(el,amount=1){
    if(reduced.matches)return;
    bounce?.cancel();
    const frames=Array.from({length:42},(_,i)=>{
      const t=i/41, wave=Math.sin(5.4*Math.PI*t)*Math.exp(-4*t)*amount;
      return {transform:i===41?"none":"scale("+(1+.15*wave)+","+(1-.18*wave)+") skewX("+(wave*4)+"deg)"};
    });
    const a=bounce=play(el,frames,790,0,"linear");
    try {await a.finished} catch(e){if(e.name!=="AbortError")throw e}
    a.cancel();
    if(bounce===a)bounce=null;
  }

  // One pointer at a time, including when a finger leaves the target.
  function drag(el,handlers){
    let start=null;
    el.addEventListener("pointerdown",e=>{
      if(busy || start || !e.isPrimary || e.button!==0) return;
      el.setPointerCapture(e.pointerId);
      start={id:e.pointerId,x:e.clientX,y:e.clientY,rect:el.getBoundingClientRect()};
      handlers.down?.(start);
    });
    function update(e,finish,cancelled=false){
      if(!start || e.pointerId!==start.id) return;
      const s=start,dx=e.clientX-s.x,dy=e.clientY-s.y;
      if(finish) start=null;
      if(!busy && !cancelled) handlers.move(s,dx,dy);
      if(finish && !busy) handlers.end(s,dx,dy,cancelled);
    }
    el.onpointermove=e=>update(e,false);
    el.onpointerup=e=>update(e,true);
    el.onpointercancel=el.onlostpointercapture=e=>update(e,true,true);
    // Keyboard and assistive button activations have no pointer clicks.
    el.onclick=e=>{if(!busy && !start && e.detail===0) handlers.activate()};
    el.onkeydown=e=>{if(e.key===handlers.arrow && !busy && !start){e.preventDefault();handlers.activate()}};
  }
  const meter=$("meter"), trail=$("trail").firstElementChild;
  const knife=$("knife"),slice=$("slice");
  const cutInstructions=$("cut-hint").textContent;
  function clearCut(retry=false){
    slice.classList.remove("cutting","finished");
    knife.removeAttribute("style");
    $("cut-hint").textContent=retry?"Start at the left edge and drag all the way across.":cutInstructions;
    meter.hidden=true;trail.setAttribute("points","");
  }
  async function celebrate(){
    if(active!=="cake" || busy) return;
    lock(true);
    effect("cut");
    slice.classList.add("finished");
    meter.hidden=false;
    meter.style.setProperty("--done","100%");
    meter.firstElementChild.textContent="100%";
    $("cut-hint").textContent="You did it!";
    await sleep(reduced.matches?0:280);
    lock(false);go("wish","wish");
  }
  drag($("slice"),{
    down(s){
      effect("soft");
      wobble(jelly);
      slice.classList.add("cutting");
      $("cut-hint").textContent="Keep dragging across the cake…";
      // Let someone grabbing the handle use the remaining space on the plate.
      const w=s.rect.width;
      s.grip=Math.max(0,Math.min(1,(s.x-s.rect.left)/w));
      s.fromRight=s.grip>.82;
      s.startTip=s.fromRight ? .94 : .06;
      s.travel=Math.max(.30,Math.min(.80,s.fromRight?s.grip-.07:.94-s.grip))*w;
      s.points=[[w*s.startTip,s.rect.height*.62]];
      knife.style.left=(s.startTip*100)+"%";knife.style.top="62%";
    },
    move(s,dx,dy){
      const distance=dx*(s.fromRight?-1:1);
      const progress=Math.max(0,Math.min(1,distance/s.travel));
      const px=(s.startTip+progress*(s.fromRight ? -.88 : .88))*s.rect.width;
      const y=Math.max(.42,Math.min(.8,.62+dy/s.rect.height))*s.rect.height;
      knife.style.left=px+"px";knife.style.top=y+"px";
      s.progress=Math.floor(progress*100);
      s.points.push([px,y]);
      trail.setAttribute("points",s.points.join(" "));
      meter.hidden=false;
      meter.style.setProperty("--done",s.progress+"%");
      meter.firstElementChild.textContent=s.progress+"%";
      if(s.progress===100) celebrate();
    },
    end(){clearCut(true);wobble(jelly,.7)},activate:celebrate,arrow:"ArrowRight"
  });

  function confetti(){
    const canvas=document.createElement("canvas"), c=canvas.getContext("2d");
    const w=canvas.width=innerWidth,h=canvas.height=innerHeight;
    fx.append(canvas);
    const colors=["#ea7b9b","#ffbf56","#e6b6ff","#8cd7ba","#fef8d5","#f3a277"];
    const flakes=Array.from({length:Math.min(260,w/4)},(_,i)=>({
      x:Math.random()*w,y:-Math.random()*h*.86,v: .44+Math.random()*.42,
      angle:Math.random()*6.28, color:colors[i%colors.length]
    }));
    let frame;
    const start=performance.now();
    function draw(now){
      const t=(now-start)/1000;
      c.clearRect(0,0,w,h);
      for(const f of flakes){
        c.save();c.translate(f.x+24*Math.sin(t*4+f.angle),f.y+t*h*f.v);
        c.rotate(f.angle+t*3);c.fillStyle=f.color;
        c.fillRect(-3,-2,7,5*Math.cos(t*7+f.angle));c.restore();
      }
      if(t<4.5) frame=requestAnimationFrame(draw); else canvas.remove();
    }
    stopConfetti=()=>{cancelAnimationFrame(frame);canvas.remove()};
    frame=requestAnimationFrame(draw);
  }

  // One keepsake. A swipe reveals the message, never a second portrait.
  const card=$("deck");
  async function revealPhoto(dx=0,commit=true){
    if(busy || active!=="gallery" || memory.open)return;
    effect(commit?"photo":"soft");
    lock(true);
    if(!reduced.matches){
      const a=play(card,[{transform:card.style.transform||"rotate(-3deg)"},
        {transform:"translateX("+(-dx*.095)+"px) rotate(1deg)",offset:.7},
        {transform:"rotate(-3deg)"}],commit?320:220,0,"ease-out");
      await a.finished;
      card.style.transform="";
      a.cancel();
    }
    if(commit){
      photoSeen=true;
      memory.returnValue="";
      memory.showModal();
      if(!reduced.matches) memory.animate([
        {transform:"scale(.74) translateY(18px)",opacity:0},
        {transform:"scale(1.045)",opacity:1,offset:.75},{transform:"none"}
      ],{duration:390,easing:"ease-out"});
    }
    lock(false);
    navigation();
  }
  memory.onclose=()=>{
    if(memory.returnValue!=="continue") effect("tap");
    if(memory.returnValue==="continue")go("pull");
    else card.focus({preventScroll:true});
  };
  drag(card,{
    move(s,dx){if(!reduced.matches)card.style.transform="translateX("+dx*.8+"px) rotate("+(-3+dx/s.rect.width*18)+"deg)"},
    end(s,dx,dy,cancel){revealPhoto(dx,!cancel && (Math.abs(dx)>s.rect.width*.18 || Math.hypot(dx,dy)<6))},
    activate:()=>revealPhoto(),arrow:"ArrowLeft"
  });

  const chain=document.querySelector(".chain");
  const pullDistance=()=>Math.min(100,innerHeight*.15);
  function tug(dx,dy,base){
    const y=base+Math.max(0,Math.min(160,dy));
    chain.style.height=Math.hypot(dx,y)+"px";
    chain.style.transform="rotate("+(-Math.atan2(dx,y))+"rad)";
  }
  async function release(ok){
    effect(ok?"latch":"soft");
    lock(true);
    if(!reduced.matches){
      const a=play(chain,[{height:chain.style.height,transform:chain.style.transform},
        {height:"22dvh",transform:"rotate(0rad)"}],440,0,"cubic-bezier(.27,1.6,.46,1)");
      await a.finished;a.cancel();
    }
    chain.style.cssText="";
    lock(false);
    if(ok) {noteIndex=0;go("notes","fade")}
  }
  drag($("handle"),{
    down(s){s.base=chain.offsetHeight},
    move(s,dx,dy){tug(dx,dy,s.base)},
    end(s,dx,dy,cancel){release(!cancel && dy>=pullDistance())},
    activate(){tug(0,pullDistance(),chain.offsetHeight);release(true)},arrow:"ArrowDown"
  });

  // The next piece of paper sits under the current sheet throughout the tear.
  const sheet=$("sheet"),tear=$("tear"),stack=tear.parentElement;
  const papers=["#ffedac","#ffd6df","#dfecd4","#fcd9b8","#e8dcf5","#d6eaf0"];
  function renderNote(){
    const text=config.quotes[noteIndex],last=noteIndex===config.quotes.length-1;
    const number=String(noteIndex+1).padStart(2,"0")+" / "+config.quotes.length;
    sheet.classList.toggle("long",text.length>=70);
    sheet.classList.toggle("short",text.length<=40);
    sheet.style.setProperty("--note",papers[noteIndex%papers.length]);
    sheet.querySelector(".note-count").textContent=number;
    sheet.querySelector(".quote").textContent=text;
    stack.classList.toggle("last",last);
    $("note-help").textContent=last?"Tap to open your letter":"Tap to peel from the top";
    $("announcement").textContent=number+". "+text;
  }
  function createPeel(){
    const last=noteIndex===config.quotes.length-1;
    const face=sheet.cloneNode(true);
    face.removeAttribute("id");face.setAttribute("aria-hidden","true");
    face.classList.add("peeling");
    const fold=document.createElement("span");
    fold.className="fold";
    fold.style.setProperty("--paper",papers[noteIndex%papers.length]);
    fold.setAttribute("aria-hidden","true");
    tear.append(face,fold);
    if(last)sheet.style.visibility="hidden";
    else { noteIndex++;renderNote(); }
    return {face,fold,last};
  }
  function showCurl(piece,progress){
    const {fold,face}=piece;
    const p=Math.max(0,Math.min(1,progress)),a=Math.sin(p*Math.PI);
    const y=110*p,skew=12*a;
    face.style.clipPath="polygon(0 "+(y-skew)+"%,100% "+(y+skew)+"%,100% 100%,0 100%)";
    face.style.transform="perspective(650px) rotateX("+(-7*a)+"deg) translateY("+(p*p*7)+"%)";
    fold.style.top=(y+p*p*7-1)+"%";
    fold.style.height=(Math.min(28,p*90)+a*11)+"%";
    fold.style.transform="rotate("+(skew*1.12)+"deg) rotateX("+(a*17)+"deg)";
    fold.style.opacity=Math.min(1,p*18,(1-p)*5);
  }
  async function turnNote(){
    if(busy||active!=="notes")return;
    lock(true);
    effect("peel");
    const piece=createPeel();
    if(!reduced.matches){
      await new Promise(resolve=>{
        const t0=performance.now();
        function draw(t){
          const p=Math.max(0,Math.min(1,(t-t0)/740));
          showCurl(piece,.25*p+.75*p*p);
          if(p<1)requestAnimationFrame(draw);else resolve();
        }
        requestAnimationFrame(draw);
      });
    }
    piece.face.remove();piece.fold.remove();
    lock(false);
    if(piece.last){
      await go("envelope","fade");
      sheet.style.visibility="";
    }
  }
  tear.onclick=turnNote;

  const letter=$("letter"), words=$("words"), seal=$("unseal");
  const message=config.letter.join("\n\n");
  const chars=typeof Intl.Segmenter==="function"
    ? Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(message),s=>s.segment)
    : Array.from(message);
  let typingTimer;
  function completeLetter(fromStart=true){
    clearInterval(typingTimer);
    setWriting(false);
    $("skip").hidden=true;
    $("again").hidden=false;
    words.classList.remove("typing");
    words.textContent=message;
    words.scrollTop=fromStart?0:words.scrollHeight;
  }
  function typeLetter(){
    let i=0;
    words.textContent="";
    words.classList.add("typing");
    setWriting(true);
    $("skip").hidden=false;
    $("again").hidden=true;
    typingTimer=setInterval(()=>{
      const following=words.scrollHeight-words.clientHeight-words.scrollTop<35;
      words.append(chars[i++]);
      if(i>=chars.length) {
        const pos=words.scrollTop;
        completeLetter(false);
        if(!following) words.scrollTop=pos;
      } else if(following) words.scrollTop=words.scrollHeight;
    },16);
  }
  seal.onclick=async()=>{
    if(busy || letter.open) return;
    if(!reduced.matches) effect("seal");
    lock(true);seal.classList.add("open");
    if(!reduced.matches) await sleep(650);
    if(opened || reduced.matches) completeLetter();else typeLetter();
    opened=true;
    effect("unfold");
    $("letter-actions").append($("sound"));
    letter.showModal();
    if(!reduced.matches) letter.animate([{transform:"perspective(950px) translateY(90px) rotateX(-31deg) rotate(-4deg) scale(.73)",opacity:0},{transform:"perspective(950px) rotateX(3deg) rotate(.45deg)",opacity:1,offset:.76},{transform:"rotate(-.4deg)",opacity:1}],{duration:540,easing:"ease-out"});
    lock(false);
  };
  $("skip").onclick=()=>{effect("tap");completeLetter();words.focus()};
  $("again").onclick=()=>{
    effect("turn");
    words.scrollTo({top:0,behavior:reduced.matches?"instant":"smooth"});
    words.focus({preventScroll:true});
  };
  $("close").onclick=()=>letter.close();
  letter.onclose=()=>{
    clearInterval(typingTimer);
    setWriting(false);
    stage.before($("sound"));
    effect("close");
    seal.classList.remove("open");
    seal.focus();
  };
})();
