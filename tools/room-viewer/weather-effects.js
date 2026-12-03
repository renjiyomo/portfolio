import * as THREE from 'three';
import {NOISE} from './atmosphere.js';

function precipitation(uniforms) {
  const count=3900;
  const data=new Float32Array(count*3);
  let state=19481;
  const random=()=> (state=(1664525*state+1013904223)>>>0)/4294967296;
  for (let i=0;i<count;i++) {
    data[i*3]=(random()-.5)*42;
    data[i*3+1]=random()*20;
    data[i*3+2]=(random()-.5)*42;
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(data,3));
  const material=new THREE.ShaderMaterial({
    uniforms:{...uniforms,heightPx:{value:900}},
    depthWrite:false,transparent:true,toneMapped:false,
    vertexShader:/* glsl */`
      uniform float snow,rain,wind,heightPx,travel,time,daylight,flash;
      varying float alpha,isSnow;
      varying vec2 fall;
      void main() {
        float seed=fract(dot(position,vec3(.718,.37,.128)));
        isSnow=step(rain,snow);
        float speed=mix(8.+seed*6.,.56+seed*1.27,isSnow);
        float horizontal=travel*(.35+seed*.31);
        vec3 p=position;
        p.x=mod(p.x+horizontal+21.,42.)-17.2;
        p.z=mod(p.z+horizontal*.39+21.,42.)-23.4;
        p.y=mod(position.y-time*speed,20.)-3.;
        p.x+=isSnow*.35*sin(time*.72+position.z);
        p.z+=isSnow*.26*cos(time*.60+position.x);
        float edge=max(max(-.52-p.x,p.x-8.07),max(-5.28-p.z,p.z-.48));
        vec4 eye=modelViewMatrix*vec4(p,1.);
        vec3 viewFall=mat3(viewMatrix)*vec3(wind*.65,-speed,wind*.25);
        fall=normalize(viewFall.xy+vec2(.001,.0));
        float amount=mix(rain,snow,isSnow);
        alpha=smoothstep(.05,.40,edge)*smoothstep(1.,2.8,-eye.z)
              *smoothstep(seed*.8,seed*.8+.19,amount)*(.28+.50*seed)
              *(.45+.55*daylight+.55*flash);
        gl_Position=projectionMatrix*eye;
        float size=mix(.14+seed*.14,.025+seed*.028,isSnow);
        gl_PointSize=clamp(size*.5*heightPx*projectionMatrix[1][1]/max(-eye.z,1.),1.25,mix(44.,12.,isSnow));
      }`,
    fragmentShader:/* glsl */`
      varying float alpha,isSnow;
      varying vec2 fall;
      void main() {
        vec2 p=vec2(gl_PointCoord.x,1.-gl_PointCoord.y)*2.-1.;
        float side=abs(dot(p,vec2(fall.y,-fall.x)));
        float stem=abs(dot(p,fall));
        float rainShape=(1.-smoothstep(.015,.125,side))*(1.-smoothstep(.30,.96,stem));
        float snowShape=1.-smoothstep(.12,1.,length(p));
        float opacity=mix(rainShape*.72,snowShape,isSnow)*alpha;
        if(opacity<.018) discard;
        gl_FragColor=vec4(mix(vec3(.52,.67,.81),vec3(.80,.90,1.),isSnow),opacity);
        #include <colorspace_fragment>
      }`,
  });
  const flakes=new THREE.Points(geometry,material);
  flakes.frustumCulled=false;
  const viewport=new THREE.Vector4();
  flakes.onBeforeRender=renderer=>{material.uniforms.heightPx.value=renderer.getCurrentViewport(viewport).w;};
  return flakes;
}

