import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {NOISE} from './atmosphere.js';
import {bathymetry,createWater} from './water.js';
import {createSakura} from './sakura.js';

const SIZE=1040;
const GRID=152;
const {lerp,smoothstep}=THREE.MathUtils;
export const placeIds=['lake','coast','ocean'];

function noise(x,z) {
  const i=Math.floor(x),j=Math.floor(z);
  const smooth=t=>t*t*(3-2*t);
  const a=smooth(x-i),b=smooth(z-j);
  const hash=(u,v)=>{
    const n=Math.sin(u*127.1+v*311.7+57.3)*43758.5453;
    return n-Math.floor(n);
  };
  return lerp(lerp(hash(i,j),hash(i+1,j),a),lerp(hash(i,j+1),hash(i+1,j+1),a),b);
}

const lakeRim=[[-182,-209,103,106,58],[-74,-310,86,131,75],[71,-303,106,95,63],
  [154,-225,109,123,47],[182,-62,92,146,46],[-213,49,109,148,59],[-160,207,122,134,52],
  [54,237,117,112,62],[226,178,151,120,43]];
const coastRim=[[98,137,78,97,39],[175,222,99,83,67],[122,-59,125,107,42],
  [166,-201,148,108,57],[239,16,126,121,60],[-74,209,55,43,46],[-114,270,73,58,43]];
const coastShore=z=>3+42*Math.sin(z*.013+.68)+27*Math.sin(z*.027+1.2);
const lakeBank=(x,z)=>Math.hypot((x+13)/89,(z+35)/145)-1+.075*Math.sin(z*.036)+.054*Math.sin(x*.045);
const gaussian=(x,z,[cx,cz,rx,rz,height])=>height*Math.exp(-2*((x-cx)**2/rx**2+(z-cz)**2/rz**2));

function heightAt(x,z,place) {
  const rolling=noise(x*.023+15,z*.021+51)-.5;
  const soft=noise(x*.012+56,z*.014+24)-.5;
  if (place==='coast') {
    const across=x*.76-z*.65,away=-x*.65-z*.76;
    const shore=across-coastShore(away);
    const beach=smoothstep(shore,-17,4);
    const escarpment=smoothstep(shore,5,28);
    const inland=smoothstep(shore,12,97);
    const hills=coastRim.map(r=>gaussian(across,away,r));
    const high=Math.max(...hills.slice(0,-2));
    const islands=Math.max(...hills.slice(-2))*smoothstep(-shore,35,105);
    const shelfHeight=21+6*Math.cos(away*.026);
    const stacks=[[-32,105,19,14,28],[-55,126,17,12,33],[-67,144,11,14,23]];
    const chalk=Math.max(...stacks.map(r=>{
      const profile=gaussian(across,away,r)/r[4]+rolling*.11;
      return smoothstep(profile,.11,.54)*r[4];
    }));

    return -31+beach*13+escarpment*shelfHeight+inland*(high*.62+soft*11)
      +rolling*(1+beach*1.9)+Math.max(islands*.94,chalk);
  }
  const bank=lakeBank(x,z);
  const shore=smoothstep(bank,-.27,.42);
  const peaks=Math.max(...lakeRim.map(r=>gaussian(x,z,r)));
  const peninsula=gaussian(x,z,[-23,-43,32,29,29])
    +gaussian(x,z,[-48,-64,34,30,17])+gaussian(x,z,[28,-58,26,26,9]);
  return -31+shore*(21+rolling*5+soft*9)+peaks*smoothstep(bank,.00,.71)+peninsula;
}

function sampledHeight(geometry,x,z) {
  const p=geometry.attributes.position;
  const u=(x/SIZE+.5)*GRID,v=(z/SIZE+.5)*GRID;
  const ix=Math.floor(u),iz=Math.floor(v),dx=u-ix,dz=v-iz;
  const cell=iz*(GRID+1)+ix;
  const a=p.getY(cell),b=p.getY(cell+1),c=p.getY(cell+GRID+1),d=p.getY(cell+GRID+2);
  return dx+dz<1 ? a+(b-a)*dx+(c-a)*dz : d+(c-d)*(1-dx)+(b-d)*(1-dz);
}

