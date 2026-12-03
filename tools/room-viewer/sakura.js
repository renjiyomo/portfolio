import * as THREE from 'three';

const UP=new THREE.Vector3(0,1,0);
const V=(x,y,z)=>new THREE.Vector3(x,y,z);

function sakuraGeometry(compact=false) {
  const positions=[],normals=[],parts=[],tints=[];
  let seed=104729;
  const random=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  function vertex(p,n,part,tint) {
    positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);
    parts.push(part);tints.push(tint);
  }
  function tapered(stem,start,end,segments) {
    const frames=stem.computeFrenetFrames(segments,false);
    const rings=[];
    for (let step=0;step<=segments;step++) {
      const u=step/segments, center=stem.getPointAt(u);
      const radius=THREE.MathUtils.lerp(start,end,Math.pow(u,.89));
      const vertices=[];
      for (let j=0;j<7;j++) {
        const angle=j/7*Math.PI*2;
        const n=frames.normals[step].clone().multiplyScalar(Math.cos(angle))
          .addScaledVector(frames.binormals[step],Math.sin(angle));
        const notch=1+Math.cos(angle*3.+u*2.)*.10+Math.sin(angle*5.)*.045;
        vertices.push({p:center.clone().addScaledVector(n,radius*notch),n,tint:.47+Math.sin(angle*3.+u)*.19});
      }
      rings.push(vertices);
    }
    for (let step=0;step<segments;step++) for (let j=0;j<7;j++) {
      const k=(j+1)%7;
      for (const record of [rings[step][j],rings[step][k],rings[step+1][j],
        rings[step][k],rings[step+1][k],rings[step+1][j]]) vertex(record.p,record.n,0,record.tint);
    }
  }
  function flower(center,normal,size) {
    const right=V(1,0,0).cross(normal).normalize();
    const up=normal.clone().cross(right);
    const angle=random()*Math.PI*2;
    const blush=.28+random()*.72;
    function petalPoint(a,r,depth) {
      return center.clone().addScaledVector(right,Math.cos(a)*r).addScaledVector(up,Math.sin(a)*r)
        .addScaledVector(normal,depth);
    }
    if (compact) {
      // Use one petal-colored patch per distant flower. Branches, bloom
      // placement and seasonal colors stay aligned with the detailed grove.
      const corners=Array.from({length:4},(_,i)=>petalPoint(angle+i*Math.PI/2,size*.92,0));
      for (const index of [0,1,2,0,2,3]) vertex(corners[index],normal,1,blush);
      return;
    }
    for (let i=0;i<5;i++) {
      const a=angle+i*1.256637;
      const inner=petalPoint(a,size*.105,0);
      const left=petalPoint(a-.34,size*.76,size*.15);
      const peak=petalPoint(a,size,size*.23);
      const right=petalPoint(a+.34,size*.76,size*.15);
      const n=normal.clone().addScaledVector(up,Math.sin(a)*.33).normalize();
      vertex(inner,n,1,blush*.55);vertex(left,n,1,blush*.93);vertex(peak,n,1,blush);
      vertex(inner,n,1,blush*.55);vertex(peak,n,1,blush);vertex(right,n,1,blush*.87);
    }
  }
  function crown(center,width,height,count) {
    for (let i=0;i<count;i++) {
      const azimuth=random()*Math.PI*2;
      const y=random()*2-1;
      const spread=Math.sqrt(1-y*y);
      const normal=V(Math.cos(azimuth)*spread,y,Math.sin(azimuth)*spread);
      const radial=.23+.77*Math.cbrt(random());
      const p=center.clone().add(V(normal.x*width,normal.y*height,normal.z*width).multiplyScalar(radial));
      flower(p,normal.clone().addScaledVector(UP,.37).normalize(),.145+random()*.13);
      if (i%4===0) flower(p.clone().addScaledVector(UP,.11),V(-normal.z,normal.x+.25,normal.y).normalize(),.165);
    }
  }
  const trunk=new THREE.CatmullRomCurve3([V(0,-.45,0),V(.05,.56,.08),V(-.18,1.67,.12),
    V(.34,2.88,-.11),V(.61,4.3,.26),V(.39,5.40,.08)]);
  tapered(trunk,.39,.026,16);
  for (let j=0;j<6;j++) {
    const angle=j*1.047+random()*.32;
    const p=trunk.getPoint(.10);
    const root=new THREE.CatmullRomCurve3([p,p.clone().add(V(Math.cos(angle)*.42,-.57,Math.sin(angle)*.42)),
      V(Math.cos(angle)*1.1,-.32,Math.sin(angle)*1.1)]);
    tapered(root,.19,.018,5);
  }
  for (let i=0;i<8;i++) {
    const angle=i*2.39996+.2;
    const radius=2.3+random()*1.15;
    const p=trunk.getPoint(.30+i*.065);
    const ray=V(Math.cos(angle),0,Math.sin(angle));
    const end=p.clone().addScaledVector(ray,radius).add(V(0,1.35+random()*.62,0));
    const branch=new THREE.CatmullRomCurve3([p,p.clone().addScaledVector(ray,.8).add(V(0,.17,0)),
      p.clone().lerp(end,.62).add(V(0,-.40,0)),end]);
    tapered(branch,.18-i*.009,.023,10);
    for (let j=0;j<3;j++) {
      const q=branch.getPoint(.48+j*.17),phase=angle+(j-1)*.82+.17;
      const tip=q.clone().add(V(Math.cos(phase)*(.54+random()*.54),.61+random()*.48,
        Math.sin(phase)*(.54+random()*.54)));
      tapered(new THREE.CatmullRomCurve3([q,q.clone().lerp(tip,.56).add(V(0,-.14,.08)),tip]),.058,.009,5);
      crown(tip,1.07+random()*.27,.52+random()*.27,31);
    }
    crown(end,1.19,.68,37);
  }
  crown(trunk.getPoint(1),1.18,.72,42);

  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  geometry.setAttribute('petal',new THREE.Float32BufferAttribute(parts,1));
  geometry.setAttribute('blush',new THREE.Float32BufferAttribute(tints,1));
  return geometry;
}

