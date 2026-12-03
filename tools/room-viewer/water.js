import * as THREE from 'three';

export const WATER_LEVEL=-21;

// The coarse mesh supplies the rolling silhouette. Analytic slopes add small
// ripples in the fragment shader without subdividing the whole ocean.
const WAVES=/* glsl */`
  uniform float time,wind,waterType,quality;
  vec3 component(vec2 point,vec2 direction,float frequency,float amplitude,float phase) {
    float angle=dot(point,direction)*frequency-phase+time*sqrt(frequency*9.81);
    return vec3(sin(angle)*amplitude,cos(angle)*amplitude*frequency*direction);
  }
  vec3 swells(vec2 point) {
    float sea=smoothstep(.1,1.8,waterType);
    float group=.83+.17*sin(dot(point,vec2(.034,-.022))+time*.21);
    float fetch=mix(.10,.68,sea)*(1.+wind*(.14+sea*.17))*group;
    vec3 wave=component(point,vec2(.819,.574),mix(.44,.205,sea),fetch,1.7);
    wave+=component(point,vec2(-.41,.912),mix(.72,.346,sea),fetch*.55,2.9);
    wave+=component(point,vec2(.262,.965),mix(1.03,.58,sea),fetch*.31,2.4);
    return wave+component(point,vec2(-.864,.503),1.09,fetch*.12,0.);
  }
`;

