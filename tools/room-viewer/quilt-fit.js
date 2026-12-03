import * as THREE from 'three';

const size=65;
const bounds={left:.52,right:1.77,back:-1.72,front:-.40};
const {left,right,back,front}=bounds;
const dx=(right-left)/(size-1),dz=(front-back)/(size-1);
const mattress=.647;

function heights(meshes) {
  const top=new Float32Array(size*size);
  const endpoints=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
  for (const mesh of meshes) {
    mesh.updateWorldMatrix(true,false);
    const {index,attributes:{position}}=mesh.geometry;
    for (let j=0;j+2<(index?.count ?? position.count);j+=3) {
      for (let k=0;k<3;k++) {
        endpoints[k].fromBufferAttribute(position,index ? index.getX(j+k) : j+k).applyMatrix4(mesh.matrixWorld);
      }
      const [a,b,c]=endpoints;
      const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z;
      const determinant=bx*cz-cx*bz;
      if (Math.abs(determinant)<1e-10) continue;
      const xMin=Math.max(0,Math.ceil((Math.min(a.x,b.x,c.x)-left)/dx));
      const xMax=Math.min(size-1,Math.floor((Math.max(a.x,b.x,c.x)-left)/dx));
      const zMin=Math.max(0,Math.ceil((Math.min(a.z,b.z,c.z)-back)/dz));
      const zMax=Math.min(size-1,Math.floor((Math.max(a.z,b.z,c.z)-back)/dz));
      for (let z=zMin;z<=zMax;z++) {
        const qz=back+z*dz-a.z;
        for (let x=xMin;x<=xMax;x++) {
          const qx=left+x*dx-a.x;
          const u=(qx*cz-qz*cx)/determinant;
          const v=(bx*qz-bz*qx)/determinant;
          if (u<0 || v<0 || u+v>1) continue;
          const i=x+z*size;
          top[i]=Math.max(top[i],a.y+u*(b.y-a.y)+v*(c.y-a.y));
        }
      }
    }
  }
  return top;
}

export function fitQuilt(quilt,body,neckline=.691) {
  const silhouette=heights(body);
  const obstacles=silhouette.slice();
  const flat=heights([quilt]);
  for (let i=0;i<obstacles.length;i++) {
    const column=i%size;
    const x=left+column*dx;
    // Give quilting and lining clearance between the height field's cells,
    // especially at the edge of a paw where the surface turns sharply.
    let bodyTop=silhouette[i];
    for (let j=-1;j<=1;j++) {
      for (let k=-1;k<=1;k++) {
        if (column+k<0 || column+k>=size) continue;
        const neighbor=silhouette[i+j*size+k] ?? 0;
        bodyTop=Math.max(bodyTop,neighbor-.008*Math.hypot(j,k));
      }
    }
    // Leave the pillow and the part of the avatar above the neckline exposed.
    obstacles[i]=Math.max(mattress,x>=neckline ? bodyTop+.012 : 0);
  }
  let current=obstacles.slice();
  let next=current.slice();
  // Relax a tensioned surface under a small downward load. Cells on the avatar's
  // silhouette are collision constraints, and the sheet can sag around them.
  for (let pass=0;pass<80;pass++) {
    for (let z=1;z<size-1;z++) {
      for (let x=1;x<size-1;x++) {
        const i=x+z*size;
        const neighbors=(current[i-1]+current[i+1]+current[i-size]+current[i+size])*.25;
        next[i]=Math.max(obstacles[i],neighbors-.001);
      }
    }
    [next,current]=[current,next];
  }
  const data=new Uint16Array(current.length*2);
  for (let i=0;i<current.length;i++) {
    data[i*2]=THREE.DataUtils.toHalfFloat(current[i]);
    data[i*2+1]=THREE.DataUtils.toHalfFloat(flat[i] || mattress);
  }
  const texture=new THREE.DataTexture(data,size,size,THREE.RGFormat,THREE.HalfFloatType);
  texture.magFilter=THREE.LinearFilter;
  texture.minFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  return texture;
}

export const quiltSample=`
  vec2 quiltUv(vec3 v) {
    vec2 uv=(v.xz-vec2(${left},${back}))/vec2(${right-left},${front-back});
    return (uv*${(size-1).toFixed(1)}+.5)/${size.toFixed(1)};
  }`;
