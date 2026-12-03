import * as THREE from 'three';
import {createAvatarMotion} from './avatar-motion.js';
import {createBlossom} from './blossom.js';
import {createCoda} from './coda.js';
import {sleepAnchor} from './sleep-layout.js';
import {createPaperToss} from './paper-toss.js';
import {createRoomRouter} from './room-route.js';

const {clamp,lerp,smoothstep}=THREE.MathUtils;
const floor=.0195;
const scale=.81;
const radius=.235;
const avatarProfiles={
  coda:{create:createCoda,scale:[scale*.93,scale,scale*.86],bed:sleepAnchor},
  blossom:{create:createBlossom,scale:[scale*.93,scale,scale*.86],bed:{...sleepAnchor,x:.735,y:.65}},
};
const approachDistance=.043;
const box=(left,front,right,back)=>[[left,front],[right,front],[right,back],[left,back]];
const platform=(points,height,landing=points)=>({points,top:typeof height==='function' ? height : ()=>height,landing});
function chairBox(x,d,dx,dd,width,front,back,side=0) {
  const norm=Math.hypot(dx,dd);
  dx/=norm;dd/=norm;
  return box(side-width/2,front,side+width/2,back).map(([u,v])=>[x-dd*u+dx*v,d+dx*u+dd*v]);
}
const bed=platform([[.095,.38],[.90,.38],[2.63,.42],[2.64,1.70],[.90,1.74],[.095,1.69]],
  .653,box(.177,.459,2.59,1.67));
const bench=platform(box(1.44,4.17,4.35,4.72),.467,box(1.46,4.185,4.318,4.68));
const chair=(x,d,dx,dd,points,height)=>platform(points,height,chairBox(x,d,dx,dd,.52,-.22,.28));
// Footprints from the furnished Blender scene. Blender's positive depth is -Z here.
const footprints=[
  platform(box(.046,.013,.554,.421),.501),
  bed,box(.060,.435,.178,1.69), // headboard
  platform(box(.17,.635,.65,1.486),(x,d)=>.832+.10*Math.exp(-(((x-.39)/.146)**2+((d-1.07)/.35)**2))),
  platform(box(.047,2.60,.900,4.64),.770),
  box(.12,2.827,.454,3.203),box(.17,3.235,.442,4.042),box(.09,4.391,.25,4.566), // equipment
  chair(1.23,3.58,-.98,.19,[[.953,3.40],[1.393,3.30],[1.453,3.33],[1.513,3.54],[1.523,3.72],[1.483,3.78],[1.043,3.85]],.492),
  platform(chairBox(1.23,3.58,-.98,.19,.49,-.30,-.20),.818),
  platform(box(3.066,.215,3.834,.515),.0465),
  ...[3.26,3.64].map(x=>platform(box(x-.133,.330,x+.133,.444),.156)),
  bench,platform(box(1.69,4.465,2.273,4.67),(x,d)=>.58+.071*Math.sqrt(Math.max(0,1-((d-4.568)/.105)**2))),
  [[4.33,4.05],[4.47,3.78],[4.72,3.50],[5.05,3.45],[5.32,3.69],[5.45,3.94],
    [5.47,4.24],[5.46,4.37],[5.29,4.58],[4.95,4.71],[4.56,4.59],[4.38,4.37]],
  box(5.52,4.29,7.52,4.79), // portal blocks
  chair(4.58,1.49,.89,-.456,[[4.13,1.35],[4.21,1.25],[4.62,1.04],[4.71,1.04],[4.81,1.20],[5.02,1.65],
    [4.95,1.74],[4.56,1.93],[4.43,1.94],[4.25,1.63]],.441),
  chair(6.56,1.57,-.875,-.484,[[6.12,1.71],[6.17,1.59],[6.36,1.24],[6.45,1.12],[6.55,1.12],[6.95,1.35],
    [7.02,1.44],[6.88,1.72],[6.70,2.03],[6.60,2.02],[6.19,1.81]],.441),
  ...[[4.58,1.49,.89,-.456],[6.56,1.57,-.875,-.484]].flatMap(([x,d,dx,dd])=>[
    platform(chairBox(x,d,dx,dd,.64,-.289,-.216),.753),
    ...[-.339,.339].map(side=>platform(chairBox(x,d,dx,dd,.078,-.239,.246,side),.616)),
  ]),
  platform([[5.08,.78],[5.13,.63],[5.26,.54],[5.49,.47],[5.75,.46],[6.01,.53],[6.12,.65],
    [6.14,.77],[6.09,.92],[5.94,1.04],[5.72,1.09],[5.47,1.10],[5.27,1.06],[5.13,.97]],.430),
  platform(box(5.202,.860,5.324,.965),.519),platform(box(5.91,.805,6.024,.910),.513),
  Array.from({length:12},(_,i)=>[7.23+.134*Math.cos(i*Math.PI/6),2.31+.134*Math.sin(i*Math.PI/6)]),
].map(entry=>{
  const points=entry.points ?? entry;
  return {...makeShape(points),top:entry.top,landing:entry.landing && makeShape(entry.landing,0)};
});

