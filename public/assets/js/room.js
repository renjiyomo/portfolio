import {createRoomAudio} from './room-audio.js';
import {createPortal} from './portal.js';

const el = id => document.getElementById(id);
const stage = el('room-stage');
const container = el('room-viewer');
const loadingScreen = el('studio-loading');
const loadingRing = loadingScreen.querySelector('.studio-loading__ring');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const retry = el('room-retry');
const status = el('room-status');
const camera = el('room-camera');
const time = el('studio-time');
const place = el('studio-place');
const quality = el('room-quality');
const character = el('room-avatar');
const season = el('studio-season');
const weather = el('studio-weather');
const guides = el('zodiac-guides');
const clock = el('toggle-clock');
const sound = el('room-sound');
const music = el('room-music');
const room = el('room');
const visitButton = el('tool-visit');
const visitHud = el('visit-hud');
const visitDirections = visitHud.querySelector('.visit-direction');
const visitActions = visitHud.querySelector('.visit-actions');
const visitStatus = el('visit-feedback');
const interactButton = el('visit-interact');
const sleepButton = el('visit-sleep');
const hoverTag = el('room-target');
// Local sunset at the valley's latitude varies with the seasonal solar arc.
const sunsetHours = {winter:16.68,spring:18.05,summer:19.03,autumn:17.65};
const menus = [...document.querySelectorAll('details.disclosure')];
const asset = new URL('../room/portfolio-room.glb', import.meta.url);
let viewer;
let loading;
let visiting=false;
let visitTimer=0;
let roomTimer=0;
const settings={place:'ocean',season:'spring',weather:'snow',running:true,guides:true};
const isCharacter=id=>[...character.options].some(option=>option.value===id);

try {
  const saved=JSON.parse(localStorage.getItem('room-experience'));
  if (saved) {
    // The old format also stored implicit defaults on unrelated changes.
    // Apply the new opening scene once, then restore deliberate scene choices.
    const scene=saved.scene;
    if (scene) {
      if ([...place.options].some(o=>o.value===scene.place)) settings.place=scene.place;
      if ([...season.options].some(o=>o.value===scene.season)) settings.season=scene.season;
      if ([...weather.options].some(o=>o.value===scene.weather)) settings.weather=scene.weather;
    }
    if ([...quality.options].some(o=>o.value===saved.quality)) quality.value=saved.quality;
    if (isCharacter(saved.avatar)) character.value=saved.avatar;
    if (typeof saved.guides==='boolean') settings.guides=saved.guides;
    sound.checked=saved.sound!==false;
    music.checked=saved.music===true;
  }
} catch {}
let currentHour=22;
const audio=createRoomAudio(sound,music);

function savePreferences() {
  const {place,season,weather,guides}=settings;
  try { localStorage.setItem('room-experience',JSON.stringify({
    scene:{place,season,weather},guides,quality:quality.value,avatar:character.value,sound:sound.checked,music:music.checked,
  })); } catch {}
}
const entry=new URL(window.location.href);
const requestedCharacter=entry.searchParams.get('avatar');
if (isCharacter(requestedCharacter)) {
  character.value=requestedCharacter;
  savePreferences();
  entry.searchParams.delete('avatar');
  window.history.replaceState(window.history.state,'',entry);
}
for (const input of [sound,music]) input.addEventListener('change',savePreferences);
quality.addEventListener('change',()=>{
  viewer?.setQuality(quality.value);
  savePreferences();
});
character.addEventListener('change',()=>{
  clearWalking();
  viewer?.setAvatar(character.value);
  updateCharacterLabels();
  savePreferences();
});

function closeMenus(returnFocus = false) {
  for (const menu of menus) {
    if (!menu.open) continue;
    if (returnFocus && menu.contains(document.activeElement)) menu.querySelector('summary').focus();
    menu.open = false;
  }
}
for (const menu of menus) {
  menu.querySelector('summary').addEventListener('click', () => {
    for (const other of menus) if (other !== menu) other.open = false;
  });
}
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('details.disclosure')) closeMenus();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenus(true); });
room.addEventListener('click', e => {
  if (e.target.closest('button,summary,input,select') && !e.target.closest('#visit-hud')) audio.tap();
});

