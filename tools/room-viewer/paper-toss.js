import * as THREE from 'three';

const gravity=9.81;
const paperRadius=.033;
const {clamp,smoothstep}=THREE.MathUtils;

export function isBasketMesh(mesh) {
  return mesh.isMesh && [].concat(mesh.material).some(material=>material.name.startsWith('Wastebasket |'));
}

export function createPaperToss(scene,room) {
  const bounds=new THREE.Box3();
  const branches=new THREE.Box3();
  room?.traverse(mesh=>{
    if (isBasketMesh(mesh)) bounds.expandByObject(mesh,true);
    if (mesh.isMesh && [].concat(mesh.material).some(material=>material.name==='Fir needle sprays')) {
      branches.expandByObject(mesh,true);
    }
  });
  if (bounds.isEmpty()) return null;

  const center=bounds.getCenter(new THREE.Vector3());
  const geometry=new THREE.IcosahedronGeometry(paperRadius,1);
  const vertices=geometry.attributes.position;
  for (let i=0;i<vertices.count;i++) {
    const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i);
    const fold=1+.18*Math.sin(231*x+97*y+143*z)*Math.cos(83*x-173*z);
    vertices.setXYZ(i,x*fold,y*fold*.88,z*fold);
  }
  geometry.computeVertexNormals();
  const material=new THREE.MeshStandardMaterial({color:0xeee4c7,roughness:.95,flatShading:true});
  const paper=new THREE.Mesh(geometry,material);
  paper.name='Crumpled paper';
  paper.visible=false;
  scene.add(paper);
  const start=new THREE.Vector3();
  const rim=bounds.max.y;
  // The inner base sits 39 mm above the basket's feet.
  const bottom=bounds.min.y+.039+paperRadius;
  const target=new THREE.Vector3(center.x,bottom,center.z);
  const treeX=(branches.min.x+branches.max.x)/2;
  let flight=null;
  return {
    center,bounds,
    get active() { return Boolean(flight); },
    hold(grip) {
      grip.getWorldPosition(paper.position);
      paper.visible=true;
      paper.rotation.set(0,0,0);
    },
    launch() {
      start.copy(paper.position);
      const range=Math.hypot(target.x-start.x,target.z-start.z);
      // Aim above the center of the opening. Completing the horizontal part
      // before the descent reaches the rim also keeps far shots over the bench.
      const peak=Math.max(start.y+.23,clamp(.98+range*.215,1.03,2.38));
      const rise=Math.sqrt(2*(peak-start.y)/gravity);
      const entry=rise+Math.sqrt(2*(peak-rim-.40)/gravity);
      const impact=rise+Math.sqrt(2*(peak-bottom)/gravity);
      let bend=0;
      if (start.x>treeX+.36 && target.x<treeX) {
        const zAtTree=THREE.MathUtils.lerp(start.z,target.z,(treeX-start.x)/(target.x-start.x));
        // Shots from the portal side curve through the open aisle in front of the tree.
        bend=1.08*smoothstep(branches.max.z-zAtTree,-.11,.22);
      }
      flight={time:0,peak,rise,entry,impact,bend};
    },
    update(dt) {
      if (!flight) return false;
      flight.time+=dt;
      const {time,peak,rise,entry,impact,bend}=flight;
      const u=clamp(time/entry,0,1);
      const progress=u+u**5*(1-u);
      paper.position.lerpVectors(start,target,progress);
      paper.position.z+=bend*Math.sin(Math.PI*progress);
      if (time<impact) {
        paper.position.y=peak-.5*gravity*(time-rise)**2;
      } else {
        const bounce=time-impact;
        const kick=Math.min(.61,(impact-rise)*gravity*.12);
        paper.position.y=bottom+Math.max(0,kick*bounce-.5*gravity*bounce*bounce);
        paper.position.x-=.018*smoothstep(bounce,0,.16);
      }
      const spin=Math.min(time,impact)+Math.min(Math.max(0,time-impact),.17)*.23;
      paper.rotation.set(spin*8,spin*10,spin*6);
      if (time<impact+.17) return false;
      flight=null;
      return true;
    },
    dispose() { paper.removeFromParent();geometry.dispose();material.dispose(); },
  };
}