function driftingLeaves(uniforms) {
  const count=530, positions=new Float32Array(count*3);
  let seed=283;
  const next=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for (let i=0;i<count;i++) {
    positions[i*3]=next()*44;
    positions[i*3+1]=next()*13;
    positions[i*3+2]=next()*39;
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
  const material=new THREE.ShaderMaterial({
    uniforms:{...uniforms,heightPx:{value:900}},transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:/* glsl */`
      uniform float time,travel,gust,daylight,heightPx,season;
      varying float fade,angle,phase,salt;
      void main() {
        salt=fract(dot(position,vec3(.18,.734,.351)));
        float flow=travel*(.81+.55*salt);
        float whirl=position.z*.67+time*(1.0+salt);
        vec3 p;
        p.x=mod(position.x+flow,44.)-18.;
        p.z=mod(position.z+flow*.37,39.)-22.+sin(whirl)*.66;
        p.y=mod(position.y-time*(.17+salt*.31),13.)-5.2+sin(whirl+position.x)*(.42+.73*salt);
        float outer=max(max(-.55-p.x,p.x-8.12),max(-5.05-p.z,p.z-.52));
        bool powder=season>2.5;
        if (powder) p.y=p.y*.55-1.8;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float gusts=.53+.47*sin(time*.47+p.x*.21+p.z*.08);
        fade=gust*smoothstep(.06,.56,outer)*smoothstep(1.5,3.4,-eye.z)
          *smoothstep(0.,.42,gusts)*(.38+.62*daylight);
        if (powder) fade*=.41;
        angle=whirl*.81+position.x;
        phase=.24+.76*abs(cos(whirl*1.42));
        float size=(powder ? .090 : .118)*(.5+.7*salt);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(size*heightPx*.58*projectionMatrix[1][1]/max(-eye.z,.8),1.1,23.);
      }`,
    fragmentShader:/* glsl */`
      uniform float season,daylight;
      varying float fade,angle,phase,salt;
      void main() {
        vec2 p=gl_PointCoord*2.-1.;
        p=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p;
        float pod=length(vec2(p.x*.95,p.y/phase*1.62));
        float leaf=1.-smoothstep(.69,1.,pod);
        float petal=1.-smoothstep(.54,1.,length(p*vec2(1.11,1.46/phase)));
        float powder=1.-smoothstep(.13,1.,length(p*vec2(.89,1.52)));
        float alpha=(season<.5 ? petal : season>2.5 ? powder*.75 : leaf)*fade;
        if(alpha<.018) discard;
        vec3 autumn=mix(vec3(.43,.081,.010),vec3(.73,.31,.040),salt);
        vec3 color=season<.5 ? vec3(.79,.34,.44) : season<1.5 ? vec3(.17,.29,.04) :
          season<2.5 ? autumn : vec3(.63,.75,.88);
        color*=.47+.53*daylight;
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`,
  });
  const particles=new THREE.Points(geometry,material);
  particles.frustumCulled=false;
  const viewport=new THREE.Vector4();
  particles.onBeforeRender=renderer=>{material.uniforms.heightPx.value=renderer.getCurrentViewport(viewport).w;};
  return particles;
}

function windowMoisture(uniforms) {
  const material=new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:/* glsl */`
      varying vec2 pane,metres;
      void main() {
        pane=uv;
        metres=(modelMatrix*vec4(position,1.)).xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec2 pane,metres;
      uniform float wet,ice,time,daylight,flash;
      ${NOISE}
      vec2 droplets(vec2 uv,float rate) {
        vec2 cell=floor(uv);
        float seed=hash(cell);
        vec2 bead=fract(uv)-vec2(.22+.57*hash(cell+6.),.19+.62*hash(cell+16.));
        float hit=step(1.-wet*.73,seed);
        float r=length(bead*vec2(1.,.85));
        vec2 edge=vec2(r,length((bead-vec2(-.034,.04))*vec2(1.,.85)));
        float lamp=(1.-smoothstep(rate*.40,rate*.88,edge.y))*.58;
        float rim=smoothstep(rate*.45,rate*.74,r)*(1.-smoothstep(rate*.79,rate,r));
        return vec2(lamp,rim*.43)*hit;
      }
      vec2 rivulets(vec2 q) {
        float lane=floor(q.x*20.);
        float seed=hash(vec2(lane,4.2));
        float y=q.y+time*(.074+.16*seed);
        float phase=fract(y*1.85+seed*18.);
        float x=fract(q.x*20.)-(.20+.59*seed)+.042*sin(q.y*16.+seed*33.);
        float enabledLane=step(.88-wet*.36,seed);
        float tail=(1.-smoothstep(.024,.098,abs(x)))*smoothstep(.61,.94,phase);
        float tip=1.-smoothstep(.035,.14,length(vec2(x,(phase-.94)*5.8)));
        return vec2(tip*.84,tail*.26)*enabledLane;
      }
      void main() {
        vec2 fine=droplets(metres*vec2(87.,77.)+3.,.23);
        vec2 beads=droplets(metres*vec2(34.,31.),.135);
        vec2 streams=rivulets(metres);
        vec2 drops=(fine*.45+beads*.88+streams)*wet;
        float edge=min(min(pane.x,1.-pane.x)*.58,min(pane.y,1.-pane.y));
        float grain=fbm(metres*54.);
        float branches=pow(max(0.,sin((metres.x+metres.y*.34)*174.+grain*7.)),12.);
        float frost=(1.-smoothstep(.005,.095*ice+.006,edge+grain*.044))
                    *(grain*.42+branches*.56)*ice;
        float alpha=clamp(drops.x+drops.y+frost,0.,.84);
        if(alpha<.017) discard;
        vec3 gleam=vec3(.38,.57,.77)*(.44+.56*daylight+.66*flash);
        vec3 color=mix(vec3(.009,.024,.04),gleam,clamp((drops.x+.19*frost)/max(alpha,.01),0.,1.));
        color=mix(color,vec3(.57,.73,.87)*(.45+.55*daylight),clamp(frost*2.3,0.,1.));
        gl_FragColor=vec4(color,alpha);
        #include <colorspace_fragment>
      }`,
  });
  const overlay=new THREE.Group();
  for (const [index,[left,right]] of [[1.501,2.138],[2.182,3.598],[3.653,4.278]].entries()) {
    const pane=new THREE.Mesh(new THREE.PlaneGeometry(right-left,1.771-(index===2 ? .027 : 0)),material);
    pane.position.set((left+right)*.5,1.495,-4.809);
    pane.renderOrder=3;
    overlay.add(pane);
  }
  return overlay;
}

