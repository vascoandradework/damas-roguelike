// Base dos shaders de tabuleiros e peças. Unidade = 1 casa; (0,0) é o centro do tabuleiro, y para cima.
// T tempo, E acontecimento (1 desce até 0), X tipo (1 captura, 2 dama ou xeque-mate), P sítio do acontecimento.
// Peças: B lado (0 claras, 1 escuras), K tipo (damas: 0 simples, 1 dama; xadrez: 1 a 6), Z número da peça,
// D desfazer-se (0 a 1), L altura no ar, U derreter, O para onde olha.
const LIB = `#version 300 es
precision highp float;
uniform vec2 R,C,P,O; uniform float A,T,E,X,B,K,Z,D,L,U; uniform sampler2D N; uniform vec3 W[32];
in vec2 v; out vec4 o;
#define PI 3.14159265
#define S smoothstep
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h2(vec2 p){float n=h1(p);return vec2(n,h1(p+n+3.1));}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y);}
float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
float f3(vec2 p){float v=0.,a=.55;for(int i=0;i<3;i++){v+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}
mat2 rt(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec3 pal(float t){return .5+.5*cos(6.2832*(t+vec3(0,.33,.67)));}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
vec3 vo(vec2 p,float t){vec2 n=floor(p),f=fract(p);float a=9.,b=9.,d=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),h=h2(n+g);h=.5+.42*sin(t+6.28*h);float l=length(g+h-f);if(l<a){b=a;a=l;d=h1(n+g+7.);}else b=min(b,l);}return vec3(a,b-a,d);}
float sky(vec2 p,float s){vec2 g=p*s,i=floor(g),f=fract(g)-.5;vec2 h=h2(i)-.5;float b=h1(i+9.);return S(.09,.0,length(f-h*.7))*step(.72,b)*(.55+.45*sin(T*(1.+b*3.)+b*40.));}
float bolt(vec2 p,float s,float k){float y=p.y*k+s*17.;p.x+=(ns(vec2(y*2.,s))-.5)*.5+(ns(vec2(y*6.,s+4.))-.5)*.18+(ns(vec2(y*19.,s+8.))-.5)*.05;return abs(p.x);}
float pulse(float s,float r){float i=floor(T*r+s),f=fract(T*r+s);return step(.45,h1(vec2(i,s)))*exp(-f*5.)*S(0.,.08,f);}
vec3 fire(float t){return clamp(vec3(1.7*t,1.05*t*t,.42*t*t*t*t),0.,1.5);}
vec4 ov(vec4 a,vec4 b){return vec4(a.rgb*(1.-b.a)+b.rgb,a.a+b.a*(1.-a.a));}
float gear(vec2 p,float n,float r){float l=length(p),a=atan(p.y,p.x);return l-r*(1.+.13*S(-.3,.3,sin(a*n)));}
`;
const AURA = 'vec4 aura(vec2 b,float d){return vec4(0);}';

// ---- tabuleiro: sq pinta as casas (k = 1 nas escuras), rim a moldura (x de dentro para fora, s ao longo), aura o que sai para fora
export const BOARD = (src) =>
  LIB +
  `${src}
${/vec4 aura\(/.test(src) ? '' : AURA}
#ifndef WD
#define WD .42
#endif
uniform float V,J;
float bx(vec2 p,float w){vec2 q=abs(p)-w;return length(max(q,0.))+min(max(q.x,q.y),0.);}
void main(){
  vec2 b=(gl_FragCoord.xy-C)/A*V,a=abs(b);float px=1.2/A,d=max(a.x,a.y)-4.,e=bx(b,3.9+WD)-.1;
  vec4 c=vec4(0,0,0,.6*S(.45,-.1,bx(b+vec2(0,.22*V),3.9+WD)));
  c=ov(c,aura(b,e));
  if(e<px){vec3 t;
    if(d<0.){
#ifdef BEND
      b=bend(b);b=clamp(b,-3.999,3.999);
#endif
      vec2 g=b+4.,i=floor(g);float k=1.-mod(i.x+i.y+J,2.);t=sq(b,i,fract(g)-.5,k);
      t*=1.-.35*S(.16,0.,-d);
      t+=ACC*E*.45*exp(-pow((length(b-P)-(1.-E)*9.)*2.,2.));
    }else{
      float x=d/WD;bool h=a.x>a.y;t=rim(b,clamp(x,0.,1.),h?b.y:b.x);
      float l=h?-sign(b.x)*.35:sign(b.y);t*=.72+.42*sin(x*PI)+.16*l*(x-.5)*2.;
      t*=1.-.3*S(.03,0.,abs(a.x-a.y));
    }
    t=mix(t,EDGE,S(.035+px,.02,abs(d-.02)));
    c=ov(c,vec4(t,1.)*S(px,-px,e));
  }
  o=c;
}`;