function makeShape(points,padding=radius) {
  return {
    minX:Math.min(...points.map(([x])=>x))-padding,maxX:Math.max(...points.map(([x])=>x))+padding,
    minD:Math.min(...points.map(([,d])=>d))-padding,maxD:Math.max(...points.map(([,d])=>d))+padding,
    edges:points.map(([x,d],i)=>{
      const [nextX,nextD]=points[(i+1)%points.length];
      const dx=nextX-x,dD=nextD-d;
      return {x,d,dx,dD,lengthSq:dx*dx+dD*dD};
    }),
  };
}

function clearance(shape,x,depth) {
  let distance=Infinity;
  let inside=false;
  for (const edge of shape.edges) {
    const a=x-edge.x,b=depth-edge.d;
    const t=clamp((a*edge.dx+b*edge.dD)/edge.lengthSq,0,1);
    distance=Math.min(distance,(a-t*edge.dx)**2+(b-t*edge.dD)**2);
    if ((b<0)!==(b<edge.dD) && a<edge.dx*b/edge.dD) inside=!inside;
  }
  return (inside ? -1 : 1)*Math.sqrt(distance);
}

export function canOccupy(x,z,y=floor,fromX=x,fromZ=z,basket) {
  const depth=-z;
  if (x<radius || x>7.6-radius || depth<radius || depth>4.8-radius) return false;
  if (basket && Math.hypot(x-basket.x,z-basket.z)<basket.clearance) return false;
  for (const shape of footprints) {
    if (x<shape.minX || x>shape.maxX || depth<shape.minD || depth>shape.maxD) continue;
    const top=shape.top?.(x,depth);
    if (top && y>=top-.034) continue;
    const gap=clearance(shape,x,depth);
    if (gap<radius) {
      // An avatar stepping off a cushion can finish clearing the edge.
      if (top && gap>clearance(shape,fromX,-fromZ)+.00001) continue;
      return false;
    }
  }
  return true;
}

export function resolveWalk(from,to,out,y=floor,basket) {
  const steps=Math.max(1,Math.ceil(from.distanceTo(to)/.035));
  const dx=(to.x-from.x)/steps,dz=(to.y-from.y)/steps;
  out.copy(from);
  for (let i=0;i<steps;i++) {
    const x=out.x+dx,z=out.y+dz;
    if (canOccupy(x,z,y,out.x,out.y,basket)) out.set(x,z);
    else if (canOccupy(x,out.y,y,out.x,out.y,basket)) out.x=x;
    else if (canOccupy(out.x,z,y,out.x,out.y,basket)) out.y=z;
  }
}

export function ground(x,z) {
  const d=-z;
  const edge=Math.min(x-4.06,7.05-x,-z-.195,2.125+z);
  let height=floor+.010*smoothstep(edge,0,.07);
  for (const {landing,top} of footprints) {
    if (landing && x>=landing.minX && x<=landing.maxX && d>=landing.minD && d<=landing.maxD && clearance(landing,x,d)<=0) {
      height=Math.max(height,top(x,d));
    }
  }
  return height;
}

