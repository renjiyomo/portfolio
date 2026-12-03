import * as THREE from 'three';
import {createFaceMotion,eyeInk,eyeSurface} from './coda-face.js';
import {createRoomSketchbook} from './room-sketchbook.js';

const {clamp,lerp,smoothstep}=THREE.MathUtils;
const vector=(x,y,z)=>new THREE.Vector3(x,y,z);
const palette={
  mulberry:0x703454,rosewood:0x9f4269,raspberry:0xbf537e,rose:0xeb83a1,
  petal:0xf9b4bb,porcelain:0xffe4d6,apricot:0xffca92,butter:0xffe6af,
};
const colors=Object.fromEntries(Object.entries(palette).map(([name,hex])=>[name,new THREE.Color(hex)]));

function painted(geometry,paint) {
  const position=geometry.attributes.position;
  const rgb=[];
  const color=new THREE.Color();
  for (let i=0;i<position.count;i++) {
    paint(color,position.getX(i),position.getY(i),position.getZ(i));
    rgb.push(color.r,color.g,color.b);
  }
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  return geometry;
}

function turned(profile,depth=1) {
  const outline=new THREE.SplineCurve(profile.map(([x,y])=>new THREE.Vector2(x,y)));
  const rings=outline.getPoints(42).map(p=>new THREE.Vector2(Math.max(0,p.x),p.y));
  return new THREE.LatheGeometry(rings,64).scale(1,1,depth);
}

function wingOutline(upper) {
  const shape=new THREE.Shape();
  if (upper) {
    shape.moveTo(.005,-.030);
    shape.bezierCurveTo(.040,.101,.208,.292,.343,.308);
    shape.bezierCurveTo(.409,.316,.418,.250,.400,.170);
    shape.bezierCurveTo(.380,.077,.350,.025,.298,-.009);
    shape.bezierCurveTo(.224,-.057,.084,-.082,.005,-.030);
  } else {
    shape.moveTo(.009,.052);
    shape.bezierCurveTo(.128,.103,.320,.048,.326,-.057);
    shape.bezierCurveTo(.330,-.127,.251,-.235,.176,-.241);
    shape.bezierCurveTo(.104,-.244,.068,-.150,.037,-.075);
    shape.bezierCurveTo(.026,-.040,.005,.012,.009,.052);
  }
  return shape.getSpacedPoints(96).slice(0,-1);
}

// Both skins meet at the rolled edge. The pigment follows the curved panel,
// including its underside, so turning her around reveals a finished wing.
function wingGeometry(upper) {
  const edge=wingOutline(upper);
  const cx=upper ? .205 : .169,cy=upper ? .102 : -.079;
  const rings=38,n=edge.length;
  const positions=[],rgb=[],indices=[];
  const color=new THREE.Color();
  for (const face of [1,-1]) {
    const offset=positions.length/3;
    for (let j=0;j<=rings;j++) {
      const r=j/rings;
      for (const point of edge) {
        const x=lerp(cx,point.x,r), y=lerp(cy,point.y,r);
        const camber=-.34*x-.25*x*x+.023*Math.cos(11*x+4*y);
        const loft=.024*Math.sqrt(1-r*r);
        positions.push(x,y,camber+face*loft);
        const band=upper ? x+.63*y+.026*Math.cos(13*y) : x-.52*y;
        color.copy(upper ? colors.petal : colors.rose).lerp(colors.rosewood,smoothstep(band,.13,.45)*.76);
        // Rosy outer border, buttery transverse band and a plum-rimmed eyespot.
        color.lerp(colors.butter,1-smoothstep(Math.abs(band-(upper ? .307 : .242)),.027,.036));
        color.lerp(colors.mulberry,smoothstep(r,.85,.99)*.69);
        if (upper) {
          const d=Math.hypot((x-.311)/.050,(y-.183)/.062);
          color.lerp(colors.rosewood,1-smoothstep(d,.88,1.13));
          color.lerp(colors.apricot,1-smoothstep(d,.61,.82));
          color.lerp(colors.porcelain,1-smoothstep(d,.34,.55));
        } else {
          const dot=Math.min(Math.hypot(x-.197,y+.165),Math.hypot(x-.236,y+.127));
          color.lerp(colors.butter,1-smoothstep(dot,.009,.017));
        }
        rgb.push(color.r,color.g,color.b);
      }
    }
    for (let j=0;j<rings;j++) for (let i=0;i<n;i++) {
      const a=offset+j*n+i,b=offset+j*n+(i+1)%n,c=a+n,d=b+n;
      if (face===1) indices.push(a,c,b,b,c,d);
      else indices.push(a,b,c,b,d,c);
    }
  }
  // The sampled contour is clockwise. Orient each skin toward its outer face.
  indices.reverse();
  const mesh=new THREE.BufferGeometry();
  mesh.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  mesh.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  mesh.setIndex(indices);
  mesh.computeVertexNormals();
  return mesh;
}