const LIGHT = /* glsl */`
  uniform vec3 sun,moon;
  uniform float daylight,overcast,flash,season,snowpack;
  vec3 mist(vec3 p,vec3 color) {
    float y=length(cameraPosition-p);
    float haze=1.-exp(-y*(.00175+.0031*overcast));
    float glow=exp(-abs(sun.y+.024)*6.)*(.25+.75*max(dot(normalize(p-cameraPosition),sun),0.));
    vec3 air=mix(vec3(.010,.021,.040),vec3(.29,.43,.54),daylight);
    air=mix(air,vec3(.34,.40,.46),overcast*daylight*.68);
    air+=vec3(.32,.102,.056)*glow*(1.-overcast*.8);
    return mix(color,air,haze);
  }
  vec3 illuminate(vec3 albedo,vec3 normal) {
    float direct=max(dot(normal,sun),0.)*(1.-overcast*.86);
    float horizon=exp(-abs(sun.y)*4.4);
    vec3 amber=mix(vec3(1.,.95,.86),vec3(1.,.56,.30),horizon);
    return albedo*(vec3(.12,.20,.32)*(.24+daylight*.94)+amber*daylight*(.26+direct*.97))
         +albedo*vec3(.22,.094,.062)*horizon*smoothstep(-.16,.095,sun.y)*(1.-overcast)
         +albedo*flash*vec3(.33,.44,.67);
  }
  vec3 vegetation(float v) {
    vec3 spring=mix(vec3(.086,.176,.039),vec3(.251,.367,.082),v);
    vec3 summer=mix(vec3(.047,.122,.044),vec3(.094,.235,.061),v);
    vec3 autumn=mix(vec3(.17,.058,.019),vec3(.31,.162,.042),v);
    vec3 winter=mix(vec3(.051,.079,.043),vec3(.119,.129,.073),v);
    return season<.5 ? spring : season<1.5 ? summer : season<2.5 ? autumn : winter;
  }
`;