const spots=[
  {id:'portal',label:'Enter portal',x:6.52,z:-3.86,width:.72,depth:.83},
  {id:'tree',label:'Make a wish',x:4.91,z:-3.13,width:.72,depth:.47,look:[4.93,-4.09],
    pose:'cheer',message:'Wish made. Look out the window.'},
  {id:'window',label:'Watch the sky',x:2.73,z:-3.60,width:1.13,depth:.53,look:[2.73,-4.9],
    pose:'look',message:name=>`${name} takes in the view.`},
  {id:'tea',label:'Tea break',x:5.60,z:-1.54,width:.55,depth:.43,look:[5.61,-.79],
    pose:'cheer',message:'Two cups of hot matcha.'},
  {id:'mirror',label:'Wave at mirror',x:.85,z:-2.16,width:.58,depth:.18,look:[.12,-2.16],
    pose:'wave',message:name=>`Hello, ${name}!`},
  {id:'dance',label:'Do a dance',x:3.53,z:-2.50,width:.58,depth:.41,
    pose:'dance',message:'Two tiny steps and a wiggle.'},
  {id:'lights-master',channel:'master',label:'All room lights',x:1.93,z:-3.79,width:.42,depth:.34},
  {id:'lights-bedside',channel:'bedside',label:'Bedside light',x:.53,z:-1.98,width:.53,depth:.23},
  {id:'lights-desk',channel:'desk',label:'Desk light',x:1.28,z:-2.49,width:.42,depth:.38},
  {id:'lights-lounge',channel:'lounge',label:'Lounge lamp',x:6.96,z:-2.60,width:.34,depth:.40},
  {id:'lights-tree',channel:'tree',label:'Tree lights',x:5.69,z:-3.83,width:.42,depth:.33},
];
const gym={id:'workout',label:'Lift dumbbells',x:3.45,z:-1.00,width:.43,depth:.42,
  message:name=>`${name} starts a set of dumbbell curls.`};
const finishWorkout={id:'finish-workout',label:'Put weights down'};
const read={id:'read',label:'Read a book',x:3.69,z:-3.90,width:.49,depth:.48,reading:true,
  message:name=>`${name} opens the window-seat sketchbook.`};
const rest={id:'bed',label:'Sit on bed',sleep:true,message:name=>`${name} settles onto the quilt.`};
const stand={id:'stand',label:'Stand up',message:''};
const seatedBed={...stand,sleep:true};
const wake={id:'wake',label:'Wake up'};
const nap={id:'nap',message:name=>`${name} tucks in under the quilt.`};
const bedside={id:'bed',label:'Sleep',x:1.38,z:-2.02,width:.32,depth:.23};
const wave={id:'wave',label:'Wave',pose:'wave',message:name=>`${name} says hello!`};

function spotDistance({x,z,width,depth},px,pz) {
  return Math.hypot((px-x)/width,(pz-z)/depth);
}

export function nearbyActivity(x,z,y=floor,seats=[]) {
  const surface=ground(x,z);
  if (y>=surface-.015 && surface>=.63 && x<2.60 && z<-.45 && z>-1.68) return rest;
  if (y>=surface-.015 && surface===.467 && x>2.59 && z<-4.18) return read;
  let best=wave,distance=1;
  for (const spot of [...seats,read,...spots]) {
    const next=spotDistance(spot,x,z);
    if (next<distance) { distance=next;best=spot; }
  }
  return best;
}

export function facesBed(x,z,heading) {
  const targetX=clamp(x,.84,2.54),targetZ=clamp(z,-1.62,-.50);
  const dx=targetX-x,dz=targetZ-z;
  const gap=Math.hypot(dx,dz);
  return gap>.11 && gap<.66 && (dx*Math.sin(heading)+dz*Math.cos(heading))/gap>.56;
}

function contactShadow() {
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{strength:{value:.42}},
    vertexShader:`varying vec2 st;
      void main(){st=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 st;
      uniform float strength;
      void main(){float r=length(st);gl_FragColor=vec4(.047,.033,.024,exp(-3.6*r*r)*(1.-smoothstep(.66,1.,r))*strength);
      #include <colorspace_fragment>
      }`,
  });
  const object=new THREE.Mesh(new THREE.PlaneGeometry(1.12,.88),material);
  object.rotation.x=-Math.PI/2;
  return object;
}

function napCue() {
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(9),3));
  geometry.setAttribute('delay',new THREE.Float32BufferAttribute([0,.31,.62],1));
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{clock:{value:0},ratio:{value:1}},
    vertexShader:`attribute float delay;
      uniform float clock,ratio;
      varying float fade;
      void main(){
        float age=fract(delay+clock);
        vec4 eye=modelViewMatrix*vec4(-.18*age,.34*age,0.,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=ratio*(13.+6.*age)*clamp(4.4/-eye.z,.55,1.2);
        fade=smoothstep(0.,.18,age)*(1.-smoothstep(.70,1.,age));
      }`,
    fragmentShader:`varying float fade;
      float line(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float ink=min(line(p,vec2(-.46,-.48),vec2(.47,-.48)),
                  min(line(p,vec2(.47,-.48),vec2(-.46,.48)),line(p,vec2(-.46,.48),vec2(.47,.48))));
        gl_FragColor=vec4(.91,.73,.61,fade*(1.-smoothstep(.075,.22,ink))*.91);
        #include <colorspace_fragment>
      }`,
  });
  const cue=new THREE.Points(geometry,material);
  cue.visible=false;
  cue.frustumCulled=false;
  return cue;
}

