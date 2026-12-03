import * as THREE from 'three';
import {sleepAnchor} from './sleep-layout.js';
import {fitQuilt,quiltSample} from './quilt-fit.js';

export function deformQuilt(mesh,changed) {
  if (!mesh) return {set() {},prepare() {},dispose() {}};
  const blanket={value:0};
  const fit={value:null};
  const shape=`
    uniform float blanketLift;
    uniform sampler2D quiltFit;
    ${quiltSample}
    vec3 quiltShape(vec3 v) {
      if (blanketLift<.0001 || v.x>1.66) return v;
      float crossBed=v.z-(${sleepAnchor.z.toFixed(3)});
      float centre=1.-smoothstep(.22,.54,abs(crossBed));
      float pull=(.068+.064*centre)*(1.-smoothstep(.56,1.62,v.x));
      float x=v.x+pull;
      float fitted=texture2D(quiltFit,quiltUv(vec3(x,v.y,v.z))).r;
      float resting=texture2D(quiltFit,quiltUv(v)).g;
      float contact=1.-smoothstep(.33,.52,abs(crossBed));
      float lift=max(0.,fitted-resting)*smoothstep(.52,.625,v.y)*contact;
      return v+blanketLift*vec3(pull,lift,0.);
    }`;
  function attach(material,lit) {
    material.onBeforeCompile=shader=>{
      shader.uniforms.blanketLift=blanket;
      shader.uniforms.quiltFit=fit;
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+shape)
        .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=quiltShape(position);');
      if (lit) shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        if (blanketLift>.0001 && position.x<1.66) {
          vec3 qx=vec3(.006,0.,0.), qy=vec3(0.,.006,0.), qz=vec3(0.,0.,.006);
          vec3 warpX=quiltShape(position+qx)-quiltShape(position-qx);
          vec3 warpY=quiltShape(position+qy)-quiltShape(position-qy);
          vec3 warpZ=quiltShape(position+qz)-quiltShape(position-qz);
          objectNormal=normalize(cross(warpY,warpZ)*objectNormal.x+cross(warpZ,warpX)*objectNormal.y+cross(warpX,warpY)*objectNormal.z);
        }`);
    };
    material.customProgramCacheKey=()=>lit ? 'room-quilt-surface' : 'room-quilt-shadow';
    material.needsUpdate=true;
  }
  attach(mesh.material,true);
  const depth=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});
  attach(depth,false);
  mesh.customDepthMaterial=depth;
  let drawn=0;
  return {
    prepare(avatar,anchor=sleepAnchor) {
      const {root}=avatar;
      const {x,y,z,heading}=anchor;
      root.position.set(x,y,z);root.rotation.y=heading;
      const foot={z:.12,y:.023,out:.025,pitch:-.29,swing:0};
      avatar.pose({sit:1,sleep:1,steps:[foot,foot],gesture:[[0,0,0,0,0,0],[0,0,0,0,0,0],0]});
      avatar.animateFace?.(performance.now(),true);
      const body=[];
      root.traverseVisible(item=>{ if (item.isMesh) body.push(item); });
      const previous=fit.value;
      fit.value=fitQuilt(mesh,body,anchor.neckline);
      previous?.dispose();
      changed();
    },
    set(amount) {
      blanket.value=amount;
      if (Math.abs(drawn-amount)>.22 || (amount===0 || amount===1) && amount!==drawn) {
        drawn=amount;changed();
      }
    },
    dispose() { depth.dispose();fit.value?.dispose(); },
  };
}
