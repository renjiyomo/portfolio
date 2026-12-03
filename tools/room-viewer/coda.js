import * as THREE from 'three';
import {createFaceMotion,eyeInk,eyeSurface} from './coda-face.js';
import {createRoomSketchbook} from './room-sketchbook.js';

const {smoothstep,clamp}=THREE.MathUtils;
const vector=(x,y,z)=>new THREE.Vector3(x,y,z);
const trimGeometry=new THREE.SphereGeometry(1,22,15);
const flankGeometry=new THREE.SphereGeometry(1,33,22);
const forward=vector(0,1,0);
const ankleHeight=.065;

function profileGeometry(profile,depth=1){
  const curve=new THREE.SplineCurve(profile.map(([r,y])=>new THREE.Vector2(r,y)));
  const points=curve.getPoints(31).map(p=>new THREE.Vector2(Math.max(p.x,0),p.y));
  return new THREE.LatheGeometry(points,36).scale(1,1,depth);
}

function bodyGeometry(){
  const outline=new THREE.SplineCurve([
    [0,.009],[.163,.016],[.252,.043],[.313,.102],[.353,.202],[.357,.329],
    [.342,.451],[.298,.574],[.229,.667],[.141,.719],[.069,.739],[0,.744],
  ].map(([x,y])=>new THREE.Vector2(x,y)));
  const levels=outline.getPoints(84);
  const sectors=104;
  const geometry=new THREE.LatheGeometry(levels,sectors);
  const position=geometry.attributes.position;
  const paint=[];
  const jade=new THREE.Color(0x44997d),lime=new THREE.Color(0xafdca5);
  const belly=new THREE.Color(0xeae7b2),spot=new THREE.Color(0xf2c782);
  const shadow=new THREE.Color(0x489e83);
  const pollen=[[.22,.20],[.252,.29],[.29,.39],[-.28,.26],[-.252,.19]];
  for (let i=0;i<position.count;i++) {
    let x=position.getX(i),y=position.getY(i),z=position.getZ(i);
    const theta=Math.atan2(x,z);
    const amplitude=(Math.sin(theta*2.0+y*5)*.012+Math.sin(theta*3.0-.41)*.012)*Math.sin(Math.PI*y/.84);
    const crown=.020*Math.sin(theta*2.0+.43)*smoothstep(y,.57,.82)*(1-smoothstep(y,.80,.825));
    x=x*(1+amplitude)+.031*smoothstep(y,.37,.74);
    z=z*(.82+amplitude);
    y+=crown;
    position.setXYZ(i,x,y,z);
    const color=jade.clone().lerp(lime,smoothstep(y,.030,.74)*.94);
    color.lerp(shadow,(1-smoothstep(z,-.22,.19))*.11);
    const curve=((x+.010)/.227)**2+((y-.268)/.171)**2+.056*Math.cos(x*19-y*8);
    const patch=(1-smoothstep(curve,.77,1.055))*smoothstep(z,.105,.197);
    color.lerp(belly,patch*.70);
    for (const [cx,cy] of pollen) {
      const d=((x-cx)/.014)**2+((y-cy)/.010)**2;
      const mark=(1-smoothstep(d,.18,1.1))*smoothstep(z,.015,.11);
      color.lerp(spot,mark*.81);
    }
    // A cluster of paler seed marks gives the back its own detail.
    const seed=Math.min(
      ((x+.032)/.039)**2+((y-.494)/.052)**2,
      ((x-.022)/.028)**2+((y-.436)/.044)**2,
      ((x+.064)/.025)**2+((y-.419)/.034)**2);
    color.lerp(lime,(1-smoothstep(seed,.64,1.05))*(1-smoothstep(z,-.14,-.095))*.61);
    paint.push(color.r,color.g,color.b);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(paint,3));
  geometry.computeVertexNormals();
  const normal=geometry.attributes.normal;
  const shared=vector(0,0,0),other=vector(0,0,0);
  for (let i=0;i<levels.length;i++) {
    const end=sectors*levels.length+i;
    shared.fromBufferAttribute(normal,i).add(other.fromBufferAttribute(normal,end)).normalize();
    normal.setXYZ(i,shared.x,shared.y,shared.z);
    normal.setXYZ(end,shared.x,shared.y,shared.z);
  }
  return geometry;
}

