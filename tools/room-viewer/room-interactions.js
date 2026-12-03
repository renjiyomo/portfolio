import {isBasketMesh} from './paper-toss.js';

const roles={
  workstation:['desk','View Blender models'],
  'desk-chair':['desk-chair','Sit at desk'],
  bed:['bed','Sleep'],
  'wish-tree':['tree','Make a wish'],
  'window-seat':['read','Read at the window seat'],
  workout:['workout','Lift dumbbells'],
};

export function roomInteractions(room,mirror,lightingNames) {
  const picks=new Map();
  const groups=new Map();
  const portalParts=[];
  let portalField;

  function group(id,label,details={}) {
    if (!groups.has(id)) groups.set(id,{id,label,meshes:[],...details});
    return groups.get(id);
  }
  function add(target,mesh) {
    picks.set(mesh,target);
    target.meshes.push(mesh);
  }

  room.traverse(mesh=>{
    if (!mesh.isMesh) return;
    if (isBasketMesh(mesh)) { add(group('basket','Toss paper into basket'),mesh);return; }
    if (mesh.name==='Portal_Field') { portalField=mesh;return; }
    if (mesh.name.startsWith('Portal_Block_')) {
      portalParts.push(mesh);
      add(group(mesh.name,'Obsidian Block',{inspect:true}),mesh);
      return;
    }
    for (let object=mesh;object;object=object.parent) {
      const name=object.name;
      if (object.userData.interactionRole==='lounge-lamp-control') {
        add(group('light-lounge',lightingNames.lounge,{channel:'lounge'}),mesh);
        return;
      }
      const role=roles[object.userData.interactionRole];
      if (role) { add(group(...role),mesh);return; }
      if (name.startsWith('RoomSwitch_')) {
        const channel=name.slice('RoomSwitch_'.length);
        if (!lightingNames[channel]) continue;
        add(group(`light-${channel}`,lightingNames[channel],{channel}),mesh);
        return;
      }
      if (name==='LoungeChair_flax' || name==='LoungeChair_moss') {
        add(group(name.split('_')[1],'Sit in chair'),mesh);
        return;
      }
      if (name==='LoungeCoffeeTable') { add(group('tea','Have matcha'),mesh);return; }
      if (name==='WorkoutWeight_Left' || name==='WorkoutWeight_Right') {
        add(group('workout','Lift dumbbells'),mesh);return;
      }
    }
    if (mesh.name==='Window_Glazing') add(group('window','Watch the sky'),mesh);
  });
  if (mirror) add(group('mirror','Wave at the mirror'),mirror);
  if (portalField) {
    const entrance=group('portal','Enter portal');
    add(entrance,portalField);
    entrance.meshes.push(...portalParts);
  }
  return picks;
}