// ---- peça de damas: face (u dentro do círculo 1), side (a ângulo, z de cima para baixo)
export const DISC = (src) =>
  LIB +
  `
float crown(vec2 p){float x=abs(p.x),y=p.y,t=x<.24?mix(.34,.02,x/.24):mix(.02,.3,(x-.24)/.24);
 float d=max(max(-y-.32,(y-t)*.6),(x-(.36+.17*(y+.32)))*.95);return min(d,min(length(vec2(x,y-.4))-.08,length(vec2(x-.5,y-.36))-.07));}
${src}
${/float rad\(/.test(src) ? '' : 'float rad(float a){return 1.;}'}
${/vec4 aura\(/.test(src) ? '' : 'vec4 aura(vec2 p,float d,float a){return vec4(0);}'}
#ifndef GLOSS
#define GLOSS .22
#endif
#ifndef CR
#define CR mix(vec3(.86,.5,.06),vec3(1.,.8,.3),B)
#endif
#ifndef BACK
#define BACK mix(vec3(1.,.97,.88),vec3(.06,.03,.05),B)
#endif
#ifndef ROUND
#define ROUND 1.
#endif
void main(){
  vec2 p=v;float px=1.3/A,RR=.385,H=.075*(1.+1.2*K);
  vec2 q=p-vec2(0,clamp(p.y,-H*.5,H*.5));float an=atan(q.y,q.x),rr=RR*rad(an),d=length(q)-rr;
  vec2 s0=p-vec2(.03+L*.15,-H*.5-.05-L*.45);vec4 c=vec4(0,0,0,.55*S(.1+L*.15,-.06,length(s0)-RR)*S(.9,.3,L));
  vec2 u=(p-vec2(0,H*.5))/rr;float r=length(u),a=atan(u.y,u.x);
  if(d<px){
    float yt=H*.5-sqrt(max(0.,rr*rr-p.x*p.x)),z=clamp((yt-p.y)/H,0.,1.);
    vec3 sd=side(asin(clamp(p.x/rr,-1.,1.)),z)*(.5+.4*S(.4,-.3,p.x))*mix(1.,.75,z);
    if(K>.5)sd*=1.-.6*S(.1,.03,abs(z-.5));
    vec3 f=face(u,r,a);vec2 l=vec2(-.5,.84);
    f*=1.+.38*ROUND*dot(u/max(r,.01),l)*S(.84,1.,r);
    f+=GLOSS*(S(.34,.0,length(u-vec2(-.36,.5)))*.55+S(.06,.0,abs(r-.95))*max(0.,dot(u/max(r,.01),l)));
    if(K>.5){f=mix(f,BACK,.62*S(.74,.6,r));float k=crown(u/1.1),ks=crown((u+vec2(-.03,.05))/1.1);f*=1.-.45*S(.06,-.04,ks);f=mix(f,mix(vec3(.2,.07,.0),vec3(.1,.03,.0),B),S(.075,.045,k));
      vec3 g=CR*(.72+.5*S(-.4,.5,u.y))+vec3(1.,.95,.7)*.55*S(.13,0.,abs(u.x*.8+u.y*.5-mod(T*.8+Z*.3,4.)+2.));f=mix(f,g,S(.02,-.02,k));}
    vec3 t=mix(sd,f,S(px,-px,(r-1.)*rr));
    c=ov(c,vec4(t,1.)*S(px,-px,d));
  }
  c=ov(c,aura(p,d,an));
  if(D>0.){float n=fb(p*8.+Z*7.)*.8+.1,e=n-D;c*=S(0.,.03,e);c.rgb+=ACC*S(.14,.0,e)*S(0.,.03,e)*c.a;}
  o=c;
}`;

// ---- peça de xadrez: a forma vem numa textura (distância, relevo, riscos, acentos); mat pinta-a
export const CHESS = (src, scl) =>
  LIB +
  `
#define SCL ${scl}
vec4 tx(vec2 p){vec2 q=p/SCL+.5,c=clamp(q,.01,.99);vec4 t=texture(N,vec2((K-1.+c.x)/6.,1.-c.y));t.x+=length((q-c)*SCL);return t;}
vec3 nrm(vec2 p){float e=.014;return normalize(vec3(tx(p-vec2(e,0)).y-tx(p+vec2(e,0)).y,tx(p-vec2(0,e)).y-tx(p+vec2(0,e)).y,.2));}
const vec3 LD=vec3(-.47,.62,.63);
${src}
${/vec2 warp\(/.test(src) ? '' : 'vec2 warp(vec2 p){return p;}'}
${/vec4 aura\(/.test(src) ? '' : 'vec4 aura(vec2 p,float d){return vec4(0);}'}
#ifndef OUTL
#define OUTL mix(vec3(.2,.11,.05),vec3(.86,.66,.36),B)
#endif
#ifndef OW
#define OW .018
#endif
void main(){
  vec2 p=v;float px=1.1/A;p=warp(p);
  vec4 t=tx(p);float d=t.x;
  float g=length((p-vec2(.02+L*.1,-.42-L*.45))*vec2(1.,2.6));
  vec4 c=vec4(0,0,0,.5*S(.42,.18,g)*S(.9,.3,L));c=ov(c,vec4(0,0,0,.4*S(.07,-.03,tx(p+vec2(-.03-L*.1,.045+L*.4)).x)*S(.7,.2,L)));
  float w=max(OW,px*1.1);
  c=ov(c,vec4(OUTL,1.)*S(px*.8,-px*.8,d-w*.6));
  if(d<px){vec4 m=mat(p,nrm(p),d,t.y,t.z,t.w);c=ov(c,vec4(m.rgb*m.a,m.a)*S(px*.6,-px*.6,d+w*.4));}
  c=ov(c,aura(p,d));
  if(D>0.){float n=fb(p*7.+Z*7.)*.8+.1,e=n-D;c*=S(0.,.03,e);c.rgb+=ACC*S(.14,.0,e)*S(0.,.03,e)*c.a;}
  o=c;
}`;

// ---- por cima de tudo, só enquanto dura o acontecimento
export const OVER = (src) =>
  LIB +
  `${src}
void main(){vec2 b=(gl_FragCoord.xy-C)/A;o=over(b,1.-E);}`;

export const VS = `#version 300 es
in vec2 p;uniform vec2 R,C,Q;uniform float A,M,F;out vec2 v;
void main(){v=p*M;gl_Position=vec4(M>0.?(C+(Q+v*F)*A)/R*2.-1.:p,0,1);}`;