function setCamera(name) {
  if (![...camera.options].some(option=>option.value===name)) return;
  camera.value = name;
  el('camera-name').textContent = camera.selectedOptions[0].textContent;
}
function updateCharacterLabels() {
  const name=character.selectedOptions[0].textContent;
  room.dataset.avatar=character.value;
  visitButton.querySelector('use').setAttribute('href',`#i-${character.value}`);
  visitButton.querySelector('span').textContent=visiting ? 'Exit play' : `Play as ${name}`;
  visitButton.title=visiting ? 'Return to the room overview' : `Control ${name} and explore the room`;
  visitDirections.setAttribute('aria-label',`${name} movement`);
  visitActions.setAttribute('aria-label',`${name} actions`);
}
function visitChanged(active) {
  visiting=active;
  room.toggleAttribute('data-visiting',active);
  visitHud.hidden=!active;
  visitButton.setAttribute('aria-pressed',String(active));
  updateCharacterLabels();
  if (!active) {
    clearWalking();
    clearTimeout(visitTimer);
    visitStatus.textContent='';
  }
}
function visitPrompt({id,label,sleep=false}) {
  el('visit-action-name').textContent=label;
  interactButton.toggleAttribute('data-near',id!=='wave');
  sleepButton.hidden=!sleep;
}
function roomFeedback(message) {
  status.textContent=message;
  clearTimeout(roomTimer);
  roomTimer=setTimeout(()=>{ if (status.textContent===message) status.textContent=''; },3000);
}
function visitFeedback({id,message}) {
  if (visiting) {
    visitStatus.textContent=message;
    clearTimeout(visitTimer);
    visitTimer=setTimeout(()=>{visitStatus.textContent='';},2400);
  } else roomFeedback(message);
  if (id==='tree') audio.visitor('wish');
  else audio.tap();
}
function setWorldControls() {
  season.value=settings.season;
  place.value=settings.place;
  weather.value=settings.weather;
  guides.checked=settings.guides;
  clock.textContent=settings.running ? 'Pause' : 'Play';
  clock.setAttribute('aria-label',settings.running ? 'Pause clock' : 'Play clock');
}
function worldChanged({minute,condition}) {
  currentHour=minute/60;
  const pad=n=>String(n).padStart(2,'0');
  const display=pad(Math.floor(minute/60))+':'+pad(minute%60);
  el('clock-summary').textContent=display;
  el('studio-time-value').textContent=display;
  time.value=minute;
  time.setAttribute('aria-valuetext',display);
  el('weather-summary').textContent=[...weather.options].find(o=>o.value===condition).textContent;
}
function setSky(change) {
  const {hour,...options}=change;
  if (hour!==undefined) currentHour=hour;
  Object.assign(settings,options);
  setWorldControls();
  viewer?.setWorld({...settings,...(change.hour===undefined ? {} : {hour})});
  savePreferences();
}
time.addEventListener('input',()=>setSky({hour:Number(time.value)/60,running:false}));
for (const button of document.querySelectorAll('[data-hour]')) {
  button.addEventListener('click',()=>{
    const preset=button.dataset.hour;
    const sunset=sunsetHours[settings.season];
    const hour=preset==='sunset' ? sunset : preset==='sunrise' ? 24-sunset : Number(preset);
    setSky({hour});
  });
}
season.addEventListener('change',()=>setSky({season:season.value}));
place.addEventListener('change',()=>setSky({place:place.value}));
weather.addEventListener('change',()=>setSky({weather:weather.value}));
guides.addEventListener('change',()=>setSky({guides:guides.checked}));
clock.addEventListener('click',()=>setSky({running:!settings.running}));

function showError(message) {
  closeMenus();
  visitChanged(false);
  viewer?.dispose();
  viewer=null;
  container.hidden=true;
  container.inert=true;
  loadingScreen.hidden=true;
  el('room-dock').hidden=true;
  el('guide').hidden=true;
  retry.hidden=false;
  status.textContent=message;
  stage.removeAttribute('aria-busy');
}

