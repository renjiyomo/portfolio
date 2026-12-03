import * as THREE from 'three';

const {lerp,smoothstep}=THREE.MathUtils;
const blinkDuration=228;
const expressionDuration=940;

// Begin events from the moment the avatar is next presented, so time spent
// offscreen never queues several blinks or expressions at once.
export function createFaceMotion(random=Math.random) {
  const timeBetween=(low,high)=>lerp(low,high,random());
  let nextBlink;
  let nextExpression;
  let blinkStart;
  let expression;
  return function sample(now,calm=false) {
    nextBlink??=now+timeBetween(2300,5100);
    nextExpression??=now+timeBetween(6200,11800);
    if (blinkStart!==undefined && now-blinkStart>=blinkDuration) blinkStart=undefined;
    if (blinkStart===undefined && now>=nextBlink) {
      blinkStart=now;
      nextBlink=now+timeBetween(2750,6450);
    }
    let blink=0;
    if (blinkStart!==undefined) {
      const age=now-blinkStart;
      blink=smoothstep(age,0,76)*(1-smoothstep(age,103,blinkDuration));
    }

    if (calm) expression=undefined;
    else {
      if (expression && now-expression.start>=expressionDuration) expression=undefined;
      if (!expression && now>=nextExpression) {
        expression={start:now,direction:random()<.5 ? -1 : 1,grin:random()>.48};
        nextExpression=now+timeBetween(8100,15800);
      }
    }
    let gaze=0,smile=0;
    if (expression) {
      const age=now-expression.start;
      const ease=smoothstep(age,0,210)*(1-smoothstep(age,630,expressionDuration));
      gaze=expression.direction*ease*.23;
      smile=expression.grin ? ease : 0;
    }
    const wait=blinkStart!==undefined || expression ? 0 : Math.min(nextBlink,calm ? Infinity : nextExpression)-now;
    return {blink,gaze,smile,wait};
  };
}

export function eyeSurface(project,x,y) {
  // The artwork sits close to the curved mesh, including at its edges.
  // Extra subdivisions keep triangles from cutting across the cheek.
  const width=12,height=16,positions=[],uv=[],indices=[];
  for (let row=0;row<=height;row++) for (let col=0;col<=width;col++) {
    const u=col/width,v=row/height;
    positions.push(...project(x+(u-.5)*.104,y+(v-.5)*.131,.00125));
    uv.push(u,v);
    if (row<height&&col<width) {
      const a=row*(width+1)+col,b=a+1,c=a+width+1,d=c+1;
      indices.push(a,b,c,b,d,c);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  return geometry;
}

export function eyeInk() {
  return new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{blink:{value:0},gaze:{value:0},
      lid:{value:new THREE.Color(0x294538)},shadow:{value:new THREE.Color(0x10251e)},
      iris:{value:new THREE.Color(0x41644a)},light:{value:new THREE.Color(0xffefd5)}},
    vertexShader:`
      varying vec2 eyeUV;
      void main() {
        eyeUV=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec2 eyeUV;
      uniform float blink,gaze;
      uniform vec3 lid,shadow,iris,light;
      float spot(vec2 p,vec2 center,vec2 radii) {
        return 1.-smoothstep(.79,1.,length((p-center)/radii));
      }
      void main() {
        vec2 p=eyeUV*2.-1.;
        float x=p.x/.87;
        float edge=sqrt(max(0.,1.-x*x));
        float crease=-.11+.22*x*x;
        float upper=mix(.84*edge,crease+.036,blink);
        float lower=mix(-.74*edge,crease-.036,blink);
        float yFeather=.025+fwidth(p.y)*.24;
        float mask=(1.-smoothstep(.92,1.06,abs(x)))*
          smoothstep(lower-yFeather,lower,p.y)*(1.-smoothstep(upper,upper+yFeather,p.y));
        float reflected=exp(-dot((p-vec2(gaze,-.51))*vec2(1.35,2.65),(p-vec2(gaze,-.51))*vec2(1.35,2.65)));
        vec3 ink=mix(shadow,iris,.78*reflected);
        float rim=smoothstep(.78,.97,length(p/vec2(.87,.83)));
        ink=mix(ink,lid,rim*.55);
        float dots=spot(p,vec2(-.23+.40*gaze,.29),vec2(.170,.124))+
          spot(p,vec2(.28+.35*gaze,-.26),vec2(.076,.064))*.68;
        ink=mix(ink,light,clamp(dots,0.,1.)*(1.-smoothstep(.78,1.,blink)));
        ink=mix(ink,lid,smoothstep(.79,1.,blink));
        gl_FragColor=vec4(ink,mask);
        #include <colorspace_fragment>
      }
    `,
  });
}
