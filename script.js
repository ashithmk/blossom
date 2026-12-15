"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const config = window.gift;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const stage = $("stage"), fx = $("effects");
  let active = "welcome", busy = false, digits = "", photo = 0, opened = false;
  const forward = { greeting:"fire", wish:"gallery", gallery:"pull" };
  const backward = {greeting:"bloom",fire:"greeting",cake:"fire",wish:"cake",gallery:"wish",pull:"gallery",envelope:"pull"};
  const photoList = config.photos.length ? config.photos : [{src:"assets/images/flower-0.webp",alt:"A blossom for you"}];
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
  photoList.forEach(p => preload(p.src));
  $("birthday").textContent = config.heading;
  for (const str of ["Hey "+config.recipient+",", ...config.greeting]) {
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
    $("next").hidden = !forward[active] || busy;
  }
  let stopConfetti = () => {};
  function showScene(name) {
    $(active).hidden = true;
    active = name;
    $(name).hidden = false;
    $(name).scrollTop = 0;
    if(name==="pin") resetPin();
    if(name==="gallery") renderPhotos();
    if(name==="cake") clearCut();
    navigation();
  }
  async function go(to,kind="slide",direction=1) {
    if (busy || !to || $("letter").open) return;
    lock(true);
    stopConfetti();
    navigation();
    const old = $(active), target = $(to);
    const running = [];
    const animate = (...args) => {
      const anim = play(...args);
      running.push(anim);
      return anim.finished;
    };
    try {
      if(to==="gallery") await preparePair(photo);
      if (reduced.matches) {
        showScene(to);
      } else if (kind==="wave" || kind==="radial") {
        await flowers(kind==="wave",to,animate);
      } else if(kind==="burn") {
        await animate($("ignite"),[{scale:1,opacity:1},{scale:.3,opacity:0}],260);
        await burn(to);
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
        await animate(target.querySelector("canvas"),[{transform:"translateY(-18px)"},{transform:"none"}],360);
      } else if(kind==="fade") {
        await animate(old,[{opacity:1},{opacity:0}],360);
        showScene(to);
        await animate(target,[{opacity:0},{opacity:1}],410);
      } else {
        target.hidden=false;
        if(to==="gallery") renderPhotos();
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
  $("back").onclick = () => go(backward[active],"slide",-1);
  $("next").onclick = () => go(forward[active]);
  $("begin").onclick = () => go("pin","wave");
  $("open-bloom").onclick = () => go("greeting","radial");
  $("ignite").onclick = () => go("cake","burn");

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
    $("feedback").textContent="";
    digits = value==="Backspace" ? digits.slice(0,-1) : digits+value;
    updateDots();
    if(digits.length!==4) return;
    if(digits===config.pin) return go("bloom","unlock");
    lock(true);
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
    if(event.altKey || event.ctrlKey || event.metaKey || $("letter").open) return;
    if(active==="pin" && /^(\d|Backspace)$/.test(event.key)){
      event.preventDefault();
      if(!event.repeat) key(event.key);
    } else if(event.key==="Escape" && backward[active]) go(backward[active],"slide",-1);
  });

  // An irregular ring of embers burns away a peach canvas.
  function burn(to){
    showScene(to);
    const canvas=document.createElement("canvas");
    fx.append(canvas);
    const w=canvas.width=innerWidth,h=canvas.height=innerHeight;
    canvas.style.cssText="inset:0;width:100%;height:100%";
    const ctx=canvas.getContext("2d");
    const start=performance.now(), R=Math.hypot(w,h)*.61;
    const sparks=Array.from({length:120},()=>[Math.random()*Math.PI*2,Math.random()*50,Math.random()*3]);
    return new Promise(resolve=>{
      function paint(now){
        const t=Math.min(1,(now-start)/1830);
        const radius=R*Math.pow(t,1.45),k=Math.min(1,t*8);
        ctx.clearRect(0,0,w,h);
        ctx.fillStyle="#fbf0ee";ctx.fillRect(0,0,w,h);
        const edge = a=> radius + k*(13*Math.sin(12*a+t*7)+9*Math.cos(23*a-t*15)+5*Math.sin(67*a+t*30)+3*Math.sin(125*a-t*6));
        for(const [delta,color] of [[43,"#ffcf9c88"],[34,"#ff9b43"],[22,"#ec632a"],[9,"#983617"],[0,"#602419"],[-8,"#fff"]]){
          ctx.beginPath();
          for(let i=0;i<=540;i++){
            const a=i/540*Math.PI*2, r=Math.max(0,edge(a)+delta*k);
            ctx.lineTo(w/2+r*Math.cos(a),h/2+r*Math.sin(a));
          }
          ctx.closePath();
          ctx.globalCompositeOperation=delta<0?"destination-out":"source-over";
          ctx.fillStyle=color;ctx.fill();
        }
        ctx.globalCompositeOperation="source-over";
        ctx.fillStyle="#ffc375";
        for(const [a,offset,size] of sparks){
          const r=edge(a)+offset*k;
          ctx.fillRect(w/2+r*Math.cos(a),h/2+r*Math.sin(a),size*k*2,size*k);
        }
        if(t===1) resolve(); else requestAnimationFrame(paint);
      }
      requestAnimationFrame(paint);
    });
  }

  // Draw at native pixel resolution so the little cake stays crisp.
  function pixelCake(canvas) {
    const c=canvas.getContext("2d"), edge="#965985", blush="#ffb5d3";
    const box=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(Math.round(x),Math.round(y),w,h)};
    function oval(cx,cy,rx,ry,col){
      for(let j=-ry;j<=ry;j++){
        const span=Math.round(rx*Math.sqrt(1-j*j/(ry*ry)));
        box(cx-span,cy+j,2*span+1,1,col);
      }
    }
    for(const [r,col] of [[6,edge],[5,"#ffd9e6"]]){
      for(let i=0;i<20;i++){
        const a=i*Math.PI/10;
        oval(38+30*Math.cos(a),53+15*Math.sin(a),r,r,col);
      }
      oval(38,53,34,17,col);
    }
    for(let i=0;i<=10;i++){
      const a=i*Math.PI/10;
      let x=38+32*Math.cos(a), y=53+17*Math.sin(a);
      for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]) box(x+dx,y+dy,1,1,edge);
    }
    for(let i=-29;i<=29;i++){
      const arc=Math.round(8*Math.sqrt(1-(i/29)**2)), x=38+i;
      const drip=Math.round(3*Math.sin(i*.56)+2*Math.cos(i*.47));
      box(x,26,1,29+arc,edge);
      if(Math.abs(i)<29){
        box(x,26,1,28+arc,"#fc8bb6");
        box(x,41+arc,1,4,"#ffe4ee");
        box(x,26,1,10+arc+drip,edge);
        box(x,26,1,9+arc+drip,blush);
      }
    }
    oval(38,26,29,8,edge);oval(38,26,28,7,"#ffcade");
    for(const [x,y] of [[18,24],[28,20],[47,20],[58,24],[36,29]]){
      oval(x,y,4,4,edge);oval(x,y,3,3,"#f35c9d");
      box(x-1,y-2,2,2,"#ffe3e5");box(x+1,y+1,1,1,"#fff");
      box(x,y-5,4,2,"#7da532");box(x+2,y-3,2,2,"#98ce3c");
    }
    for(const [x,y] of [[23,23],[38,20],[52,23]]){
      box(x-2,y-12,5,13,edge);box(x-1,y-11,3,11,"#efaae5");
      box(x-1,y-11,1,10,"#fff4fa");
      oval(x,y-16,2,4,edge);oval(x,y-16,1,3,"#ffcf69");box(x,y-16,1,3,"#fff8cd");
    }
    for(const [x,y] of [[13,43],[22,52],[55,54],[62,42],[34,58]]){
      box(x-1,y,3,1,"#fff1f6");box(x,y-1,1,3,"#fff1f6");
    }
  }
  document.querySelectorAll(".pixel").forEach(pixelCake);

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
  function clearCut(){
    meter.hidden=true;trail.setAttribute("points","");
  }
  async function celebrate(){
    if(active!=="cake" || busy) return;
    lock(true);
    meter.hidden=false;
    meter.style.setProperty("--done","100%");
    meter.firstElementChild.textContent="100%";
    await sleep(reduced.matches?0:220);
    lock(false);go("wish","wish");
  }
  drag($("slice"),{
    down(s){s.lo=s.hi=Math.max(0,Math.min(s.rect.width,s.x-s.rect.left));s.points=[[s.lo,s.y-s.rect.top]];s.progress=0},
    move(s,dx,dy){
      const x=s.x+dx-s.rect.left,y=s.y+dy-s.rect.top;
      if(y<0 || y>s.rect.height) return;
      const px=Math.max(0,Math.min(x,s.rect.width));
      s.lo=Math.min(px,s.lo);s.hi=Math.max(px,s.hi);
      s.progress=Math.min(100,Math.floor((s.hi-s.lo)/s.rect.width*125));
      s.points.push([px,y]);
      trail.setAttribute("points",s.points.join(" "));
      meter.hidden=false;
      meter.style.setProperty("--done",s.progress+"%");
      meter.firstElementChild.textContent=s.progress+"%";
      if(s.progress===100) celebrate();
    },
    end(){clearCut()},activate:celebrate,arrow:"ArrowRight"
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

  const front=$("front"),under=$("under");
  const at=i=>photoList[(i+photoList.length)%photoList.length];
  const preparePair=i=>Promise.all([preload(at(i).src),preload(at(i+1).src)]);
  function renderPhotos(){
    [front,under].forEach((img,i)=>{
      img.onerror=()=>{img.onerror=null;img.src=flowerPaths[0]};
      img.src=at(photo+i).src;
      img.style.transform="";
    });
    front.alt=at(photo).alt || "Photo "+(photo+1);
    $("photo-status").textContent=(photo+1)+" of "+photoList.length+". "+front.alt;
    preload(at(photo+2).src);
  }
  async function flip(dx=-1,commit=true){
    if(busy || active!=="gallery") return;
    lock(true);
    const running=[];
    try{
      const dist=commit?Math.sign(dx)*innerWidth:0;
      if(!reduced.matches){
        running.push(play(front,[{transform:front.style.transform||"none"},
          {transform:"translateX("+dist+"px) rotate("+Math.sign(dist)*32+"deg)"}],commit?325:220));
        if(commit) running.push(play(under,[{transform:getComputedStyle(under).transform},{transform:"none"}],325));
        await Promise.all(running.map(a=>a.finished));
      }
      if(commit){
        await preparePair(photo+1);
        photo=(photo+1)%photoList.length;
      }
      renderPhotos();
    } finally { running.forEach(a=>a.cancel());lock(false) }
  }
  drag($("deck"),{
    move(s,dx){front.style.transform="translateX("+dx+"px) rotate("+dx/s.rect.width*24+"deg)"},
    end(s,dx,dy,cancel){flip(dx,!cancel && Math.abs(dx)>=s.rect.width*.25)},
    activate:()=>flip(),arrow:"ArrowLeft"
  });

  const chain=document.querySelector(".chain");
  const pullDistance=()=>Math.min(100,innerHeight*.15);
  function tug(dx,dy,base){
    const y=base+Math.max(0,Math.min(160,dy));
    chain.style.height=Math.hypot(dx,y)+"px";
    chain.style.transform="rotate("+(-Math.atan2(dx,y))+"rad)";
  }
  async function release(ok){
    lock(true);
    if(!reduced.matches){
      const a=play(chain,[{height:chain.style.height,transform:chain.style.transform},
        {height:"22dvh",transform:"rotate(0rad)"}],440,0,"cubic-bezier(.27,1.6,.46,1)");
      await a.finished;a.cancel();
    }
    chain.style.cssText="";
    lock(false);
    if(ok) go("envelope","fade");
  }
  drag($("handle"),{
    down(s){s.base=chain.offsetHeight},
    move(s,dx,dy){tug(dx,dy,s.base)},
    end(s,dx,dy,cancel){release(!cancel && dy>=pullDistance())},
    activate(){tug(0,pullDistance(),chain.offsetHeight);release(true)},arrow:"ArrowDown"
  });

  const letter=$("letter"), words=$("words"), seal=$("unseal");
  const message=config.letter.join("\n\n");
  const chars=typeof Intl.Segmenter==="function"
    ? Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(message),s=>s.segment)
    : Array.from(message);
  let typingTimer;
  function completeLetter(fromStart=true){
    clearInterval(typingTimer);
    $("skip").hidden=true;
    words.classList.remove("typing");
    words.textContent=message;
    words.scrollTop=fromStart?0:words.scrollHeight;
  }
  function typeLetter(){
    let i=0;
    words.textContent="";
    words.classList.add("typing");
    $("skip").hidden=false;
    typingTimer=setInterval(()=>{
      const following=words.scrollHeight-words.clientHeight-words.scrollTop<35;
      words.append(chars[i++]);
      if(i>=chars.length) {
        const pos=words.scrollTop;
        completeLetter(false);
        if(!following) words.scrollTop=pos;
      } else if(following) words.scrollTop=words.scrollHeight;
    },22);
  }
  seal.onclick=async()=>{
    if(busy || letter.open) return;
    lock(true);seal.classList.add("open");
    if(!reduced.matches) await sleep(650);
    if(opened || reduced.matches) completeLetter();else typeLetter();
    opened=true;
    letter.showModal();
    if(!reduced.matches) letter.animate([{transform:"translateY(25px) scale(.93)",opacity:0},{transform:"none",opacity:1}],{duration:320,easing:"ease-out"});
    lock(false);
  };
  $("skip").onclick=()=>{completeLetter();words.focus()};
  $("close").onclick=()=>letter.close();
  letter.onclose=()=>{clearInterval(typingTimer);seal.classList.remove("open");seal.focus()};
})();
