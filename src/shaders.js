export const vertex = `#version 300 es
precision highp float;
uniform vec3 stationHands;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
layout(location=3) in float aMat;
layout(location=4) in vec4 aTint;
uniform mat4 vp;
uniform float clockTime;
uniform highp int pass;
uniform float ground;
out vec3 pos;
out vec3 normal;
out vec2 uv;
flat out int mat;
out vec4 tint;
void main(){
  pos=aPos;normal=aNormal;uv=aUV;mat=int(aMat+.5);tint=aTint;
  vec3 p=aPos;
  if(mat>=80 && mat<=82){
    float angle=stationHands[mat-80];
    vec2 l=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*aUV-aUV;
    p+=vec3(-.92604*l.x,l.y,.377426*l.x);
    pos=p;mat=8;
  }
  if(mat==24||mat==28){
    float wind=sin(clockTime*2.16+aPos.y*2.5+aPos.x*1.74+aPos.z)*.047;
    p+=vec3(.66,.19,.83)*(wind*aUV.x);
  }
  if(pass==1)p.y=ground*2.-p.y;
  gl_Position=vp*vec4(p,1.);
}`;
export const shadowFragment = `#version 300 es
precision highp float;
in vec2 uv;
flat in highp int mat;
void main(){
 if(mat==84)discard;
 if(mat==29){
   vec2 p=2.*uv-1.;
   if(dot(p,p)>.77)discard;
 }
}`;
export const screenVertex = `#version 300 es
precision highp float;
out vec2 tc;
void main(){
  tc=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(tc*2.-1.,0.,1.);
}`;
const shared = `
const float PI=3.14159265;
uniform highp int pass;
uniform vec3 sun,sunColor,skyColor,eye;
uniform float dusk,wet,clockTime;
uniform sampler2D skyTex;
vec2 pano(vec3 d){
  return vec2(atan(d.x,-d.z)*(.5/PI)+.5, .5-asin(clamp(d.y,-1.,1.))/PI);
}
vec3 sky(vec3 d){
  vec2 st=pano(d);
  st.x+=.092-atan(sun.x,-sun.z)*(.5/PI);
  st.y=clamp(st.y,.005,.493);
  vec3 s=textureLod(skyTex,st,0.).rgb;
  s=s*s*mix(vec3(2.37,2.57,2.99),vec3(.29,.472,.93),dusk);
  float cosDist=max(0.,dot(d,sun));
  s+=sunColor*(pow(cosDist,12.)*.32+pow(cosDist,360.)*.97+pow(cosDist,14000.)*9.);
  return s;
}
float hash(vec2 p){
  vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float noise(vec2 p){
  vec2 f=fract(p),i=floor(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
// Square-root encoding provides highlights without requiring floating-point render targets.
vec4 encode(vec3 v){return vec4(sqrt(max(v,vec3(0.)))*.36,1.);}
vec3 decode(vec3 v){return v*v*7.71605;}
`;
export const skyFragment =
  `#version 300 es
precision highp float;
in vec2 tc;
uniform mat3 rays;
out vec4 frag;
` +
  shared +
  `
void main(){
  vec3 d=normalize(rays*vec3(tc*2.-1.,1.));
  if(pass==1)d.y*=-1.;
  frag=encode(sky(d));
  gl_FragDepth=1.;
}`;
export const fragment =
  `#version 300 es
precision highp float;
precision highp sampler2DArray;
precision highp sampler2DShadow;
in vec3 pos;
in vec3 normal;
in vec2 uv;
flat in highp int mat;
in vec4 tint;
out vec4 frag;
uniform highp sampler2DArray diffuseTex,pbrTex,interiors,facadeTex;
uniform highp sampler3D horizon;
uniform sampler2D shopTex,regionTex,aerialTex;
uniform sampler2D atlas,ambientMap,laneMap,mirrorMap;
uniform samplerCube probe;
uniform sampler2DShadow shadowMap;
uniform mat4 lightVP;
uniform vec2 resolution;
uniform float ground,elevation;
uniform vec3 lamps[10];
uniform vec3 probeEye;
` +
  shared +
  `
float directShadow(vec3 p,vec3 n,float diff){
  vec3 q=(lightVP*vec4(p+n*.034,1.)).xyz*.5+.5;
  q.z-=.000065+.00012*(1.-diff);
  if(max(abs(q.x-.5),abs(q.y-.5))>.499)return .88;
  vec2 t=.77/vec2(textureSize(shadowMap,0));
  float s=0.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)
    s+=texture(shadowMap,q+vec3(t*vec2(i,j),0));
  return s/9.;
}
mat3 tangentSpace(vec3 n,vec3 p,vec2 v){
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec2 a=dFdx(v),b=dFdy(v);
  vec3 U=cross(dy,n),V=cross(n,dx);
  vec3 t=U*a.x+V*b.x,bit=U*a.y+V*b.y;
  float r=inversesqrt(max(1.e-14,max(dot(t,t),dot(bit,bit))));
  return mat3(t*r,-bit*r,n);
}
vec3 distantTerrain(vec2 st,float radius){
    vec3 ortho=textureLod(aerialTex,st,clamp(log2(max(radius,1.)/1240.),0.,4.)).rgb;
    vec3 tintSky=mix(vec3(.43,.54,.675),vec3(.039,.067,.107),dusk);
    vec3 color=ortho*ortho*(skyColor*.62+sunColor*sun.y*.52)*mix(1.,.15,dusk);
    return mix(color,tintSky,1.-exp(-radius*.000512));
}
void main(){
  if(pass==1&&pos.y<ground-.32)discard;
  vec3 view=normalize(eye-pos);
  if(mat==85 || mat==86){
    float radius=length(pos.xz-eye.xz);
    vec3 n=normalize(normal);
    if(dot(n,view)<0.)n=-n;
    float light=max(0.,dot(n,sun));
    float fog=1.-exp(-distance(pos,eye)*.000591);
    vec3 haze=mix(vec3(.365,.496,.621),vec3(.058,.092,.162),dusk);
    float flight=smoothstep(8.,45.,elevation);
    vec3 albedo=tint.rgb*(mat==85?.83:.806);
    if(mat==85){
      vec2 st=vec2(dot(pos.xz,vec2(n.z,-n.x))*.335,pos.y*.327);
      vec2 pane=abs(fract(st)-.5);
      float windowMask=1.-smoothstep(.184,.315,max(pane.x,pane.y));
      albedo*=mix(1.-.57*windowMask,.842,smoothstep(840.,1620.,radius));
    }
    vec3 lit=albedo*albedo*(skyColor*.52+sunColor*light*.74)*mix(1.,.43,dusk);
    vec3 color=mix(haze,lit,(1.-fog)*flight);
    if(radius>1440.)color=mix(color,distantTerrain(vec2(pos.xz+vec2(2048.,2816.))/vec2(7680.,5632.),radius),smoothstep(1440.,2110.,radius));
    frag=encode(color);
    return;
  }
  if(mat==27){
    float radius=length(pos.xz-eye.xz);
    if(radius<322.)discard;
    frag=encode(distantTerrain(uv,radius));
    return;
  }
  vec3 geo=normalize(normal);
  if(dot(geo,view)<0.)geo=-geo;
  vec2 coords=uv;
  vec3 base=tint.rgb;
  vec3 n=geo,emit=vec3(0.);
  float rough=.88,ao=tint.a,metal=0.,puddle=0.,gloss=.028;
  float dist=distance(eye,pos);
  vec2 area=(pos.xz+256.)/384.;
  vec4 coverage=texture(ambientMap,area);
  float above=pos.y-(coverage.w*48.-32.);
  // Roof silhouettes integrated over 32 azimuths. Bias the sample into the street on upright surfaces.
  float openSky=texture(horizon,vec3(area+geo.xz*(1.24/384.),(pos.y+3.5)/24.)).r;
  float visibility=mix(openSky,1.,smoothstep(17.,27.,pos.y));
  float foot=coverage.x*(1.-smoothstep(-.12,1.59,above));
  visibility*=1.-.64*foot;
  vec2 town=pos.xz+vec2(2048.,2816.);
  vec2 cityUV=town/vec2(7680.,5632.);
  bool outside=any(lessThan(area,vec2(0.)))||any(greaterThan(area,vec2(1.)));
  bool district=outside||pos.x>86.||pos.z>122.||pos.x< -190.||pos.z< -195.;
  if(district){
    visibility=.91;
    above=10.;
    foot=0.;
  }
  vec2 stationOffset=pos.xz-vec2(516.7,34.6);
  vec2 plaza=mat2(.92604,.377426,-.377426,.92604)*stationOffset;
  bool atStation=abs(plaza.x)<100.&&plaza.y> -51.&&plaza.y<30.;
  bool underRoof=atStation&&plaza.y> -3.8&&plaza.y<24.&&pos.y<4.415;
  if(underRoof){
     float interior=smoothstep(-3.8,4.7,plaza.y)*(1.-smoothstep(17.,24.,plaza.y));
     visibility*=mix(.91,.325,interior);
  }
  bool river=false;
  int layer=mat;
  if(mat==20&&district){
    vec4 cover=texture(regionTex,cityUV);
    vec2 texel=vec2(.74/3840.,.74/2816.);
    float neighbours=texture(regionTex,cityUV+texel.xy).r+texture(regionTex,cityUV-texel.xy).r+texture(regionTex,cityUV+vec2(texel.x,-texel.y)).r+texture(regionTex,cityUV+vec2(-texel.x,texel.y)).r;
    float roadEdge=mix(cover.r,neighbours*.25,.41)-.5;
    int useCode=roadEdge>0.?6:cover.g>.388?5:cover.b>.4?4:cover.a>.7?3:cover.a>.34?2:cover.a>.12?1:0;
    vec3 ortho=textureLod(aerialTex,cityUV,clamp(log2(dist*.012),0.,4.)).rgb;
    float luma=dot(ortho,vec3(.29,.6,.11));
    if(useCode==3){
      river=true;
      base=vec3(.12,.287,.263);
      vec2 wave=pos.xz*.86;
      vec2 ripple=vec2(noise(wave+clockTime*.36),noise(wave.yx*2.6-clockTime*.47));
      n=normalize(vec3((ripple.x-.5)*.156,1.,(ripple.y-.5)*.138));
      rough=.167;gloss=.28;
    }else if(useCode>=4){
      layer=useCode==4?7:5;coords=pos.xz*.48;
      base=useCode==4?vec3(.67,.643,.596):useCode==5?vec3(.749,.719,.689):vec3(.485,.494,.511);
      float stain=noise(.21*pos.xz)*.176+noise(pos.xz*2.7)*.107;
      base*=.792+stain-.154*wet;
      if(abs(roadEdge)<.026&&cover.g>.72){
        base=mix(vec3(.384,.376,.373),vec3(.79,.766,.734),smoothstep(.001,.024,-roadEdge));
      }
      puddle=wet*smoothstep(.536,.813,noise(pos.xz*.25));
    }else{
      layer=5;coords=pos.xz*.44;
      vec3 lawn=useCode==1?vec3(.243,.294,.149):vec3(.476,.529,.29);
      bool garden=useCode!=0||ortho.g>ortho.r+.008;
      base=mix(garden?lawn:vec3(.654,.638,.611),ortho*1.46,.48);
      base*=.83+noise(pos.xz*.878)*.26;
      if(useCode==1)visibility=.54;
    }
    if(atStation){
      river=false;layer=5;coords=plaza*.32;
      bool lane=plaza.y< -17.&&plaza.x> -48.&&plaza.x<19.;
      bool hall=plaza.y>0.&&plaza.y<24.;
      float tile=hall?1.23:4.8;
      vec2 edges=abs(fract(plaza/tile+.5)-.5)*tile;
      float seam=min(edges.x,edges.y);
      float q=noise(plaza*.33)*.131+noise(plaza*1.9)*.073;
      base=(lane?vec3(.48,.476,.464):hall?vec3(.627,.626,.605):vec3(.753,.726,.69))*(.782+q);
      base*=mix(.38,1.,smoothstep(.0,.029,seam));
      if(lane&&abs(abs(plaza.y+35.)-1.66)<.051)base=vec3(1.);
      if(abs(abs(plaza.x-14.)-.322)<.124&&plaza.y> -7.&&plaza.y<27.)base=vec3(.93);
      if(hall){visibility=.36;puddle=0.;}
      ao*=.72+.28*smoothstep(.0,1.12,abs(plaza.y));
      float shade=length(max(abs(plaza-vec2(-8.,-28.61))-vec2(5.92,1.19),vec2(0.)));
      ao*=mix(.21,1.,smoothstep(.0,1.17,shade));
      if(plaza.y> -16.&&plaza.y< -8.){
        for(int i=0;i<8;i++){
          float x=float(i)*5.-35.+(i>3?2.:0.)+(i==7?3.:0.);
          float d=distance(vec2(x,-11.6+1.27*sin(float(i)*4.38)),plaza);
          ao*=mix(.18,1.,smoothstep(.91,1.68,d));
        }
      }
    }
  }else if(mat==20){
    float road=texture(laneMap,area).r*12.75;
    bool main=road<2.56;
    layer=main?0:1;
    vec2 dir=pos.z>5.?vec2(.969,-.247):vec2(.828,-.561);
    coords=vec2(dot(pos.xz,dir),dot(pos.zx,dir*vec2(1,-1)))*(main?.431:.656);
    float channel=abs(road-2.568);
    base=main?vec3(1.12,1.14,1.18):vec3(1.13,1.15,1.19);
    if(channel<.132){
      layer=5;coords=pos.xz*.71;base=vec3(.74,.73,.71);
      if(channel>.105)base*=.81;
    }
    if(road<.063)base*=.84;
    float s=noise(pos.xz*.271)*.66+noise(pos.zx*1.13)*.29+noise(pos.zx*4.1)*.05;
    puddle=wet*smoothstep(.535,.747,s+.07*coverage.x);
    base*=mix(.68,1.14,noise(.14*pos.xz))*(1.-.27*wet);
  }

  if(layer<8){
    vec3 v=vec3(coords,float(layer));
    vec3 rgb=texture(diffuseTex,v).rgb;
    vec3 surf=texture(pbrTex,v).rgb;
    vec2 bump=surf.rg*2.-1.;
    float strength=layer==3?.52:(mat==20?.69:.92);
    if(layer==3){
      rgb=mix(vec3(.99),vec3(dot(rgb,vec3(.33)))*1.42,.77);
      float streak=noise(vec2((pos.x+pos.z)*1.4,pos.y*.117));
      float dirt=1.-smoothstep(-.05,.74+streak*.74,above);
      base*=1.-.11*streak-.31*dirt;
    }
    if(layer==5)rgb=vec3(dot(rgb,vec3(.48)));
    if(layer==2||layer==7)rgb=mix(rgb,vec3(dot(rgb,vec3(.35))),.56);
    if(mat==20)rgb=mix(rgb,vec3(dot(rgb,vec3(.34))),.52);
    if(mat==20&&atStation){
       rgb=mix(vec3(.789+.115*noise(plaza*21.)),rgb,.29);
       strength*=.52;
       base*=1.079;
    }
    base*=rgb;
    rough=clamp(surf.b,.34,.97);
    mat3 tbn=tangentSpace(geo,pos,coords);
    n=normalize(tbn*vec3(bump*strength*(1.-puddle*.81),1.));
    if(mat==20){
      rough=mix(rough,.27,wet*.68+puddle*.29);
      gloss+=wet*.064+puddle*.13;
    }
  }else if(mat==83){
    vec2 st=abs(geo.y)>.5?pos.xz:vec2(dot(pos.xz,vec2(geo.z,-geo.x)),pos.y);
    float leaf=noise(st*48.);
    float depth=noise(st*4.8)*.43+noise(st*14.)*.27+leaf*.52;
    if(depth<.246)discard;
    n=normalize(geo+vec3(leaf-.5,depth-.35,noise(st*18.2)-.5));
    base*=.36+depth*.958;
    gloss=.008;
  }else if(mat==84){
    vec2 diamond=vec2(uv.x+uv.y,uv.x-uv.y)*10.;
    vec2 grid=abs(fract(diamond)-.5);
    float fade=smoothstep(5.,23.,dist);
    if(min(grid.x,grid.y)>.042-.027*fade)discard;
    rough=.68;
  }else if(mat>=30){
    int photo=mat>=50?mat-50:mat-30;
    vec3 rgb=texture(facadeTex,vec3(uv,float(photo))).rgb;
    // Retain the masonry and pigment response under changing illumination.
    vec2 st=vec2(pos.x-pos.z,pos.y)*.36;
    vec2 bump=texture(pbrTex,vec3(st,3.)).rg*2.-1.;
    n=normalize(geo+vec3(geo.z*bump.x,bump.y,-geo.x*bump.x)*.17);
    base*=rgb*(photo==4||photo==9?1.54:photo==18?1.39:1.085);
    if(photo>=12&&photo<=15||photo==19){
      base=pow(base,vec3(1.19))*.93;
      gloss=.008;
    }
    if(mat>=50&&mat<74)emit=rgb*rgb*vec3(.96,.79,.51)*(.12+dusk*1.12);
    if(mat==75&&uv.y>.778&&uv.y<.865&&uv.x>.30&&uv.x<.59)
      emit=rgb*rgb*vec3(1.,.88,.65)*(.09+.85*dusk);
    if(mat>=70&&mat<74){
       n=geo;emit=rgb*rgb*vec3(.92,.96,1.)*(.178+.119*dusk);
       if(mat==70){rough=.24;gloss=.072;base*=.86;}
       if(mat==71){
        vec2 sheet=plaza+vec2(14.,34.75);
        float lace=noise(sheet*3.4)*.56+noise(sheet*21.)*.44;
        vec2 weave=abs(fract((sheet+vec2(sheet.y*.326,sheet.x*.37)+.045*noise(sheet*1.47))*.75)-.5);
        float thread=smoothstep(.001,.016,min(weave.x,weave.y));
        rough=.62;gloss=.034;
        emit=vec3(.18,.237,.327)*(.97-.48*dusk)*(.68+.62*lace)*(.57+.43*thread);
        base*=mix(.51,1.,thread)*(.73+.55*lace);
      }
       if(mat==73){emit=rgb*rgb*.22;base*=1.03;}
    }
  }else if(mat==25||mat==26||mat==28){
    vec4 label=texture(shopTex,uv);
    if(label.a<.5)discard;
    base*=label.rgb;
    if(mat==26)emit=base*base*(.047+dusk*.57);
  }else if(mat==9||mat==21){
    metal=mat==21?.9:.49;rough=mat==21?.184:.35;gloss=.25;
  }else if(mat==15||mat==16){
    vec4 t=texture(atlas,uv);
    if(t.a<.43)discard;
    base*=t.rgb;
    if(mat==16)emit=base*base*(.06+dusk*.684);
  }else if(mat==17){
    emit=vec3(1.,.518,.194)*(.78+dusk*6.7);
  }else if(mat==29){
    vec2 p=uv*2.-1.;
    float clump=noise(p*4.5+pos.xz*.53);
    float branch=noise(p*13.+pos.y*.43);
    float leaf=noise(p*41.+pos.xz*2.6);
    float density=clump*.63+branch*.53+leaf*.67;
    if(dot(p,p)*.64+.57>density)discard;
    float volume=clamp(.84-p.y*.38-dot(p,p)*.32,0.,1.);
    n=normalize(geo*.49+vec3(p.x*.44,volume-.36,p.y*.34)+vec3(clump,leaf,branch)-.49);
    ao*=.56+volume*.44;
    base*=(.52+leaf*.54+branch*.35)*mix(.84,1.18,volume);
    gloss=.012; rough=.84;
  }else if(mat==18){
    vec2 p=uv*2.-1.;
    if(dot(p,p)>1.-.29*noise(p*9.))discard;
    ao*=.74+.26*uv.x;
  }else if(mat==19){
    vec2 w=pos.xz*6.;
    n=normalize(geo+vec3(noise(w+clockTime)-.5,0.,noise(w.yx-clockTime)-.5)*.19);
    gloss=.38;rough=.145;
  }else if(mat==22||mat==24){
    ao*=.808+.062*noise(pos.xy*48.);
  }
  float ndv=max(dot(n,view),.001);
  float ndl=max(dot(n,sun),0.);
  vec3 refl=reflect(-view,n);
  float fres=pow(1.-ndv,5.);
  float upness=clamp(n.y*.56+.58,0.,1.);
  vec3 bounce=vec3(.158,.128,.104)*(1.-.61*foot)*(.82+.18*min(1.,sunColor.r));
  float skylight=visibility*(.8+.2*visibility);
  vec3 ambient=(bounce*(1.-.63*upness)+skyColor*upness*skylight*.91);
  ambient*=mix(1.,.176,dusk)*ao*(.94+.14*n.y);
  float shadow=0.;
  if(ndl>.001&&dusk<.99)shadow=directShadow(pos,geo,ndl);
  vec3 h=normalize(view+sun);
  float nh=max(0.,dot(n,h));
  float alpha=max(.008,rough*rough*rough*rough);
  float den=nh*nh*(alpha-1.)+1.;
  float spec=alpha/(PI*den*den+.0005);
  float f0=mix(gloss,1.,pow(1.-max(dot(h,view),0.),5.));
  vec3 local=vec3(0.);
  if(dusk>.1||visibility<.42){
    for(int i=0;i<10;i++){
      vec3 l=lamps[i]-pos;
      float sq=dot(l,l);
      if(sq<80.)local+=vec3(1.,.485,.181)*(.3+5.9*dusk)*max(.06,dot(normalize(l),n))/(.4+sq);
    }
  }
  if(underRoof){
     vec2 ceiling=vec2(mod(plaza.x+95.75,3.5)-1.75,mod(plaza.y+1.75,6.5)-3.25);
     local+=vec3(1.,.864,.69)*(.052+dusk*.29)/(1.+.39*dot(ceiling,ceiling));
  }
  vec3 diffuse=base*base*(ambient+local+sunColor*shadow*ndl)*(1.-metal*.53);
  if(mat==2 || mat==7)diffuse*=.76;
  if((mat>=42&&mat<=45)||mat==49||(mat>=74&&mat<80))diffuse*=1.-.56*shadow*ndl*min(1.,sunColor.r);
  if(mat==44)diffuse*=.48;
  vec3 col=diffuse+emit+sunColor*min(3.,spec*f0)*shadow*ndl;
  if((mat>=10&&mat<=14)||mat==23){
    bool shop=mat>=11&&mat<=14;
    vec3 T=normalize(cross(vec3(0,1,0),geo));
    vec3 ray=vec3(-dot(view,T),-view.y,-ndv);
    ray.xy+=vec2(uv.x-.5,.5-uv.y)*vec2(shop?1.16:.37,.49);
    vec2 st=pano(normalize(ray));
    st.x+=shop?0.:.22;
    vec3 inside=texture(interiors,vec3(st,shop?float(mat-11):0.)).rgb;
    float bright=shop?.092+dusk*.52:(mat==23?.038+dusk*.82:.009);
    // Correct the view from the nearest environment probe to the approximate
    // opposite wall. Different glazing panels have slightly different normals.
    vec3 virtualHit=pos+refl*(13.6/max(.53,abs(dot(geo,refl))));
    vec3 reflectedDir=normalize(virtualHit-probeEye);
    vec3 reflection=pass==2?sky(refl)*.196:decode(textureLod(probe,reflectedDir,shop?1.37:2.16).rgb);
    reflection=mix(reflection,vec3(dot(reflection,vec3(.29,.58,.13))),.35);
    vec3 glass=vec3(.866,.954,1.)*reflection*((shop?.147:.237)+.56*fres);
    float curtain=.5+.43*sin(uv.x*47.);
    col=glass+inside*inside*bright*(1.-fres)*vec3(1.,.852,.67);
    if(!shop)col+=ambient*vec3(.118,.099,.082)*curtain*(.48+smoothstep(.27,.5,abs(uv.x-.5)));
    col=col*base+.009*skyColor*(1.-dusk);
  }
  if(mat>=30&&mat<80&&pass!=2&&!(mat>=42&&mat<=44||mat==49)){
    float glazing=mat==70?.243:mat==71?.028:mat==73?.069:mat>=50&&mat<74?.17:.061*(1.-smoothstep(.23,.52,dot(base,vec3(.3))));
    col+=decode(textureLod(probe,refl,1.36).rgb)*glazing*(.46+fres);
  }
  if((metal>0.||mat==19)&&pass!=2){
    col+=decode(textureLod(probe,refl,3.).rgb)*base*(.19+.38*fres);
  }
  if(river){
    vec3 r=pass==2?sky(refl)*.39:decode(textureLod(probe,refl,2.4).rgb);
    col=mix(col,r,.14+.72*fres);
  }
  if(mat==20&&!river&&wet>.01&&pass==0){
    vec2 k=gl_FragCoord.xy/resolution;
    vec2 delta=n.xz*.083+vec2(noise(pos.zx*3.)-.5,noise(pos.xz*2.)-.5)*.009;
    vec3 r=decode(textureLod(mirrorMap,clamp(k+delta,vec2(.001),vec2(.999)),mix(2.24,.64,puddle)).rgb);
    float weight=(.022+.38*fres)*(.33+puddle*1.27)*wet;
    col=col*(1.-weight)+r*weight;
  }
  float fog=1.-exp(-dist*(.00103+.00112*dusk+.00034*wet));
  float flight=smoothstep(8.,45.,elevation);
  fog=mix(mix(fog,1.,smoothstep(225.,426.,dist)),1.-exp(-dist*.000591),flight);
  vec3 haze=mix(vec3(.365,.496,.621),vec3(.058,.092,.162),dusk)+sunColor*pow(max(0.,dot(-view,sun)),6.)*.087;
  vec3 shaded=mix(col,haze,fog);
  float radius=length(eye.xz-pos.xz);
  if(flight>.001&&radius>229.){
    float blend=mat==20?smoothstep(229.,352.,radius):smoothstep(1440.,2110.,radius);
    if(mat==3 && abs(geo.y)<.18 && district){
      vec2 st=vec2(dot(pos.xz,vec2(geo.z,-geo.x))*.335,pos.y*.327);
      vec2 pane=abs(fract(st)-.5);
      float windowMask=1.-smoothstep(.184,.315,max(pane.x,pane.y));
      shaded*=1.-.39*windowMask*flight*smoothstep(245.,365.,radius);
    }
    if(blend>0.)shaded=mix(shaded,distantTerrain(cityUV,radius),flight*blend);
  }
  frag=encode(shaded);
}`;
export const meter = `#version 300 es
precision highp float;
uniform sampler2D frameTex,previous;
uniform float seconds;
in vec2 tc;
out vec4 frag;
void main(){
 float total=0.,weights=0.;
 for(int j=0;j<6;j++)for(int i=0;i<8;i++){
   vec2 st=(vec2(i,j)+.5)/vec2(8.,6.);
   vec3 s=textureLod(frameTex,st,6.).rgb;
   float w=1.2-length(st-.5)*1.31;
   total+=log(max(.031,dot(s,vec3(.23,.67,.1))))*w;
   weights+=w;
 }
 float aim=clamp(pow(.168/exp(total/weights),1.17),.58,2.12)*.45;
 vec2 old=texelFetch(previous,ivec2(0),0).rg;
 float current=old.x+old.y/255.;
 float next=mix(current,aim,1.-exp(-seconds*(aim<current?4.5:1.84)));
 frag=vec4(floor(next*255.)/255.,fract(next*255.),0.,1.);
}`;
export const grade = `#version 300 es
precision highp float;
uniform sampler2D frameTex,depthTex,meterTex;
uniform vec2 pixel;
uniform float clockTime,amount,dusk,shutter;
uniform mat4 previousVP;
uniform vec3 eye;
uniform mat3 rays;
in vec2 tc;
out vec4 frag;
float depth(vec2 st){
 float z=texture(depthTex,st).r;
 return .055/(1.-z*(1.-.055/5300.));
}
float grain(vec2 p){
 vec3 q=fract(vec3(p,floor(clockTime*45.))*.1031);
 q+=dot(q,q.zyx+31.32);
 return fract((q.x+q.y)*q.z);
}
float occlusion(vec2 st,float z){
 if(z>62.)return 1.;
 float occ=0.;
 vec2 dir=vec2(.784,.616);
 float radius=clamp(.41/z,.003,.06);
 for(int i=1;i<=8;i++){
   vec2 delta=dir*vec2(pixel.x/pixel.y,1.)*radius*float(i)*.125;
   dir=mat2(-.737,.676,-.676,-.737)*dir;
   float a=z-depth(st+delta),b=z-depth(st-delta);
   float diff=(a+b)*.5;
   occ+=smoothstep(.013,.11,diff)*(1.-smoothstep(.27,1.65,max(abs(a),abs(b))));
 }
 return 1.-occ*.064;
}
vec3 film(vec3 c){
 c=max(c,0.);
 return clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
}
vec3 aa(vec2 st){
 vec3 c=texture(frameTex,st).rgb;
 vec3 n=texture(frameTex,st+vec2(0.,pixel.y)).rgb;
 vec3 s=texture(frameTex,st-vec2(0.,pixel.y)).rgb;
 vec3 e=texture(frameTex,st+vec2(pixel.x,0.)).rgb;
 vec3 w=texture(frameTex,st-vec2(pixel.x,0.)).rgb;
 vec3 l=vec3(.3,.59,.11);
 vec2 d=vec2(dot(n-s,l),dot(w-e,l));
 vec2 axis=d/(length(d)+.0001)*pixel*.83;
 vec3 along=.5*(texture(frameTex,st-axis).rgb+texture(frameTex,st+axis).rgb);
 return mix(c,along,smoothstep(.028,.164,length(d))*.68);
}
void main(){
 vec2 v=tc*2.-1.;
 float r2=dot(v,v);
 vec2 st=.5+v*.5*(1.-.064*amount*(2.-r2));
 float d=depth(st);
 // Reconstruct the world point on this pixel and project it into the last frame.
 vec3 point=eye+(rays*vec3(st*2.-1.,1.))*d;
 vec4 old=previousVP*vec4(point,1.);
 vec2 travel=old.xy/max(.01,old.w)*.5+.5-st;
 float speed=length(travel/pixel);
 vec2 motion=travel*min(shutter,10./max(.01,speed))*amount*(1.-smoothstep(.15,.39,length(travel)));
 st+=motion*(tc.y-.5)*.34;
 vec2 fringe=v*(.00041*r2*amount);
 vec3 c=aa(st);
 c.r=mix(c.r,texture(frameTex,st+fringe).r,.64);
 c.b=mix(c.b,texture(frameTex,st-fringe).b,.64);
 vec3 blur=textureLod(frameTex,st,2.45).rgb;
 vec3 glow=textureLod(frameTex,st,4.35).rgb;
 vec3 bleed=textureLod(frameTex,st,6.).rgb;
 c+=.072*(c-blur);
 if(length(motion/pixel)>1.){
   vec3 acc=c;float weight=1.;
   for(int i=-3;i<=3;i++){
     if(i==0)continue;
     vec2 pt=st+motion*(float(i)/6.);
     float k=1.-smoothstep(.065,.42,abs(depth(pt)/d-1.));
     acc+=textureLod(frameTex,pt,0.).rgb*k;
     weight+=k;
   }
   c=acc/weight;
 }
 c=c*c*7.71605*occlusion(st,d);
 c+=.66*max(vec3(0.),glow*glow-.087)+.081*bleed*bleed;
 float exposure=dot(texelFetch(meterTex,ivec2(0),0).rg,vec2(1.,1./255.))/.45;
 c*=exposure*mix(.98,1.34,dusk);
 c*=1.-(.077+.095*amount)*r2;
 // Smooth highlight compression retains warm stone in the sunny preset.
 c=pow(film(c/(1.+.085*c)),vec3(.451));
 float l=dot(c,vec3(.21,.72,.07));
 c=mix(vec3(l),c,.897);
 c=clamp(c*1.035-.03,0.,1.);
 c+=vec3(-.018,.001,.023)*(1.-l)+vec3(.018,.004,-.018)*l;
 c+=((grain(gl_FragCoord.xy)+grain(gl_FragCoord.yx*1.247))-1.)*(.013*amount+.002)*(1.25-l*.56+dusk*.48);
 frag=vec4(c,1.);
}`;
