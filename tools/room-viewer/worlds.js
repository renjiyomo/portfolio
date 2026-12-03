import * as THREE from 'three';
import {createAtmosphere} from './atmosphere.js';
import {createLandscape,placeIds} from './landscape.js';
import {createWeatherEffects} from './weather-effects.js';

const {lerp,smoothstep,euclideanModulo}=THREE.MathUtils;
const TAU=Math.PI*2;
const RAD=Math.PI/180;
const HOUR_PER_SECOND=24/720;
const climate={
  clear: {cloud:.24, overcast:.05, rain:0, snow:0, wind:.48},
  cloudy:{cloud:.65, overcast:.43, rain:0, snow:0, wind:1.18},
  windy: {cloud:.50, overcast:.22, rain:0, snow:0, wind:4.9},
  rain:  {cloud:.82, overcast:.77, rain:.48, snow:0, wind:1.9},
  heavy: {cloud:.94, overcast:.92, rain:.88, snow:0, wind:3.4},
  storm: {cloud:1., overcast:1., rain:1., snow:0, wind:5.6},
  snow:  {cloud:.82, overcast:.69, rain:0, snow:.85, wind:1.45},
};
const seasons={
  spring:{solarRA:5*RAD,declination:3*RAD, foliage:0, ground:.0, forecast:['clear','rain','cloudy','clear','windy']},
  summer:{solarRA:90*RAD,declination:23.4*RAD,foliage:1, ground:.0, forecast:['clear','cloudy','windy','storm','clear']},
  autumn:{solarRA:192*RAD,declination:-5*RAD,foliage:2, ground:.0, forecast:['clear','windy','rain','cloudy','heavy']},
  winter:{solarRA:270*RAD,declination:-23.4*RAD,foliage:3, ground:.87, forecast:['snow','cloudy','clear','clear','windy']},
};

export function worldSettings(input={}) {
  const season=Object.hasOwn(seasons,input.season) ? input.season : 'autumn';
  const weather=Object.hasOwn(climate,input.weather) ? input.weather : 'auto';
  return {
    season:weather==='snow' ? 'winter' : season,
    place:placeIds.includes(input.place) ? input.place : 'lake',
    weather,
    hour:Number.isFinite(input.hour) ? euclideanModulo(input.hour,24) : 17.65,
    running:input.running!==false,
    guides:input.guides!==false,
  };
}

function celestialBodies(uniforms) {
  // The studio overlooks the equator-facing side of a fictional valley at
  // 35°N. East is -X, south is -Z. The proper equatorial transform has
  // determinant +1 so the sky is never left–right mirrored.
  const latitude=35*RAD;
  const meridian=new THREE.Vector3(0,Math.cos(latitude),-Math.sin(latitude));
  const east=new THREE.Vector3(-1,0,0);
  const pole=new THREE.Vector3(0,Math.sin(latitude),Math.cos(latitude));
  const x=new THREE.Vector3(),y=new THREE.Vector3();
  const orientation=new THREE.Matrix4();
  function local(target,hourAngle,dec) {
    target.copy(meridian).multiplyScalar(Math.cos(hourAngle)*Math.cos(dec))
      .addScaledVector(east,-Math.sin(hourAngle)*Math.cos(dec)).addScaledVector(pole,Math.sin(dec));
  }
  return (hour,date,day) => {
    const solarAngle=(hour-12)*TAU/24;
    const siderealAngle=solarAngle+date.solarRA+day*TAU/365.25;
    x.copy(meridian).multiplyScalar(Math.cos(siderealAngle)).addScaledVector(east,-Math.sin(siderealAngle));
    y.copy(meridian).multiplyScalar(Math.sin(siderealAngle)).addScaledVector(east,Math.cos(siderealAngle));
    uniforms.equatorial.value.setFromMatrix4(orientation.makeBasis(x,y,pole)).transpose();
    local(uniforms.sun.value,solarAngle,date.declination);
    const age=(5.6+day)*TAU/29.53;
    const lunarRA=date.solarRA+.93+age;
    const lunarDec=Math.asin(Math.sin(lunarRA)*.39)+.067*Math.sin(age*.93+.4);
    local(uniforms.moon.value,solarAngle-.93-age,lunarDec);
  };
}