function createActivityEffect(scene) {
  const count=30;
  const geometry=new THREE.BufferGeometry();
  const points=new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position',points);
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{alpha:{value:0},steam:{value:0},size:{value:5},color:{value:new THREE.Color(0xffd796)}},
    vertexShader:`uniform float size;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=size*clamp(4.5/-p.z,.55,2.);}`,
    fragmentShader:`uniform float alpha,steam;uniform vec3 color;
      void main(){vec2 p=abs(gl_PointCoord*2.-1.);float r=length(p);
      float spark=1.-smoothstep(.17,.72,min(p.x*2.5+p.y,p.y*2.5+p.x));
      gl_FragColor=vec4(mix(color,vec3(1.),spark*.68),alpha*mix(spark,(1.-smoothstep(.08,1.,r))*.43,steam));
      #include <colorspace_fragment>
      }`,
  });
  const stars=new THREE.Points(geometry,material);
  stars.visible=false;
  stars.frustumCulled=false;
  scene.add(stars);
  let start=0;
  let kind;
  return {
    start(id,now) { kind=id;start=now; },
    update(now,calm,pixelRatio) {
      const t=(now-start)/1000;
      stars.visible=Boolean(kind && t<2.6 && !calm);
      if (!stars.visible) { kind=null;return false; }
      const steam=kind==='tea';
      material.uniforms.steam.value=steam ? 1 : 0;
      material.uniforms.size.value=(steam ? 16 : 8)*pixelRatio;
      material.uniforms.alpha.value=smoothstep(t,0,.16)*(1-smoothstep(t,1.05,2.6));
      for (let i=0;i<count;i++) {
        const angle=i*2.399963;
        if (steam) {
          const height=((i%15)/15+t*.63)%1;
          const spread=.012+height*.041;
          const [x,z]=i<15 ? [5.26,-.914] : [5.968,-.858];
          points.setXYZ(i,x+Math.cos(angle+t*2)*spread,.518+height*.34,z+Math.sin(angle+t*2)*spread);
        } else {
          const height=.14+(i/count)*1.79+t*.23;
          const spread=Math.max(.19,.67-height*.22)+.13*Math.sin(i*.97);
          points.setXYZ(i,4.93+Math.cos(angle+t*.8)*spread,height,-4.09+Math.sin(angle+t*.8)*spread);
        }
      }
      points.needsUpdate=true;
      return true;
    },
    dispose() { stars.removeFromParent();geometry.dispose();material.dispose(); },
  };
}

function roomSeats(room) {
  if (!room) return [];
  return ['flax','moss','desk-chair'].flatMap(key=>{
    const desk=key==='desk-chair';
    const anchor=room.getObjectByName(desk ? 'DeskChairSit' : `LoungeSit_${key}`);
    const approach=room.getObjectByName(desk ? 'DeskChairApproach' : `LoungeApproach_${key}`);
    if (!anchor || !approach) return [];
    const {x,y,z}=anchor.getWorldPosition(new THREE.Vector3());
    const point=approach.getWorldPosition(new THREE.Vector3());
    const front=new THREE.Vector3(0,0,-1).applyQuaternion(anchor.getWorldQuaternion(new THREE.Quaternion()));
    // The cushion anchors mark a neutral seat center. Coda's rounded back
    // needs a little more room in front of each chair backrest.
    const offset=desk ? .077 : .048;
    return [{id:key,label:desk ? 'Sit at desk' : 'Sit in chair',x:point.x,z:point.z,width:.37,depth:.33,
      target:{x:x+front.x*offset,y:y-.009,z:z+front.z*offset,heading:Math.atan2(front.x,front.z),lean:desk ? .26 : .14},
      message:name=>`${name} takes a seat.`}];
  });
}

