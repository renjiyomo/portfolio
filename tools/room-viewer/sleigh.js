import * as THREE from 'three';

const duration=9600;
const firstWait=7200;
const repeatWait=105000;
const {smoothstep}=THREE.MathUtils;
function path(t) {
  const arc=Math.sin(t*Math.PI);
  return [-18+36*t,.83+arc*.36,-18.8+1.9*arc];
}

function sleighTrail(scene) {
  const count=120;
  const geometry=new THREE.BufferGeometry();
  const positions=new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage);
  const glow=new THREE.BufferAttribute(new Float32Array(count),1).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position',positions);
  geometry.setAttribute('energy',glow);
  geometry.setAttribute('hue',new THREE.Float32BufferAttribute(Array.from({length:count},(_,i)=>(i*.6180339)%1),1));
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending,
    vertexShader:`attribute float energy,hue;
      varying float light;
      varying float tone;
      void main(){
        light=energy;tone=hue;
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((35.+35.*light)/max(3.,-eye.z),1.,12.);
      }`,
    fragmentShader:`varying float light,tone;
      void main(){vec2 p=abs(gl_PointCoord*2.-1.);float r=dot(p,p);
        float stars=.36*exp(-6.*r)+.51*exp(-39.*r)+.35*exp(-26.*min(p.x,p.y)-5.*r);
        vec3 color=mix(vec3(1.,.52,.16),vec3(.39,.70,1.),smoothstep(.61,.93,tone));
        gl_FragColor=vec4(color,stars*light*(1.-smoothstep(.64,1.,r)));
        #include <colorspace_fragment>
      }`,
  });
  const trail=new THREE.Points(geometry,material);
  trail.frustumCulled=false;trail.visible=false;scene.add(trail);
  return {
    update(t,calm) {
      trail.visible=!calm && t>=0 && t<1.20;
      if (!trail.visible) return false;
      for (let i=0;i<count;i++) {
        const age=i/count;
        const at=t-age*.23;
        const visible=at>=0 && at<=1;
        const [x,y,z]=path(at);
        const swirl=age*1.56;
        const theta=i*2.399963+t*35;
        const flicker=.73+.27*Math.cos(i*3.02+t*58);
        positions.setXYZ(i,x-1.06-age*.63,y+.25+Math.sin(theta)*swirl-age*.78,z+Math.cos(theta)*swirl);
        glow.setX(i,visible ? flicker*(1-smoothstep(age,.17,1))*(.65+.35*Math.cos(i*.91)**2) : 0);
      }
      positions.needsUpdate=true;glow.needsUpdate=true;
      return true;
    },
    dispose() { trail.removeFromParent();geometry.dispose();material.dispose(); },
  };
}

