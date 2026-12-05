import {createWorld} from './worlds.js';
import {createRoomVisitor} from './room-visitor.js';
import {createSleighFlyby} from './sleigh.js';
import {deformQuilt} from './bed-cover.js';
import {roomInteractions} from './room-interactions.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

const vector = (x, y, z) => new THREE.Vector3(x,y,z);
const overviewLabel='Mark Erick’s interactive 3D studio. Click or tap room objects to interact. Drag to orbit, Shift-drag to pan, or pinch to zoom. Arrow keys orbit, Shift and arrows pan, plus or minus zoom, and Home resets.';
const visitLabel=name=>`Play as ${name}. Drag to look around. Use WASD or arrows to move, Shift to run, Space to jump, E to interact, and Escape to exit play.`;
const lightingNames={master:'All room lights',bedside:'Bedside light',desk:'Desk light',lounge:'Lounge lamp',tree:'Tree lights'};
const graphics = {
  auto: {detail:1,dpr:1.45,pixels:1700000,mobile:1250000,software:560000,mirror:704,shadow:1536,anisotropy:8},
  low: {detail:0,dpr:.88,pixels:790000,mobile:620000,software:310000,mirror:360,shadow:768,anisotropy:2},
  medium: {detail:1,dpr:1.15,pixels:1800000,mobile:1300000,software:640000,mirror:704,shadow:1536,anisotropy:8},
  high: {detail:2,dpr:2,pixels:4200000,mobile:2450000,software:1100000,mirror:1080,shadow:2048,anisotropy:16},
};
const placeViews = {
  lake:{fov:45,target:vector(-22,.9,-43),direction:vector(20,5.5,23),distance:27},
  coast:{fov:59,target:vector(2.90,3.06,-6.92),direction:vector(.60,.14,.72),distance:1.4},
  ocean:{fov:58,target:vector(2.0,-17.0,-31),direction:vector(.40,.056,.91),distance:22},
};
const shots = {
  room: {
    fov:47,
    target: vector(3.68, 1.03, -2.36), direction: vector(7.9, 2.15, 8.7),
    bounds: [[-.16,-.25,-4.92],[7.65,-.25,.08],[7.65,-.25,-4.92],[-.16,-.25,.08],
      [-.16,2.88,-4.92],[7.65,2.88,-4.92],[-.16,2.88,.08]],
  },
  sky: {
    fov:70, target:vector(2.91,1.86,-4.85), direction:vector(-.04,-.44,.8), distance:.79,
  },
  landscape: placeViews.lake,
  window: {
    fov:32,
    target:vector(2.895,1.23,-4.54),direction:vector(.60,.51,3.95),
    bounds:[[1.39,.018,-4.13],[4.40,.018,-4.13],[1.39,2.46,-4.89],[4.40,2.46,-4.89]],
  },
  bed: {
    fov:24,
    target: vector(1.30,.58,-.92), direction: vector(2.65,1.66,3.45),
    bounds: [[.03,.13,-.015],[.03,1.38,-.35],[.09,1.10,-1.70],
      [2.64,.045,-.43],[2.64,.045,-1.70],[2.64,.68,-1.70],[.59,.50,-.008]],
  },
  lounge: {
    fov:29,
    target:vector(5.73,.53,-1.31),direction:vector(.92,1.52,3.74),
    bounds:[[4.06,.022,-.195],[7.05,.022,-.195],[4.06,.022,-2.125],[7.05,.022,-2.125],
      [4.33,.90,-1.83],[6.95,.91,-1.90],[7.25,1.47,-2.31],[7.48,.023,-2.49]],
  },
  desk: {
    fov:26,
    target: vector(.56,1.01,-3.60), direction: vector(3.7,1.57,1.90),
    bounds: [[.04,.72,-2.60],[.90,.77,-2.60],[.90,.77,-4.64],[.04,.74,-4.64],
      [.05,2.01,-4.47],[.05,2.01,-2.70],[1.40,.018,-3.26],[1.40,.018,-3.90],[.78,.018,-3.31]],
  },
  desktop: {
    fov:27,
    target: vector(.43,1.055,-3.60), direction: vector(3.12,1.64,.88),
    bounds: [[.08,.77,-2.68],[.82,.77,-2.74],[.83,.77,-4.47],
      [.31,1.43,-4.05],[.30,1.43,-3.22],[.21,1.18,-2.80],[.18,.77,-4.47]],
  },
  mirror: {
    fov:29,
    target: vector(.18,1.31,-2.15), direction: vector(3.25,.72,2.56),
    bounds: [[.06,.49,-1.85],[.22,.49,-2.43],[.06,2.18,-2.43],[.06,2.18,-1.85]],
  },
  connections: {
    fov:32,
    target:vector(.17,.856,-4.332),direction:vector(2.6,1.10,1.30),
    bounds:[[.05,.774,-4.009],[.043,.994,-4.432],[.25,.925,-4.565],[.41,.77,-4.440]],
  },
  wiring: {
    fov:34,
    target:vector(.12,.524,-3.947),direction:vector(2.9,.052,-.15),
    bounds:[[.035,.285,-4.121],[.045,.718,-3.601],[.08,.695,-4.274],[.205,.718,-4.120]],
  },
  portal: {
    fov:34,
    target: vector(5.97,1.22,-4.38), direction: vector(1.5,.91,5.7),
    bounds: [[4.42,.01,-3.69],[7.54,.01,-4.80],[4.42,1.86,-4.51],[7.54,2.55,-4.80]],
  },
  christmas: {
    fov:30,
    target:vector(4.93,1.08,-4.09),direction:vector(.43,.40,3.32),
    bounds:[[4.38,.02,-3.46],[5.45,.02,-3.46],[4.38,.52,-4.67],[5.46,.58,-4.56],
      [4.77,2.24,-4.16],[5.09,2.24,-4.16]],
  },
};

