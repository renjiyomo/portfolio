import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export const avatarSize={height:1.19,radius:.30,walkSpeed:1.15,runSpeed:2.0,jumpHeight:.32};
export const leg={thigh:.169,shin:.161,ankle:.071};

const v=(x,y,z)=>new THREE.Vector3(x,y,z);
const ball=new THREE.SphereGeometry(1,32,24);
const trimBall=new THREE.SphereGeometry(1,12,8);
const legSides=14;
const legRings=16;

function trouserTube() {
  const nodes=(legRings+1)*legSides;
  const shape=new THREE.BufferGeometry();
  const position=new THREE.BufferAttribute(new Float32Array(nodes*3),3).setUsage(THREE.DynamicDrawUsage);
  const normal=new THREE.BufferAttribute(new Float32Array(nodes*3),3).setUsage(THREE.DynamicDrawUsage);
  const indices=[];
  for (let ring=0;ring<legRings;ring++) for (let side=0;side<legSides;side++) {
    const a=ring*legSides+side,b=ring*legSides+(side+1)%legSides;
    indices.push(a,a+legSides,b,b,a+legSides,b+legSides);
  }
  shape.setAttribute('position',position);
  shape.setAttribute('normal',normal);
  shape.setIndex(indices);
  return shape;
}

function fitTrouser(tube,curve,hip,knee,ankle) {
  const [top,thigh,middle,shin,foot]=curve.points;
  top.copy(hip).lerp(knee,-.13);
  thigh.copy(hip).lerp(knee,.36);
  middle.copy(knee);
  shin.copy(knee).lerp(ankle,.61);
  foot.copy(knee).lerp(ankle,.98);
  const p=tube.attributes.position,n=tube.attributes.normal;
  const center=v(0,0,0),tangent=v(0,0,0),sideAxis=v(0,0,0),other=v(0,0,0);
  for (let row=0;row<=legRings;row++) {
    const t=row/legRings;
    curve.getPoint(t,center);
    curve.getTangent(t,tangent);
    sideAxis.set(1,0,0).addScaledVector(tangent,-tangent.x).normalize();
    other.crossVectors(sideAxis,tangent).normalize();
    const thickness=(.077-.024*t)+.006*Math.sin(t*Math.PI)-.004*Math.exp(-((t-.55)**2)*96);
    for (let k=0;k<legSides;k++) {
      const a=k/legSides*Math.PI*2;
      const x=Math.cos(a),z=Math.sin(a);
      const vertex=row*legSides+k;
      const depth=thickness*(.91+.04*Math.cos(a*3.+t*8));
      p.setXYZ(vertex,center.x+sideAxis.x*x*thickness+other.x*z*depth,
        center.y+sideAxis.y*x*thickness+other.y*z*depth,center.z+sideAxis.z*x*thickness+other.z*z*depth);
      n.setXYZ(vertex,sideAxis.x*x+other.x*z,sideAxis.y*x+other.y*z,sideAxis.z*x+other.z*z);
    }
  }
  p.needsUpdate=true;
  n.needsUpdate=true;
}

