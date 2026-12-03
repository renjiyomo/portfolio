import * as THREE from 'three';

const {lerp,smoothstep}=THREE.MathUtils;

export function createRoomSketchbook(parent,{y=.283,z=.356}={}) {
  const cloth=new THREE.MeshStandardMaterial({color:0x88605d,roughness:.79});
  const page=new THREE.MeshStandardMaterial({color:0xf0dfb2,roughness:.79});
  const edges=new THREE.MeshStandardMaterial({color:0xceb98f,roughness:.79});
  const ink=new THREE.MeshStandardMaterial({color:0xa08b6d,roughness:.79});
  function piece(group,name,material,x,y,z,w,h,d) {
    const object=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
    object.name=name;
    object.position.set(x,y,z);
    object.castShadow=true;
    object.receiveShadow=true;
    group.add(object);
  }
  const book=new THREE.Group();
  book.name='Open sketchbook';
  book.position.set(0,y,z);
  book.rotation.x=-.25;
  book.visible=false;
  parent.add(book);
  piece(book,'Clothbound spine',cloth,0,0,0,.024,.022,.234);
  for (const side of [-1,1]) {
    const half=new THREE.Group();
    half.name='Sketchbook half';
    half.rotation.z=side*.16;
    book.add(half);
    piece(half,'Cover',cloth,side*.103,-.002,0,.204,.015,.239);
    piece(half,'Page edges',edges,side*.101,.011,0,.182,.016,.211);
    piece(half,'Cream drawing paper',page,side*.100,.020,0,.180,.005,.210);
    for (let line=0;line<4;line++) {
      const width=.116-(line===3 ? .032 : 0);
      piece(half,'Printed rule',ink,side*(.095-.008*(line%2)),.023,.052-line*.028,width,.001,.002);
    }
  }
  const flip=new THREE.Group();
  flip.name='Hinged page';
  flip.position.y=.025;
  book.add(flip);
  piece(flip,'Turning sheet',page,.091,0,0,.178,.003,.206);
  return {
    pose(reading,time) {
      book.visible=reading>.003;
      book.scale.setScalar(reading);
      const phase=time%5.3;
      flip.visible=phase>=4.64;
      flip.rotation.z=lerp(.18,Math.PI-.18,smoothstep(phase,4.64,5.28));
    },
  };
}
