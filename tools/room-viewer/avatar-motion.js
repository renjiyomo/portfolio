import * as THREE from 'three';
import {avatarSize} from './avatar.js';

const {clamp,lerp,smoothstep,euclideanModulo}=THREE.MathUtils;
const swingEnd=.60;
const gravity=9.81;
const emotes={wave:1.95,cheer:1.46,bow:1.52,look:1.82,dance:2.08};
const neutral=()=>[0,0,0,0,0,0];

function walkingFoot(phase,stride,weight,run) {
  const progress=euclideanModulo(phase,1);
  const reach=stride*swingEnd*.5;
  if (progress<swingEnd) {
    const z=lerp(reach,-reach,progress/swingEnd)*weight;
    return {z,y:0,out:0,pitch:0,swing:z*2.5};
  }
  const u=(progress-swingEnd)/(1-swingEnd);
  const arc=Math.sin(u*Math.PI);
  const z=lerp(-reach,reach,u*u*(3-2*u))*weight;
  const y=arc*arc*lerp(.054,.093,run)*weight;
  return {z,y,out:0,pitch:Math.sin(u*Math.PI*2)*.17*arc*weight,swing:z*2.5};
}

export function createAvatarMotion(avatar,{halfWidth=1.04,halfDepth=.83,start=[0,0],heading=.26,
  ground=()=>0,resolve,jumpHeight=avatarSize.jumpHeight,stepLength=1}={}) {
  const launchSpeed=Math.sqrt(2*gravity*jumpHeight);
  const airtime=2*launchSpeed/gravity;
  const center=new THREE.Vector2(...start);
  const velocity=new THREE.Vector2();
  const wanted=new THREE.Vector2();
  const goal=new THREE.Vector2();
  const next=new THREE.Vector2();
  let phase=.15;
  let elapsed=0;
  let yaw=heading;
  let facing=heading;
  let jump=null;
  let emote=null;
  let response='Idle';
  let speed=0;
  let footY=ground(center.x,center.y);

  function action(name) {
    if (name==='jump') {
      if (jump && jump.state!=='land') return false;
      jump={state:'crouch',time:0};
      emote=null;
      return true;
    }
    if (!Object.hasOwn(emotes,name) || jump) return false;
    emote={name,time:0};
    return true;
  }

  function update(dt,{x=0,z=0,run=false,calm=false}={}) {
    dt=clamp(dt,0,.05);
    elapsed+=dt;
    const input=clamp(wanted.set(x,z).length(),0,1);
    if (input>.04) emote=null;
    wanted.normalize().multiplyScalar(input*(run ? avatarSize.runSpeed : avatarSize.walkSpeed));
    if (jump) {
      jump.time+=dt;
      if (jump.state==='crouch' && jump.time>=.115) {
        jump={state:'air',time:jump.time-.115,start:footY,launch:launchSpeed};
      }
      if (jump.state==='land' && jump.time>=.20) jump=null;
    }
    const air=jump?.state==='air';
    const airborneY=air ? jump.start+jump.launch*jump.time-gravity*jump.time**2*.5 : footY;
    const acceleration=air ? 5.3 : wanted.lengthSq()>.001 ? 13 : 18;
    velocity.lerp(wanted,1-Math.exp(-acceleration*dt));
    const oldX=center.x,oldZ=center.y;
    goal.copy(center).addScaledVector(velocity,dt);
    if (resolve) {
      resolve(center,goal,next,Math.max(footY,airborneY));
      center.copy(next);
    } else {
      center.set(clamp(goal.x,-halfWidth,halfWidth),clamp(goal.y,-halfDepth,halfDepth));
    }
    const distance=Math.hypot(center.x-oldX,center.y-oldZ);
    const surface=ground(center.x,center.y);
    if (air) {
      footY=airborneY;
      if (jump.launch-gravity*jump.time<=0 && footY<=surface) jump={state:'land',time:0};
    } else if (footY-surface>.075) {
      jump={state:'air',time:0,start:footY,launch:0};
    }
    if (jump?.state!=='air') footY=surface;
    speed=dt>0 ? distance/dt : 0;
    if (input>.03 && speed>.085) {
      facing=Math.atan2(center.x-oldX,center.y-oldZ);
    }
    const turn=Math.atan2(Math.sin(facing-yaw),Math.cos(facing-yaw));
    yaw+=turn*(1-Math.exp(-16*dt));
    const pace=smoothstep(speed,.64,avatarSize.runSpeed);
    const stride=lerp(.51,.58,pace)*stepLength;
    phase=euclideanModulo(phase+distance/stride,1);

    const weight=smoothstep(speed,.035,.71);
    const feet=[walkingFoot(phase,stride,weight,pace),walkingFoot(phase+.5,stride,weight,pace)];
    const gestures=[neutral(),neutral(),0];
    const poses={hips:.322-.023*pace+.011*weight*Math.cos(phase*Math.PI*4),
      squash:calm ? 0 : .009*weight*Math.sin(elapsed*3.7),lean:(.035+.118*pace)*weight,
      tilt:.048*weight*Math.sin(phase*Math.PI*2),headNod:0,headTurn:0,steps:feet,gesture:gestures,blink:0};
    let rise=0;
    response=speed>.095 ? (run && speed>1.22 ? 'Running' : 'Walking') : 'Idle';
    if (!calm && (speed>.095 || jump || emote)) {
      const blink=elapsed%4.1;
      poses.blink=blink>3.88 ? Math.sin(Math.PI*clamp((blink-3.88)/.22,0,1)) : 0;
    }
    if (jump) {
      const t=jump.time;
      if (jump.state==='crouch') {
        const dip=smoothstep(t,0,.115);
        poses.hips-=.066*dip;poses.squash+=.14*dip;poses.lean+=.19*dip;
        for (const hand of gestures.slice(0,2)) hand[0]=.41*dip;
        response='Crouch';
      } else if (jump.state==='air') {
        const bend=jump.launch ? Math.sin(clamp(t/airtime,0,1)*Math.PI) : smoothstep(t,0,.19)*.58;
        poses.squash=-.075+.105*bend;
        poses.hips=.299+.012*bend;
        poses.lean=.045+.11*weight*bend;
        for (const [i,foot] of feet.entries()) {
          foot.y=.075*bend*(i===0 ? 1 : .78);
          foot.z=lerp(.084,-.088,i)*bend;
          foot.pitch=.23*bend*(i===0 ? 1 : -.46);
          gestures[i][0]=-.74*bend;
          gestures[i][2]=.38+.51*bend;
          gestures[i][3]=-.18*bend;
        }
        response='Jumping';
      } else {
        const settle=(1-smoothstep(t,0,.20));
        poses.hips-=.071*settle;poses.squash+=.18*settle;poses.lean+=.092*settle;
        poses.blink=calm ? 0 : settle*.71;
        response='Landing';
      }
    } else if (emote) {
      emote.time+=dt;
      const {name,time}=emote;
      const duration=emotes[name];
      if (time>=duration) emote=null;
      else {
        const open=smoothstep(time,0,.24)*(1-smoothstep(time,duration-.27,duration));
        gestures[2]=open;
        if (name==='wave') {
          const wiggle=Math.sin(time*19)*open;
          gestures[1]=[-.26*open,0,1.07*open,-.17*open,(1.31+.23*wiggle)*open,.57*wiggle];
          poses.tilt=-.08*open;
          poses.headTurn=.13*open;
          response='Waving';
        } else if (name==='cheer') {
          const spring=Math.max(0,Math.sin(time*16.8-1.1))*open;
          rise=.079*spring*spring;
          poses.hips+=.018*spring;
          poses.squash+=.069*(1-spring)*open;
          gestures[0]=[-.37*open,0,1.91*open,-.36*open,.55*open,-.25*open];
          gestures[1]=[-.34*open,0,1.80*open,-.28*open,.61*open,.26*open];
          poses.headNod=-.13*open;
          response='Cheering';
        } else if (name==='look') {
          const lift=smoothstep(time,.06,.48)*(1-smoothstep(time,1.29,1.82));
          poses.lean=-.38*lift;
          poses.headNod=-.19*lift;
          poses.hips+=.012*lift;
          poses.tilt=.07*lift;
          gestures[0][0]=.18*lift;
          gestures[1][0]=.18*lift;
          response='Looking up';
        } else if (name==='dance') {
          const beat=Math.sin(time*Math.PI*4)*open;
          poses.tilt=beat*.115;
          poses.hips+=Math.abs(beat)*.019;
          poses.squash=.064*open-.085*Math.abs(beat);
          for (const [i,foot] of feet.entries()) {
            const step=Math.max(0,beat*(i===0 ? 1 : -1));
            foot.y=.11*step;
            foot.out=.052*step;
            foot.z=.079*step;
            gestures[i][2]=open*.83+step*.43;
            gestures[i][0]=-.23*open-.19*step;
          }
          response='Dancing';
        } else {
          const bow=smoothstep(time,.15,.56)*(1-smoothstep(time,.92,1.4));
          poses.lean=.63*bow;poses.hips-=.044*bow;poses.headNod=.23*bow;poses.squash+=.047*bow;
          gestures[0]=[-.20*bow,0,.17*bow,-.33*bow,0,0];
          gestures[1]=[-.25*bow,0,.18*bow,-.31*bow,0,0];
          response='Bowing';
        }
      }
    }
    avatar.root.position.set(center.x,footY+rise,center.y);
    avatar.root.rotation.y=yaw;
    avatar.pose(poses);
    return response;
  }
  update(0);

  return {
    update,action,
    setAvatar(next) { avatar=next; },
    turnTo(heading) { facing=heading; },
    settle(x,y,z,heading,sit,reading,time,extra) {
      center.set(x,z);velocity.set(0,0);jump=null;emote=null;
      footY=y;yaw=heading;facing=heading;
      avatar.root.position.set(x,y,z);avatar.root.rotation.y=yaw;
      const feet=()=>({z:.12*sit,y:.023*sit,out:.025*sit,pitch:-.29*sit,swing:0});
      avatar.pose({steps:[feet(),feet()],gesture:[neutral(),neutral(),0],sit,reading,time,...extra});
    },
    get grounded() { return jump?.state!=='air' && jump?.state!=='crouch'; },
    get moving() { return Boolean(jump || emote || velocity.lengthSq()>.0025); },
    get position() { return center; },
  };
}