export function createSleighFlyby(scene,wake,onPass) {
  const flight=new THREE.Group();
  flight.name='Santa sleigh flyby';
  flight.visible=false;
  flight.scale.setScalar(.83);
  scene.add(flight);
  const trail=sleighTrail(scene);
  const sphere=new THREE.SphereGeometry(1,13,9);
  const cube=new THREE.BoxGeometry(1,1,1);
  const materials=new Map();
  function material(color) {
    if (!materials.has(color)) materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.65,
      emissive:color,emissiveIntensity:.31}));
    return materials.get(color);
  }
  function object(parent,geometry,color,x,y,z,sx,sy,sz) {
    const mesh=new THREE.Mesh(geometry,material(color));
    mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);parent.add(mesh);
    return mesh;
  }
  const oval=(p,c,...args)=>object(p,sphere,c,...args);
  const box=(p,c,...args)=>object(p,cube,c,...args);
  function line(parent,color,points,radius) {
    const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    return object(parent,new THREE.TubeGeometry(curve,20,radius,5,false),color,0,0,0,1,1,1);
  }
  const red=0xad2331,white=0xffe5ba,gold=0xe3a85c,coal=0x262027,leather=0x625268;
  const hull=new THREE.Shape();
  hull.moveTo(-1.31,.32);hull.quadraticCurveTo(-.70,.13,.45,.26);
  hull.quadraticCurveTo(1.11,.29,1.13,.84);hull.quadraticCurveTo(.85,.70,.60,.66);
  hull.lineTo(-.72,.67);hull.quadraticCurveTo(-1.21,.73,-1.31,1.03);
  hull.quadraticCurveTo(-1.48,.85,-1.31,.32);
  const sides=new THREE.ExtrudeGeometry(hull,{depth:.075,bevelEnabled:true,bevelSegments:2,bevelSize:.035,
    bevelThickness:.025,curveSegments:12,steps:1});
  for (const side of [-1,1]) {
    const z=side*.49;
    object(flight,sides,red,0,0,z-.0375,1,1,1);
    line(flight,gold,[[-1.35,.105,z],[-.94,.039,z],[.37,.036,z],[.89,.126,z],[1.14,.33,z],[1.11,.48,z]],.034);
    line(flight,gold,[[-.95,.07,z],[-.85,.27,z],[-.77,.39,z]],.031);
    line(flight,gold,[[.40,.07,z],[.32,.23,z],[.29,.41,z]],.031);
    line(flight,gold,[[-1.31,1.02,z],[-1.08,.80,z],[-.68,.70,z],[.64,.68,z],[1.13,.84,z]],.018);
    line(flight,leather,[[.26,1.19,side*.32],[1.48,.95,side*.57],[3.78,1.01,side*.62],[6.12,1.11,side*.62]],.014);
  }
  box(flight,red,-.19,.49,0,1.9,.28,.94);
  box(flight,coal,-.19,.69,0,.74,.11,.76);
  oval(flight,0x614222,-.89,.90,-.08,.43,.39,.42);
  for (const [x,z,c] of [[-1.08,.21,0x4b8063],[-.77,.24,0xd2a152],[-.96,-.32,0x617f90]]) {
    box(flight,c,x,.985,z,.25,.30,.24);
    box(flight,white,x,1.137,z,.048,.009,.242);
  }
  oval(flight,red,-.20,1.08,0,.39,.46,.33);
  box(flight,coal,-.19,.994,0,.63,.084,.57);
  box(flight,gold,.135,.995,0,.034,.097,.13);
  oval(flight,0xe0ab8c,-.05,1.55,0,.245,.229,.216);
  oval(flight,white,.113,1.44,0,.188,.224,.195);
  oval(flight,0xe4aa8c,.176,1.59,0,.062,.050,.068);
  for (const side of [-1,1]) oval(flight,coal,.098,1.63,.157*side,.019,.020,.016);
  oval(flight,white,-.078,1.70,0,.26,.069,.233);
  oval(flight,red,-.153,1.797,-.019,.25,.16,.189).rotation.z=.36;
  oval(flight,white,-.351,1.858,-.044,.078,.077,.076);
  for (const side of [-1,1]) {
    oval(flight,red,.096,1.195,side*.255,.26,.106,.118).rotation.z=-.27;
    oval(flight,white,.295,1.15,side*.303,.075,.081,.080);
    oval(flight,coal,.302,.824,side*.156,.167,.088,.110);
  }
  const team=[];
  for (let i=0;i<6;i++) {
    const deer=new THREE.Group();
    const pair=Math.floor(i/2),side=i%2 ? 1 : -1;
    const x=2.37+1.71*pair+(side===1 ? .12 : -.09);
    const z=side*.63;
    deer.position.set(x,.48,z);flight.add(deer);
    const brown=i%3 ? 0x945737 : 0xa96a43;
    oval(deer,brown,0,.48,0,.53,.245,.205);
    oval(deer,0xdeaf87,.268,.478,0,.34,.164,.174);
    oval(deer,brown,.331,.638,0,.179,.31,.137).rotation.z=-.39;
    oval(deer,brown,.506,.862,0,.224,.139,.127);
    oval(deer,0xcc956e,.657,.831,0,.151,.102,.101);
    oval(deer,i===4 ? 0xed4542 : coal,.777,.851,0,.046,.047,.063);
    oval(deer,brown,-.559,.54,0,.12,.073,.076).rotation.z=-.40;
    const legs=[];
    for (const hand of [-1,1]) {
      const ear=oval(deer,brown,.39,.974,hand*.121,.103,.047,.061);
      ear.rotation.z=.52;
      oval(deer,coal,.563,.884,hand*.106,.023,.025,.016);
      line(deer,0xd5a779,[[.44,.952,hand*.08],[.352,1.10,hand*.129],[.258,1.22,hand*.185],[.218,1.37,hand*.207]],.019);
      line(deer,0xd5a779,[[.329,1.134,hand*.15],[.439,1.181,hand*.166],[.469,1.268,hand*.176]],.015);
      line(deer,0xd5a779,[[.265,1.212,hand*.18],[.150,1.254,hand*.22],[.117,1.31,hand*.230]],.014);
      for (const fore of [-1,1]) {
        const leg=new THREE.Group();leg.position.set(fore*.285,.407,hand*.119);deer.add(leg);
        oval(leg,brown,.006,-.132,0,.068,.204,.060).rotation.z=-fore*.18;
        oval(leg,coal,.051,-.315,0,.081,.074,.060).rotation.z=.14;
        legs.push(leg);
      }
    }
    oval(deer,gold,.355,.625,0,.134,.043,.150).rotation.z=.49;
    team.push({deer,legs,x,z});
  }

  let eligible=false;
  let next=Infinity;
  let started=undefined;
  let byWish=false;
  let sounded=false;
  let timer=0;
  const schedule=(now)=>{
    clearTimeout(timer);
    if (Number.isFinite(next)) timer=setTimeout(wake,Math.max(0,next-now));
  };
  function launch(now,lead=0,wished=false) {
    if (started!==undefined && now-started<duration) {
      byWish ||= wished;
      return;
    }
    byWish=wished;
    sounded=false;
    started=now+lead;
    wake();
  }
  return {
    setWeather(winterSnowAtNight,now) {
      if (eligible===winterSnowAtNight) return;
      eligible=winterSnowAtNight;
      if (!eligible && !byWish) { started=undefined;flight.visible=false; }
      next=eligible ? now+firstWait : Infinity;
      schedule(now);
    },
    wish(now) {
      launch(now,1000,true);
      if (eligible) { next=Math.max(next,now+repeatWait);schedule(now); }
    },
    update(now,calm) {
      if (eligible && now>=next) {
        launch(now);
        next=now+repeatWait;
        schedule(now);
      }
      const t=started===undefined ? -1 : (now-started)/duration;
      flight.visible=t>=0 && t<1;
      const trailActive=trail.update(t,calm);
      if (!flight.visible) {
        if (t>=1 && !trailActive) started=undefined;
        return started!==undefined;
      }
      if (!sounded && t>=.13) { sounded=true;onPass?.((1-t)*duration/1000); }
      // The group is nearly two meters tall. Fly below the window lintel
      // from the seat view while keeping the runners above the horizon.
      flight.position.set(...path(t));
      flight.rotation.set(0,.12*(t-.5),calm ? 0 : .035*Math.cos(t*Math.PI));
      for (const [i,{deer,legs,x,z}] of team.entries()) {
        const cycle=now*.008+i*.64;
        deer.position.set(x,.48+(calm ? 0 : .087*Math.sin(cycle)),z);
        legs.forEach((leg,n)=>{leg.rotation.z=.27+(calm ? 0 : Math.sin(cycle+n*Math.PI*.75)*.55);});
      }
      return true;
    },
    dispose() {
      clearTimeout(timer);
      trail.dispose();
      const geometries=new Set([sphere,cube]);
      flight.traverse(object=>{ if (object.isMesh) geometries.add(object.geometry); });
      for (const geometry of geometries) geometry.dispose();
      for (const mat of materials.values()) mat.dispose();
      flight.removeFromParent();
    },
  };
}