function createGround(uniforms,place) {
  const geometry=new THREE.PlaneGeometry(SIZE,SIZE,GRID,GRID).rotateX(-Math.PI/2);
  const pos=geometry.attributes.position;
  for (let i=0;i<pos.count;i++) pos.setY(i,heightAt(pos.getX(i),pos.getZ(i),place));
  geometry.computeVertexNormals();
  const material=new THREE.ShaderMaterial({
    uniforms:{...uniforms,coast:{value:Number(place==='coast')}},toneMapped:false,
    vertexShader:/* glsl */`
      varying vec3 land,normalOnLand;
      void main() {
        land=position;normalOnLand=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec3 land,normalOnLand;
      uniform float coast,wet;
      ${NOISE}
      ${LIGHT}
      void main() {
        vec3 n=normalize(normalOnLand);
        float strata=fbm(land.xz*.062+land.y*vec2(.008,-.032));
        float grain=noise(land.xz*.75);
        float cliff=1.-smoothstep(.38,.79,n.y);
        float pebble=.67+.41*strata+.19*grain;
        vec3 foliage=vegetation(strata)*pebble;
        float springFlowers=(1.-step(.5,season))*smoothstep(.61,.80,strata)*smoothstep(.59,.90,grain);
        foliage=mix(foliage,vec3(.37,.23,.10),springFlowers*.55);
        float layers=.5+.5*sin(land.y*.66+strata*6.);
        vec3 rock=mix(vec3(.12,.13,.15),vec3(.29,.25,.20),strata*.71+layers*.28);
        vec3 chalk=mix(vec3(.36,.365,.32),vec3(.72,.69,.57),strata*.60+layers*.28);
        float terrace=smoothstep(-20.,-14.,land.y)*(1.-smoothstep(.59,.83,n.y));
        rock=mix(rock,chalk,coast);
        cliff=max(cliff,terrace*.66*coast);
        foliage=mix(foliage,mix(vec3(.081,.185,.055),vec3(.241,.322,.106),strata),coast*.68);
        vec3 surface=mix(foliage,rock,cliff*.97);
        float elevation=land.y+strata*3.4;
        float strand=smoothstep(-21.3,-19.2,elevation)*(1.-smoothstep(-17.9,-14.7,elevation));
        surface=mix(surface,mix(vec3(.11,.105,.081),vec3(.57,.42,.26),coast)*pebble,strand*.87);
        float permanentSnow=(1.-coast)*smoothstep(38.,62.,land.y+strata*10.)*.67;
        float snow=max(permanentSnow,snowpack*smoothstep(.48,.86,n.y+strata*.13)*mix(1.,.76,coast));
        surface=mix(surface,vec3(.63,.73,.83)*(.82+grain*.22),snow);
        surface*=1.-wet*.23;
        gl_FragColor=vec4(mist(land,illuminate(surface,n)),1.);
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(geometry,material);
}

function plantShape(place,compact=false) {
  const parts=[new THREE.CylinderGeometry(.075,.14,1.13,compact ? 4 : 6).translate(0,.565,0)];
  if (place==='lake') {
    for (const [y,rise,width,angle] of [[.79,1.21,1.07,.32],[1.45,1.30,.82,1.28],[2.04,1.13,.55,2.93]]) {
      const shape=new THREE.LatheGeometry([
        new THREE.Vector2(.10,0),new THREE.Vector2(width*.78,.08),
        new THREE.Vector2(width,rise*.18),new THREE.Vector2(width*.48,rise*.57),
        new THREE.Vector2(0,rise),
      ],compact ? 5 : 8);
      const points=shape.attributes.position;
      for (let i=0;i<points.count;i++) {
        const phase=Math.atan2(points.getZ(i),points.getX(i))+angle;
        const r=1+.12*Math.sin(phase*3.);
        points.setXYZ(i,points.getX(i)*r,points.getY(i)+Math.sin(phase*5.)*.07,points.getZ(i)*r);
      }
      shape.computeVertexNormals();
      parts.push(shape.rotateY(angle).translate(.045*angle,y,-.03));
    }
  } else {
    // Leaning crowns fit the exposed headland and leave the cliffs readable.
    const subdivision=compact ? 0 : 1;
    parts.push(new THREE.IcosahedronGeometry(1.,subdivision).scale(.47,.88,.44).rotateZ(-.18).translate(.15,1.28,0));
    parts.push(new THREE.IcosahedronGeometry(1.,subdivision).scale(.42,1.12,.40).rotateZ(-.33).translate(.41,1.95,.11));
  }
  const triangles=parts.map(g=>g.index ? g.toNonIndexed() : g);
  const merged=mergeGeometries(triangles);
  for (const g of new Set([...parts,...triangles])) g.dispose();
  return merged;
}

function createForest(uniforms,terrain,place) {
  const count=place==='lake' ? 760 : 195;
  const shape=plantShape(place);
  const material=new THREE.ShaderMaterial({
    uniforms:{...uniforms,coastalTree:{value:Number(place==='coast')}},toneMapped:false,
    vertexShader:/* glsl */`
      uniform float wind,time;
      varying vec3 tree,treeNormal;
      varying float height,seed;
      void main() {
        vec4 p=instanceMatrix*vec4(position,1.);
        vec2 root=instanceMatrix[3].xz;
        seed=fract(cos(dot(root,vec2(.17,1.89)))*3172.);
        float gust=.40+.60*sin(time*(.92+.16*wind)+dot(root,vec2(.014,.021)));
        p.xz+=vec2(1.,.39)*gust*wind*.048*max(position.y-.40,0.)*position.y;
        tree=p.xyz; treeNormal=normalize(mat3(instanceMatrix)*normal);height=position.y;
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader:/* glsl */`
      varying vec3 tree,treeNormal;
      varying float height,seed;
      uniform float coastalTree;
      ${LIGHT}
      void main() {
        vec3 n=normalize(treeNormal);
        vec3 leaves=vegetation(seed)*(.61+.34*seed);
        if (season<.5 && seed>.71) leaves=mix(vec3(.31,.102,.119),vec3(.66,.27,.31),seed);
        if (season>1.5 && season<2.5) leaves=mix(vec3(.112,.039,.015),vec3(.54,.23,.034),seed);
        if (season>2.5) leaves=mix(leaves,vec3(.061,.075,.064),seed*.71);
        if (seed<.24) leaves=mix(vec3(.027,.069,.040),vec3(.058,.12,.06),seed*4.);
        vec3 cedar=mix(vec3(.021,.102,.063),vec3(.071,.18,.12),seed*.55+height*.12);
        leaves=mix(cedar,mix(leaves,vec3(.10,.19,.086),.38),coastalTree);
        leaves=mix(leaves,vec3(.66,.76,.82),snowpack*smoothstep(.34,.94,n.y+height*.12));
        vec3 surface=mix(vec3(.14,.070,.031),leaves,smoothstep(.61,.83,height));
        gl_FragColor=vec4(mist(tree,illuminate(surface,n)),1.);
        #include <colorspace_fragment>
      }`,
  });
  // Separate distant groves into cullable tiles. A single instanced mesh
  // submits every tree, including those far outside the window and camera.
  const forest=new THREE.Group();
  const tiles=new Map();
  let seed=982451653;
  const random=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  const placement=new THREE.Object3D();
  let planted=0;
  for (let i=0;i<17500 && planted<count;i++) {
    const x=(random()-.5)*650,z=(random()-.5)*670;
    const y=sampledHeight(terrain,x,z);
    if (y<(place==='coast' ? 4 : -16.5) || y>52 || random()>.78*noise(x*.026+51,z*.023+93)) continue;
    if (place==='lake' && Math.hypot(x+23,z+43)<28) continue;
    const slope=Math.abs(sampledHeight(terrain,x+4,z)-y)+Math.abs(sampledHeight(terrain,x,z+4)-y);
    if (slope>6.5) continue;
    const spread=1.05+random()*1.74;
    placement.position.set(x,y-.30,z);
    placement.rotation.y=random()*Math.PI*2;
    placement.scale.set(spread,spread*(.92+random()*.55),spread);
    placement.updateMatrix();
    const tile=`${Math.floor(x/104)},${Math.floor(z/104)}`;
    if (!tiles.has(tile)) tiles.set(tile,[]);
    tiles.get(tile).push(placement.matrix.clone());
    planted++;
  }
  const compactShape=plantShape(place,true);
  for (const placements of tiles.values()) {
    const grove=new THREE.InstancedMesh(shape,material,placements.length);
    placements.forEach((matrix,index)=>grove.setMatrixAt(index,matrix));
    grove.userData.fullCount=placements.length;
    forest.add(grove);
  }
  forest.userData.setDetail=detail=>{
    const density=detail>=2 ? 1 : detail===1 ? .86 : .62;
    for (const grove of forest.children) {
      grove.geometry=detail===0 ? compactShape : shape;
      grove.count=Math.ceil(grove.userData.fullCount*density);
      grove.boundingSphere=null;
    }
  };
  forest.userData.dispose=()=>{
    for (const grove of forest.children) grove.dispose();
    shape.dispose();
    compactShape.dispose();
    material.dispose();
  };
  return forest;
}

function coastalLight(uniforms,ground) {
  const sections=[];
  function piece(geometry,color,lit=false) {
    const mesh=geometry.index ? geometry.toNonIndexed() : geometry;
    if (mesh!==geometry) geometry.dispose();
    const tint=new THREE.Color(color);
    const rgb=[],glass=[];
    for (let i=0;i<mesh.attributes.position.count;i++) {
      rgb.push(tint.r,tint.g,tint.b);
      glass.push(Number(lit));
    }
    mesh.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    mesh.setAttribute('glass',new THREE.Float32BufferAttribute(glass,1));
    sections.push(mesh);
  }
  piece(new THREE.CylinderGeometry(1.9,2.24,.83,16).translate(0,.16,0),0x72675b);
  piece(new THREE.CylinderGeometry(1.26,1.67,7.32,16).translate(0,4.14,0),0xe1d5bc);
  piece(new THREE.CylinderGeometry(1.36,1.48,.96,16).translate(0,5.16,0),0x984335);
  piece(new THREE.CylinderGeometry(1.64,1.48,.30,16).translate(0,7.89,0),0x343c3b);
  piece(new THREE.CylinderGeometry(.86,.86,1.18,12).translate(0,8.58,0),0xe7ac5b,true);
  piece(new THREE.ConeGeometry(1.20,1.08,12).translate(0,9.63,0),0x82433b);
  piece(new THREE.BoxGeometry(2.9,2.64,3.3).translate(2.45,1.32,.19),0xc5b59d);
  piece(new THREE.ConeGeometry(2.36,1.43,4).rotateY(Math.PI/4).translate(2.45,3.21,.19),0x6b463e);
  const geometry=mergeGeometries(sections);
  for (const section of sections) section.dispose();
  const material=new THREE.ShaderMaterial({
    uniforms,toneMapped:false,vertexColors:true,
    vertexShader:/* glsl */`
      attribute float glass;
      varying vec3 building,buildingNormal,paint;
      varying float lantern;
      void main() {
        vec4 p=modelMatrix*vec4(position,1.);
        building=p.xyz;buildingNormal=normal;paint=color;lantern=glass;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:/* glsl */`
      varying vec3 building,buildingNormal,paint;
      varying float lantern;
      ${LIGHT}
      void main() {
        vec3 n=normalize(buildingNormal);
        vec3 paintWithSnow=mix(paint,vec3(.65,.74,.77),smoothstep(.5,.97,n.y)*snowpack*.76);
        vec3 lit=illuminate(paintWithSnow,n)+vec3(1.,.47,.13)*lantern*(1.-daylight)*.79;
        gl_FragColor=vec4(mist(building,lit),1.);
        #include <colorspace_fragment>
      }`,
  });
  const tower=new THREE.Mesh(geometry,material);
  const x=-51.9,z=-116.1;
  tower.position.set(x,sampledHeight(ground,x,z)-.35,z);
  return tower;
}

export function createLandscape(uniforms) {
  const terrain=new THREE.Group();
  const places=new Map();
  let current;
  let detail=1;
  function applyDensity(models) {
    for (const mesh of models) {
      mesh.userData.setDetail?.(detail);
      if (!mesh.isInstancedMesh) continue;
      mesh.userData.fullCount??=mesh.count;
      const density=detail>=2 ? 1 : detail===1 ? .86 : .62;
      const count=Math.ceil(mesh.userData.fullCount*density);
      if (count!==mesh.count) {
        mesh.count=count;
        mesh.boundingSphere=null;
      }
    }
  }
  return {
    terrain,
    setDetail(value) {
      detail=value;
      applyDensity(terrain.children);
    },
    set(place) {
      if (current===place) return;
      terrain.clear();
      current=place;
      if (!places.has(place)) {
        if (place==='ocean') places.set(place,[createWater(uniforms,place)]);
        else {
          const ground=createGround(uniforms,place);
          const models=[ground,createWater(uniforms,place,bathymetry(ground.geometry,SIZE)),
            createForest(uniforms,ground.geometry,place)];
          if (place==='coast') models.push(coastalLight(uniforms,ground.geometry));
          else {
            const positions=[[-19,-38,1.64,.32],[-28,-46,1.18,2.16],[-12,-46,1.08,5.02],
              [-37,-49,1.21,4.40],[-23,-56,1.26,1.18]];
            const grove=positions.map(([x,z,scale,rotation])=>
              [x,sampledHeight(ground.geometry,x,z),z,scale,rotation]);
            models.push(createSakura(uniforms,LIGHT,grove));
          }
          places.set(place,models);
        }
      }
      const models=places.get(place);
      applyDensity(models);
      terrain.add(...models);
    },
    dispose() {
      terrain.clear();
      for (const meshes of places.values()) {
        for (const mesh of meshes) {
          if (mesh.userData.dispose) { mesh.userData.dispose();continue; }
          if (mesh.isInstancedMesh) mesh.dispose();
          else mesh.geometry.dispose();
          mesh.material.uniforms.bottomMap?.value?.dispose();
          mesh.material.dispose();
        }
      }
      places.clear();
    },
  };
}