export function createCoda() {
  const root=new THREE.Group();
  root.name='Coda';
  const tint=(color,roughness=.79)=>new THREE.MeshStandardMaterial({color,roughness});
  const green=tint(0x62ba91,.63);
  const dark=tint(0x298875,.74);
  const finEdge=tint(0x9ed8a4,.74);
  const coral=tint(0xf29b83,.66);
  const peach=tint(0xf7bb94,.67);
  const toe=tint(0xd98170,.78);
  const blush=tint(0xdd8c79,.87);
  const espresso=tint(0x22332c,.48);
  const lip=tint(0x3d6250,.81);
  function set(parent,object,name,x=0,y=0,z=0){
    object.name=name;object.position.set(x,y,z);parent.add(object);return object;
  }
  function joint(parent,name,x,y,z){return set(parent,new THREE.Group(),name,x,y,z);}
  function surface(parent,name,geometry,material,x,y,z){
    const mesh=new THREE.Mesh(geometry,material);mesh.castShadow=true;mesh.receiveShadow=true;
    return set(parent,mesh,name,x,y,z);
  }
  function oval(parent,name,material,x,y,z,sx,sy,sz,big=false){
    const mesh=surface(parent,name,big ? flankGeometry : trimGeometry,material,x,y,z);
    mesh.scale.set(sx,sy,sz);
    return mesh;
  }
  function stitch(parent,name,material,points,radius){
    const path=new THREE.CatmullRomCurve3(points.map(p=>vector(...p)));
    return surface(parent,name,new THREE.TubeGeometry(path,14,radius,7,false),material,0,0,0);
  }

  const body=joint(root,'Squash pivot',0,.135,0);
  const core=bodyGeometry();
  const coat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.65});
  surface(body,'Continuous mochi body',core,coat,0,0,0);
  const face=joint(body,'Face',.015,.448,.014);
  // Embed small details against the actual body surface. They remain attached
  // when the same parent scales for a squash or stretch.
  const contour=new THREE.Mesh(core,coat);
  const ray=new THREE.Raycaster();
  const origin=vector(0,0,0);
  const inward=vector(0,0,-1);
  function facialPoint(x,y,offset=0) {
    ray.set(origin.set(face.position.x+x,face.position.y+y,1),inward);
    const hit=ray.intersectObject(contour,false)[0];
    return [x,y,(hit?.point.z ?? .248)-face.position.z+offset];
  }
  const ink=eyeInk();
  for (const side of [-1,1]) {
    const eye=surface(face,'Surface-fitted eye',eyeSurface(facialPoint,side*.106,.023),ink,0,0,0);
    eye.castShadow=false;
    eye.receiveShadow=false;
    const cheek=joint(face,'Cheek',...facialPoint(side*.164,-.047,.0015));
    cheek.rotation.y=side*.56;
    oval(cheek,'Warm blush',blush,0,0,.003,.041,.017,.0042);
    for (const [x,y] of [[-.011,.001],[.002,.004],[.014,0]]) {
      oval(cheek,'Cheek dot',peach,x,y,.010,.0030,.0030,.0016);
    }
    const brow=[[-.018,.084],[.0,.094],[.020,.089]]
      .map(([x,y])=>facialPoint(side*.106+x*side,y,.0029));
    stitch(face,'Short raised brow',lip,brow,.0039);
  }
  const smilePoints=[[-.034,-.038],[-.018,-.052],[0,-.056],[.018,-.052],[.034,-.038]]
    .map(([x,y])=>facialPoint(x,y,.007));
  const smile=stitch(face,'Little smile',espresso,smilePoints,.0056);
  const openMouth=joint(face,'Open smile',...facialPoint(0,-.043,.008));
  openMouth.visible=false;
  oval(openMouth,'Mouth',espresso,0,-.001,.001,.025,.016,.0043);
  oval(openMouth,'Tongue',blush,0,-.009,.004,.012,.006,.0016);
  const faceMotion=createFaceMotion();
  let gestureSmile=false;
  let idleSmile=0;
  let sleepDepth=0;
  function updateSmile() {
    const grin=gestureSmile ? 1 : idleSmile;
    smile.visible=grin<=.52;
    openMouth.visible=grin>.52;
    openMouth.scale.y=.59+.41*grin;
  }
  function animateFace(now,calm) {
    const expression=faceMotion(now,calm);
    ink.uniforms.blink.value=Math.max(expression.blink,sleepDepth);
    ink.uniforms.gaze.value=expression.gaze*(1-sleepDepth);
    idleSmile=expression.smile*(1-sleepDepth);
    updateSmile();
    return expression.wait;
  }

  const crest=joint(body,'Seedling crest pivot',.048,.713,-.023);
  const leaf=profileGeometry([[0,-.014],[.027,-.002],[.045,.038],[.050,.069],[.034,.108],[0,.131]],.67);
  const left=surface(crest,'Tall coral seed',leaf,coral,-.029,0,0);
  left.rotation.set(-.15,.36,.35);
  const right=surface(crest,'Small apricot seed',leaf,peach,.026,.006,.006);
  right.scale.set(.82,.77,.90);
  right.rotation.set(.12,.12,-.63);
  const dimple=oval(crest,'Seed base',finEdge,0,-.002,0,.070,.023,.049);
  dimple.rotation.y=.21;
  const leaflet=surface(crest,'Mint sprout',leaf,finEdge,.011,.005,-.024);
  leaflet.scale.set(.68,.82,.68);
  leaflet.rotation.set(-.71,.72,-.41);

  const fins=[],feet=[],grips=[];
  const finGeometry=profileGeometry([[0,-.228],[.040,-.219],[.066,-.179],[.077,-.113],
    [.075,-.054],[.054,.014],[0,.044]],.77);
  const soleGeometry=profileGeometry([[0,-.064],[.075,-.064],[.101,-.054],[.115,-.038],[.113,-.020],
    [.094,-.010],[0,-.008]],1.48);
  for (const side of [-1,1]) {
    const fin=joint(body,'Flipper pivot',side*.286,.337,.015);
    const pad=surface(fin,'Rounded flipper',finGeometry,green,side*.014,-.004,0);
    pad.rotation.z=side*.12;
    const line=oval(fin,'Flipper tip tint',finEdge,side*.024,-.139,.044,.035,.065,.010);
    line.rotation.z=side*.13;
    fins.push(fin);
    grips.push(joint(fin,'Flipper grip',side*.016,-.165,.038));
    const connector=oval(root,'Soft ankle',dark,side*.142,.126,.019,.075,.102,.076);
    const foot=joint(root,'Paddle foot',side*.142,ankleHeight,.022);
    surface(foot,'Flat sole',soleGeometry,toe,0,0,.047);
    oval(foot,'Apricot paddle',coral,0,.004,.055,.107,.047,.154,true);
    oval(foot,'Soft toe accent',peach,0,-.007,.127,.091,.031,.079);
    feet.push({side,foot,connector});
  }

  const book=createRoomSketchbook(root);

  function pose({hips=.322,squash=0,lean=0,tilt=0,headNod=0,steps,gesture,sit=0,reading=0,time=0,
    sleep=0,workout=0,reach=0,toss=0,tossTurn=0}) {
    // Keep the body's lowest point above the planted paws while letting the
    // whole silhouette compress, stretch, and wobble as one soft shape.
    const bow=smoothstep(lean,.255,.61);
    const compression=clamp(squash*1.16+bow*.22+sit*.12+reach*.20,-.105,.36);
    const breathing=1+.005*sleep*Math.sin(time*2.4);
    body.position.set(.213*sleep,THREE.MathUtils.lerp(.135+(hips-.322)-.111*sit-.084*reach,.210,sleep),-.026*sit);
    body.scale.set((1+compression*.68)*breathing*(1-.44*sleep),(1-compression)*(1+.044*sleep),
      (1+compression*.56)*breathing);
    body.rotation.set(lean*.45-.075*sit+.235*reading+.38*reach-.40*sleep,tossTurn,tilt*1.55+sleep*1.28);
    crest.rotation.set(-lean*.43-headNod*.29,0,-tilt*2.20);
    left.rotation.z=.35+compression*.61;
    right.rotation.z=-.63-compression*.73;
    leaflet.rotation.x=-.71+lean*.55+tilt*.34;
    gestureSmile=gesture[2]>.47 && (gesture[0][2]>1.0 || gesture[1][2]>.9);
    sleepDepth=smoothstep(sleep,.15,.78);
    updateSmile();

    book.pose(reading,time);

    body.updateMatrix();
    for (const [i,{side,foot,connector}] of feet.entries()) {
      const step=steps[i],motion=gesture[i];
      const fin=fins[i];
      fin.position.x=side*(.286-.102*sleep);
      fin.position.y=.337-.099*sleep;
      const pitch=step.pitch*(1-sleep)-.34*sleep;
      const curl=workout*(.5-.5*Math.cos(time*6.3+i*Math.PI));
      const throwArm=i===1 ? toss : 0;
      fin.rotation.set(.04+step.swing*.59+motion[0]*.63-.98*reading-.64*reach-1.91*curl-throwArm,
        motion[5]*.38,side*(.27+motion[2]*.83+motion[4]*.56-.56*reading+.18*workout-.39*sleep-.12*throwArm));
      fin.scale.y=1-(Math.abs(motion[4])*.033);
      // A rotated toe cannot pull the sole through the floor during a swing.
      const soleClearance=Math.abs(Math.sin(pitch))*.085;
      foot.position.set(THREE.MathUtils.lerp(side*(.145+step.out),.307+side*.048,sleep),
        ankleHeight+Math.max(step.y,soleClearance)+.024*sleep,THREE.MathUtils.lerp(.023+step.z,side*.115,sleep));
      foot.rotation.set(pitch,side*.076+sleep*1.29,0);
      const top=vector(side*.144,.091,.016).applyMatrix4(body.matrix);
      const bottom=foot.position.clone().add(vector(0,.020,-.002));
      const path=top.clone().sub(bottom);
      connector.position.copy(top).add(bottom).multiplyScalar(.5);
      connector.quaternion.setFromUnitVectors(forward,path.clone().normalize());
      connector.scale.y=path.length()*.65+.025;
    }
  }

  function dispose() {
    const geometries=new Set(),materials=new Set();
    root.traverse(object=>{
      if (!object.isMesh) return;
      if (object.geometry!==trimGeometry && object.geometry!==flankGeometry) geometries.add(object.geometry);
      materials.add(object.material);
    });
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  }
  return {root,grips,pose,animateFace,dispose};
}