function shotPose(shot, aspect) {
  const axis = shot.direction.clone().normalize();
  const right = vector(0,1,0).cross(axis).normalize();
  const up = axis.clone().cross(right);
  const slope = Math.tan(THREE.MathUtils.degToRad(shot.fov / 2));
  const margin = shot === shots.room && aspect >= 1 ? 1.29 : 1.10;
  let distance = shot.distance || 0;
  for (const point of shot.bounds || []) {
    const relative = vector(...point).sub(shot.target);
    const halfHeight = Math.max(Math.abs(relative.dot(up)), Math.abs(relative.dot(right))/aspect);
    distance = Math.max(distance, relative.dot(axis) + halfHeight*margin/slope);
  }
  return {target:shot.target, orbit:new THREE.Spherical().setFromVector3(axis.multiplyScalar(distance)), fov:shot.fov};
}

function installMirror(scene, room) {
  const surface = room.getObjectByName('Mirror_Glass');
  if (!surface) return;
  room.updateMatrixWorld(true);
  const pane = surface.geometry.clone().applyMatrix4(surface.matrixWorld);
  pane.computeBoundingBox();
  const center = pane.boundingBox.getCenter(new THREE.Vector3());
  const normal = new THREE.Vector3().fromBufferAttribute(pane.attributes.normal,0).normalize();
  const across = vector(0,1,0).cross(normal).normalize();
  const up = normal.clone().cross(across);
  const frame = new THREE.Matrix4().makeBasis(across,up,normal).setPosition(center);
  pane.applyMatrix4(frame.clone().invert());
  pane.computeBoundingBox();
  const mirror = new Reflector(pane,
    {color:0xbabdba,clipBias:.0005,textureWidth:704,textureHeight:512,multisample:0});
  frame.decompose(mirror.position,mirror.quaternion,mirror.scale);
  surface.visible=false;
  scene.add(mirror);
  return mirror;
}

function refreshMirror(mirror,camera,followCamera) {
  if (!mirror) return {invalidate(){},interval(){}};
  const draw=mirror.onBeforeRender;
  const lastView=new THREE.Matrix4();
  const lastProjection=new THREE.Matrix4();
  let dirty=true;
  let previous=-Infinity;
  let minimum=90;
  mirror.onBeforeRender=(renderer,scene,eye)=>{
    if (eye!==camera && eye!==followCamera) return;
    const now=performance.now();
    const moved=!lastView.equals(eye.matrixWorld) || !lastProjection.equals(eye.projectionMatrix);
    if ((!dirty && !moved) || now-previous<minimum) return;
    lastView.copy(eye.matrixWorld);
    lastProjection.copy(eye.projectionMatrix);
    dirty=false;
    previous=now;
    draw(renderer,scene,eye);
  };
  return {
    invalidate() { dirty=true; },
    interval(ms) { minimum=ms;dirty=true;previous=-Infinity; },
  };
}