function snowOnSill(wallColor) {
  // A narrow ledge projects outside the frame. Four low drifts rise from it
  // as snow accumulates, with smaller amounts surviving near the mullions.
  const group=new THREE.Group();
  const shelf=new THREE.Mesh(new THREE.BoxGeometry(2.978,.034,.154),new THREE.MeshStandardMaterial({
    color:wallColor,roughness:.74,
  }));
  shelf.position.set(2.895,.543,-4.946);
  group.add(shelf);
  const snowMaterial=new THREE.MeshStandardMaterial({color:0xd9e9f2,roughness:.89});
  const drifts=[];
  for (const [x,width,height,depth,offset] of [
    [1.742,.61,.058,.119,.01],[2.209,.85,.073,.146,0],[2.984,1.04,.046,.134,-.004],
    [3.790,1.06,.081,.147,-.002],
  ]) {
    const geo=new THREE.SphereGeometry(1,32,12);
    const pos=geo.attributes.position;
    for (let i=0;i<pos.count;i++) {
      const py=pos.getY(i);
      pos.setY(i,Math.max(0,py)*(.83+.17*Math.sin(pos.getX(i)*13.+pos.getZ(i)*7.)));
    }
    geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,snowMaterial);
    mesh.position.set(x,.560,-4.950+offset);
    mesh.scale.set(width*.5,height,depth*.5);
    group.add(mesh);
    drifts.push({mesh,height});
  }
  return {
    group,
    set(amount) {
      for (const {mesh,height} of drifts) {
        mesh.visible=amount>.035;
        mesh.scale.y=height*Math.max(.012,amount);
      }
    },
  };
}

export function createWeatherEffects(scene,uniforms) {
  const particles=precipitation(uniforms);
  const leaves=driftingLeaves(uniforms);
  const moisture=windowMoisture(uniforms);
  const sill=snowOnSill(0x4e473e);
  scene.add(particles,leaves,moisture,sill.group);
  return {
    update(place) {
      particles.visible=uniforms.rain.value>.03 || uniforms.snow.value>.03;
      leaves.visible=place!=='ocean' && uniforms.gust.value>.04;
      moisture.visible=uniforms.wet.value>.03 || uniforms.ice.value>.03;
      sill.set(uniforms.ice.value);
    },
    dispose() {
      scene.remove(particles,leaves,moisture,sill.group);
      const meshes=[particles,leaves,...moisture.children,...sill.group.children];
      for (const object of meshes) object.geometry.dispose();
      for (const material of new Set(meshes.map(o=>o.material))) material.dispose();
    },
  };
}
