"use strict";
// Music uses one shared player. Effects are recordings kept in a separate, local sample bank.
window.giftSound = (() => {
  const button=document.getElementById("sound");
  const player=document.getElementById("music");
  let muted=false, current="", primed=false, blocked=false;
  let ctx, bus;
  function enable() {
    if (muted || document.hidden) return;
    // Prime the same media element with silence on the first real gesture.
    if (!primed && !player.src) {
      primed=true;
      player.src="data:audio/wav;base64,UklGRmQBAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUABAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==";
      player.play().catch(()=>{});
    } else if (blocked && current) resumeMusic();
    const AudioEngine=window.AudioContext||window.webkitAudioContext;
    if (!AudioEngine) return;
    try {
      if (!ctx) {
        ctx=new AudioEngine();
        bus=ctx.createGain();
        bus.connect(ctx.destination);
        loadLoops();
      }
      if(ctx.state!=="running") ctx.resume().catch(()=>{});
    } catch { ctx=null; }
  }
  for (const event of ["pointerup","keydown","click"])
    document.addEventListener(event,enable,{capture:true,passive:true});
  function resumeMusic() {
    if(!current || muted || document.hidden || player.ended) return;
    blocked=false;
    player.play().catch(err=>{if(err.name==="NotAllowedError") blocked=true});
  }
  function prepare(name) {
    if(player.dataset.track===name) return;
    player.dataset.track=name;
    player.src=player.dataset[name];
    player.preload="auto";
    player.load();
  }
  // Short loops are decoded only after the first gesture. A late decode always
  // checks the current scene again before it can start playback.
  const layers={wind:{},pen:{}};
  let writing=false, fadingOut=false;
  function loadLoops(){
    for(const [name,layer] of Object.entries(layers)){
      const bytes=Uint8Array.from(atob(window.giftLoops[name]),c=>c.charCodeAt(0));
      ctx.decodeAudioData(bytes.buffer,buffer=>{
        layer.buffer=buffer;
        syncLayers();
      },()=>console.warn("Could not decode "+name));
    }
  }
  function setLayer(layer,enabled,fade){
    if(!ctx || !layer.buffer || enabled===Boolean(layer.source)) return;
    if(!enabled){
      layer.source.stop();
      layer.source=null;
      return;
    }
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=layer.buffer;
    source.loop=true;
    source.connect(gain).connect(bus);
    gain.gain.setValueAtTime(0,ctx.currentTime);
    gain.gain.linearRampToValueAtTime(1,ctx.currentTime+fade);
    source.onended=()=>{source.disconnect();gain.disconnect()};
    layer.source=source;
    layer.gain=gain;
    source.start();
  }
  function syncLayers(){
    const quietScene=!current && !muted && !document.hidden && !fadingOut;
    //setLayer(layers.wind,quietScene,1.25);
    setLayer(layers.pen,quietScene && writing,.3);
  }
  function setWriting(value){
    writing=value;
    syncLayers();
  }
  function theme(scene){
    if(scene==="cake" || scene==="wish") return "birthday";
    if(scene==="notes") return "quotes";
    return "";
  }
  function leaving(to){
    if(theme(to)===current) return;
    fadingOut=true;
    if(current) {
      player.pause();
      current="";
      blocked=false;
    }
    // Fade during the existing reveal. The player cannot start until wind stops.
    if(layers.wind.source) layers.wind.gain.gain.setTargetAtTime(0,ctx.currentTime,.08);
  }
  function enter(scene){
    fadingOut=false;
    const name=theme(scene);
    if(name!==current){
      player.pause();
      blocked=false;
      current=name;
      syncLayers();
      if(name){
        prepare(name);
        player.loop=name==="quotes";
        player.currentTime=0;
        resumeMusic();
      }
    } else syncLayers();
    if(scene==="party") prepare("birthday");
    if(scene==="pull") prepare("quotes");
  }
  function suspend(){
    player.pause();
    if(bus) bus.gain.value=0;
    silenceEffects();
    setLayer(layers.wind,false);
    setLayer(layers.pen,false);
  }
  function visibility(){
    if(document.hidden) return suspend();
    if(!muted){
      if(bus) bus.gain.value=1;
      syncLayers();
      resumeMusic();
    }
  }
  document.addEventListener("visibilitychange",visibility);
  window.addEventListener("pagehide",suspend);
  window.addEventListener("pageshow",visibility);
  button.onclick=()=>{
    muted=!muted;
    button.setAttribute("aria-pressed",String(muted));
    button.title=muted?"Turn sound on":"Mute sound";
    if(muted) suspend();
    else {enable();visibility();effect("tap")}
  };

  const clips=new Map();
  const playing=new Set();
  let peelIndex=0;
  function clip(name) {
    if(!clips.has(name)){
      const pcm=atob(window.foleyBank[name]);
      const audio=ctx.createBuffer(1,pcm.length/2,24000);
      const data=audio.getChannelData(0);
      for(let i=0;i<data.length;i++){
        const word=pcm.charCodeAt(i*2) | (pcm.charCodeAt(i*2+1)<<8);
        data[i]=(word>=32768 ? word-65536 : word)/32768;
      }
      clips.set(name,audio);
    }
    return clips.get(name);
  }

  function effect(name) {
    if(muted || document.hidden || !ctx || !bus || !window.foleyBank) return;
    if(name==="peel") name+=""+(peelIndex++%3);
    if(!window.foleyBank[name])return;
    const source=ctx.createBufferSource();
    source.buffer=clip(name);
    source.connect(bus);
    playing.add(source);
    source.onended=()=>{playing.delete(source);source.disconnect()};
    source.start();
  }
  function silenceEffects(){
    for(const sound of playing) sound.stop();
    playing.clear();
  }
  return {effect,enter,leaving,setWriting};
})();
