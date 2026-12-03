const AMBIENCE = {
  clear:  [.024,0,0], cloudy:[.038,0,0], windy:[.26,0,0],
  rain:   [.053,.16,.006], heavy:[.107,.32,.014],
  storm:  [.172,.39,.025], snow:[.083,.009,.003],
};

export function createRoomAudio(sound,music) {
  const track=new Audio(new URL('../room/audio/evening-light.mp3',import.meta.url));
  track.loop=true;
  track.preload='none';
  track.volume=.27;
  let context;
  let master,noise,gust,rain,waves,lowWind,highRain;
  let sleighMix;
  let lastStrike;
  let current={condition:'clear',place:'lake'};

  function initialize() {
    const AudioContext=window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    context=new AudioContext();
    master=context.createGain();
    master.gain.value=0;
    const limiter=context.createDynamicsCompressor();
    limiter.threshold.value=-18;
    limiter.ratio.value=7;
    master.connect(limiter).connect(context.destination);
    noise=context.createBuffer(2,context.sampleRate*5,context.sampleRate);
    for (let channel=0;channel<2;channel++) {
      const data=noise.getChannelData(channel);
      for (let i=0;i<data.length;i++) data[i]=(Math.random()*2-1)*.72;
    }
    function bed(type,frequency,from) {
      const loop=context.createBufferSource();
      loop.buffer=noise;
      loop.loop=true;
      const filter=context.createBiquadFilter();
      filter.type=type;
      filter.frequency.value=frequency;
      const volume=context.createGain();
      volume.gain.value=0;
      loop.connect(filter).connect(volume).connect(master);
      loop.start(0,from);
      return {filter,volume};
    }
    ({filter:lowWind,volume:gust}=bed('lowpass',250,0));
    ({filter:highRain,volume:rain}=bed('bandpass',2050,1.7));
    ({volume:waves}=bed('lowpass',510,2.4));
    function swell(target,frequency,amount) {
      const lfo=context.createOscillator();
      const scale=context.createGain();
      lfo.frequency.value=frequency;
      scale.gain.value=amount;
      lfo.connect(scale).connect(target);
      lfo.start();
    }
    swell(lowWind.frequency,.24,105);
    swell(waves.gain,.18,.010);
  }

  function mix() {
    if (!context) return;
    const [wind,rainfall,surf]=AMBIENCE[current.condition] || AMBIENCE.clear;
    const now=context.currentTime;
    master.gain.setTargetAtTime(sound.checked && !document.hidden ? .46 : 0,now,.065);
    gust.gain.setTargetAtTime(wind,now,.48);
    rain.gain.setTargetAtTime(rainfall,now,.48);
    const water=current.place==='ocean' ? .108+wind*.10 : current.place==='coast' ? .082 : .018;
    waves.gain.setTargetAtTime(water+surf,now,.65);
    highRain.frequency.setTargetAtTime(rainfall>.25 ? 2670 : 1850,now,.72);
  }

  function rumble() {
    if (context?.state!=='running' || !sound.checked || document.hidden) return;
    const start=context.currentTime+.76+Math.random()*.75;
    const source=context.createBufferSource();
    source.buffer=noise;
    const low=context.createBiquadFilter();
    low.type='lowpass';
    low.frequency.setValueAtTime(135,start);
    low.frequency.exponentialRampToValueAtTime(37,start+2.5);
    const gain=context.createGain();
    gain.gain.setValueAtTime(.001,start);
    gain.gain.exponentialRampToValueAtTime(.57,start+.28);
    gain.gain.exponentialRampToValueAtTime(.001,start+2.8);
    source.connect(low).connect(gain).connect(master);
    source.start(start,Math.random(),2.9);
  }

  function syncTrack(explicit=false) {
    if (music.checked && (explicit || !document.hidden)) track.play().catch(()=>{});
    else track.pause();
  }

  function loadSleighMix() {
    sleighMix??=fetch(new URL('../room/audio/santa-flyby.mp3',import.meta.url))
      .then(response=>{
        if (!response.ok) throw new Error('Sleigh audio unavailable');
        return response.arrayBuffer();
      })
      .then(bytes=>context.decodeAudioData(bytes))
      .catch(()=>{ sleighMix=null;return null; });
    return sleighMix;
  }

  function activate() {
    if (sound.checked) {
      if (!context) initialize();
      if (context?.state==='suspended') context.resume().catch(()=>{});
      if (context) loadSleighMix();
      mix();
    }
    if (music.checked && track.paused) syncTrack();
  }

  function tap(portal=false) {
    if (context?.state!=='running' || !sound.checked) return;
    const start=context.currentTime;
    const tone=context.createOscillator();
    const gain=context.createGain();
    tone.type='sine';
    tone.frequency.setValueAtTime(portal ? 342 : 510,start);
    tone.frequency.exponentialRampToValueAtTime(portal ? 196 : 355,start+.09);
    gain.gain.setValueAtTime(.001,start);
    gain.gain.exponentialRampToValueAtTime(portal ? .060 : .047,start+.014);
    gain.gain.exponentialRampToValueAtTime(.001,start+.12);
    tone.connect(gain).connect(master);
    tone.start(start);
    tone.stop(start+.13);
  }

  function visitor(kind) {
    activate();
    if (context?.state!=='running' || !sound.checked) return;
    const wish=kind==='wish';
    const notes=wish ? [659.25,830.61,987.77] : [365];
    for (const [index,note] of notes.entries()) {
      const start=context.currentTime+index*.078;
      const duration=wish ? .32 : .17;
      const tone=context.createOscillator();
      const gain=context.createGain();
      tone.frequency.setValueAtTime(note,start);
      if (!wish) tone.frequency.exponentialRampToValueAtTime(645,start+duration*.54);
      gain.gain.setValueAtTime(.001,start);
      gain.gain.exponentialRampToValueAtTime(wish ? .047 : .035,start+.025);
      gain.gain.exponentialRampToValueAtTime(.001,start+duration);
      tone.connect(gain).connect(master);
      tone.start(start);
      tone.stop(start+duration);
    }
  }

  function sleigh(seconds) {
    if (context?.state!=='running' || !sound.checked || document.hidden) return;
    const start=context.currentTime;
    loadSleighMix().then(buffer=>{
      if (!buffer || !sound.checked || document.hidden || context.state!=='running') return;
      const when=Math.max(context.currentTime,start+.06);
      if (when>=start+seconds*.5) return;
      const pass=context.createBufferSource();
      pass.buffer=buffer;
      const out=context.createStereoPanner();
      // Keep Santa near the middle of the window while he speaks. The
      // bells lead his approach and trail off as he moves farther away.
      out.pan.setValueAtTime(-.68,when);
      out.pan.linearRampToValueAtTime(-.16,when+buffer.duration*.30);
      out.pan.linearRampToValueAtTime(.17,when+buffer.duration*.66);
      out.pan.linearRampToValueAtTime(.70,when+buffer.duration);
      pass.connect(out).connect(master);
      pass.addEventListener('ended',()=>out.disconnect(),{once:true});
      pass.start(when);
    });
  }

  document.addEventListener('pointerup',activate);
  document.addEventListener('keydown',activate);
  document.addEventListener('visibilitychange',()=>{mix();syncTrack();});
  sound.addEventListener('change',()=>{activate();mix();});
  music.addEventListener('click',()=>syncTrack(true));
  return {
    tap,visitor,sleigh,
    weather(state) {
      const changed=state.place!==current.place || state.condition!==current.condition;
      current=state;
      if (changed) mix();
      if (lastStrike!==undefined && state.strike!==lastStrike && current.condition==='storm') rumble();
      lastStrike=state.strike;
    },
  };
}