export function createWorld(scene,input) {
  const settings=worldSettings(input);
  const {sun,moon,equatorial,drift}= {
    sun:{value:new THREE.Vector3()},moon:{value:new THREE.Vector3()},
    equatorial:{value:new THREE.Matrix3()},drift:{value:new THREE.Vector2()},
  };
  const uniforms={sun,moon,equatorial,drift,
    meteorOrigin:{value:new THREE.Vector2()},meteorDirection:{value:new THREE.Vector2(1,-.6)}};
  for (const key of ['time','daylight','overcast','flash','strikeAngle','guides','cloudCover','season','snowpack',
    'wet','ice','snow','rain','wind','travel','gust','meteor']) uniforms[key]={value:0};
  uniforms.quality={value:1};
  const sky=createAtmosphere(uniforms);
  const land=createLandscape(uniforms);
  const effects=createWeatherEffects(scene,uniforms);
  scene.add(sky.dome,land.terrain);
  const orbit=celestialBodies(uniforms);
  let day=0;
  let weatherChanged=0;
  let condition;
  let initialized=false;
  let shownMinute=-1;
  let shownCondition;
  let automatic='clear';
  let forecastIn=32+Math.random()*14;
  let nextMeteor=10+Math.random()*12;
  let meteorAge=2;
  let strikeSerial=0;
  function refresh(dt,motion,force=false) {
    if (dt && settings.running) {
      const hour=settings.hour+dt*HOUR_PER_SECOND;
      day+=Math.floor(hour/24);
      settings.hour=euclideanModulo(hour,24);
    }
    const date=seasons[settings.season];
    if (settings.weather==='auto' && settings.running) {
      forecastIn-=dt;
      if (forecastIn<=0) {
        const forecast=date.forecast.filter(state=>state!==automatic);
        automatic=forecast[Math.floor(Math.random()*forecast.length)];
        forecastIn=48+Math.random()*52;
      }
    }
    const name=settings.weather==='auto' ? automatic : settings.weather;
    if (condition!==name) { condition=name; weatherChanged=uniforms.time.value; }
    const weather=climate[name];
    const visualDelta=motion ? Math.min(dt,.22) : 0;
    const snap=!initialized || !motion;
    const set=(key,target,rate)=>{
      const old=uniforms[key].value;
      uniforms[key].value=snap ? target : lerp(old,target,1-Math.exp(-rate*dt));
    };
    const weatherDelta=force && motion ? Math.max(dt,.43) : visualDelta;
    const blend=1-Math.exp(-2.8*weatherDelta);
    for (const [key,value] of Object.entries({cloudCover:weather.cloud,overcast:weather.overcast,
      rain:weather.rain,snow:weather.snow,wind:weather.wind,gust:name==='windy' ? 1 : name==='storm' ? .46 : 0})) {
      uniforms[key].value=snap ? value : lerp(uniforms[key].value,value,blend);
    }
    set('wet',weather.rain>0 ? .52+.44*weather.rain : 0,weather.rain>0 ? 1.25 : .028);
    set('ice',weather.snow>0 ? .82 : 0,weather.snow>0 ? .38 : .022);
    set('snowpack',Math.max(date.ground,.92*weather.snow),.14);
    uniforms.season.value=date.foliage;
    uniforms.guides.value=Number(settings.guides);
    uniforms.time.value+=visualDelta;
    uniforms.travel.value+=visualDelta*uniforms.wind.value;
    drift.value.x+=visualDelta*uniforms.wind.value*.021;
    drift.value.y+=visualDelta*uniforms.wind.value*.008;
    const stormTime=uniforms.time.value-weatherChanged;
    const strike=Math.floor(stormTime/10.6);
    const sinceFlash=stormTime-strike*10.6-(3.7+1.8*Math.sin(strike*2.71));
    const flash=name==='storm' && motion && sinceFlash>=0 ? .50*Math.exp(-sinceFlash*10) : 0;
    if (flash>=.19 && uniforms.flash.value<.19) strikeSerial++;
    uniforms.flash.value=flash;
    uniforms.strikeAngle.value=.12+.49*Math.sin(strike*2.4+1.1);
    orbit(settings.hour,date,day);
    uniforms.daylight.value=smoothstep(sun.value.y,-.16,.23);
    if (motion && sun.value.y<-.18 && weather.overcast<.35) {
      nextMeteor-=dt;
      meteorAge+=dt;
      if (nextMeteor<=0) {
        nextMeteor=23+Math.random()*42;
        meteorAge=0;
        uniforms.meteorOrigin.value.set((Math.random()-.5)*1.28,.27+Math.random()*.68);
        uniforms.meteorDirection.value.set(Math.random()<.5 ? -1 : 1,-.46-Math.random()*.69);
      }
      uniforms.meteor.value=Math.min(1,meteorAge/1.16);
    } else uniforms.meteor.value=1;
    land.set(settings.place);
    effects.update(settings.place);
    initialized=true;
  }
  return {
    settings,uniforms,
    get condition() {return condition;},
    get strikeSerial() {return strikeSerial;},
    setDetail(detail) { uniforms.quality.value=detail;land.setDetail(detail); },
    update:refresh,
    report(callback,force=false) {
      const minute=Math.floor(settings.hour*60+1e-7)%1440;
      if (!force && minute===shownMinute && condition===shownCondition) return;
      shownMinute=minute;shownCondition=condition;
      callback({minute,condition});
    },
    configure(change,motion) {
      const oldSeason=settings.season;
      Object.assign(settings,worldSettings({...settings,...change}));
      if (settings.season!==oldSeason) {
        automatic='clear';
        forecastIn=30+Math.random()*14;
        uniforms.snowpack.value=seasons[settings.season].ground;
      }
      refresh(0,motion,true);
    },
    dispose() {
      scene.remove(sky.dome,land.terrain);
      sky.dispose();land.dispose();effects.dispose();
    },
  };
}
