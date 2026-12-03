import * as THREE from 'three';
import {zodiac} from './zodiac.js';

export const NOISE = /* glsl */`
float hash(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p) {
  vec2 i=floor(p),f=fract(p);
  vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
             mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
float fbm(vec2 p) {
  mat2 warp=mat2(1.64,1.24,-1.24,1.64);
  float n=.52*noise(p);
  p=warp*p+18.;
  n+=.26*noise(p);
  p=warp*p+9.;
  n+=.13*noise(p);
  p=warp*p+11.;
  return n+.09*noise(p);
}`;

function zodiacMap() {
  // Generated from star coordinates and rotated with the same equatorial
  // basis as the procedural stars.
  const canvas=document.createElement('canvas');
  canvas.width=4096;
  canvas.height=2048;
  const ctx=canvas.getContext('2d');
  const {width,height}=canvas;
  const project=([ra,dec])=>[(.5+ra/360)*width,(.5-dec/180)*height];
  ctx.font='11px sans-serif';
  ctx.textAlign='center';
  ctx.lineWidth=.82;
  for (const [name,paths] of Object.entries(zodiac)) {
    const anchor=project(paths[0][0])[0];
    const points=new Map();
    const lines=paths.map(path=>path.map(star=>{
      const p=project(star);
      p[0]-=Math.round((p[0]-anchor)/width)*width;
      points.set(star.join(','),p);
      return p;
    }));
    const stars=[...points.values()];
    const cx=stars.reduce((sum,p)=>sum+p[0],0)/stars.length;
    const bottom=Math.max(...stars.map(p=>p[1]));
    for (const offset of [-width,0,width]) {
      ctx.save();ctx.translate(offset,0);
      ctx.strokeStyle='rgba(133,179,212,.38)';
      for (const line of lines) {
        ctx.beginPath();
        line.forEach(([x,y],i)=>i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
        ctx.stroke();
      }
      for (const [x,y] of stars) {
        ctx.fillStyle='rgba(159,199,255,.17)';
        ctx.beginPath();ctx.arc(x,y,2.35,0,Math.PI*2);ctx.fill();
        ctx.fillStyle='#e6efff';
        ctx.beginPath();ctx.arc(x,y,1.05,0,Math.PI*2);ctx.fill();
      }
      ctx.fillStyle='rgba(207,224,238,.68)';
      ctx.fillText(name,cx,bottom+13);
      ctx.restore();
    }
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;
  map.wrapS=THREE.RepeatWrapping;
  return map;
}

export function createAtmosphere(uniforms) {
  const atlas=zodiacMap();
  const material=new THREE.ShaderMaterial({
    uniforms:{...uniforms,atlas:{value:atlas}},
    side:THREE.BackSide,depthWrite:false,toneMapped:false,
    vertexShader:/* glsl */`
      varying vec3 direction;
      void main() {
        direction=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }`,
    fragmentShader:/* glsl */`
      varying vec3 direction;
      uniform vec3 sun,moon;
      uniform mat3 equatorial;
      uniform vec2 drift,meteorOrigin,meteorDirection;
      uniform float time,daylight,overcast,flash,strikeAngle,guides,cloudCover;
      uniform float meteor;
      uniform sampler2D atlas;
      ${NOISE}
      const float PI=3.14159265;

      float stars(vec2 uv,float bands,float salt) {
        vec2 grid=vec2(bands,bands*.5);
        vec2 p=uv*grid;
        vec2 cell=floor(p);
        float density=hash(cell+salt);
        vec2 off=vec2(hash(cell+37.+salt),hash(cell+93.+salt))*.64+.18;
        vec2 d=fract(p)-off;
        float width=clamp(length(fwidth(p.y)),.018,.23);
        float core=exp(-dot(d,d)/max(.0018,width*width*.30));
        return core*smoothstep(.79,.99,density)*(.91+.09*sin(time*1.5+density*247.));
      }

      float lightning(vec3 ray) {
        float bearing=atan(ray.x,-ray.z)-strikeAngle;
        float y=ray.y;
        float kink=(noise(vec2(y*63.,strikeAngle*27.))-.5)*.049;
        float stem=abs(bearing+y*.35-kink);
        float fork=abs(bearing-y*.33+(.072+2.*kink));
        float trunk=(1.-smoothstep(.001,.0038,stem))*smoothstep(.025,.09,y)*(1.-smoothstep(.22,.31,y));
        float branch=(1.-smoothstep(.0008,.0029,fork))*smoothstep(.08,.13,y)*(1.-smoothstep(.18,.23,y));
        return trunk+branch*.44;
      }

      float shootingStar(vec3 d) {
        vec2 sight=vec2(atan(d.x,-d.z),asin(clamp(d.y,-1.,1.)))-meteorOrigin;
        vec2 axis=normalize(meteorDirection);
        float along=dot(sight,axis);
        float across=abs(dot(sight,vec2(-axis.y,axis.x)));
        float tail=meteor*.19-along;
        float trail=smoothstep(-.002,.008,tail)*exp(-max(tail,0.)*24.);
        float line=exp(-across*(2200.+clamp(tail,0.,.3)*4000.))*trail;
        float tip=exp(-length(vec2(across,tail))*1380.);
        return (line*.83+tip*1.9)*smoothstep(0.,.12,meteor)*(1.-smoothstep(.62,1.,meteor));
      }

      void main() {
        vec3 d=normalize(direction);
        float height=max(d.y,0.);
        float horizon=exp(-height*5.8);
        float warm=exp(-abs(sun.y+.025)*7.8);
        float towardSun=max(dot(d,sun),0.);
        vec3 zenith=mix(vec3(.0022,.0057,.016),vec3(.067,.264,.61),daylight);
        vec3 low=mix(vec3(.018,.029,.060),vec3(.59,.77,.91),daylight);
        vec3 color=mix(zenith,low,horizon*.82);
        float glow=pow(towardSun,4.)*.48+.19;
        color+=vec3(1.12,.34,.087)*glow*horizon*warm*(1.-.57*overcast);
        color+=vec3(.188,.062,.105)*exp(-pow((d.y-.135)*6.3,2.))*warm*(.43+towardSun*.57)*(1.-overcast);
        float twilightBand=exp(-pow((d.y-.062)*5.1,2.))*warm*(1.-overcast*.9);
        color+=vec3(.32,.079,.060)*twilightBand*(.68+towardSun*.32);
        color+=vec3(1.,.51,.15)*pow(towardSun,36.)*.17*(.30+warm);
        color=mix(color,color*.48+(.18+.10*horizon)*daylight,overcast*.68);

        float darkness=(1.-smoothstep(-.22,-.065,sun.y))*smoothstep(-.018,.05,d.y);
        if (darkness>.001) {
          vec3 eq=equatorial*d;
          vec2 uv=vec2(.5+atan(eq.y,eq.x)/(2.*PI),.5+asin(clamp(eq.z,-1.,1.))/PI);
          float galactic=exp(-abs(dot(eq,normalize(vec3(.42,.59,.69))))*15.);
          float field=stars(uv,370.,8.)*.56+stars(uv,655.,59.)*.13;
          color+=darkness*(vec3(.057,.096,.173)*galactic*(.16+.41*fbm(eq.xy*14.))
                           +vec3(.74,.84,1.)*field*(.58+.51*galactic));
          color+=darkness*vec3(.018,.041,.028)*horizon*.56;
          if (guides>.01) {
            vec2 dx=dFdx(uv),dy=dFdy(uv);
            dx.x-=round(dx.x);dy.x-=round(dy.x);
            vec4 chart=textureGrad(atlas,uv,dx,dy);
            color=mix(color,chart.rgb,darkness*chart.a*.59);
          }
          if (meteor>0. && meteor<1.) color+=vec3(.72,.84,1.)*shootingStar(d)*darkness*(1.-overcast);
        }

        float solarEdge=length(d-sun);
        float disk=1.-smoothstep(.008,.010,solarEdge);
        color+=vec3(1.,.77,.38)*(disk*3.1+.17*exp(-solarEdge*18.))*smoothstep(-.014,.010,sun.y);

        vec3 right=normalize(cross(vec3(0,1,0),moon)+vec3(.00001,0,0));
        vec3 up=cross(moon,right);
        vec2 local=vec2(dot(d,right),dot(d,up))/.0066;
        float r2=dot(local,local);
        if (dot(d,moon)>.996 && moon.y>-.014) {
          vec3 normal=right*local.x+up*local.y-moon*sqrt(max(1.-r2,0.));
          float lit=smoothstep(-.035,.060,dot(normal,sun));
          float maria=.68+.32*fbm(local*4.6);
          float rim=1.-smoothstep(.82,1.08,r2);
          color=mix(color,vec3(.76,.82,.89)*maria*(.078+lit*1.22),rim*(1.-daylight*.64));
          color+=vec3(.15,.21,.36)*exp(-sqrt(r2)*.76)*(.30+.70*lit)*darkness;
        }

        // Two cloud layers move at different speeds and shift with the eye.
        float vertical=max(d.y,.040);
        vec2 lower=(cameraPosition.xz+d.xz*(94.-cameraPosition.y)/vertical)*.024+drift;
        vec2 upper=(cameraPosition.xz+d.xz*(168.-cameraPosition.y)/vertical)*.012+drift*.62+94.;
        float thin=smoothstep(.55,.83,fbm(upper*vec2(.58,1.15)))*(.21+.23*cloudCover);
        float bulk=fbm(lower);
        float density=smoothstep(.73-cloudCover*.45,.88-cloudCover*.45,bulk);
        float litEdge=clamp((bulk-noise(lower+sun.xz*.62))*.65+.49,0.,1.);
        vec3 cloud=mix(vec3(.026,.043,.075),vec3(.65,.77,.89),daylight);
        cloud*=mix(.80+litEdge*.42,.46+litEdge*.48,overcast);
        cloud+=vec3(.54,.19,.11)*warm*(.32+towardSun*.62)*(1.-overcast*.84);
        float cloudMask=1.-(1.-density)*(1.-thin);
        color=mix(color,cloud,smoothstep(.006,.10,d.y)*cloudMask*(.74+overcast*.24));
        color+=flash*vec3(.29,.39,.64)*(horizon*.33+density*.46+.21);
        if (flash>.18) color+=vec3(.74,.85,1.)*lightning(d)*flash*1.44;

        color=mix(color,low*.64+vec3(.13,.048,.012)*warm,smoothstep(.02,.62,-d.y)*.85);
        color=1.-exp(-color*1.24);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  const dome=new THREE.Mesh(new THREE.SphereGeometry(1,60,32),material);
  dome.frustumCulled=false;
  // Draw behind opaque geometry using the depth buffer to skip covered pixels.
  dome.renderOrder=10000;
  return {dome, dispose(){dome.geometry.dispose();material.dispose();atlas.dispose();}};
}