async function openStudioPortal(signal) {
  if (reducedMotion.matches || document.hidden) return;
  const frame = stage.getBoundingClientRect();
  const ring = loadingRing.getBoundingClientRect();
  const portal = createPortal({
    duration: 620,
    stage,
    cover: getComputedStyle(stage).getPropertyValue('--studio-cover').trim(),
    origin: {
      x: ring.left - frame.left + ring.width / 2,
      y: ring.top - frame.top + ring.height / 2,
      radius: ring.width / 2,
    },
  });
  if (!portal) return;
  portal.canvas.className = 'studio-portal';
  stage.append(portal.canvas);
  const stop = () => portal.stop();
  const visibilityChanged = () => { if (document.hidden) stop(); };
  const resized = () => {
    if (Math.abs(stage.clientWidth - frame.width) > 32 || Math.abs(stage.clientHeight - frame.height) > 32) stop();
  };
  signal.addEventListener('abort', stop, { once: true });
  window.addEventListener('resize', resized, { passive: true });
  reducedMotion.addEventListener?.('change', stop);
  document.addEventListener('visibilitychange', visibilityChanged);
  try {
    await portal.play(() => {
      if (loadingScreen.hidden) return;
      loadingScreen.hidden = true;
      status.textContent = '';
    });
  } finally {
    portal.canvas.remove();
    signal.removeEventListener('abort', stop);
    window.removeEventListener('resize', resized);
    reducedMotion.removeEventListener?.('change', stop);
    document.removeEventListener('visibilitychange', visibilityChanged);
  }
}

el('studio-fonts').rel = 'stylesheet';