function studioLights(scene) {
  const ambient=new THREE.HemisphereLight(0xffffff,0x998776);
  const fill=new THREE.DirectionalLight(0xffeee0);
  fill.position.set(4,5,4);
  const key = new THREE.DirectionalLight();
  key.target.position.set(3.35,.25,-1.1);
  key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-6,right:6,bottom:-5,top:5,near:.4,far:22});
  key.shadow.mapSize.set(2048,2048);
  key.shadow.bias=-.00016;
  key.shadow.normalBias=.008;
  if (!THREE.UniformsLib.LTC_FLOAT_1) RectAreaLightUniformsLib.init();
  const windowLight=new THREE.RectAreaLight(0xffffff,1,2.80,1.76);
  windowLight.position.set(2.895,1.50,-4.77);
  windowLight.lookAt(2.895,1.50,-1);
  scene.add(ambient,fill,key,key.target,windowLight);
  // In a cutaway the ceiling is removed for the viewer. It still blocks
  // exterior sun, allowing the window and its mullions to shape the sun patch.
  const shadowSurface=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,colorWrite:false,depthWrite:false});
  const cover=new THREE.Mesh(new THREE.PlaneGeometry(7.64,4.83),shadowSurface);
  cover.position.set(3.80,2.851,-2.40);
  cover.rotation.x=-Math.PI/2;
  cover.castShadow=true;
  const sideWall=new THREE.Mesh(new THREE.PlaneGeometry(4.84,2.85),shadowSurface);
  sideWall.position.set(7.61,1.425,-2.4);sideWall.rotation.y=-Math.PI/2;
  sideWall.castShadow=true;
  scene.add(cover,sideWall);
  function lamp(color,power,x,y,z,reach) {
    const light = new THREE.PointLight(color,power,reach,2);
    light.position.set(x,y,z);
    scene.add(light);
    return light;
  }
  const bedBounce=lamp(0xffaa57,1.05,.30,1.15,-.387,1.7);
  const bedside = new THREE.SpotLight(0xffab65,2.15,1.85,.77,.78);
  bedside.position.set(.267,1.15,-.387);
  bedside.target.position.set(.46,.59,-.78);
  scene.add(bedside,bedside.target);
  const shelf=new THREE.RectAreaLight(0xffcc93,71,1.61,.016);
  shelf.position.set(.148,1.605,-3.61);
  shelf.rotation.set(-Math.PI/2,0,Math.PI/2);
  scene.add(shelf);
  const reading = new THREE.SpotLight(0xffc47b,1.15,1.85,.76,.82);
  reading.position.set(6.98,1.23,-2.04);
  reading.target.position.set(6.55,.44,-1.56);
  scene.add(reading,reading.target);
  lamp(0x8420ff,3.7,6.53,.50,-4.06,2.2);
  const tree=[lamp(0xffcc86,.27,5.08,.78,-3.48,1.35),lamp(0xffd9a4,.13,4.69,1.52,-3.74,.94),
    lamp(0xffe0ab,.20,4.93,2.085,-4.36,1.04)];
  const blue=new THREE.Color(0x829dda);
  const daylightColor=new THREE.Color(0xdcecff);
  const gray=new THREE.Color(0xa2b5ca);
  const sunWhite=new THREE.Color(0xffebcb);
  const sunrise=new THREE.Color(0xffb279);
  const thunder=new THREE.Color(0xbacafa);
  const direction=new THREE.Vector3();
  const channels={bedside:[bedBounce,bedside],desk:[shelf],lounge:[reading],tree};
  const powers=new Map(Object.values(channels).flat().map(light=>[light,light.intensity]));
  return {
    setInterior(channel,on) { for (const light of channels[channel]) light.intensity=on ? powers.get(light) : 0; },
    set({sun,moon,daylight,overcast,flash}) {
      const day=daylight.value;
      const cloud=overcast.value;
      const lightning=flash.value;
      const altitude=sun.value.y;
      const moonVisible=THREE.MathUtils.smoothstep(moon.value.y,-.04,.30);
      ambient.color.copy(blue).lerp(daylightColor,day).lerp(gray,cloud*.57);
      ambient.intensity=.29+day*(.65-.31*cloud)+lightning*.27;
      fill.intensity=.22+day*.38;
      windowLight.color.copy(ambient.color).lerp(thunder,lightning);
      windowLight.intensity=.26+day*(2.7-1.82*cloud)+moonVisible*.20+lightning*2.8;
      const direct=THREE.MathUtils.smoothstep(altitude,-.015,.36)*(1-cloud*.97);
      const moonIntensity=moonVisible*(1-day)*(1-cloud)*.13;
      // The room's contact shadows and lamps carry the night scene. Reserve
      // the dynamic shadow pass and its per-pixel filtering for direct sun.
      key.castShadow=direct>.028;
      direction.copy(direct>.015 ? sun.value : moon.value);
      key.position.copy(key.target.position).addScaledVector(direction,11.5);
      key.color.copy(sunrise).lerp(sunWhite,THREE.MathUtils.smoothstep(altitude,.03,.55));
      if (direct<=.015) key.color.copy(blue);
      key.intensity=direct*2.34+moonIntensity;
      scene.environmentIntensity=.16+day*.19;
      return key.castShadow;
    },
    setShadowSize(size) {
      if (key.shadow.mapSize.x===size) return;
      key.shadow.mapSize.set(size,size);
      key.shadow.map?.dispose();
      key.shadow.map=null;
    },
    dispose(){cover.geometry.dispose();sideWall.geometry.dispose();shadowSurface.dispose();key.shadow.dispose();},
  };
}

function lightGarland(positions) {
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  const material=new THREE.ShaderMaterial({
    uniforms:{heightPx:{value:1},time:{value:0},motion:{value:0}},
    vertexShader:`
      uniform float heightPx, time, motion;
      varying float glint;
      void main() {
        vec4 eye=modelViewMatrix*vec4(position,1.);
        // Start at the surface of the glass. Nearby boughs still occlude each halo.
        eye.xyz-=normalize(eye.xyz)*.0075;
        gl_Position=projectionMatrix*eye;
        float seed=fract(sin(dot(position,vec3(15.31,31.74,45.29)))*4375.65);
        glint=motion*pow(.5+.5*sin(time*(.84+.63*seed)+seed*63.),5.)*smoothstep(.58,.90,seed);
        gl_PointSize=clamp((.092+.023*glint)*.5*heightPx*projectionMatrix[1][1]/max(-eye.z,.05),1.,88.);
      }`,
    fragmentShader:`
      varying float glint;
      void main() {
        vec2 p=gl_PointCoord*2.-1.;
        float r=length(p);
        float core=exp(-56.*r*r);
        float aura=.37*exp(-6.8*r*r)+.76*core;
        float crossRay=exp(-42.*min(abs(p.x),abs(p.y)))*exp(-3.1*r);
        float alpha=(aura+.46*glint*crossRay)*(1.-smoothstep(.66,1.,r));
        gl_FragColor=vec4(mix(vec3(1.,.50,.13),vec3(1.,.92,.67),core),alpha);
        #include <colorspace_fragment>
      }`,
    depthWrite:false,transparent:true,toneMapped:false,blending:THREE.AdditiveBlending,
  });
  const lights=new THREE.Points(geometry,material);
  const viewport=new THREE.Vector4();
  lights.onBeforeRender=renderer=>{ material.uniforms.heightPx.value=renderer.getCurrentViewport(viewport).w; };
  return lights;
}