export function createAvatar() {
  const root=new THREE.Group();
  root.name='Fig';
  // Geometry and materials are independent of the room and the input system.
  const pigment=(color,roughness=.84)=>new THREE.MeshStandardMaterial({color,roughness});
  const colors={
    olive:pigment(0x829c66),rib:pigment(0x586e46),seam:pigment(0xaeb786),
    skin:pigment(0xeab18b,.67),lid:pigment(0x724435,.80),blush:pigment(0xdd846f,.93),
    shine:pigment(0xfff7df,.42),ink:pigment(0x241913,.40),
    hair:pigment(0x51342b,.59),top:pigment(0x654334,.59),hairline:pigment(0x79503a,.66),
    cream:pigment(0xf0ddbc),lace:pigment(0xffefd1),sole:pigment(0xa98c67),
    dark:pigment(0x414b4a),pants:pigment(0x586464),metal:pigment(0xc69a56,.45),
    bag:pigment(0xaa6040),strap:pigment(0x7f573b),bagEdge:pigment(0xcd8a58),
  };
  function set(parent,child,name,x=0,y=0,z=0) {
    child.name=name;
    child.position.set(x,y,z);
    parent.add(child);
    return child;
  }
  function group(parent,name,x,y,z) {
    return set(parent,new THREE.Group(),name,x,y,z);
  }
  function mesh(parent,name,geometry,material,x,y,z) {
    const m=new THREE.Mesh(geometry,material);
    m.castShadow=true;m.receiveShadow=true;
    return set(parent,m,name,x,y,z);
  }
  function oval(parent,name,material,x,y,z,sx,sy,sz) {
    const m=mesh(parent,name,Math.max(sx,sy,sz)<.08 ? trimBall : ball,material,x,y,z);
    m.scale.set(sx,sy,sz);
    return m;
  }
  function pipe(parent,name,material,points,radius,segments=16) {
    const path=new THREE.CatmullRomCurve3(points.map(p=>v(...p)));
    return mesh(parent,name,new THREE.TubeGeometry(path,segments,radius,7,false),material,0,0,0);
  }
  function form(parent,name,material,outline,x,y,z,depth=1) {
    const curve=new THREE.SplineCurve(outline.map(([r,h])=>new THREE.Vector2(r,h)));
    const points=curve.getPoints(36).map(p=>new THREE.Vector2(Math.max(p.x,0),p.y));
    const shape=new THREE.LatheGeometry(points,40);
    shape.scale(1,1,depth);
    return mesh(parent,name,shape,material,x,y,z);
  }
  function softShape(parent,name,material,s,x,y,z,bevel=.012) {
    const g=new THREE.ExtrudeGeometry(s,{depth:.016,bevelEnabled:true,bevelSegments:3,
      steps:1,bevelThickness:bevel,bevelSize:bevel,curveSegments:15});
    return mesh(parent,name,g,material,x,y,z);
  }
  function roundedLabel(parent,name,material,w,h,r,x,y,z) {
    const l=-w/2,b=-h/2,s=new THREE.Shape();
    s.moveTo(l+r,b);s.lineTo(l+w-r,b);s.quadraticCurveTo(l+w,b,l+w,b+r);
    s.lineTo(l+w,b+h-r);s.quadraticCurveTo(l+w,b+h,l+w-r,b+h);
    s.lineTo(l+r,b+h);s.quadraticCurveTo(l,b+h,l,b+h-r);
    s.lineTo(l,b+r);s.quadraticCurveTo(l,b,l+r,b);
    return softShape(parent,name,material,s,x,y,z,r*.4);
  }
  const body=group(root,'Pelvis and torso',0,.322,0);
  form(body,'Canvas trouser rise',colors.dark,[[0,-.073],[.124,-.066],[.171,-.033],[.176,.015],
    [.148,.076],[0,.083]],0,0,-.010,.81);
  form(body,'Sage fleece pullover',colors.olive,[[0,-.001],[.144,.004],[.184,.027],[.201,.084],
    [.211,.159],[.204,.230],[.186,.274],[.137,.304],[.088,.313],[0,.322]],0,0,.003,.78);
  form(body,'Rib-knit lower hem',colors.rib,[[0,0],[.174,0],[.187,.01],[.185,.034],[.164,.039],[0,.042]],
    0,.012,.002,.79);
  for (let i=0;i<36;i++) {
    const a=i*Math.PI/18;
    oval(body,'Hem rib',colors.olive,Math.cos(a)*.185,.035,.002+Math.sin(a)*.146,.0024,.010,.0024);
  }
  const pocket=new THREE.Shape();
  pocket.moveTo(-.107,-.037);pocket.quadraticCurveTo(0,-.055,.107,-.037);
  pocket.lineTo(.092,.008);pocket.quadraticCurveTo(.074,.043,.047,.041);
  pocket.lineTo(-.047,.041);pocket.quadraticCurveTo(-.077,.041,-.092,.008);pocket.closePath();
  softShape(body,'Kangaroo pocket',colors.olive,pocket,0,.092,.154,.004);
  for (const side of [-1,1]) {
    pipe(body,'Pocket binding',colors.seam,[[side*.064,.127,.176],[side*.086,.112,.178],
      [side*.100,.082,.178]],.0034,9);
    pipe(body,'Cotton lacing',colors.cream,[[side*.041,.297,.111],[side*.045,.265,.151],
      [side*.059,.219,.169],[side*.054,.194,.171]],.0042);
    oval(body,'Drawcord tip',colors.metal,side*.054,.193,.171,.005,.011,.005);
  }
  // The four-petal embroidery is Fig's own insignia.
  const badge=group(body,'Stitched pocket insignia',.114,.217,.145);
  badge.rotation.y=.48;
  for (let i=0;i<4;i++) {
    const theta=i*Math.PI/2;
    const petal=oval(badge,'Satin petal stitch',colors.cream,Math.cos(theta)*.011,Math.sin(theta)*.011,0,.009,.0040,.0025);
    petal.rotation.z=theta;
  }
  oval(badge,'Satin center stitch',colors.metal,0,0,.002,.0037,.0037,.003);

  const pack=group(body,'Mini canvas daypack',0,.165,-.171);
  oval(pack,'Padded pack',colors.bag,0,-.018,-.013,.141,.147,.079);
  oval(pack,'Rounded flap',colors.bagEdge,0,.059,-.057,.137,.067,.041);
  const tag=roundedLabel(pack,'Pack tab',colors.strap,.037,.064,.008,0,.030,-.106);
  tag.rotation.y=Math.PI;
  oval(pack,'Brass snap',colors.metal,0,.014,-.115,.0086,.0086,.005);
  const packPocket=roundedLabel(pack,'Pack outer pocket',colors.bagEdge,.173,.069,.019,0,-.074,-.092);
  packPocket.rotation.y=Math.PI;
  pipe(pack,'Pack carry loop',colors.strap,[[-.031,.102,-.013],[-.024,.144,-.025],[.026,.145,-.027],
    [.035,.104,-.012]],.0095);
  for (const side of [-1,1]) {
    pipe(body,'Padded shoulder strap',colors.strap,[[side*.078,.253,-.144],[side*.121,.304,-.085],
      [side*.131,.295,.032],[side*.142,.249,.112],[side*.153,.179,.125],[side*.172,.079,.042],
      [side*.105,.068,-.151]],.013,25);
    const buckle=roundedLabel(body,'Strap adjuster',colors.metal,.024,.036,.006,side*.144,.21,.129);
    buckle.rotation.y=side*.24;
  }
  oval(body,'Folded hood outer roll',colors.rib,0,.290,-.042,.143,.057,.125);
  oval(body,'Folded hood lining',colors.olive,0,.303,-.038,.121,.044,.105);
  oval(body,'Neck',colors.skin,0,.324,.019,.080,.057,.073);
  const head=group(body,'Head pivot',0,.327,.022);
  const headCenter=.210;
  oval(head,'Round face',colors.skin,0,headCenter,.015,.266,.241,.218);
  for (const side of [-1,1]) {
    const ear=oval(head,'Ear',colors.skin,side*.247,.174,.026,.041,.058,.032);
    ear.rotation.z=side*.22;
    oval(head,'Ear fold',colors.blush,side*.259,.174,.053,.018,.028,.0066).rotation.z=side*.24;
  }
  const hairShape=new THREE.BufferGeometry(),hairPoints=[],hairIndices=[];
  for (let row=0;row<=23;row++) for (let i=0;i<=64;i++) {
    const theta=i/64*Math.PI*2;
    const front=Math.pow((1+Math.cos(theta))*.5,1.55);
    const hairline=2.36-front*(1.13+.13*Math.sin(theta*3.9+.20));
    const phi=(row+.005)/23.005*hairline;
    const curl=1+.008*Math.cos(theta*7+phi*3)+.009*Math.sin(theta*11-phi*2);
    hairPoints.push(.274*Math.sin(theta)*Math.sin(phi)*curl,
      headCenter+.253*Math.cos(phi),.012+.226*Math.cos(theta)*Math.sin(phi)*curl);
    const k=row*65+i;
    if (row<23 && i<64) hairIndices.push(k,k+1,k+65,k+1,k+66,k+65);
  }
  hairShape.setAttribute('position',new THREE.Float32BufferAttribute(hairPoints,3));
  hairShape.setIndex(hairIndices);
  hairShape.computeVertexNormals();
  // The profile wraps behind the ears and curves up into an asymmetric part.
  colors.hair.side=THREE.DoubleSide;
  mesh(head,'Continuous hair cap',hairShape,colors.hair,0,0,0);
  function lock(name,points,widths,material) {
    const curve=new THREE.CatmullRomCurve3(points.map(p=>v(...p)));
    const frames=curve.computeFrenetFrames(20,false),vertices=[],indices=[];
    for (let i=0;i<=20;i++) {
      const t=i/20,position=curve.getPointAt(t);
      const u=t*3,j=Math.min(2,Math.floor(u));
      const width=THREE.MathUtils.lerp(widths[j],widths[j+1],u-j);
      for (let k=0;k<12;k++) {
        const angle=k/12*Math.PI*2;
        const p=position.clone().addScaledVector(frames.normals[i],width*Math.cos(angle))
          .addScaledVector(frames.binormals[i],width*.64*Math.sin(angle));
        vertices.push(p.x,p.y,p.z);
        if (i<20) {
          const a=i*12+k,b=i*12+(k+1)%12;
          indices.push(a,b,a+12,b,b+12,a+12);
        }
      }
    }
    const shape=new THREE.BufferGeometry();
    shape.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));shape.setIndex(indices);shape.computeVertexNormals();
    return mesh(head,name,shape,material,0,0,0);
  }
  colors.top.side=THREE.DoubleSide;
  lock('Sweep across forehead',[[.099,.425,.120],[.046,.410,.175],[-.070,.364,.214],[-.166,.320,.204],[-.202,.285,.162]],
    [.037,.084,.067,.003],colors.top);
  lock('Side-swept fringe',[[.10,.421,.118],[.124,.391,.174],[.163,.349,.184],[.208,.311,.160],[.226,.276,.115]],
    [.035,.064,.049,.003],colors.hair);
  lock('Small crown curl',[[-.065,.428,-.030],[-.060,.468,-.020],[-.027,.503,-.002],[.044,.504,.013],[.075,.478,.019]],
    [.042,.048,.032,.003],colors.top);
  pipe(head,'Fringe groove',colors.hairline,[[.058,.450,.139],[.022,.425,.195],[-.039,.394,.232],
    [-.103,.361,.235]],.0024);
  const eyes=[],brows=[];
  for (const side of [-1,1]) {
    const eye=group(head,'Eye and blink',side*.101,.201,.208);
    eye.rotation.y=side*.39;
    oval(eye,'Eye',colors.ink,0,0,0,.043,.054,.021);
    oval(eye,'Large eye glint',colors.shine,-.012,.017,.020,.010,.012,.0038);
    oval(eye,'Small eye glint',colors.shine,.013,-.018,.019,.0045,.005,.003);
    eyes.push(eye);
    const brow=group(head,'Soft brow',side*.104,.274,.208);
    brow.rotation.y=side*.33;
    pipe(brow,'Curved brow',colors.lid,[[-.031,-.005,.003],[0,.007,.009],[.030,-.004,.002]],.0062,12);
    brows.push(brow);
    const cheek=group(head,'Peach cheek',side*.160,.137,.175);
    cheek.rotation.y=side*.58;
    oval(cheek,'Peach blush',colors.blush,0,0,.001,.032,.015,.0048);
    for (const [x,y,r] of [[-.013,.005,.0031],[.002,.009,.0034],[.016,.003,.0029]]) {
      oval(cheek,'Freckle',colors.bag,x,y,.006,r,r,.0015);
    }
  }
  oval(head,'Button nose',colors.skin,0,.160,.228,.032,.026,.026);
  pipe(head,'Smile',colors.lid,[[-.036,.113,.216],[-.016,.102,.224],[0,.100,.225],
    [.016,.102,.224],[.036,.113,.216]],.0047,20);

  const arms=[],legs=[];
  for (const side of [-1,1]) {
    const arm=group(body,'Shoulder pivot',side*.177,.232,.004);
    oval(arm,'Rounded dropped shoulder',colors.olive,0,-.041,0,.071,.103,.074);
    const elbow=group(arm,'Elbow pivot',0,-.123,0);
    oval(elbow,'Full fleece sleeve',colors.olive,0,-.045,.006,.062,.086,.060);
    oval(elbow,'Ribbed sleeve cuff',colors.rib,0,-.103,.011,.055,.023,.053);
    const hand=group(elbow,'Wrist pivot',0,-.128,.012);
    oval(hand,'Soft mitten',colors.cream,0,-.029,.009,.046,.048,.038);
    oval(hand,'Mitten thumb',colors.cream,-side*.032,-.020,.025,.017,.027,.017)
      .rotation.z=side*.32;
    pipe(hand,'Mitten seam',colors.sole,[[-.025,-.047,.029],[0,-.056,.043],[.024,-.048,.029]],.0018);
    arms.push({arm,elbow,hand,side,brow:brows[arms.length]});

    const tube=trouserTube();
    const trousers=mesh(root,'Flexible canvas trouser leg',tube,colors.pants,0,0,0);
    trousers.frustumCulled=false;
    const seam=new THREE.CatmullRomCurve3(Array.from({length:5},()=>v(0,0,0)));
    const boot=group(root,'Foot and sneaker',0,0,0);
    oval(boot,'Folded ankle cuff',colors.dark,0,.056,0,.058,.018,.053);
    const outline=[[0,-.070],[.046,-.069],[.073,-.062],[.080,-.049],[.080,-.032],[.068,-.020],
      [.052,-.021],[0,-.022]];
    const tonedSole=form(boot,'Soft-gum outsole',colors.sole,outline,0,0,.042,1.69);
    tonedSole.rotation.y=.025*side;
    oval(boot,'Cream sneaker upper',colors.cream,0,-.007,.043,.075,.057,.129);
    oval(boot,'Padded moss tongue',colors.olive,0,.037,.009,.057,.035,.058);
    oval(boot,'Rounded toe cap',colors.lace,0,-.015,.122,.062,.036,.052);
    oval(boot,'Heel reinforcement',colors.rib,0,-.009,-.038,.063,.043,.036);
    for (let i=0;i<3;i++) {
      const z=.034+i*.020,y=.050-i*.006;
      pipe(boot,'Cotton lace',colors.lace,[[-.035,y-.006,z],[0,y+.012,z+.004],[.035,y-.006,z]],.0044,9);
    }
    legs.push({side,tube,seam,boot});
  }

  // Segment geometry is posed by IK, so shoe placement is independent of torso squash.
  function solveLeg(part,hip,ankle,pitch=0) {
    const direction=ankle.clone().sub(hip);
    const distance=THREE.MathUtils.clamp(direction.length(),.045,leg.thigh+leg.shin-.0001);
    direction.normalize();
    const forward=v(0,0,1).addScaledVector(direction,-direction.z).normalize();
    const split=(distance*distance+leg.thigh**2-leg.shin**2)/(2*distance);
    const bend=Math.sqrt(Math.max(0,leg.thigh**2-split*split));
    const knee=hip.clone().addScaledVector(direction,split).addScaledVector(forward,bend);
    fitTrouser(part.tube,part.seam,hip,knee,ankle);
    part.boot.position.copy(ankle);
    part.boot.rotation.x=pitch;
    part.boot.rotation.y=part.side*.075;
  }
  function pose({hips=.322,squash=0,lean=0,tilt=0,headNod=0,headTurn=0,steps,gesture,blink=0}) {
    body.position.y=hips;
    body.rotation.set(lean,0,tilt);
    body.scale.set(1+squash*.46,1-squash,1+squash*.43);
    head.rotation.set(headNod,headTurn,-tilt*.56+.03);
    head.scale.set(1+squash*.15,1-squash*.15,1+squash*.10);
    for (const eye of eyes) eye.scale.y=1-.91*blink;
    for (const [i,{arm,elbow,hand,side,brow}] of arms.entries()) {
      const swing=steps[i].swing;
      const move=gesture[i];
      arm.rotation.set(move[0]+swing*.86,move[1],side*(.21+move[2]));
      elbow.rotation.set(-.20+move[3],0,side*move[4]);
      hand.rotation.set(0,move[5],0);
      brow.rotation.z=side*(.08+gesture[2]*.17);
    }
    for (const [i,part] of legs.entries()) {
      const step=steps[i];
      solveLeg(part,v(part.side*.101,hips-.002,-.012),v(part.side*(.113+step.out),leg.ankle+step.y,step.z),step.pitch);
    }
  }

  // Batch rigid trim onto each animated joint. Separate eye, ankle and elbow
  // pivots still move independently, with few submissions per material.
  const joints=new Set([body,head,...eyes,...brows,
    ...arms.flatMap(({arm,elbow,hand})=>[arm,elbow,hand]),...legs.map(({boot})=>boot)]);
  const oldGeometry=new Set();
  root.updateMatrixWorld(true);
  for (const joint of joints) {
    const byMaterial=new Map();
    function visit(node) {
      if (node!==joint && joints.has(node)) return;
      if (node.isMesh) {
        if (!byMaterial.has(node.material)) byMaterial.set(node.material,[]);
        byMaterial.get(node.material).push(node);
      }
      for (const child of node.children) visit(child);
    }
    visit(joint);
    const inverse=joint.matrixWorld.clone().invert();
    for (const [material,parts] of byMaterial) {
      if (parts.length<2) continue;
      const shapes=parts.map(m=>{
        oldGeometry.add(m.geometry);
        const geometry=m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        return geometry.applyMatrix4(inverse.clone().multiply(m.matrixWorld));
      });
      const combined=mergeGeometries(shapes);
      for (const shape of shapes) shape.dispose();
      for (const part of parts) part.removeFromParent();
      mesh(joint,material===colors.skin ? 'Skin' : parts[0].name,combined,material,0,0,0);
    }
  }
  for (const geometry of oldGeometry) if (geometry!==ball && geometry!==trimBall) geometry.dispose();

  function dispose() {
    const geometries=new Set(),materials=new Set();
    root.traverse(object=>{
      if (!object.isMesh) return;
      if (object.geometry!==ball && object.geometry!==trimBall) geometries.add(object.geometry);
      materials.add(object.material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  }
  return {root,pose,dispose};
}