function surfaceGrid() {
  const sides=116;
  // Concentric bands reach the horizon. Only the part near the studio has
  // short edges for visible crests and troughs.
  const bands=[.01];
  for (let r=1.3;r<185;r+=2.4+r*.011) bands.push(r);
  for (let r=192;r<9500;r*=1.26) bands.push(r);
  bands.push(12000);
  const points=[],triangles=[];
  for (const radius of bands) {
    for (let i=0;i<sides;i++) {
      const theta=i/sides*Math.PI*2;
      points.push(Math.cos(theta)*radius,0,Math.sin(theta)*radius);
    }
  }
  for (let ring=0;ring<bands.length-1;ring++) {
    for (let i=0;i<sides;i++) {
      const a=ring*sides+i,b=ring*sides+(i+1)%sides,c=b+sides,d=a+sides;
      triangles.push(a,b,d,b,c,d);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setIndex(triangles);
  return geometry;
}

export function bathymetry(ground,size) {
  if (!ground) return null;
  const points=ground.attributes.position;
  const width=Math.round(Math.sqrt(points.count));
  const bytes=new Uint8Array(points.count);
  for (let i=0;i<points.count;i++) {
    const signedDepth=WATER_LEVEL-points.getY(i);
    bytes[i]=Math.round(THREE.MathUtils.clamp((signedDepth+5)/31,0,1)*255);
  }
  const map=new THREE.DataTexture(bytes,width,width,THREE.RedFormat);
  map.minFilter=map.magFilter=THREE.LinearFilter;
  map.needsUpdate=true;
  return {map,size};
}

export function createWater(uniforms,place,bottom) {
  const mode=place==='lake' ? 0 : place==='coast' ? 1 : 2;
  const geometry=surfaceGrid();
  const material=new THREE.ShaderMaterial({
    uniforms:{...uniforms,waterType:{value:mode},bottomMap:{value:bottom?.map ?? null},bottomSize:{value:bottom?.size ?? 1},
      bottomTexel:{value:bottom ? 1/bottom.map.image.width : 0}},
    toneMapped:false,
    side:THREE.DoubleSide,
    vertexShader:/* glsl */`
      varying vec3 water;
      ${WAVES}
      void main() {
        vec4 p=modelMatrix*vec4(position,1.);
        float nearby=1.-smoothstep(115.,280.,length(p.xz));
        p.y+=swells(p.xz).x*nearby;
        water=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:/* glsl */`
      varying vec3 water;
      uniform vec3 sun,moon;
      uniform vec2 drift;
      uniform float daylight,overcast,flash,rain,snowpack,bottomSize,bottomTexel;
      uniform sampler2D bottomMap;
      ${WAVES}

      float bottomDepth(vec2 p) {
        if (waterType>1.5 || max(abs(p.x),abs(p.y))>bottomSize*.5) return 26.;
        vec2 uv=(p/bottomSize+.5)*(1.-bottomTexel)+bottomTexel*.5;
        return texture2D(bottomMap,uv).r*31.-5.;
      }
      float noiseCell(vec2 p) {
        vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
        vec4 h=fract(sin(vec2(127.1,311.7)*
                       mat4x2(i,i+vec2(1.,0.),i+vec2(0.,1.),i+1.))*43758.54);
        return mix(mix(h.x,h.y,u.x),mix(h.z,h.w,u.x),u.y);
      }
      vec3 atmosphere(vec3 d) {
        float softHorizon=exp(-max(d.y,0.)*5.8);
        float sunset=exp(-abs(sun.y+.025)*7.8);
        float toward=max(dot(d,sun),0.);
        vec3 zenith=mix(vec3(.0022,.0057,.016),vec3(.067,.264,.61),daylight);
        vec3 low=mix(vec3(.018,.029,.060),vec3(.59,.77,.91),daylight);
        vec3 color=mix(zenith,low,softHorizon*.82);
        color+=vec3(1.12,.34,.087)*(pow(toward,4.)*.48+.19)*softHorizon*sunset*(1.-.57*overcast);
        color+=vec3(.188,.062,.105)*exp(-pow((d.y-.135)*6.3,2.))*sunset*(.43+toward*.57)*(1.-overcast);
        color+=vec3(.32,.079,.060)*exp(-pow((d.y-.062)*5.1,2.))*sunset*(1.-overcast*.9)*(.68+toward*.32);
        color+=vec3(1.,.51,.15)*pow(toward,36.)*.17*(.30+sunset);
        color=mix(color,color*.48+(.18+.10*softHorizon)*daylight,overcast*.68);
        return 1.-exp(-color*1.24);
      }

      void main() {
        vec2 p=water.xz;
        vec3 eye=normalize(cameraPosition-water);
        float range=length(cameraPosition-water);
        float farWater=waterType>1.5 ? 1550. : 1250.;
        vec3 horizonColor=atmosphere(normalize(vec3(-eye.x,0.,-eye.z)));
        if (range>farWater) {
          gl_FragColor=vec4(horizonColor,1.);
          #include <colorspace_fragment>
          return;
        }
        float grazing=clamp(abs(eye.y),.023,1.);
        float depth=bottomDepth(p);
        float lake=1.-step(.5,waterType);
        float distanceFade=1.-smoothstep(150.,680.,range);
        vec3 wave=swells(p);
        vec2 slope=wave.yz*distanceFade;
        float agitation=.47+.115*wind+.28*rain;
        vec3 fine=component(p,vec2(.83,.558),3.18,.048,3.)+
                  component(p,vec2(-.94,.341),4.66,.025,1.9);
        if (quality>.5) {
          fine+=component(p,vec2(.678,-.735),7.17,.026,3.8)
               +component(p,vec2(-.513,-.858),10.1,.013,1.7);
        }
        float footprint=max(length(dFdx(p)),length(dFdy(p)));
        slope+=fine.yz*agitation*(1.-smoothstep(.075,.86,footprint));
        vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
        float fresnel=.0204+.9796*pow(1.-max(dot(normal,eye),0.),5.);
        vec3 reflected=reflect(-eye,normal);
        reflected.y=max(.002,reflected.y);
        vec3 reflectedSky=atmosphere(normalize(reflected));
        if (quality>.5) {
          vec2 ray=(p+reflected.xz*85./max(reflected.y,.055))*.021+drift;
          float cloud=smoothstep(.60-overcast*.22,.81-overcast*.22,noiseCell(ray)*.79+noiseCell(ray*2.04)*.21);
          reflectedSky=mix(reflectedSky,vec3(.64,.71,.79)*(.15+.74*daylight),cloud*.32);
        }
        float path=max(.04,depth+water.y+21.)/max(.52,grazing);
        vec3 tint=exp(-path*mix(vec3(.23,.071,.095),vec3(.091,.049,.071),lake));
        vec3 sand=mix(vec3(.45,.32,.19),vec3(.177,.174,.105),lake);
        vec3 seabed=mix(sand*.62,sand*1.14,noiseCell((p+normal.xz*max(depth,0.)*.65)*.61));
        if (quality>1.5 && depth<13.) {
          vec2 refractPos=p+normal.xz*2.5;
          float lightNet=1.-abs(sin(refractPos.x*2.3+sin(refractPos.y*1.49+time*.88))*
                                sin(refractPos.y*1.8+sin(refractPos.x*1.19-time*.68)));
          seabed+=vec3(.22,.34,.21)*pow(lightNet,9.)*exp(-max(depth,0.)*.24)*(1.-overcast);
        }
        vec3 body=mix(vec3(.004,.065,.112),vec3(.006,.057,.045),lake);
        tint*=1.-smoothstep(9.,20.,depth);
        vec3 through=mix(body,seabed,tint)*(.22+.79*daylight);
        vec3 color=mix(through,reflectedSky,fresnel);
        float solarAlignment=max(dot(reflected,sun),0.);
        float glare=pow(solarAlignment,152.)+.12*pow(solarAlignment,21.);
        float solarVisibility=smoothstep(-.025,.08,sun.y)*(1.-overcast*.96);
        vec3 specular=mix(vec3(1.0,.55,.28),vec3(1.,.91,.77),smoothstep(.06,.35,sun.y));
        color+=specular*glare*solarVisibility*(.25+1.2*fresnel);
        float lunar=pow(max(dot(reflected,moon),0.),260.);
        color+=vec3(.32,.49,.73)*lunar*(1.-daylight)*(1.-overcast)*.88;
        float textureNoise=noiseCell(p*.55+time*.09);
        float transient=sin(dot(p,vec2(.42,.76))-time*(1.9+wind*.14))*.24+textureNoise*.65;
        float lacing=smoothstep(.54,.83,transient);
        float breakers=smoothstep(-.9,1.25,depth)*(1.-smoothstep(1.7,4.9,depth+transient*.55));
        float whitecap=smoothstep(.67,1.65,wave.x+textureNoise*.29)*smoothstep(1.8,4.4,wind);
        float foam=(breakers*.72+whitecap*.58)*lacing*(1.-lake);
        float edgeIce=lake*snowpack*(1.-smoothstep(.35,3.3,depth))*.75;
        color=mix(color,vec3(.69,.79,.85)*(.24+.72*daylight),clamp(foam+edgeIce,0.,.89));
        color+=flash*vec3(.19,.27,.41);
        // Match the sky's horizon gradient at the far edge of the mesh.
        float haze=smoothstep(120.,farWater,range);
        color=mix(color,horizonColor,haze);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new THREE.Mesh(geometry,material);
  mesh.position.y=WATER_LEVEL;
  mesh.name=place==='ocean' ? 'Open Ocean · Swell and wind waves' : 'Depth shaded water';
  return mesh;
}