export function createRoomVisitor(scene,start,actions,room,initialAvatar='coda') {
  let profile=avatarProfiles[initialAvatar] ?? avatarProfiles.coda;
  let avatar=makeAvatar(profile);
  const shadow=contactShadow();
  const drowsy=napCue();
  scene.add(avatar.root,shadow,drowsy);
  actions.prepareQuilt?.(avatar,profile.bed);
  const paper=createPaperToss(scene,room);
  const basket=paper && {id:'basket',label:'Toss paper into basket',x:paper.center.x+.44,z:paper.center.z+.53,
    width:.30,depth:.26,message:name=>`${name} takes aim.`};
  const basketFootprint=paper && {x:paper.center.x,z:paper.center.z,clearance:radius+(paper.bounds.max.x-paper.bounds.min.x)/2};
  const routeTo=createRoomRouter((x,z)=>canOccupy(x,z,ground(x,z),x,z,basketFootprint),canTravel);
  const motion=createAvatarMotion(avatar,{start,heading:.79,ground,
    resolve:(from,to,out,y)=>resolveWalk(from,to,out,y,basketFootprint),jumpHeight:.99,stepLength:.81});
  const targets=roomSeats(room);
  const weights=['Left','Right'].map(side=>room?.getObjectByName(`WorkoutWeight_${side}`));
  const equipment=weights.every(Boolean) ? weights.map((object,i)=>({object,index:i,
    origin:object.getWorldPosition(new THREE.Vector3()),rotation:object.getWorldQuaternion(new THREE.Quaternion()),parent:object.parent})) : [];
  if (equipment.length) targets.push(gym);
  if (basket) targets.push(basket);
  const effect=createActivityEffect(scene);
  let spot=wave;
  let sleepAvailable=false;
  let faceWait=Infinity;
  let effectActive=false;
  let lastInteraction=-Infinity;
  let lastPrompt;
  let sitting=null;
  let working=null;
  let throwing=null;
  let queuedShots=0;
  let nextShot=0;
  let destination=null;
  let walking=null;
  let retriedRoute=false;
  const {position}=motion;
  const gripPoint=new THREE.Vector3();
  const gripRotation=new THREE.Quaternion();
  const weightFace=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),.18);
  const location=()=>({x:position.x,y:avatar.root.position.y,z:position.y,heading:avatar.root.rotation.y});

  function makeAvatar(current) {
    const model=current.create();
    model.root.scale.set(...current.scale);
    model.root.traverse(object=>{ object.castShadow=false; });
    return model;
  }

  function setAvatar(id) {
    const next=avatarProfiles[id];
    if (!next || next===profile) return false;
    const previous=avatar;
    const at=location();
    profile=next;
    avatar=makeAvatar(next);
    scene.add(avatar.root);
    actions.prepareQuilt?.(avatar,next.bed);
    avatar.root.position.set(at.x,at.y,at.z);
    avatar.root.rotation.y=at.heading;
    motion.setAvatar(avatar);
    if (sitting?.sleeping) sitting.to=next.bed;
    previous.root.removeFromParent();
    previous.dispose();
    return true;
  }

  function feedback(target) {
    const message=typeof target.message==='function' ? target.message(avatar.root.name) : target.message;
    actions.feedback({...target,message});
  }

  function canTravel(fromX,fromZ,toX,toZ) {
    const steps=Math.max(1,Math.ceil(Math.hypot(toX-fromX,toZ-fromZ)/.03));
    let x=fromX,z=fromZ,y=ground(x,z);
    for (let step=1;step<=steps;step++) {
      const nextX=lerp(fromX,toX,step/steps);
      const nextZ=lerp(fromZ,toZ,step/steps);
      const nextY=ground(nextX,nextZ);
      if (nextY-y>.065 || !canOccupy(nextX,nextZ,y,x,z,basketFootprint)) return false;
      x=nextX;z=nextZ;y=nextY;
    }
    return true;
  }

  function releaseWeights() {
    for (const {object,origin,rotation,parent} of equipment) {
      object.position.copy(origin);object.quaternion.copy(rotation);
      parent.attach(object);
      object.traverse(mesh=>{ if (mesh.isMesh) mesh.castShadow=true; });
    }
    working=null;
  }

  function workoutFrame(dt,input) {
    const set=working;
    if (input.x || input.z) set.end??=set.time;
    set.time+=dt;
    const t=set.time;
    const ramp=1-smoothstep(t,set.end ?? 4.52,(set.end ?? 4.52)+.86);
    const step=smoothstep(t,0,.56)*ramp;
    const held=smoothstep(t,.36,1.05)*ramp;
    const reach=(smoothstep(t,0,.51)*(1-smoothstep(t,.51,1.23))+.6*(1-ramp))*step;
    const heading=Math.atan2(Math.sin(set.from.heading),Math.cos(set.from.heading));
    motion.settle(lerp(set.from.x,3.45,step),ground(set.from.x,set.from.z),lerp(set.from.z,-.798,step),
      heading*(1-step),0,0,t,{workout:smoothstep(t,.86,1.43)*ramp,reach});
    avatar.root.updateWorldMatrix(true,true);
    for (const {object,index,origin,rotation} of equipment) {
      const grip=avatar.grips[index];
      grip.getWorldPosition(gripPoint);
      object.position.copy(origin).lerp(gripPoint,held);
      grip.getWorldQuaternion(gripRotation).multiply(weightFace);
      object.quaternion.copy(rotation).slerp(gripRotation,held);
    }
    if (ramp===0) {
      releaseWeights();
      actions.feedback({id:'workout',message:'Weights back in their tray.'});
    }
  }

  function throwFrame(dt) {
    const state=throwing;
    state.time+=dt;
    const t=state.time;
    const release=.48;
    const arm=-.60*smoothstep(t,0,.23)*(1-smoothstep(t,.25,.41))+
      1.24*smoothstep(t,.27,release)*(1-smoothstep(t,release,.79));
    const from=state.from;
    const turn=Math.atan2(Math.sin(state.heading-from.heading),Math.cos(state.heading-from.heading));
    const turnIn=smoothstep(t,0,.29);
    const seat=state.seat;
    const upperBody=turnIn*(1-smoothstep(t,.54,.79));
    const reading=seat?.reading ? 1-smoothstep(t,0,.25)*(1-smoothstep(t,.54,.79)) : 0;
    motion.settle(from.x,from.y,from.z,from.heading+(seat ? 0 : turn*turnIn),seat ? 1 : 0,reading,t,
      {toss:arm,tossTurn:seat ? clamp(turn,-.64,.64)*upperBody : 0,lean:seat?.to.lean ?? 0});
    if (!state.launched) {
      paper.hold(avatar.grips[1]);
      if (t>=release) { paper.launch();state.launched=true; }
    }
    if (t>=.79) throwing=null;
  }

  function startBasket(now) {
    if (!queuedShots || now<nextShot || throwing || paper.active || working || !motion.grounded ||
        sitting && (sitting.phase!=='seated' || sitting.sleeping)) return;
    queuedShots--;
    const from=location();
    throwing={from,seat:sitting,heading:Math.atan2(paper.center.x-from.x,paper.center.z-from.z),time:0,launched:false};
    feedback(basket);
  }

  function requestBasket(now) {
    if (!basket) return;
    queuedShots++;
    if (working) working.end??=working.time;
    if (sitting?.sleeping && sitting.phase!=='leave') {
      if (sitting.phase==='seated') {
        // Wake on the mattress, so the throw still comes from the bed.
        const {x,z,heading}=sitting.to;
        sitting.from={x,z,heading,y:ground(x,z)};
        sitting.climb=false;
      }
      sitting.phase='leave';
    }
    startBasket(now);
  }

  function seatFrame(now,dt,input,calm) {
    const state=sitting;
    if (state.phase==='seated' && (input.x || input.z)) state.phase='leave';
    state.progress=clamp(state.progress+(state.phase==='leave' ? -1 : 1)*dt/(state.sleeping ? 1.12 : .58),0,1);
    const {from,to,reading,sleeping,progress}=state;
    const arc=state.stay && !state.climb ? 0 : Math.sin(Math.PI*progress)**1.1;
    const across=smoothstep(progress,.18,.83);
    const angle=Math.atan2(Math.sin(to.heading-from.heading),Math.cos(to.heading-from.heading));
    const settled=smoothstep(progress,.65,1);
    const page=state.phase==='seated' && !calm ? (now-state.seatedAt)/1000 : 0;
    const tuck=sleeping ? smoothstep(progress,.46,.99) : 0;
    motion.settle(lerp(from.x,to.x,across),lerp(from.y,to.y,smoothstep(progress,0,.55))+.26*arc,
      lerp(from.z,to.z,across),from.heading+angle*across,settled,reading ? smoothstep(progress,.84,1) : 0,page,
      {sleep:tuck,lean:(to.lean ?? 0)*settled});
    if (state.phase==='enter' && progress===1) { state.phase='seated';state.seatedAt=now; }
    if (state.phase==='leave' && progress===0) {
      sitting=null;
      if (state.hopAfter) motion.action('jump');
    }
  }

  function update(now,dt,input,calm,pixelRatio) {
    if (paper?.update(dt)) {
      nextShot=now+320;
      actions.feedback({id:'basket',message:'Paper in the basket!'});
    }
    if (throwing) throwFrame(dt);
    else if (working) workoutFrame(dt,input);
    else if (sitting) seatFrame(now,dt,input,calm);
    else {
      const steps=Math.max(1,Math.ceil(dt/.033));
      if (input.x || input.z) cancelWalk();
      const guidedInput=followDestination(now,dt);
      const sample={...(guidedInput ?? input),calm};
      for (let i=0;i<steps;i++) motion.update(dt/steps,sample);
    }
    startBasket(now);
    faceWait=avatar.animateFace(now,calm);
    actions.tuck?.(sitting?.sleeping ? smoothstep(sitting.progress,.45,.98) : 0);
    if (sitting?.reading && sitting.phase==='seated' && !calm) {
      const phase=(now-sitting.seatedAt)/1000%5.3;
      faceWait=Math.min(faceWait,Math.max(0,(4.64-phase)*1000));
    }
    const base=sitting?.phase==='seated' ? sitting.to.y : ground(position.x,position.y);
    drowsy.visible=Boolean(sitting?.sleeping && sitting.phase==='seated');
    if (drowsy.visible) {
      drowsy.position.set(position.x-.26,base+.61,position.y);
      drowsy.material.uniforms.clock.value=calm ? .21 : (now-sitting.seatedAt)/2490;
      drowsy.material.uniforms.ratio.value=pixelRatio;
    }
    const height=Math.max(0,avatar.root.position.y-base);
    shadow.position.set(position.x,base+.0016,position.y);
    shadow.scale.setScalar(scale*(1+.54*height));
    shadow.material.uniforms.strength.value=.42/(1+2.35*height);
    effectActive=effect.update(now,calm,pixelRatio);
    const closest=working ? finishWorkout : sitting ? (sitting.sleeping ? wake : sitting.stay ? seatedBed : stand) :
      nearbyActivity(position.x,position.y,avatar.root.position.y,targets);
    const offerSleep=Boolean(closest.sleep || (!working && !throwing && !sitting && motion.grounded && avatar.root.position.y<.12 &&
      facesBed(position.x,position.y,avatar.root.rotation.y)));
    if (closest!==spot || offerSleep!==sleepAvailable) {
      spot=closest;sleepAvailable=offerSleep;actions.prompt({...spot,sleep:offerSleep});
    }
  }
  function beginSleep(now) {
    const from=location();
    if (sitting?.phase==='seated') from.y=ground(from.x,from.z);
    sitting={from,to:profile.bed,stay:true,climb:from.y<.30,sleeping:true,phase:'enter',progress:0};
    lastInteraction=now;
    feedback(nap);
  }

  function activate(target,now) {
    if (target===basket) { requestBasket(now);return; }
    if ((target===lastPrompt && now-lastInteraction<700) || !motion.grounded) return;
    lastPrompt=target;
    if (target.id==='portal') { actions.navigate('portal');return; }
    if (target.channel) {
      lastInteraction=now;
      actions.switchLights?.(target.channel);
      return;
    }
    if (target===gym) {
      working={time:0,from:location()};
      for (const {object} of equipment) {
        scene.attach(object);
        object.traverse(mesh=>{ mesh.castShadow=false; });
      }
      feedback(target);
      return;
    }
    if (target.target || target===rest || target===read) {
      const from=location();
      const to=target.target ?? (target===rest ? from : {x:clamp(from.x,2.83,4.00),y:bench.top(),z:-4.422,heading:0});
      sitting={key:target.id,from,to,stay:target===rest,reading:target===read,phase:'enter',progress:0};
      lastInteraction=now;
      feedback(target);
      return;
    }
    if (!motion.action(target.pose)) return;
    lastInteraction=now;
    const look=target.look;
    if (look) motion.turnTo(Math.atan2(look[0]-position.x,look[1]-position.y));
    if (target.id==='tree' || target.id==='tea') effect.start(target.id,now);
    feedback(target);
  }

  function findApproach(target) {
    // Keep the approach on the floor. The seat and bed have their own climb
    // animation after the avatar has walked to the approach point.
    const find=(x,z)=>ground(x,z)<.10 && canOccupy(x,z,floor,x,z,basketFootprint) ?
      routeTo(position.x,position.y,x,z) : null;
    const direct=find(target.x,target.z);
    if (direct?.length) return direct;
    for (const offset of [.09,.18,.27]) for (let i=0;i<8;i++) {
      const angle=i*Math.PI/4;
      const x=target.x+Math.cos(angle)*offset,z=target.z+Math.sin(angle)*offset;
      if (spotDistance(target,x,z)>=1) continue;
      const alternate=find(x,z);
      if (alternate?.length) return alternate;
    }
    return null;
  }

  function cancelWalk() {
    destination=null;
    walking=null;
    retriedRoute=false;
  }

  function noRoute() {
    feedback({id:'path',message:name=>`${name} couldn’t reach that spot.`});
    cancelWalk();
  }

  function followDestination(now,dt) {
    if (!destination || !walking && !motion.grounded) return null;
    if (!walking) {
      const points=findApproach(destination);
      if (!points) { noRoute();return null; }
      walking={points,best:Infinity,stalled:0};
    }
    let waypoint=walking.points[0];
    let distance=Math.hypot(waypoint.x-position.x,waypoint.z-position.y);
    while (distance<=approachDistance && walking.points.length>1) {
      walking.points.shift();
      waypoint=walking.points[0];
      distance=Math.hypot(waypoint.x-position.x,waypoint.z-position.y);
      walking.best=Infinity;
    }
    if (distance<=approachDistance) {
      if (!motion.grounded) return {x:0,z:0};
      const target=destination;
      cancelWalk();
      if (target===bedside) beginSleep(now);
      else activate(target,now);
      return null;
    }
    if (distance<walking.best-.012) {
      walking.best=distance;
      walking.stalled=0;
    } else if ((walking.stalled+=dt)>.69) {
      if (retriedRoute) noRoute();
      else { retriedRoute=true;walking=null; }
      return null;
    }
    const speed=clamp(distance*4.6,.21,1)/distance;
    return {x:(waypoint.x-position.x)*speed,z:(waypoint.z-position.y)*speed};
  }

  function leaveActivity() {
    if (working) working.end??=working.time;
    if (!sitting) return;
    sitting.hopAfter=false;
    sitting.phase='leave';
  }
  function interact(now) {
    if (throwing) return;
    if (working) { working.end??=working.time;return; }
    if (sitting) { if (sitting.phase==='seated') sitting.phase='leave';return; }
    activate(spot,now);
  }
  return {
    position,update,
    setAvatar,cancelWalk,
    get avatarName() { return avatar.root.name; },
    get y() { return avatar.root.position.y; },
    get moving() { return Boolean(destination || queuedShots || paper?.active || working || throwing || motion.moving ||
      effectActive || sitting && sitting.phase!=='seated'); },
    get faceWait() { return faceWait; },
    get isSleeping() { return Boolean(sitting?.sleeping && sitting.phase!=='leave'); },
    canClick(id) {
      if (id==='basket') return Boolean(basket);
      if (id==='bed') return sleepAvailable || Boolean(sitting?.sleeping);
      return spot.id===id || sitting?.key===id || id==='workout' && Boolean(working);
    },
    interact,
    hop() {
      if (throwing) return false;
      if (working) { working.end??=working.time;return false; }
      if (sitting) {
        if (sitting.phase==='leave') return false;
        sitting.hopAfter=true;
        sitting.phase='leave';
        return true;
      }
      return motion.action('jump');
    },
    sleep(now) {
      if (!sleepAvailable || working || throwing || !motion.grounded) return;
      beginSleep(now);
    },
    click(id,now,playing=false) {
      if (id==='basket') { cancelWalk();requestBasket(now);return; }
      if (id==='bed' && sitting?.sleeping && sitting.phase!=='leave') {
        cancelWalk();
        leaveActivity();
        feedback({id:'wake',message:name=>`${name} wakes up.`});
        return;
      }
      if (playing) {
        if (id==='bed' && sleepAvailable && motion.grounded && !working && !throwing) beginSleep(now);
        else interact(now);
        return;
      }
      if (id==='bed' && spot===rest && motion.grounded && !sitting && !working && !throwing) {
        cancelWalk();
        beginSleep(now);
        return;
      }
      if (sitting?.key===id || id==='workout' && working) {
        cancelWalk();
        leaveActivity();
        return;
      }
      const target=id==='bed' ? bedside : [...targets,read,...spots].find(candidate=>candidate.id===id);
      if (!target || destination===target) return;
      cancelWalk();
      leaveActivity();
      destination=target;
      if (Math.hypot(position.x-target.x,position.y-target.z)>.45) {
        feedback({id:'path',message:name=>`${name} is on the way.`});
      }
    },
    dispose() {
      if (working) releaseWeights();
      paper?.dispose();
      effect.dispose();avatar.root.removeFromParent();avatar.dispose();
      shadow.removeFromParent();shadow.geometry.dispose();shadow.material.dispose();
      drowsy.removeFromParent();drowsy.geometry.dispose();drowsy.material.dispose();
    },
  };
}