export function createBlossom() {
  const root=new THREE.Group();
  root.name='Blossom';
  const sphere=new THREE.SphereGeometry(1,32,22);
  const cloth=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.80});
  const petal=new THREE.MeshStandardMaterial({color:palette.petal,roughness:.77});
  const velvet=new THREE.MeshStandardMaterial({color:palette.raspberry,roughness:.76});
  const plum=new THREE.MeshStandardMaterial({color:palette.mulberry,roughness:.68});
  const pollen=new THREE.MeshStandardMaterial({color:palette.butter,roughness:.61});
  const nectar=new THREE.MeshStandardMaterial({color:palette.apricot,roughness:.72});
  const blush=new THREE.MeshStandardMaterial({color:0xf291a1,roughness:.82});
  const iris=eyeInk();
  iris.uniforms.lid.value.setHex(0x653652);
  iris.uniforms.shadow.value.setHex(0x351c35);
  iris.uniforms.iris.value.setHex(0x995770);
  function add(parent,object,name,x=0,y=0,z=0) {
    object.name=name;object.position.set(x,y,z);parent.add(object);
    return object;
  }
  function joint(parent,name,x,y,z) {return add(parent,new THREE.Group(),name,x,y,z);}
  function mesh(parent,name,geo,material,x=0,y=0,z=0) {
    const object=new THREE.Mesh(geo,material);
    object.castShadow=true;object.receiveShadow=true;
    return add(parent,object,name,x,y,z);
  }
  function oval(parent,name,material,x,y,z,sx,sy,sz) {
    const part=mesh(parent,name,sphere,material,x,y,z);
    part.scale.set(sx,sy,sz);
    return part;
  }
  function stitch(parent,name,points,radius,material) {
    const path=new THREE.CatmullRomCurve3(points.map(p=>vector(...p)));
    return mesh(parent,name,new THREE.TubeGeometry(path,16,radius,7,false),material);
  }

  const body=joint(root,'Velvet body pivot',0,.130,0);
  const abdomen=turned([[0,0],[.16,.012],[.227,.052],[.247,.111],[.237,.184],[.205,.291],
    [.156,.351],[.083,.377],[0,.382]],.83);
  painted(abdomen,(color,x,y,z)=>{
    const hem=.086+.017*Math.cos(5*Math.atan2(x,z/.83));
    color.copy(colors.raspberry).lerp(colors.rosewood,1-smoothstep(y,.015,.219));
    color.lerp(colors.rose, .79*(1-smoothstep(Math.abs(y-hem),.013,.022)));
  });
  mesh(body,'Scalloped raspberry velvet',abdomen,cloth);

  const ruff=turned([[0,-.032],[.17,-.028],[.227,-.009],[.234,.014],[.198,.045],[.165,.059],[0,.063]],.87);
  const rp=ruff.attributes.position;
  for (let i=0;i<rp.count;i++) {
    const x=rp.getX(i),z=rp.getZ(i),angle=Math.atan2(x,z/.87);
    const lobe=(.5+.5*Math.cos(7*angle))*smoothstep(Math.hypot(x,z/.87),.07,.20);
    rp.setY(i,rp.getY(i)-lobe*.038);
  }
  ruff.computeVertexNormals();
  painted(ruff,(c,x,y)=>c.copy(colors.apricot).lerp(colors.porcelain,smoothstep(y,-.068,.017)));
  mesh(body,'Seven-petal moth ruff',ruff,cloth,0,.330,0);
  oval(body,'Golden ruff button',pollen,0,.243,.187,.020,.022,.011);

  const head=joint(body,'Round cheek pivot',0,.491,.023);
  const hx=.305,hy=.244,hz=.235;
  const headGeo=new THREE.SphereGeometry(1,80,56).scale(hx,hy,hz);
  painted(headGeo,(c,x,y,z)=>{
    c.copy(colors.rose).lerp(colors.petal,smoothstep(y,-hy,hy)*.58);
    const patch=Math.hypot(x/.268,(y+.028)/.195);
    c.lerp(colors.porcelain,(1-smoothstep(patch,.78,1.06))*smoothstep(z,.035,.103));
  });
  mesh(head,'Rose hood and vanilla face',headGeo,cloth);
  function cheekPoint(x,y,lift=0) {
    return [x,y,hz*Math.sqrt(Math.max(0,1-(x/hx)**2-(y/hy)**2))+lift];
  }
  const smile=stitch(head,'Embroidered smile',[[-.026,-.039],[-.014,-.048],[.001,-.050],[.016,-.046],[.026,-.036]]
    .map(([x,y])=>cheekPoint(x,y,.004)),.0047,plum);
  for (const side of [-1,1]) {
    const eye=mesh(head,'Flush plum eye',eyeSurface(cheekPoint,side*.105,.021),iris);
    eye.castShadow=false;eye.receiveShadow=false;
    // Two tiny stitches sweep outward from each eye.
    const brow=[[.075,.099],[.093,.105],[.111,.103]].map(([x,y])=>cheekPoint(side*x,y,.003));
    stitch(head,'Tapered brow stitch',brow,.0035,plum);
    const patch=oval(head,'Strawberry cheek',blush,...cheekPoint(side*.166,-.044,.001),.036,.016,.0055);
    patch.rotation.set(.17,side*.46,side*.15);
    for (const [x,y] of [[.152,-.041],[.169,-.047]]) {
      oval(head,'Pollen freckle',pollen,...cheekPoint(side*x,y,.007),.0036,.0029,.0023);
    }
  }

  const feelers=[];
  for (const side of [-1,1]) {
    const feeler=joint(head,'Spring antenna',side*.102,.215,-.013);
    stitch(feeler,'Wine-colored filament',[[0,0,0],[side*.018,.057,-.016],[side*.046,.101,-.010],[side*.078,.141,.002]],.0076,plum);
    const plume=oval(feeler,'Golden paddle tip',nectar,side*.081,.142,.002,.019,.040,.017);
    plume.rotation.z=-side*.63;
    const tip=oval(feeler,'Pale pollen cap',pollen,side*.095,.165,.003,.013,.017,.013);
    tip.rotation.z=-side*.61;
    feelers.push(feeler);
  }
  // A tiny five-petal pin is worn on just one side of her hood.
  const pin=joint(head,'Apricot primrose pin',.226,.135,.100);
  pin.rotation.set(-.39,.68,-.13);
  for (let j=0;j<5;j++) {
    const angle=j*2*Math.PI/5;
    const petalMesh=oval(pin,'Primrose petal',pollen,Math.sin(angle)*.022,Math.cos(angle)*.022,.005,.013,.020,.008);
    petalMesh.rotation.z=-angle;
  }
  oval(pin,'Primrose center',nectar,0,0,.014,.011,.011,.006);

  const wings=[],hands=[],feet=[],grips=[];
  const forewing=wingGeometry(true),hindwing=wingGeometry(false);
  const armGeo=turned([[0,-.181],[.037,-.175],[.059,-.138],[.067,-.080],[.060,-.026],[.043,.012],[0,.023]],.78);
  const slipperGeo=turned([[0,0],[.069,.002],[.087,.009],[.094,.025],[.090,.046],
    [.075,.065],[.042,.078],[0,.080]],1.40);
  painted(slipperGeo,(c,x,y,z)=>c.copy(colors.mulberry).lerp(colors.rosewood,smoothstep(y,.012,.026))
    .lerp(colors.rose,smoothstep(z,.027,.122)*.63));
  for (const side of [-1,1]) {
    const hinge=joint(body,'Double wing hinge',side*.127,.357,-.115);
    const lower=mesh(hinge,'Scalloped hindwing',hindwing,cloth,side*.008,-.015,-.027);
    const upper=mesh(hinge,'Painted forewing',forewing,cloth,0,0,0);
    lower.scale.x=side;upper.scale.x=side;
    wings.push(hinge);
    const hand=joint(body,'Velvet mitt pivot',side*.217,.260,.020);
    mesh(hand,'Rounded petal mitten',armGeo,petal);
    hands.push(hand);
    grips.push(joint(hand,'Mitten grip',side*.004,-.145,.017));
    const foot=joint(root,'Slipper pivot',side*.117,.040,.036);
    mesh(foot,'Mulberry slipper',slipperGeo,cloth,0,-.040,.028);
    oval(foot,'Soft ankle',velvet,0,.053,-.009,.065,.076,.068);
    feet.push(foot);
  }

  const book=createRoomSketchbook(root,{y:.219,z:.257});
  let wingSpread=0,wingLift=0,sleepDepth=0,wingFold=0;
  function pose({hips=.322,squash=0,lean=0,tilt=0,headNod=0,headTurn=0,
      steps=[],gesture=[],sit=0,reading=0,time=0,sleep=0,workout=0,reach=0,toss=0,tossTurn=0}={}) {
    const compression=clamp(squash+.12*sit+.1*reach,-.10,.32);
    body.position.set(.173*sleep,lerp(.130+hips-.322-.092*sit-.064*reach,.212,sleep),-.020*sit);
    body.scale.set((1+compression*.57)*(1-.13*sleep),1-compression,(1+compression*.32)*(1-.075*sleep));
    body.rotation.set(.38*lean+.30*reach-.41*sleep,tossTurn,tilt+1.20*sleep);
    head.rotation.set(.47*headNod+.15*reading,headTurn*.68,-.50*tilt);
    sleepDepth=sleep;
    wingFold=Math.max(sit,sleep);
    const bothArmsLifted=Math.min(gesture[0]?.[2] ?? 0,gesture[1]?.[2] ?? 0);
    wingSpread=clamp(Math.max(0,-squash)*3+bothArmsLifted*.85+(gesture[2] ?? 0)*.29+Math.abs(tilt)*1.1,0,1)*(1-wingFold);
    wingLift=.84*lean+.07*reading;
    book.pose(reading,time);
    for (let i=0;i<2;i++) {
      const side=i===0 ? -1 : 1;
      const movement=gesture[i] ?? [];
      const step=steps[i] ?? {};
      const curl=workout*(.5-.5*Math.cos(time*6.3+i*Math.PI));
      hands[i].rotation.set(.045+(step.swing ?? 0)*.61+(movement[0] ?? 0)*.70-1.12*reading
        -.65*reach-1.73*curl-(i===1 ? toss : 0)+.13*sleep, (movement[5] ?? 0)*.31,
        side*(.20+(movement[2] ?? 0)*.98+(movement[4] ?? 0)*.47-.34*reading-.29*sleep));
      const pitch=lerp(step.pitch ?? 0,-.11,sleep);
      const soleClearance=Math.abs(Math.sin(pitch))*.14;
      feet[i].position.set(lerp(side*(.117+(step.out ?? 0)),.267+.068*side,sleep),
        lerp(.040+Math.max(step.y ?? 0,soleClearance),.108+.018*side,sleep),
        lerp(.036+(step.z ?? 0)+sit*.026,side*.087,sleep));
      feet[i].rotation.set(pitch,lerp(side*.075,1.30+side*.13,sleep),-.13*sleep);
    }
  }
  const expression=createFaceMotion();
  function animateFace(now,calm=false) {
    const face=expression(now,calm);
    iris.uniforms.blink.value=Math.max(sleepDepth,face.blink);
    iris.uniforms.gaze.value=face.gaze*(1-sleepDepth);
    smile.scale.y=1+.050*face.smile;
    const breath=calm ? 0 : Math.sin(now*.0027);
    for (let i=0;i<2;i++) {
      const side=i===0 ? -1 : 1;
      // Seated wings rest against her sides to clear chair backs and bed linens.
      const quietBreath=breath*(1-wingFold);
      wings[i].position.set(lerp(side*lerp(.127,.112,wingFold),.10,sleepDepth),
        lerp(.357,.06,sleepDepth),lerp(lerp(-.115,-.070,wingFold),-side*.058,sleepDepth));
      wings[i].scale.set(lerp(lerp(1,.68,wingFold),.57,sleepDepth),
        lerp(lerp(1,.78,wingFold),.65,sleepDepth),lerp(lerp(1,.69,wingFold),.45,sleepDepth));
      wings[i].rotation.y=lerp(side*(.43-.45*wingSpread+.038*quietBreath-.69*wingFold),Math.PI*.5,sleepDepth);
      wings[i].rotation.z=side*(.04+.13*wingSpread+.014*quietBreath+wingLift*.16-.25*wingFold)*(1-sleepDepth);
      feelers[i].rotation.set(.68*sleepDepth,0,side*(-.025+.072*wingSpread+.024*quietBreath-.38*sleepDepth));
    }
    return face.wait;
  }
  pose();animateFace(0,true);
  function dispose() {
    const materials=new Set(),geometries=new Set();
    root.traverse(node=>{if (node.isMesh) {materials.add(node.material);geometries.add(node.geometry);}});
    geometries.forEach(geo=>geo.dispose());
    materials.forEach(material=>material.dispose());
  }
  return {root,grips,pose,animateFace,dispose};
}