export function createSakura(uniforms,lighting,grove) {
  const material=new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,toneMapped:false,
    vertexShader:/* glsl */`
      attribute float petal,blush;
      uniform float wind,time,season;
      varying vec3 tree,norm;
      varying float bloom,tint;
      void main() {
        vec4 p=instanceMatrix*vec4(position,1.);
        float upper=max(0.,position.y-1.3);
        float breeze=sin(time*.99+p.x*.26+p.z*.42)*.77+sin(time*2.34+p.z)*.23;
        p.xz+=breeze*wind*upper*.029*vec2(1.,.44);
        tree=p.xyz;
        norm=mat3(instanceMatrix)*normal;
        bloom=petal;tint=blush;
        gl_Position=projectionMatrix*modelViewMatrix*p;
      }`,
    fragmentShader:/* glsl */`
      varying vec3 tree,norm;
      varying float bloom,tint;
      ${lighting}
      void main() {
        if (bloom>.5 && season>2.5) discard;
        vec3 n=normalize(norm)*(gl_FrontFacing ? 1. : -1.);
        vec3 bark=mix(vec3(.061,.031,.021),vec3(.20,.111,.083),tint);
        vec3 blossom=mix(vec3(.68,.175,.29),vec3(1.,.73,.80),pow(tint,.75));
        if (season>.5) blossom=season<1.5 ? mix(vec3(.039,.16,.072),vec3(.27,.49,.118),tint)
                                        : mix(vec3(.26,.045,.027),vec3(.71,.25,.057),tint);
        vec3 color=illuminate(mix(bark,blossom,bloom),n);
        // Thin petals pick up light from behind as the sun moves.
        color+=blossom*bloom*max(0.,dot(-n,sun))*.26*daylight;
        color+=blossom*bloom*.19*daylight;
        color=mix(color,vec3(.66,.75,.84)*(.22+.68*daylight),snowpack*(1.-bloom)*smoothstep(.54,.98,n.y)*.80);
        gl_FragColor=vec4(mist(tree,color),1.);
        #include <colorspace_fragment>
      }`,
  });
  const full=sakuraGeometry();
  const compact=sakuraGeometry(true);
  const mesh=new THREE.InstancedMesh(full,material,grove.length);
  mesh.userData.setDetail=detail=>{
    mesh.geometry=detail===0 ? compact : full;
    mesh.boundingSphere=null;
  };
  mesh.addEventListener('dispose',()=>{
    full.dispose();
    compact.dispose();
  });
  const root=new THREE.Object3D();
  for (const [index,[x,y,z,scale,rotation]] of grove.entries()) {
    root.position.set(x,y,z);
    root.scale.setScalar(scale);
    root.rotation.y=rotation;
    root.updateMatrix();
    mesh.setMatrixAt(index,root.matrix);
  }
  mesh.name='Sakura grove · modeled branches and five-petal blossoms';
  return mesh;
}