export async function createViewer(container, url, signal, actions) {
  const response=await fetch(url,{signal});
  if (!response.ok) throw new Error('Room download failed');
  const loader=new GLTFLoader();
  // Embedded images use the site's img-src policy, including in browsers that
  // normally fetch object URLs through ImageBitmapLoader.
  loader.register(parser => ({
    name:'RoomEmbeddedImages',
    beforeRoot() { parser.textureLoader=new THREE.TextureLoader(parser.options.manager); },
  }));
  const gltf=await loader.parseAsync(await response.arrayBuffer(),'');
  signal.throwIfAborted();
  const portal=gltf.scene.getObjectByName('Portal_Field');
  if (!portal?.material.map || !portal.material.emissiveMap) throw new Error('Portal textures unavailable');
  const outside=gltf.scene.getObjectByName('Winter_Ridge_Outside');
  const glazing=gltf.scene.getObjectByName('Window_Glazing');
  if (!outside?.material.map || !glazing) throw new Error('Window unavailable');
  // Blender keeps a still plate for offline renders. The live scene sees
  // straight through the three clear panes into the surrounding world.
  outside.visible=false;
  glazing.material.transparent=true;
  glazing.material.depthWrite=false;
  const coarse=matchMedia('(pointer: coarse)').matches;
  // The room renders to a pixel budget. Avoid the additional multisample
  // buffer and use the high preset's extra resolution for detailed edges.
  const renderer = new THREE.WebGLRenderer({alpha:false,powerPreference:'high-performance'});
  let qualityMode='auto';
  let ratioLimit=1;
  let ratio=1;
  let overBudget=0;
  let adaptiveDetail=1;
  let lastDownshift=-Infinity;
  let roomWidth=0,roomHeight=0;
  renderer.setClearColor(0x121b21);
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.81;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  const gpu=renderer.getContext();
  const driver=gpu.getExtension('WEBGL_debug_renderer_info');
  const software=driver && /SwiftShader|llvmpipe|Basic Render Driver/i.test(gpu.getParameter(driver.UNMASKED_RENDERER_WEBGL));
  const canvas=renderer.domElement;
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label',overviewLabel);
  container.append(canvas);
  const scene=new THREE.Scene();
  const pmrem=new THREE.PMREMGenerator(renderer);
  const lightBox=new RoomEnvironment();
  const reflectionMap=pmrem.fromScene(lightBox,.04);
  lightBox.dispose();
  pmrem.dispose();
  scene.environment=reflectionMap.texture;
  scene.environmentIntensity=.21;
  const room=gltf.scene;
  scene.add(room);
  const lights=studioLights(scene);
  const world=createWorld(scene,actions.worldSettings);
  const sleigh=createSleighFlyby(scene,repaint,actions.sleighSound);
  let fairyLights;
  let quiltMesh;
  const detailTextures=new Set();
  const circuits=new Map(Object.keys(lightingNames).map(id=>[id,{on:true,materials:new Map(),rockers:[]}]));
  room.traverse(object => {
    if (!object.isMesh) return;
    if (object.material.name?.includes('Olive diamond quilting')) quiltMesh=object;
    const rocker=object.name.match(/^RoomRocker_(.+)$/);
    if (rocker) circuits.get(rocker[1])?.rockers.push([object,object.quaternion.clone()]);
    if (object.material.name?.startsWith('Warm opal glass')) {
      const channel=object.name.startsWith('Desk') ? 'desk' : /west[ _]wall/i.test(object.name) ? 'bedside' : 'lounge';
      object.material=object.material.clone();
      circuits.get(channel).materials.set(object.material,object.material.emissiveIntensity);
    }
    for (const material of [].concat(object.material)) {
      if (/^(Golden fairy lights|Star \| lit)/.test(material.name)) {
        circuits.get('tree').materials.set(material,material.emissiveIntensity);
      }
      for (const texture of [material.map,material.normalMap,material.roughnessMap]) {
        if (texture?.generateMipmaps) detailTextures.add(texture);
      }
    }
    if (object.userData.fairyLights) {
      fairyLights=lightGarland(object.userData.fairyLights);
      scene.add(fairyLights);
    }
    object.castShadow=object!==glazing && object!==outside && !object.userData.flatFloorTextile;
    object.receiveShadow=object!==outside && object!==glazing;
    if (object.userData.fairyLights) object.material.alphaToCoverage=true;
  });
  const mirror=installMirror(scene,room);
  const interactions=roomInteractions(room,mirror,lightingNames);
  const pickables=mirror ? [room,mirror] : [room];
  const quilt=deformQuilt(quiltMesh,()=>{renderer.shadowMap.needsUpdate=true;});
  const arrival=room.getObjectByName('RoomArrival_A')?.getWorldPosition(new THREE.Vector3());
  const visitor=createRoomVisitor(scene,arrival ? [arrival.x,arrival.z] : [3.33,-2.41],{
    prompt:actions.visitPrompt,navigate:actions.navigate,switchLights:toggleLights,tuck:quilt.set,prepareQuilt:quilt.prepare,
    feedback(spot) {
      if (spot.id==='tree') sleigh.wish(performance.now());
      actions.visitFeedback(spot);
    },
  },room,actions.avatarId);
  const camera=new THREE.PerspectiveCamera(16,1,.05,14000);
  const followCamera=camera.clone();
  const reflectionUpdates=refreshMirror(mirror,camera,followCamera);
  const invalidateReflections=reflectionUpdates.invalidate;
  const portalTextures=new Set([portal.material.map,portal.material.emissiveMap]);
  const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
  const controls=new OrbitControls(camera,canvas);
  controls.enablePan=true;
  controls.zoomToCursor=true;
  controls.rotateSpeed=.70;
  controls.cursor.copy(shots.room.target);
  controls.maxTargetRadius=18;
  controls.minDistance=.20;
  controls.maxDistance=80;
  controls.minPolarAngle=.025;
  controls.maxPolarAngle=Math.PI*.70;
  let shot='room';
  let active=false;
  let frame=0;
  let firstFrame=true;
  let drewFrame=false;
  const renderFences=[];
  let animation=0;
  let flight=null;
  let lastPortal=-1;
  let lastReflection=0;
  let lastShadow=0;
  let shadowVisible=false;
  let lastResolutionCheck=0;
  let framesSinceResolution=0;
  let time=0;
  let previousTime=0;
  let visiting=false;
  let faceTimer=0;
  let lastVisitor=0;
  let lastVisitorReflection=0;
  const walkInput={x:0,z:0,run:false};
  const walkDirection=vector(0,0,0);
  const followTarget=vector(0,0,0);
  const followShift=vector(0,0,0);
  const orbitOffset=vector(0,0,0);
  const followOrbit=new THREE.Spherical();
  const shotFor=name=>name==='landscape' ? placeViews[world.settings.place] : shots[name];
  function setPose(pose) {
    controls.cursor.copy(pose.target);
    controls.target.copy(pose.target);
    camera.position.setFromSpherical(pose.orbit).add(controls.target);
    camera.fov=pose.fov;
    camera.updateProjectionMatrix();
    controls.update();
  }
  function fly(now) {
    if (!flight) return;
    const {from,to,start,delta}=flight;
    const t=THREE.MathUtils.clamp((now-start)/540,0,1);
    const ease=t*t*(3-2*t);
    const lerp=THREE.MathUtils.lerp;
    setPose({
      fov:lerp(from.fov,to.fov,ease),
      target:from.target.clone().lerp(to.target,ease),
      orbit:new THREE.Spherical(lerp(from.orbit.radius,to.orbit.radius,ease),
        lerp(from.orbit.phi,to.orbit.phi,ease),from.orbit.theta+delta*ease),
    });
    if (t===1) flight=null;
  }
  function repaint() {
    if (!active || frame || document.hidden) return;
    frame=requestAnimationFrame(now => {
      frame=0;
      const animateWorld=!motionPreference.matches;
      if (animateWorld) stepWorld(now,true);
      const continueVisit=updateVisitor(now);
      const continueSleigh=sleigh.update(now,motionPreference.matches);
      if (continueSleigh && now-lastReflection>170) { invalidateReflections();lastReflection=now; }
      // Allow one frame of overlap while keeping the GPU queue bounded.
      while (renderFences.length && gpu.clientWaitSync(renderFences[0],0,0)!==gpu.TIMEOUT_EXPIRED) {
        gpu.deleteSync(renderFences.shift());
      }
      if (firstFrame && drewFrame) {
        if (renderFences.length) { repaint(); return; }
        firstFrame=false;
        actions.firstFrame?.();
      }
      if (renderFences.length>=2) {
        overBudget=Math.min(30,overBudget+1);
        repaint();
        return;
      }
      if (qualityMode==='auto' && overBudget>=7 && now-lastDownshift>1150) {
        if (adaptiveDetail!==0) {
          adaptiveDetail=0;
          world.setDetail(0);
          reflectionUpdates.interval(180);
          mirror?.getRenderTarget().setSize(384,280);
        }
        const nextRatio=Math.max(Math.min(.46,ratioLimit),ratio*.86);
        if (nextRatio<ratio) {
          ratio=nextRatio;
          renderer.setPixelRatio(ratio);
        }
        lastDownshift=now;
        overBudget=0;
      } else if (overBudget>0) overBudget=Math.max(0,overBudget-.30);
      if (qualityMode==='auto' && ratio<ratioLimit && !flight && !adjusting && now-lastResolutionCheck>12500) {
        if (overBudget===0 && framesSinceResolution>90) {
          ratio=Math.min(ratioLimit,ratio*1.06);
          renderer.setPixelRatio(ratio);
        }
        lastResolutionCheck=now;
        framesSinceResolution=0;
      }
      fly(now);
      renderer.render(scene,visiting ? visitorView() : camera);
      drewFrame=true;
      framesSinceResolution++;
      const renderFence=gpu.fenceSync(gpu.SYNC_GPU_COMMANDS_COMPLETE,0);
      if (renderFence) {
        renderFences.push(renderFence);
        gpu.flush();
      }
      if (firstFrame || animateWorld || flight || continueVisit || continueSleigh) repaint();
    });
  }
  function visitorView() {
    // Keep the requested horizontal orbit and lift the rendered view over the
    // two solid walls. OrbitControls keeps its own unmodified drag angle.
    const target=controls.target;
    orbitOffset.subVectors(camera.position,target);
    const horizontal=Math.hypot(orbitOffset.x,orbitOffset.z);
    const left=orbitOffset.x<0 ? (target.x-.085)*horizontal/-orbitOffset.x : Infinity;
    const rear=orbitOffset.z<0 ? (target.z+4.72)*horizontal/-orbitOffset.z : Infinity;
    const wall=Math.min(left,rear);
    if (wall>horizontal+.14) return camera;
    followOrbit.setFromVector3(orbitOffset);
    const inside=Math.asin(THREE.MathUtils.clamp((wall-.12)/followOrbit.radius,0,1));
    const above=Math.atan2(wall,Math.max(.35,3.12-target.y));
    const limit=Math.max(.065,inside,above);
    if (followOrbit.phi<=limit) return camera;
    followOrbit.phi=limit;
    followCamera.copy(camera,false);
    followCamera.position.setFromSpherical(followOrbit).add(target);
    followCamera.lookAt(target);
    return followCamera;
  }
  function updateVisitor(now) {
    const calm=motionPreference.matches;
    const dt=lastVisitor ? Math.min(.18,(now-lastVisitor)/1000) : 1/60;
    lastVisitor=now;
    walkDirection.subVectors(controls.target,camera.position).setY(0).normalize();
    const {x,z,run}=walkInput;
    const wasMoving=visitor.moving;
    visitor.update(now,dt,{
      x:walkDirection.x*z-walkDirection.z*x,z:walkDirection.z*z+walkDirection.x*x,run,
    },calm,ratio);
    let tracking=false;
    if (visiting) {
      followTarget.set(visitor.position.x,.405+visitor.y*.72,visitor.position.y);
      followShift.subVectors(followTarget,controls.target);
      if (followShift.lengthSq()>.000001) {
        followShift.multiplyScalar(calm ? 1 : 1-Math.exp(-12*dt));
        controls.target.add(followShift);
        controls.cursor.copy(controls.target);
        camera.position.add(followShift);
        controls.update();
        tracking=!calm;
      }
    }
    if ((wasMoving || visitor.moving || visitor.faceWait<=0) && now-lastVisitorReflection>75) {
      invalidateReflections();
      lastVisitorReflection=now;
    }
    clearTimeout(faceTimer);
    if (!document.hidden && visitor.faceWait>0 && Number.isFinite(visitor.faceWait)) {
      faceTimer=setTimeout(repaint,visitor.faceWait);
    }
    return visitor.moving || tracking || x!==0 || z!==0 || visitor.faceWait<=0;
  }
  function refreshWorld(dt,motion,immediate=false) {
    world.update(dt,motion,immediate);
    const shadows=lights.set(world.uniforms);
    world.report(actions.worldChanged);
    actions.weatherSound?.({condition:world.condition,place:world.settings.place,strike:world.strikeSerial});
    const now=performance.now();
    sleigh.setWeather(world.settings.season==='winter' && world.condition==='snow' && world.uniforms.sun.value.y<-.12,now);
    if (shadows && (immediate || !shadowVisible || now-lastShadow>3700)) {
      renderer.shadowMap.needsUpdate=true;
      lastShadow=now;
    }
    shadowVisible=shadows;
    if (immediate || now-lastReflection>550) {
      invalidateReflections();
      lastReflection=now;
    }
  }
  function toggleLights(channel='master') {
    const circuit=circuits.get(channel);
    if (!circuit) return;
    circuit.on=!circuit.on;
    for (const [mesh,rest] of circuit.rockers) {
      mesh.quaternion.copy(rest);
      if (!circuit.on) {
        if (mesh.userData.rotarySwitch) mesh.rotateZ(Math.PI*.5);
        else mesh.rotateX(.21);
      }
    }
    const live=circuits.get('master').on;
    for (const [id,state] of circuits) {
      if (id==='master') continue;
      const on=live && state.on;
      lights.setInterior(id,on);
      for (const [material,power] of state.materials) material.emissiveIntensity=on ? power : 0;
      if (id==='tree' && fairyLights) fairyLights.visible=on;
    }
    actions.lightsChanged(circuit.on,lightingNames[channel],channel!=='master' && !live);
    invalidateReflections();
    repaint();
  }
  function setWorld(change) {
    const wasRunning=world.settings.running;
    const previousPlace=world.settings.place;
    world.configure(change,!motionPreference.matches);
    refreshWorld(0,!motionPreference.matches,true);
    if (motionPreference.matches && wasRunning!==world.settings.running) animateLights();
    if (shot==='landscape' && world.settings.place!==previousPlace) setView('landscape');
    repaint();
  }
  function stepWorld(now,motion) {
    const dt=previousTime ? Math.min(5,(now-previousTime)/1000) : 0;
    previousTime=now;
    if (motion) {
      time+=dt;
      const cell=Math.floor(time/.16)%portal.userData.frames;
      if (cell!==lastPortal) {
        for (const texture of portalTextures) texture.offset.y=cell/portal.userData.frames;
        lastPortal=cell;
      }
      if (fairyLights) fairyLights.material.uniforms.time.value=time;
    }
    refreshWorld(dt,motion);
  }
  function animateLights() {
    clearTimeout(animation);
    previousTime=0;
    if (fairyLights) fairyLights.material.uniforms.motion.value=motionPreference.matches ? 0 : 1;
    if (motionPreference.matches && flight) { setPose(flight.to); flight=null; }
    refreshWorld(0,!motionPreference.matches,true);
    repaint();
    if (!active || document.hidden || !motionPreference.matches || !world.settings.running) return;
    function tick() {
      stepWorld(performance.now(),false);
      repaint();
      animation=setTimeout(tick,400);
    }
    tick();
  }
  document.addEventListener('visibilitychange',animateLights);
  motionPreference.addEventListener('change',animateLights);
  function resize() {
    const {width,height}=container.getBoundingClientRect();
    if (!active || !width || !height) return;
    if (width!==roomWidth || height!==roomHeight) {
      roomWidth=width;roomHeight=height;
      const preset=graphics[qualityMode];
      const maxPixels=software ? preset.software : coarse ? preset.mobile : preset.pixels;
      const nativeRatio=window.devicePixelRatio || 1;
      const requested=qualityMode==='high' && !software ? Math.max(nativeRatio,1.3) : nativeRatio;
      ratioLimit=Math.min(requested,preset.dpr,Math.sqrt(maxPixels/(width*height)));
      ratio=ratioLimit;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width,height,false);
    }
    camera.aspect=width/height;
    camera.updateProjectionMatrix();
    if (shot) { flight=null; setPose(shotPose(shotFor(shot),camera.aspect)); }
    repaint();
  }
  function setQuality(name) {
    if (!Object.hasOwn(graphics,name)) return;
    qualityMode=name;
    const preset=graphics[name];
    adaptiveDetail=preset.detail;
    world.setDetail(preset.detail);
    const anisotropy=Math.min(preset.anisotropy,renderer.capabilities.getMaxAnisotropy());
    for (const texture of detailTextures) {
      if (texture.anisotropy===anisotropy) continue;
      texture.anisotropy=anisotropy;
      texture.needsUpdate=true;
    }
    const mirrorPixels=software ? Math.min(640,preset.mirror) : preset.mirror;
    reflectionUpdates.interval(name==='high' ? 70 : name==='low' ? 170 : 110);
    mirror?.getRenderTarget().setSize(mirrorPixels,Math.round(mirrorPixels*.73));
    lights.setShadowSize(software ? Math.min(1536,preset.shadow) : preset.shadow);
    invalidateReflections();
    renderer.shadowMap.needsUpdate=true;
    roomWidth=0;
    overBudget=0;
    lastDownshift=-Infinity;
    framesSinceResolution=0;
    lastResolutionCheck=performance.now();
    resize();
  }
  function setView(name) {
    if (!Object.hasOwn(shots,name)) return;
    setHover(null);
    if (visiting) {
      visiting=false;
      setWalk(0,0,false);
      setCameraLimits(false);
      canvas.setAttribute('aria-label',overviewLabel);
      actions.visitChanged(false);
    }
    const to=shotPose(shotFor(name),camera.aspect);
    const from={target:controls.target.clone(),fov:camera.fov,
      orbit:new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target))};
    const angle=to.orbit.theta-from.orbit.theta;
    flight={from,to,start:performance.now(),delta:Math.atan2(Math.sin(angle),Math.cos(angle))};
    if (motionPreference.matches) { flight=null; setPose(to); }
    shot=name;
    actions.setCamera(name);
    repaint();
  }
  function freeOrbit() {
    flight=null;
    if (shot) { shot=null; actions.setCamera('custom'); }
  }
  function zoom(factor) {
    if (!visiting) freeOrbit();
    const offset=camera.position.clone().sub(controls.target);
    const distance=THREE.MathUtils.clamp(offset.length()*factor,controls.minDistance,controls.maxDistance);
    camera.position.copy(controls.target).add(offset.setLength(distance));
    controls.update();
  }
  let mode='orbit';
  function setMode(name) {
    mode=name;
    controls.mouseButtons.LEFT=name==='pan' ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
    controls.touches.ONE=name==='pan' ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
    canvas.classList.toggle('pan',name==='pan');
    setHover(null);
  }
  function setCameraLimits(follow) {
    controls.enablePan=!follow;
    controls.zoomToCursor=!follow;
    controls.minDistance=follow ? 2.65 : .20;
    controls.maxDistance=follow ? 6.8 : 80;
    controls.minPolarAngle=follow ? .45 : .025;
    controls.maxPolarAngle=follow ? 1.30 : Math.PI*.70;
  }
  function setVisiting(enabled) {
    if (enabled===visiting) return;
    if (!enabled) { setView('room');return; }
    visitor.cancelWalk();
    visiting=true;
    flight=null;
    shot=null;
    press=null;
    setMode('orbit');
    setCameraLimits(true);
    canvas.setAttribute('aria-label',visitLabel(visitor.avatarName));
    followTarget.set(visitor.position.x,.405+visitor.y*.72,visitor.position.y);
    const direction=vector(2.35,1.97,2.62);
    if (camera.aspect<1) direction.multiplyScalar(1.18);
    setPose({target:followTarget,orbit:new THREE.Spherical().setFromVector3(direction),fov:48});
    actions.visitChanged(true);
    repaint();
  }
  function setAvatar(id) {
    if (!visitor.setAvatar(id)) return;
    if (visiting) canvas.setAttribute('aria-label',visitLabel(visitor.avatarName));
    setHover(null);
    invalidateReflections();
    repaint();
  }
  function setWalk(x,z,run) {
    if ((x || z) && !walkInput.x && !walkInput.z && !visitor.moving) lastVisitor=performance.now();
    Object.assign(walkInput,{x,z,run});
    repaint();
  }
  function visitAction(name) {
    if (!visiting) return;
    if (!visitor.moving && !walkInput.x && !walkInput.z) lastVisitor=performance.now();
    if (name==='hop') {
      if (visitor.hop()) actions.visitSound?.('hop');
    } else if (name==='sleep') visitor.sleep(performance.now());
    else visitor.interact(performance.now());
    repaint();
  }
  const ray=new THREE.Raycaster();
  const hoverTint=new THREE.Color(0xc6f4ba);
  let highlighted=null;
  let highlightSurfaces=[];
  let mirrorTint;
  function setHover(hit,event) {
    const target=hit ?? null;
    if (target!==highlighted) {
      for (const {mesh,original} of highlightSurfaces) {
        mesh.material=original;
      }
      if (mirrorTint) {
        mirror.material.uniforms.color.value.copy(mirrorTint);
        mirrorTint=null;
      }
      for (const variant of highlightVariants.values()) variant.dispose();
      highlightVariants.clear();
      highlightSurfaces=[];
      highlighted=target;
      for (const mesh of target?.meshes ?? []) {
        if (mesh===mirror) {
          // The reflector must keep the render-target texture it updates.
          const color=mirror.material.uniforms.color.value;
          mirrorTint=color.clone();
          color.lerp(hoverTint,.13);
          continue;
        }
        const original=mesh.material;
        const colors=[].concat(original).map(material=>{
          if (highlightVariants.has(material)) return highlightVariants.get(material);
          const variant=material.clone();
          variant.onBeforeCompile=material.onBeforeCompile;
          variant.customProgramCacheKey=material.customProgramCacheKey;
          variant.color?.lerp(hoverTint,.26);
          if (variant.emissive) {
            variant.emissive.lerp(hoverTint,.28);
            variant.emissiveIntensity=Math.max(.24,variant.emissiveIntensity);
          }
          highlightVariants.set(material,variant);
          return variant;
        });
        highlightSurfaces.push({mesh,original});
        mesh.material=Array.isArray(original) ? colors : colors[0];
      }
      canvas.toggleAttribute('data-link',Boolean(hit && !hit.inspect));
      canvas.toggleAttribute('data-inspect',Boolean(hit?.inspect));
      repaint();
    }
    const bedLabel=visitor.isSleeping ? `Wake ${visitor.avatarName}` : `Put ${visitor.avatarName} to bed`;
    const label=hit?.id==='bed' ? bedLabel : hit?.label;
    actions.hoverChanged?.(label,event);
  }
  const highlightVariants=new Map();
  function linkAt(event) {
    const b=canvas.getBoundingClientRect();
    const view=visiting ? visitorView() : camera;
    view.updateMatrixWorld();
    ray.setFromCamera(new THREE.Vector2((event.clientX-b.left)*2/b.width-1,1-(event.clientY-b.top)*2/b.height),view);
    const hit=ray.intersectObjects(pickables,true).find(({object})=>object.visible);
    const target=hit && interactions.get(hit.object);
    if (!target || visiting && !target.channel && !target.inspect && !visitor.canClick(target.id)) return null;
    return target;
  }
  let press=null;
  let lastHover=-Infinity;
  canvas.addEventListener('pointerdown', e => {
    if (!e.isPrimary) { press=null; return; }
    if (mode==='orbit' && e.button===0 && !e.shiftKey && !e.ctrlKey && !e.metaKey) press={x:e.clientX,y:e.clientY,id:e.pointerId};
  });
  canvas.addEventListener('pointermove', e => {
    if (press && Math.hypot(e.clientX-press.x,e.clientY-press.y)>6) press=null;
    if (e.buttons || e.pointerType!=='mouse' || mode==='pan') { setHover(null);return; }
    if (e.timeStamp-lastHover<24) return;
    lastHover=e.timeStamp;
    setHover(linkAt(e),e);
  });
  canvas.addEventListener('pointerleave',()=>setHover(null));
  canvas.addEventListener('pointercancel', () => { press=null;setHover(null); });
  canvas.addEventListener('pointerup', e => {
    const click=press && e.pointerId===press.id && Math.hypot(e.clientX-press.x,e.clientY-press.y)<=6;
    press=null;
    if (click) {
      const link=linkAt(e);
      if (!link || link.inspect) return;
      setHover(null);
      if (visiting && link.channel) toggleLights(link.channel);
      else if (link.id==='desk') actions.navigate(link.id);
      else {
        const now=performance.now();
        if (!visitor.moving) lastVisitor=now;
        visitor.click(link.channel ? `lights-${link.channel}` : link.id,now,visiting);
        repaint();
      }
    }
  });
  canvas.addEventListener('keydown', e => {
    if (e.key==='Home') { e.preventDefault(); setView('room'); return; }
    if (visiting) {
      if (['+','=','-'].includes(e.key)) { e.preventDefault();zoom(e.key==='-' ? 1.14 : .88); }
      return;
    }
    const offset=camera.position.clone().sub(controls.target);
    const spherical=new THREE.Spherical().setFromVector3(offset);
    if (e.shiftKey && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) {
      e.preventDefault(); freeOrbit();
      const horizontal=e.key==='ArrowLeft' || e.key==='ArrowRight';
      const step=(e.key==='ArrowLeft' || e.key==='ArrowDown' ? -1 : 1)*spherical.radius*.045;
      const shift=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,horizontal ? 0 : 1).multiplyScalar(step);
      controls.target.add(shift);camera.position.add(shift);controls.update();
      return;
    }
    switch(e.key) {
      case 'ArrowLeft': spherical.theta-=.10; break;
      case 'ArrowRight': spherical.theta+=.10; break;
      case 'ArrowUp': spherical.phi-=.09; break;
      case 'ArrowDown': spherical.phi+=.09; break;
      case '+': case '=': spherical.radius*=.88; break;
      case '-': spherical.radius*=1.14; break;
      default: return;
    }
    e.preventDefault();
    freeOrbit();
    camera.position.copy(controls.target).add(offset.setFromSpherical(spherical));
    controls.update();
  });
  let adjusting=false;
  controls.addEventListener('start',() => { adjusting=true; flight=null; });
  controls.addEventListener('end',() => { adjusting=false; });
  controls.addEventListener('change',() => { if (adjusting && !visiting) freeOrbit(); repaint(); });
  const observer=new ResizeObserver(resize);
  observer.observe(container);
  const lost=e => { e.preventDefault(); actions.contextLost(); };
  canvas.addEventListener('webglcontextlost',lost);
  return {
    setWorld,setView,setMode,setQuality,zoom,setVisiting,setAvatar,setWalk,visitAction,
    show() { active=true; controls.enabled=true; resize(); animateLights(); },
    dispose() {
      active=false;
      setHover(null);
      clearTimeout(animation);clearTimeout(faceTimer);
      document.removeEventListener('visibilitychange',animateLights);
      motionPreference.removeEventListener('change',animateLights);
      cancelAnimationFrame(frame); observer.disconnect();
      if (!gpu.isContextLost()) for (const fence of renderFences) gpu.deleteSync(fence);
      canvas.removeEventListener('webglcontextlost',lost);
      controls.dispose(); reflectionMap.dispose();
      if (fairyLights) {
        fairyLights.geometry.dispose(); fairyLights.material.dispose();
      }
      if (mirror) {mirror.dispose();mirror.geometry.dispose();}
      world.dispose();lights.dispose();visitor.dispose();sleigh.dispose();quilt.dispose();
      room.traverse(obj => {
        if (!obj.isMesh) return;
        obj.geometry.dispose();
        for (const mat of [].concat(obj.material)) {
          for (const value of Object.values(mat)) if (value?.isTexture) value.dispose();
          mat.dispose();
        }
      });
      renderer.dispose(); canvas.remove();
    }
  };
}