async function explore(event) {
  if (loading || viewer) return;
  const request = new AbortController();
  loading = request;
  retry.hidden = true;
  loadingScreen.hidden = false;
  status.textContent = 'Loading 3D studio…';
  stage.setAttribute('aria-busy','true');
  const timeout = setTimeout(() => request.abort(), 75000);
  request.signal.addEventListener('abort', () => {
    if (loading !== request) return;
    loading = null;
    showError('The 3D room took too long to open. Retry to load the model.');
  }, {once:true});
  let firstFrame;
  const frameReady = new Promise(resolve => {
    firstFrame = resolve;
    request.signal.addEventListener('abort', resolve, { once: true });
  });
  try {
    const {createViewer} = await import('./room-viewer.min.js');
    request.signal.throwIfAborted();
    const avatarId=character.value;
    const instance = await createViewer(container, asset, request.signal, {
      avatarId,
      worldSettings:{...settings,hour:currentHour},
      worldChanged,
      firstFrame,
      weatherSound:audio.weather,
      sleighSound:audio.sleigh,
      setCamera,visitChanged,visitPrompt,visitFeedback,visitSound:audio.visitor,
      hoverChanged: (label,event)=>{
        hoverTag.hidden=!label;
        if (!label) return;
        hoverTag.textContent=label;
        const bounds=stage.getBoundingClientRect();
        const x=Math.min(event.clientX-bounds.left+15,bounds.width-hoverTag.offsetWidth-9);
        const below=event.clientY-bounds.top+17;
        const y=below+hoverTag.offsetHeight>bounds.height-10 ? below-hoverTag.offsetHeight-30 : below;
        hoverTag.style.left=`${Math.max(8,x)}px`;
        hoverTag.style.top=`${Math.max(8,y)}px`;
      },
      lightsChanged: (on,name,blocked)=>{
        const message=blocked ? `${name} ${on ? 'enabled' : 'off'}. The master switch is off.` : `${name} ${on ? 'on' : 'off'}.`;
        visitFeedback({id:'lights',message});
      },
      navigate: name => {
        audio.tap(name==='portal');
        window.location.assign(el(name + '-link').href);
      },
      contextLost: () => {
        if (loading === request) {
          loading = null;
          request.abort();
        }
        showError('The graphics connection was interrupted. Retry to reopen the 3D room.');
      },
    });
    if (loading !== request) { instance.dispose(); return; }
    viewer = instance;
    if (avatarId!==character.value) viewer.setAvatar(character.value);
    viewer.setQuality(quality.value);
    setWorldControls();
    setCamera('room');
    setMode('orbit');
    visitPrompt({id:'wave',label:'Wave'});
    container.hidden = false;
    viewer.show();
    // The viewer signals readiness after its first GPU frame is complete.
    await frameReady;
    request.signal.throwIfAborted();
    clearTimeout(timeout);
    await openStudioPortal(request.signal);
    request.signal.throwIfAborted();
    loadingScreen.hidden = true;
    container.inert = false;
    stage.removeAttribute('aria-busy');
    el('room-dock').hidden = false;
    el('guide').hidden = false;
    status.textContent = '';
    if (event) container.querySelector('canvas').focus({preventScroll:true});
  } catch {
    if (loading === request) showError('The 3D room could not open. Retry to load the model.');
  } finally {
    clearTimeout(timeout);
    if (loading === request) loading = null;
  }
}
function setMode(mode) {
  viewer?.setMode(mode);
  for (const name of ['orbit','pan']) el('tool-' + name).setAttribute('aria-pressed', String(name === mode));
}
const walkKeys=new Map([
  ['KeyW','forward'],['ArrowUp','forward'],['KeyS','back'],['ArrowDown','back'],
  ['KeyA','left'],['ArrowLeft','left'],['KeyD','right'],['ArrowRight','right'],
]);
const pressed=new Set();
const pointers=new Map();
const directions=[...visitHud.querySelectorAll('[data-walk]')];
function syncWalking() {
  if (!visiting) return;
  const held=new Set([...pointers.values(),...[...pressed].map(key=>walkKeys.get(key))]);
  const x=Number(held.has('right'))-Number(held.has('left'));
  const z=Number(held.has('forward'))-Number(held.has('back'));
  viewer?.setWalk(x,z,pressed.has('ShiftLeft') || pressed.has('ShiftRight'));
  for (const button of directions) button.toggleAttribute('data-held',held.has(button.dataset.walk));
}
function clearWalking() {
  pressed.clear();
  pointers.clear();
  for (const button of directions) button.removeAttribute('data-held');
  syncWalking();
}
function focusRoom() { container.querySelector('canvas')?.focus({preventScroll:true}); }
function toggleVisit() {
  const enter=!visiting;
  setMode('orbit');
  viewer?.setVisiting(enter);
  if (enter) focusRoom();
}
window.addEventListener('keyup', e => {
  if (pressed.delete(e.code)) syncWalking();
});
window.addEventListener('blur',clearWalking);
document.addEventListener('visibilitychange',clearWalking);
container.addEventListener('focusout',()=>{
  pressed.clear();syncWalking();
});
room.addEventListener('keydown', e => {
  if (!visiting || e.ctrlKey || e.metaKey || e.altKey) return;
  const onCanvas=container.contains(e.target);
  if (e.key==='Escape' && !menus.some(menu=>menu.open)) {
    e.preventDefault();toggleVisit();visitButton.focus({preventScroll:true});return;
  }
  if (!onCanvas && !visitHud.contains(e.target)) return;
  if (walkKeys.has(e.code) || e.key==='Shift') {
    if (e.key!=='Shift') e.preventDefault();
    pressed.add(e.code);syncWalking();
  } else if (e.code==='KeyE' || (e.code==='KeyR' && !sleepButton.hidden) || onCanvas && e.code==='Space') {
    e.preventDefault();
    if (!e.repeat) viewer?.visitAction(e.code==='KeyE' ? 'interact' : e.code==='KeyR' ? 'sleep' : 'hop');
  }
});
for (const button of directions) {
  button.addEventListener('pointerdown', e => {
    if (e.button!==0) return;
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,button.dataset.walk);
    syncWalking();
  });
  for (const event of ['pointerup','pointercancel','lostpointercapture']) {
    button.addEventListener(event,e=>{
      if (pointers.delete(e.pointerId)) syncWalking();
    });
  }
  button.addEventListener('click',e=>{
    if (e.detail) return;
    pointers.set(button,button.dataset.walk);
    syncWalking();
    setTimeout(()=>{ if (pointers.delete(button)) syncWalking(); },210);
  });
}
for (const [button,action] of [[el('visit-hop'),'hop'],[interactButton,'interact'],[sleepButton,'sleep']]) {
  button.addEventListener('click', e => {
    viewer?.visitAction(action);
    if (e.detail) focusRoom();
  });
}
retry.addEventListener('click', explore);
camera.addEventListener('change', () => viewer?.setView(camera.value));
visitButton.addEventListener('click',toggleVisit);
el('tool-orbit').addEventListener('click', () => setMode('orbit'));
el('tool-pan').addEventListener('click', () => setMode('pan'));
el('zoom-in').addEventListener('click', () => viewer?.zoom(.80));
el('zoom-out').addEventListener('click', () => viewer?.zoom(1.25));
el('reset-view').addEventListener('click', () => viewer?.setView('room'));
const fullscreen = el('room-fullscreen');
if (document.fullscreenEnabled && el('room').requestFullscreen) {
  fullscreen.hidden = false;
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await el('room').requestFullscreen();
    } catch { status.textContent = 'Full screen is unavailable in this browser.'; }
  });
  document.addEventListener('fullscreenchange', () => {
    const active = Boolean(document.fullscreenElement);
    fullscreen.title = active ? 'Exit full screen' : 'Full screen';
    fullscreen.setAttribute('aria-label', fullscreen.title);
    fullscreen.querySelector('use').setAttribute('href', active ? '#i-collapse' : '#i-expand');
  });
}
updateCharacterLabels();
explore();
