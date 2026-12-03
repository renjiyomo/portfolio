import * as THREE from 'three';
import {createAvatar} from './avatar.js';
import {createAvatarMotion} from './avatar-motion.js';

const panel=document.getElementById('fig-studio');
if (panel) mount(panel);

export function mount(root,{
  model=createAvatar,
  description='Three-dimensional Fig avatar with chestnut hair, a sage hoodie, a terracotta backpack and cream sneakers.',
  targetHeight=.67,
  labels={},
  palette={light:[0xdcd0b4,0xc9c8a8],dark:[0x323a2e,0x465340]},
}={}) {
  const stage=root.querySelector('[data-stage]');
  const fallback=root.querySelector('[data-fallback]');
  const state=root.querySelector('[data-state]');
  const buttons=[...root.querySelectorAll('[data-action]')];
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const pointerCoarse=window.matchMedia('(pointer: coarse)');
  let renderer;
  try {
    renderer=new THREE.WebGLRenderer({antialias:!pointerCoarse.matches,alpha:false});
  } catch {
    fallback.textContent='This preview needs WebGL to display the avatar.';
    for (const button of buttons) button.disabled=true;
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,pointerCoarse.matches ? 1.6 : 1.85));
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.16;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  const canvas=renderer.domElement;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',description);
  stage.prepend(canvas);
  fallback.hidden=true;

  const scene=new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff3e5,0x6a715e,1.82));
  const key=new THREE.DirectionalLight(0xffe8cd,2.75);
  key.position.set(-2.3,4.6,3.35);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-2.5,right:2.5,top:2.3,bottom:-2.3,near:.1,far:11});
  key.shadow.normalBias=.010;
  key.shadow.bias=-.00018;
  key.shadow.radius=3;
  scene.add(key);
  const fill=new THREE.DirectionalLight(0xe4edff,.90);
  fill.position.set(4,1.5,2.1);
  scene.add(fill);
  const rim=new THREE.DirectionalLight(0xffd29e,1.55);
  rim.position.set(-1,2.1,-4);
  scene.add(rim);

  const floorPaint=new THREE.MeshStandardMaterial({roughness:1});
  const pedestalPaint=new THREE.MeshStandardMaterial({roughness:1});
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),floorPaint);
  floor.position.y=-.062;
  floor.rotation.x=-Math.PI*.5;
  floor.receiveShadow=true;
  scene.add(floor);
  const plateau=new THREE.Mesh(new THREE.CylinderGeometry(1.77,1.81,.059,96),pedestalPaint);
  plateau.position.y=-.0295;
  plateau.receiveShadow=true;
  scene.add(plateau);
  const softShadow=new THREE.Mesh(new THREE.PlaneGeometry(1.05,.77),new THREE.ShaderMaterial({
    depthWrite:false,transparent:true,polygonOffset:true,polygonOffsetFactor:-1,
    uniforms:{strength:{value:.21}},
    vertexShader:`
      varying vec2 shade;
      void main(){shade=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 shade;
      uniform float strength;
      void main(){
        vec2 p=shade*2.-1.;
        float weight=exp(-dot(p,p)*4.2)*(1.-smoothstep(.60,1.,length(p)));
        gl_FragColor=vec4(.084,.095,.069,weight*strength);
        #include <colorspace_fragment>
      }`,
  }));
  softShadow.rotation.x=-Math.PI*.5;
  softShadow.position.y=.0017;
  scene.add(softShadow);

  const avatar=model();
  const motion=createAvatarMotion(avatar);
  scene.add(avatar.root);
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,20);
  let azimuth=.49;
  let elevation=.22;
  const target=new THREE.Vector3(0,targetHeight,0);
  const aim=new THREE.Vector3();
  let activeMode=null;
  let demoTimer=0;
  let inputFrame=0;
  let idleWake=0;
  let previousTime=0;
  let drag=null;
  let pointer=false;
  let visible=true;
  const held=new Set();
  const directions={
    KeyW:[0,1],ArrowUp:[0,1],KeyS:[0,-1],ArrowDown:[0,-1],
    KeyA:[-1,0],ArrowLeft:[-1,0],KeyD:[1,0],ArrowRight:[1,0],
  };
  const moveKeys=new Set([...Object.keys(directions),'ShiftLeft','ShiftRight','Space']);
  function cameraLayout() {
    const position=avatar.root.position;
    target.set(position.x*.78,targetHeight,position.z*.78);
    camera.position.set(Math.sin(azimuth)*Math.cos(elevation)*4.7,
      Math.sin(elevation)*4.7,Math.cos(azimuth)*Math.cos(elevation)*4.7).add(target);
    camera.lookAt(target);
  }
  function resize() {
    const {width,height}=stage.getBoundingClientRect();
    if (!width||!height) return;
    const halfHeight=width<430 ? .92 : .83;
    const aspect=width/height;
    camera.left=-halfHeight*aspect;camera.right=halfHeight*aspect;
    camera.top=halfHeight;camera.bottom=-halfHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    queue();
  }
  function reflectTheme() {
    const probe=document.createElement('span');
    probe.style.color='var(--background)';
    root.append(probe);
    const color=new THREE.Color(getComputedStyle(probe).color);
    probe.remove();
    const dark=(color.r+color.g+color.b)<.70;
    const [floorColor,pedestalColor]=dark ? palette.dark : palette.light;
    const sand=new THREE.Color(floorColor);
    const pistachio=new THREE.Color(pedestalColor);
    floorPaint.color.copy(color).lerp(sand,dark ? .70 : .66);
    pedestalPaint.color.copy(color).lerp(pistachio,dark ? .88 : .83);
    scene.background=floorPaint.color.clone();
    queue();
  }
  function restore(widgetState) {
    const saved=widgetState?.privateContent ?? widgetState;
    if (Number.isFinite(saved?.azimuth)) azimuth=saved.azimuth;
    if (Number.isFinite(saved?.elevation)) elevation=THREE.MathUtils.clamp(saved.elevation,-.02,1.05);
    queue();
  }
  function queue() {
    clearTimeout(idleWake);
    if (!inputFrame&&visible&&!document.hidden&&root.isConnected) inputFrame=requestAnimationFrame(render);
  }
  function render(now) {
    inputFrame=0;
    if (!root.isConnected || document.hidden) { previousTime=0;return; }
    const dt=previousTime ? Math.min(.040,(now-previousTime)/1000) : 0;
    previousTime=now;
    let side=0,forward=0;
    for (const code of held) {
      if (!directions[code]) continue;
      side+=directions[code][0];forward+=directions[code][1];
    }
    const x=Math.cos(azimuth)*side-Math.sin(azimuth)*forward;
    const z=-Math.sin(azimuth)*side-Math.cos(azimuth)*forward;
    const run=held.has('ShiftLeft')||held.has('ShiftRight');
    aim.set(x,0,z);
    if (side||forward) activeMode=null;
    if (activeMode) {
      const running=activeMode==='run';
      demoTimer+=dt;
      const rate=(running ? 2.03 : 1.38)*demoTimer;
      const location=motion.position;
      aim.set(Math.cos(rate)*.76-location.x,0,Math.sin(rate)*.61-location.y);
      aim.multiplyScalar(4);
      if (demoTimer>(running ? 2.85 : 3.25)) {activeMode=null;aim.set(0,0,0);}
    }
    const current=motion.update(dt,{x:aim.x,z:aim.z,run:run||activeMode==='run',calm:reduced.matches});
    const faceWait=avatar.animateFace?.(now,reduced.matches) ?? Infinity;
    const label=labels[current] ?? current;
    if (state.textContent!==label) state.textContent=label;
    const y=avatar.root.position.y;
    softShadow.position.x=avatar.root.position.x;
    softShadow.position.z=avatar.root.position.z;
    softShadow.scale.setScalar(1+y*.73);
    softShadow.material.uniforms.strength.value=.23-y*.23;
    cameraLayout();
    renderer.render(scene,camera);
    if (activeMode || motion.moving || side || forward || faceWait<=0) queue();
    else {
      previousTime=0;
      if (Number.isFinite(faceWait)) idleWake=setTimeout(queue,faceWait);
    }
  }
  function perform(action) {
    if (action==='walk'||action==='run') {
      activeMode=activeMode===action ? null : action;
      demoTimer=0;
    } else {
      activeMode=null;
      motion.action(action);
    }
    queue();
  }
  for (const button of buttons) button.addEventListener('click',()=>perform(button.dataset.action));

  window.addEventListener('keydown',event=>{
    if (!moveKeys.has(event.code)||event.ctrlKey||event.metaKey||event.altKey) return;
    if (event.code==='Space' && event.target.closest?.('button,input,select')) return;
    if (event.target.closest?.('input,select,textarea,[contenteditable]')) return;
    event.preventDefault();
    if (event.code==='Space') {
      if (!event.repeat) perform('jump');
    } else {
      held.add(event.code);
      queue();
    }
  });
  window.addEventListener('keyup',event=>{
    if (held.delete(event.code)) queue();
  });
  window.addEventListener('blur',()=>{held.clear();queue();});
  document.addEventListener('visibilitychange',()=>{
    previousTime=0;
    if (document.hidden) held.clear();
    queue();
  });
  reduced.addEventListener('change',queue);
  canvas.addEventListener('pointerdown',event=>{
    if (!event.isPrimary || event.button!==0) return;
    pointer=true;
    drag={x:event.clientX,y:event.clientY};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    if (!pointer||!event.isPrimary) return;
    azimuth-= (event.clientX-drag.x)*.012;
    elevation=THREE.MathUtils.clamp(elevation+(event.clientY-drag.y)*.008,-.02,1.05);
    drag={x:event.clientX,y:event.clientY};
    queue();
  });
  function stopPointer() {
    if (!pointer) return;
    pointer=false;
    window.openai?.setWidgetState?.({privateContent:{azimuth,elevation}})?.catch(()=>{});
  }
  canvas.addEventListener('pointerup',stopPointer);
  canvas.addEventListener('lostpointercapture',stopPointer);
  window.addEventListener('openai:set_globals',event=>{
    restore(event.detail?.globals?.widgetState);
    reflectTheme();
  });
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(entries=>{
    visible=entries.some(entry=>entry.isIntersecting);
    previousTime=0;
    queue();
  }).observe(stage);
  new MutationObserver(reflectTheme).observe(document.documentElement,{attributes:true,attributeFilter:['class','style','data-theme']});
  restore(window.openai?.widgetState);
  reflectTheme();
  resize();
}
