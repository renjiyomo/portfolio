import * as THREE from 'three';
import {createAvatarMotion} from './avatar-motion.js';
import {createCoda} from './coda.js';
import {createBlossom} from './blossom.js';

const viewport=document.querySelector('#viewport');
const status=document.querySelector('#load');
const companion=document.querySelector('#companion');
const views=[...document.querySelectorAll('[data-view]')];
const actions=[...document.querySelectorAll('[data-act]')];
const walk=actions.find(button=>button.dataset.act==='walk');
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');

function mount() {
  let renderer;
  try {
    renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
  } catch {
    status.textContent='WebGL is needed to turn and animate Blossom’s model.';
    for (const input of [...views,...actions,companion]) input.disabled=true;
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.7));
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.09;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute('role','img');
  viewport.append(renderer.domElement);
  status.hidden=true;

  const scene=new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff4ed,0xac8694,2.10));
  const key=new THREE.DirectionalLight(0xffead9,2.55);
  key.position.set(-2.5,5.1,2.6);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-1.65,right:1.65,top:1.6,bottom:-1.6,near:.1,far:9});
  key.shadow.normalBias=.006;
  key.shadow.bias=-.0002;
  key.shadow.intensity=.76;
  scene.add(key);
  const rim=new THREE.DirectionalLight(0xffe6d2,1.52);
  rim.position.set(2.3,2.3,-3.5);
  scene.add(rim);

  const stageGeo=new THREE.LatheGeometry([
    [0,-.066],[.891,-.066],[.914,-.056],[.919,-.044],
    [.919,-.021],[.913,-.010],[.896,0],[0,0],
  ].map(([radius,y])=>new THREE.Vector2(radius,y)),96);
  function stand(color) {
    const plinth=new THREE.Mesh(stageGeo,new THREE.MeshStandardMaterial({color,roughness:.88}));
    plinth.receiveShadow=true;
    return plinth;
  }
  const blossomStage=new THREE.Group();
  const codaStage=new THREE.Group();
  const blossomStand=stand(0xe7a7a4);
  const codaStand=stand(0xb9c2a5);
  const blossom=createBlossom();
  const coda=createCoda();
  coda.root.scale.set(.93,1,.86);
  blossomStage.add(blossomStand,blossom.root);
  codaStage.add(codaStand,coda.root);
  scene.add(blossomStage,codaStage);
  const motion=createAvatarMotion(blossom,{heading:0,halfWidth:.43,halfDepth:.32,jumpHeight:.32});
  createAvatarMotion(coda,{heading:0});

  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,12);
  const center=new THREE.Vector3();
  let azimuth=.30,elevation=.22;
  let visible=true,frame=0,previous=0;
  let walkTime=0,walking=false;
  let drag=null;
  const walkLength=3.6;

  function layout() {
    const pair=companion.checked;
    const {clientWidth:width,clientHeight:height}=viewport;
    if (!width || !height) return;
    renderer.setSize(width,height,false);
    blossomStage.position.x=pair ? -.65 : 0;
    codaStage.position.x=.65;
    blossomStand.scale.set(pair ? .67 : 1,1,pair ? .67 : 1);
    codaStand.scale.set(.65,1,.65);
    codaStage.visible=pair;
    renderer.domElement.setAttribute('aria-label',pair ? 'Blossom and Coda together. Blossom is a pink rose moth, and Coda is a green seedling.' :
      'Blossom, a pink rose moth with patterned wings, a cream petal collar and golden antennae.');
    const aspect=width/height;
    const halfHeight=Math.max(pair ? .83 : .86,(pair ? 1.36 : 1.00)/aspect);
    camera.left=-halfHeight*aspect;
    camera.right=halfHeight*aspect;
    camera.top=halfHeight;
    camera.bottom=-halfHeight;
    camera.updateProjectionMatrix();
    queue();
  }

  function queue() {
    if (!frame && visible && !document.hidden) frame=requestAnimationFrame(render);
  }

  function render(now) {
    frame=0;
    if (document.hidden || !visible) return;
    if (previous && now-previous<24) { queue();return; }
    const dt=previous ? Math.min(.045,(now-previous)/1000) : 0;
    previous=now;
    let x=0,z=0;
    if (walking) {
      walkTime+=dt;
      const angle=walkTime/walkLength*Math.PI*2;
      x=(Math.sin(angle)*.33-motion.position.x)*4;
      z=((Math.cos(angle)-1)*.14-motion.position.y)*4;
      if (walkTime>=walkLength) { stopWalking();x=0;z=0; }
    }
    motion.update(dt,{x,z,calm:reduced.matches});
    blossom.animateFace(now,reduced.matches);
    if (codaStage.visible) coda.animateFace(now,reduced.matches);
    center.set(0,.54,0);
    camera.position.set(4.2*Math.sin(azimuth)*Math.cos(elevation),
      4.2*Math.sin(elevation),4.2*Math.cos(azimuth)*Math.cos(elevation)).add(center);
    camera.lookAt(center);
    renderer.render(scene,camera);
    queue();
  }

  function stopWalking() {
    walking=false;
    walk.setAttribute('aria-pressed','false');
    motion.turnTo(0);
  }
  for (const button of actions) button.addEventListener('click',()=>{
    if (button===walk) {
      if (walking) stopWalking();
      else {
        walking=true;
        walkTime=0;
        walk.setAttribute('aria-pressed','true');
      }
    } else {
      stopWalking();
      motion.action(button.dataset.act);
    }
    queue();
  });

  function clearViewSelection() {
    for (const button of views) button.setAttribute('aria-pressed','false');
  }
  for (const button of views) button.addEventListener('click',()=>{
    stopWalking();
    azimuth=button.dataset.view==='back' ? Math.PI+.10 : .30;
    elevation=.22;
    clearViewSelection();
    button.setAttribute('aria-pressed','true');
    queue();
  });
  viewport.addEventListener('pointerdown',event=>{
    if (!event.isPrimary || event.button!==0) return;
    drag={id:event.pointerId,x:event.clientX,y:event.clientY};
    viewport.setPointerCapture(drag.id);
  });
  viewport.addEventListener('pointermove',event=>{
    if (event.pointerId!==drag?.id) return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if (dx===0 && dy===0) return;
    azimuth-=dx*.012;
    elevation=THREE.MathUtils.clamp(elevation+dy*.009,-.06,.80);
    drag.x=event.clientX;
    drag.y=event.clientY;
    clearViewSelection();
    queue();
  });
  viewport.addEventListener('lostpointercapture',()=>{drag=null;});
  viewport.addEventListener('keydown',event=>{
    if (event.key!=='ArrowLeft' && event.key!=='ArrowRight') return;
    event.preventDefault();
    azimuth+=event.key==='ArrowLeft' ? .22 : -.22;
    clearViewSelection();
    queue();
  });
  companion.addEventListener('change',layout);
  new ResizeObserver(layout).observe(viewport);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    previous=0;
    queue();
  }).observe(viewport);
  document.addEventListener('visibilitychange',()=>{
    previous=0;
    queue();
  });
  layout();
}

mount();
