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
  function music(name="") {
    if(current===name) return;
    player.pause();
    blocked=false;
    current=name;
    if(!name) return;
    prepare(name);
    player.loop=name==="quotes";
    player.currentTime=0;
    resumeMusic();
  }
  function visibility() {
    if(document.hidden) {
      player.pause();
      if(bus) bus.gain.value=0;
      silenceEffects();
    } else if(!muted) {
      if(bus) bus.gain.value=1;
      resumeMusic();
    }
  }
  document.addEventListener("visibilitychange",visibility);
  window.addEventListener("pagehide",()=>player.pause());
  window.addEventListener("pageshow",visibility);
  button.onclick=()=>{
    muted=!muted;
    button.setAttribute("aria-pressed",String(muted));
    button.title=muted?"Turn sound on":"Mute sound";
    if(bus) bus.gain.value=muted?0:1;
    if(muted) {player.pause();silenceEffects()}
    else {enable();resumeMusic();effect("tap")}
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
  return {effect,music,prepare};
})();
