// Os designs: cada mesa, ficha e fundo é um bocadinho de GLSL mais o nome, o rank e o que faz.
// T = tempo em segundos, E = 1 quando há blackjack (ou a ficha cai) e desce até 0.
import { DAMAS, ORIGEM as DAMAS0 } from './tabuleiros/damas.js';
import { ORIGEM as XADREZ0, XADREZ } from './tabuleiros/xadrez.js';

export const LIB = `#version 300 es
precision highp float;
uniform vec2 R, C; uniform float A, T, E; uniform vec3 K, O; uniform sampler2D N;
out vec4 o;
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
float heart(vec2 p){p.x=abs(p.x);p.y=p.y*1.05-sqrt(p.x)*.42+.1;return length(p)-.55;}
float stem(vec2 p){return max(abs(p.x)-.05-.25*S(-.3,-.78,p.y),max(p.y+.05,-p.y-.74));}
float spade(vec2 p){return min(heart(vec2(p.x,.12-p.y)*1.12),stem(p));}
float diam(vec2 p){return (abs(p.x)*1.3+abs(p.y)-.68)*.7;}
float club(vec2 p){return min(min(length(p-vec2(0,.32))-.28,length(vec2(abs(p.x)-.3,p.y+.13))-.28),stem(p));}
float suit(vec2 p,float k){return k<1.?heart(p):k<2.?spade(p):k<3.?diam(p):club(p);}
// células: distância ao centro, distância à borda, número
vec3 vo(vec2 p,float t){vec2 n=floor(p),f=fract(p);float a=9.,b=9.,d=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j),h=h2(n+g);h=.5+.42*sin(t+6.28*h);float l=length(g+h-f);if(l<a){b=a;a=l;d=h1(n+g+7.);}else b=min(b,l);}return vec3(a,b-a,d);}
float sky(vec2 p,float s){vec2 g=p*s,i=floor(g),f=fract(g)-.5;vec2 h=h2(i)-.5;float b=h1(i+9.);return S(.09,.0,length(f-h*.7))*step(.72,b)*(.55+.45*sin(T*(1.+b*3.)+b*40.));}
float bolt(vec2 p,float s,float k){float y=p.y*k+s*17.;p.x+=(ns(vec2(y*2.,s))-.5)*.5+(ns(vec2(y*6.,s+4.))-.5)*.18+(ns(vec2(y*19.,s+8.))-.5)*.05;return abs(p.x);}
float pulse(float s,float r){float i=floor(T*r+s),f=fract(T*r+s);return step(.45,h1(vec2(i,s)))*exp(-f*5.)*S(0.,.08,f);}
`;

// ============ MESAS ============
const WOOD =
  'vec3 rim(float a,float x,vec2 u){return mix(vec3(.3,.17,.1),vec3(.15,.08,.05),fb(vec2(a*9.,x*2.5+a)));}';
// HH > 0: mesa ao alto, de cantos redondos QQ e meia altura HH; TS é quanto o desenho estica
const TABLE = (src) =>
  LIB +
  `
uniform float HH,QQ,TS;
${src}
#ifndef LIT
#define LIT 1.
#endif
${/vec3 rim\(/.test(src) ? '' : WOOD}
${/vec4 aura\(/.test(src) ? '' : 'vec4 aura(vec2 u,float d,float a){return vec4(0);}'}
float el(vec2 u){if(HH>0.){vec2 q=abs(u)-vec2(1.,HH)+QQ;return length(max(q,0.))+min(max(q.x,q.y),0.)-QQ;}vec2 ab=vec2(1.,.42);float k=length(u/ab);return k*(k-1.)/max(length(u/(ab*ab)),1e-3);}
void main(){
  vec2 u=(gl_FragCoord.xy-C)/A;float px=1.6/A,w=.058,d=el(u),d2=el(u+vec2(0,.035)),d3=el(u+vec2(0,.1)),a=atan(u.y/(HH>0.?HH:.42),u.x),vy=u.y/(HH>0.?HH:.42);vec2 fu=HH>0.?vec2(u.x,u.y*TS):u;
  vec4 c=vec4(0,0,0,.6*S(.1,-.03,d3));
  vec4 g=aura(fu,d,a);c=vec4(c.rgb*(1.-g.a)+g.rgb,c.a+g.a*(1.-c.a));
  float x=clamp(-d/w,0.,1.);vec3 rc=rim(a,x,fu);
  c=mix(c,vec4(rim(a,0.,fu)*.28,1.),S(px,-px,d2));
  float pr=sin(x*PI);rc*=.42+.85*pow(pr,.7)*(.8+.35*vy);rc+=vec3(1.,.9,.75)*.16*pow(pr,14.)*S(-.3,1.,vy);
  float k=HH>0.?max(0.,1.+d)/(1.-w):length(u/vec2(1.-w,.42-w));
  vec3 f=felt(fu,k);f*=mix(1.,1.2-.62*k*k,LIT);f*=1.-.55*S(.86,1.,k);
  float wv=(1.-E)*1.5;f+=E*exp(-pow((k-wv)*7.,2.))*ACC*1.4;
  float ln=HH>0.?(1.+d)/.87:length(u/vec2(.86,.335));ln=abs(ln-1.)/fwidth(ln);f=mix(f,mix(ACC,vec3(1),.5),.28*S(1.6,.4,ln));
  vec3 t=mix(f,rc,S(-w-px,-w+px,d));
  t=mix(t,EDGE,S(px*1.6,0.,abs(d+w)-.0035));
  c=mix(c,vec4(t,1.),S(px,-px,d));
  o=vec4(c.rgb,c.a);
}`;
const T = (id, name, rank, about, ink, acc, edge, glsl, win) => ({
  id,
  kind: 'table',
  name,
  rank,
  about,
  ink,
  win,
  src: TABLE(`#define ACC ${acc}\n#define EDGE ${edge}\n${glsl}`),
});
const GOLD = 'vec3(.85,.66,.28)';
export const TABLES = [
  T(
    'azul',
    'Feltro azul',
    0,
    'A mesa que já tens hoje.',
    '#e9c469',
    'vec3(.5,.75,1.)',
    GOLD,
    'vec3 felt(vec2 u,float k){return mix(vec3(.17,.43,.66),vec3(.07,.23,.39),S(0.,.8,k))*(.93+.14*ns(u*260.));}',
  ),
  // --- comuns
  T(
    'verde',
    'Feltro verde',
    1,
    'O verde dos casinos antigos, com moldura de nogueira.',
    '#f0d78a',
    'vec3(.6,1.,.6)',
    GOLD,
    'vec3 felt(vec2 u,float k){return mix(vec3(.1,.47,.26),vec3(.04,.27,.15),S(0.,.9,k))*(.9+.2*ns(u*240.))*(.95+.05*sin(u.x*420.)*sin(u.y*420.));}',
  ),
  T(
    'bordeaux',
    'Salão bordeaux',
    1,
    'Pano cor de vinho com naipes bordados tom sobre tom.',
    '#f2cf86',
    'vec3(1.,.7,.5)',
    GOLD,
    `
vec3 felt(vec2 u,float k){vec2 g=u*8.;g.x+=.5*mod(floor(g.y),2.);vec2 i=floor(g);float m=S(.04,-.02,suit((fract(g)-.5)*1.9,mod(i.x+i.y*2.,4.)));
 return mix(vec3(.43,.07,.13),vec3(.6,.15,.19),m*.75)*(.92+.14*ns(u*240.))*(1.+.25*m*S(.25,0.,abs(u.x+u.y-mod(T*.25,4.)+2.)));}
vec3 rim(float a,float x,vec2 u){return vec3(.16,.06,.05)+.05*fb(vec2(a*12.,x*3.));}`,
  ),
  T(
    'alfaiate',
    'Risca de alfaiate',
    1,
    'Fazenda cinzenta de fato, riscas finas e borda de couro preto.',
    '#dcd6c8',
    'vec3(.85,.9,1.)',
    'vec3(.75,.77,.82)',
    `
vec3 felt(vec2 u,float k){float s=abs(fract(u.x*17.)-.5);return vec3(.17,.18,.22)*(.85+.3*ns(vec2(u.x*300.,u.y*60.)))+vec3(.42,.42,.46)*S(.035,.0,s)*(.6+.4*sin(u.y*500.));}
vec3 rim(float a,float x,vec2 u){float q=abs(fract(a*14.)-.5);return vec3(.1,.1,.12)*(.8+.4*ns(vec2(a*90.,x*9.)))-.05*S(.04,0.,q);}`,
  ),
  T(
    'azulejo',
    'Azulejo',
    1,
    'Azulejos portugueses pintados à mão. De vez em quando passa um brilho.',
    '#123a7a',
    'vec3(.3,.55,1.)',
    'vec3(.9,.75,.35)',
    `
vec3 felt(vec2 u,float k){vec2 g=u*6.,i=floor(g),q=fract(g)-.5;vec2 s=abs(q);float r=length(q),a=atan(q.y,q.x);
 float l=S(.03,.0,abs(length(s-.5)-.36))+S(.025,0.,abs(r-.2-.06*cos(a*8.)))+S(.05,.02,length(s-.5)-.12)+S(.03,0.,abs(s.x-s.y))*step(.24,r)*step(r,.4)+S(.03,.01,r-.07);
 vec3 c=mix(vec3(.86,.88,.86),vec3(.1,.25,.6),clamp(l,0.,1.)*(.75+.3*ns(g*3.)));c*=1.-.35*S(.47,.5,max(s.x,s.y));
 return c*.92+.35*S(.16,0.,abs(u.x+u.y*.8-mod(T*.5,5.)+2.))*(.5+.5*h1(i));}
vec3 rim(float a,float x,vec2 u){return vec3(.12,.2,.42)+.06*fb(vec2(a*9.,x*3.));}`,
  ),
  // --- raras
  T(
    'mar',
    'Recife',
    2,
    'A mesa é água: a luz ondula e passam peixes por baixo das cartas.',
    '#e9fff6',
    'vec3(.5,1.,.95)',
    'vec3(.95,.85,.6)',
    `
#define LIT .6
float fish(vec2 p,float s){p/=s;p.y+=.12*sin(p.x*5.-T*7.);float b=length(p*vec2(1.,2.6))-.3;vec2 t=p+vec2(.36,0);return min(b,max(abs(t.y)-.16*(-t.x+.1)/.2-.0,max(t.x-.08,-t.x-.14)));}
vec3 felt(vec2 u,float k){vec2 q=mod(u*9.,6.2832)-250.,i=q;float c=1.,t=T*.55+20.;for(int n=0;n<4;n++){float h=t*(1.-3.5/float(n+1));i=q+vec2(cos(h-i.x)+sin(h+i.y),sin(h-i.y)+cos(h+i.x));c+=1./length(vec2(q.x/(sin(i.x+h)/.005),q.y/(cos(i.y+h)/.005)));}
 c=pow(abs(1.17-pow(c/4.,1.4)),8.);vec3 b=mix(vec3(.05,.55,.6),vec3(.02,.2,.38),k+.3*fb(u*5.));b=mix(b,vec3(.75,.65,.4),.25*S(.45,.7,fb(u*4.+9.)));
 for(int n=0;n<6;n++){float f=float(n),d=mod(f,2.)*2.-1.;vec2 p=u-vec2(d*(mod(T*(.07+.02*f)+f*.43,2.4)-1.2),-.26+.1*f+.03*sin(T+f*2.));p.x*=d;float m=fish(p,.13+.03*mod(f,3.));b=mix(b,mix(vec3(1.,.45,.12),vec3(1.,.85,.3),step(.5,fract(f*.37))),.8*S(.05,-.02,m));}
 return b+vec3(.6,1.,.95)*min(c,1.)*.5;}
vec3 rim(float a,float x,vec2 u){return mix(vec3(.82,.7,.48),vec3(.95,.55,.45),S(.5,.7,fb(vec2(a*7.,x*2.))))*.8;}`,
    'Cai uma onda que atravessa a mesa.',
  ),
  T(
    'naipes',
    'Naipes em marcha',
    2,
    'Naipes dourados que desfilam pelo pano e dão voltas sobre si.',
    '#ffe9a8',
    'vec3(1.,.8,.35)',
    'vec3(1.,.82,.4)',
    `
vec3 felt(vec2 u,float k){vec2 g=rt(.35)*u*7.+vec2(T*.35,0);vec2 i=floor(g);vec2 q=(fract(g)-.5)*2.;float w=sin(T*1.6+i.x*.9-i.y*1.3);q.x/=max(.15,abs(w));float d=suit(q,mod(i.x*3.+i.y,4.));
 float m=S(.05,-.03,d);return mix(vec3(.09,.07,.24),vec3(.05,.03,.14),k)*(.92+.14*ns(u*240.))+m*mix(vec3(.55,.36,.1),vec3(1.,.85,.45),.5+.5*w)*(.45+.55*S(.4,0.,abs(sin(T*.7)*1.2-u.x)));}
vec3 rim(float a,float x,vec2 u){return vec3(.14,.08,.28)+vec3(.9,.65,.2)*S(.06,.02,abs(fract(a*6.366+T*.1)-.5)*.5)*S(.3,.5,x)*S(.7,.5,x);}`,
    'Os naipes acendem todos ao mesmo tempo.',
  ),
  T(
    'circuito',
    'Circuito',
    2,
    'Placa de computador com impulsos de luz a correr pelos fios.',
    '#a8ffe6',
    'vec3(.3,1.,.8)',
    'vec3(.3,.95,.75)',
    `
#define LIT .7
vec3 felt(vec2 u,float k){vec3 c=mix(vec3(.02,.16,.14),vec3(.01,.07,.08),k);for(int n=0;n<2;n++){float s=n==0?9.:17.;vec2 g=u*s+float(n)*3.3,i=floor(g),q=fract(g)-.5;if(h1(i)>.5)q.x=-q.x;
  float l=abs(abs(q.x+q.y)-.5)*.7;float p=pow(.5+.5*sin((u.x*(n==0?1.:-1.)+u.y*1.7)*7.-T*2.4+h1(i)*1.5),14.);c+=S(.05,.02,l)*(vec3(.05,.3,.25)+p*vec3(.4,1.6,1.2))*(n==0?1.:.45);c+=S(.13,.1,length(q-vec2(.5,0.)))*vec3(.6,.5,.2)*step(.7,h1(i+4.));}return c;}
vec3 rim(float a,float x,vec2 u){float l=S(.3,.5,x)*S(.7,.5,x);return vec3(.07,.1,.11)+vec3(.2,1.,.75)*l*pow(.5+.5*sin(a*8.-T*3.),20.)*1.6;}`,
    'A corrente dispara do centro para as bordas.',
  ),
  T(
    'cerejeira',
    'Cerejeira',
    2,
    'Um ramo em flor e pétalas que caem devagar sobre a mesa.',
    '#ffe0ea',
    'vec3(1.,.65,.8)',
    'vec3(.95,.7,.55)',
    `
#define LIT .8
float pet(vec2 p){p.y*=1.5;return max(length(p)-.5,-(length(p-vec2(.56,0))-.17));}
vec3 felt(vec2 u,float k){vec3 c=mix(vec3(.1,.27,.33),vec3(.04,.12,.19),k)*(.93+.12*ns(u*240.));
 vec2 b=u+vec2(.03*ns(u*14.),.05*ns(u*6.));float d=min(seg(b,vec2(-1.,.3),vec2(-.35,.17))-.012,min(seg(b,vec2(-.35,.17),vec2(.05,.24))-.006,seg(b,vec2(-.6,.22),vec2(-.42,-.02))-.006));
 d=min(d,min(seg(b,vec2(1.,-.25),vec2(.5,-.2))-.01,seg(b,vec2(.5,-.2),vec2(.25,-.3))-.005));c=mix(c,vec3(.16,.08,.08),S(.006,0.,d));
 for(int n=0;n<16;n++){float f=float(n);vec2 h=h2(vec2(f,3.));vec2 o1=n<11?mix(vec2(-.85,.27),vec2(.05,.25),h.x)+vec2(0,.07*(h.y-.5)):mix(vec2(.9,-.22),vec2(.28,-.3),h.x)+vec2(0,.06*(h.y-.5));vec2 q=(u-o1)/.05;float a=atan(q.y,q.x),r=length(q);c=mix(c,mix(vec3(1.,.5,.66),vec3(1.,.88,.92),r),S(.05,-.05,r-.55-.32*abs(cos(a*2.5+f))));c=mix(c,vec3(1.,.85,.3),S(.18,.1,r));}
 for(int n=0;n<18;n++){float f=float(n);vec2 h=h2(vec2(f,8.));float t=T*(.06+.05*h.x)+h.y;vec2 p=u-vec2(2.2*fract(h.x+t*.45)-1.1+.05*sin(T+f),.5-fract(t));p=rt(T*(.6+h.y)+f)*p/.045;p.y/=.45+.5*abs(sin(T*1.3+f));c=mix(c,mix(vec3(1.,.6,.74),vec3(1.,.85,.9),h.y),.95*S(.06,-.03,pet(p)));}return c;}
vec3 rim(float a,float x,vec2 u){return vec3(.2,.07,.08)+.06*fb(vec2(a*12.,x*3.));}`,
    'Uma rajada de vento varre as pétalas.',
  ),
  // --- lendárias
  T(
    'ouro',
    'Ouro derretido',
    3,
    'O pano é ouro líquido que nunca pára de escorrer, com reflexos a correr pela borda.',
    '#3a1c04',
    'vec3(1.,.95,.6)',
    'vec3(1.,.92,.55)',
    `
#define LIT .55
float H(vec2 q){return fb(q+1.6*vec2(f3(q*.8+T*.16),f3(q*.8+5.-T*.13)));}
vec3 au(float s){return mix(mix(vec3(.28,.1,.01),vec3(.86,.5,.08),S(.1,.5,s)),vec3(1.,.95,.62),S(.55,.95,s));}
vec3 felt(vec2 u,float k){vec2 q=u*3.2;float h=H(q),e=.03;vec2 n=vec2(H(q+vec2(e,0))-h,H(q+vec2(0,e))-h)/e;float s=.5+.42*sin(h*13.+n.x*1.6+T*.5)*.7+n.y*.28;vec3 c=au(clamp(s,0.,1.));return c+vec3(1.,.95,.7)*pow(max(0.,1.-length(n-vec2(.55,.75))),5.)*.9;}
vec3 rim(float a,float x,vec2 u){float dr=S(.03,-.03,x-.75+.35*ns(vec2(a*9.,T*.15))*1.);return mix(au(.4+.4*sin(a*5.-T)),vec3(.07,.04,.05),dr)+vec3(1.,.8,.4)*pow(.5+.5*sin(a*3.-T*1.4),30.);}
vec4 aura(vec2 u,float d,float a){float g=exp(-max(d,0.)*16.)*.35;vec2 q=u*16.;q.y+=T*.9;vec2 i=floor(q);float s=S(.12,0.,length(fract(q)-.5-.35*(h2(i)-.5)))*step(.8,h1(i+2.))*exp(-max(d,0.)*9.)*(.5+.5*sin(T*6.+h1(i)*30.));return vec4(vec3(1.,.7,.2)*g+vec3(1.,.9,.5)*s*1.5,g*.4+s);}`,
    'O ouro ferve e salpica para fora da mesa.',
  ),
  T(
    'tempestade',
    'Tempestade',
    3,
    'Nuvens carregadas giram na mesa, os raios caem e a borda dá choque.',
    '#e4f0ff',
    'vec3(.7,.85,1.)',
    'vec3(.6,.8,1.)',
    `
#define LIT .5
vec3 felt(vec2 u,float k){vec2 q=rt(T*.05+.9*(1.-k))*vec2(u.x,u.y*2.1);float c=fb(q*3.+vec2(T*.08,fb(q*4.-T*.1)*1.4));vec3 b=mix(vec3(.05,.08,.18),vec3(.33,.42,.6),S(.25,.8,c));
 for(int n=0;n<3;n++){float f=float(n),p=pulse(f*.37,.55+.13*f);vec2 w=rt(f*2.1+floor(T*.55+f)*1.7)*vec2(u.x,u.y*1.8);float l=bolt(w,floor(T*.6+f)+f*3.,1.6);b+=p*(vec3(.55,.7,1.)*.012/(l+.008)+vec3(.35,.45,.8)*.45*exp(-l*5.)*c);}return b;}
vec3 rim(float a,float x,vec2 u){float l=abs(x-.5-.35*(ns(vec2(a*14.,T*7.))-.5)-.3*(ns(vec2(a*37.,T*9.))-.5));return vec3(.09,.11,.17)+vec3(.5,.7,1.)*.05/(l+.04)*S(.35,.75,ns(vec2(a*2.5-T*1.3,2.)));}
vec4 aura(vec2 u,float d,float a){float l=abs(d-.03-.05*(ns(vec2(a*11.,T*6.))-.3));float m=S(.45,.8,ns(vec2(a*2.-T*.9,7.)));float g=m*.004/(l+.004)*S(.25,0.,d)+.25*exp(-max(d,0.)*12.)*(.6+.4*pulse(.2,.55)+E);return vec4(vec3(.5,.7,1.)*g,g*.35);}`,
    'Cai um raio grande mesmo no meio.',
  ),
  T(
    'gelo',
    'Glaciar',
    3,
    'Gelo rachado com uma aurora presa lá dentro. A borda está coberta de neve.',
    '#0b3a5c',
    'vec3(.8,1.,1.)',
    'vec3(.85,.97,1.)',
    `
#define LIT .45
vec3 felt(vec2 u,float k){vec2 q=u*vec2(1.,1.6);vec3 v=vo(q*4.,1.),w=vo(q*9.+4.,2.);float a=0.;for(int n=0;n<3;n++){float f=float(n);float y=u.y+.14*f-.14+.1*sin(u.x*4.+T*.5+f*2.)+.07*(ns(vec2(u.x*6.+T*.3,f))-.5);a+=exp(-y*y*90.)*(.5+.5*ns(vec2(u.x*28.+f*9.,T*.6)));}
 vec3 c=mix(vec3(.5,.8,.92),vec3(.2,.5,.75),k*.8+.3*fb(q*5.));c=mix(c,mix(vec3(.1,.95,.65),vec3(.65,.3,.95),.5+.5*sin(u.x*3.+T*.4)),min(.75,a*.7));
 c+=.5*S(.06,.0,v.y)+.2*S(.05,0.,w.y)+.13*(v.z-.5);c+=S(.965,1.,h1(floor(u*150.)))*(.5+.5*sin(T*3.+h1(floor(u*150.)+1.)*40.))*.8;return c*.92;}
vec3 rim(float a,float x,vec2 u){float s=S(.55,.35,x-.25*ns(vec2(a*10.,3.))*1.);return mix(vec3(.45,.72,.88),vec3(1.),s)*(.92+.15*ns(vec2(a*60.,x*8.)));}
vec4 aura(vec2 u,float d,float a){float s=0.;for(int n=0;n<3;n++){float f=float(n);vec2 q=u*(7.+4.*f)+vec2(sin(T*.5+f)*.4,T*(.5+.2*f));vec2 i=floor(q);s+=S(.13,.03,length(fract(q)-.5-.5*(h2(i+f)-.5)))*step(.6,h1(i+f*5.));}s*=S(.3,.0,d)*.85;float g=.22*exp(-max(d,0.)*11.);return vec4(vec3(.85,.97,1.)*s+vec3(.5,.85,1.)*g,s+g*.5);}`,
    'O gelo estala de uma ponta à outra.',
  ),
  T(
    'vegas',
    'Vegas à noite',
    3,
    'Letreiro de néon: lâmpadas a correr na borda e ondas de luz no pano.',
    '#ffe6fb',
    'vec3(1.,.5,.95)',
    'vec3(1.,.35,.8)',
    `
#define LIT 0.
vec3 felt(vec2 u,float k){vec3 c=mix(vec3(.13,.03,.24),vec3(.04,.01,.1),k);vec2 g=abs(fract(u*vec2(9.,18.)+vec2(0,T*.5))-.5);c+=vec3(.3,.1,.7)*(S(.05,0.,.5-g.x)+S(.08,0.,.5-g.y))*.6;
 for(int n=0;n<4;n++){float f=float(n),r=fract(f*.25+T*.13),l=abs(k-r);c+=mix(vec3(1.,.15,.65),vec3(.1,.85,1.),.5+.5*sin(f*1.6+T*.5))*(.012/(l+.012))*S(0.,.2,r)*S(1.,.8,r);}
 vec2 q=abs(u)-vec2(.5,.0);float s=abs(suit((u-vec2(sign(u.x)*.55,0))/.13,u.x<0.?mod(floor(T*.6),4.):mod(floor(T*.6)+2.,4.)));c+=(u.x<0.?vec3(1.,.2,.5):vec3(.2,.9,1.))*.05/(s+.05)*S(.9,.2,s)*(.8+.2*sin(T*9.)*sin(T*23.));return c;}
vec3 rim(float a,float x,vec2 u){float n=44.,f=a/6.2832*n,i=floor(f);vec2 q=vec2(fract(f)-.5,(x-.5)*.46);float l=length(q),on=mod(i-floor(T*7.),3.)<.5?1.:.18;vec3 b=mod(i,2.)<.5?vec3(1.,.85,.35):vec3(1.,.3,.7);return vec3(.25,.03,.12)+b*(S(.19,.13,l)*1.5+.05/(l+.06))*on;}
vec4 aura(vec2 u,float d,float a){float g=exp(-max(d,0.)*9.);vec3 c=mix(vec3(1.,.15,.6),vec3(.1,.7,1.),.5+.5*sin(a*2.+T*1.5));return vec4(c*g*.5,g*.15);}`,
    'O letreiro todo pisca em ondas, do centro para fora.',
  ),
  // --- míticas
  T(
    'buraco',
    'Buraco negro',
    4,
    'Um buraco negro no centro da mesa dobra a luz e engole as estrelas à volta. Tudo gira: o disco de fogo, a borda e o pó que vem de fora.',
    '#fff1d6',
    'vec3(1.,.75,.4)',
    'vec3(1.,.7,.35)',
    `
#define LIT 0.
vec3 disk(vec2 q,float r){float w=T*.55+1.5/(r+.16)+E*4.*r;vec2 s=rt(w)*q;float f=fb(s*4.+fb(s*9.)*.7);float b=S(.2,.34,r)*S(1.15,.38,r);vec3 h=mix(vec3(1.,.28,.05),vec3(1.,.9,.7),S(.55,.28,r));h=mix(h,vec3(.35,.35,1.),S(.55,1.05,r));return h*pow(f*1.55,3.)*b*(1.+.6*q.x/max(r,.01));}
vec3 felt(vec2 u,float k){vec2 q=u/vec2(.94,.36);q.y-=.06;float r=length(q)+1e-3;float R0=.2+.05*sin(T*1.3)*.2+.5*E*(1.-E);vec2 l=q*(1.-.055/(r*r));l=rt(.25*T+.5/r)*l;
 vec3 c=vec3(.02,.01,.06)+vec3(.3,.12,.5)*pow(fb(l*2.5+3.),2.5)*1.3;c+=sky(l,13.)+.8*sky(l+4.,24.)*vec3(.7,.8,1.);c+=disk(q,r)*1.5;c*=S(R0-.01,R0+.05,r);c+=vec3(1.,.82,.55)*.012/(abs(r-R0-.025)+.008);return c;}
vec3 rim(float a,float x,vec2 u){float g=fract(a*3.8197+T*.12);float gap=S(.0,.03,g)*S(1.,.97,g);float s=pow(.5+.5*sin(a*2.-T*2.2+x*2.),12.);return (vec3(.1,.07,.16)+.12*fb(vec2(a*8.-T*.5,x*3.)))*gap+vec3(1.,.5,.15)*(s*1.3+(1.-gap)*1.6)+sky(vec2(a*2.-T*.2,x*.25),9.);}
vec4 aura(vec2 u,float d,float a){float k=length(u/vec2(1.,.42));vec2 s=rt(1.1*log(k+.1)*2.2+T*.35)*(u/vec2(1.,.42));float f=pow(fb(s*3.2),2.)*S(.42,0.,d)*1.25;float an=a*19.,i=floor(an),h=h1(vec2(i,1.)),z=fract(-T*(.2+.25*h)-h*7.);float st=S(.14,.0,abs(fract(an)-.5))*S(.05,.0,abs(d-.45+z*.45)-.02-.03*z)*step(.35,h)*S(0.,.25,z);float g=.55*exp(-max(d,0.)*10.);vec3 c=mix(vec3(1.,.45,.12),vec3(.45,.25,1.),S(0.,.3,d));float ex=E*exp(-pow((d-(1.-E)*.9)*9.,2.));return vec4(c*(f+g)+vec3(1.,.9,.75)*st+vec3(1.,.7,.4)*ex*1.4,clamp(f*.8+g*.5+st+ex*.5,0.,1.));}`,
    'O buraco engole a mesa e rebenta numa supernova.',
  ),
  T(
    'vulcao',
    'Coração do vulcão',
    4,
    'Placas de rocha a boiar em lava viva. Saem labaredas à volta da mesa toda e sobem brasas até ao dealer.',
    '#ffe2a8',
    'vec3(1.,.6,.15)',
    'vec3(1.,.55,.1)',
    `
#define LIT 0.
vec3 fire(float t){return clamp(vec3(1.7*t,1.05*t*t,.42*t*t*t*t),0.,1.5);}
vec3 felt(vec2 u,float k){vec2 q=u*vec2(3.6,5.6);q+=.35*vec2(fb(q*.8+T*.12),fb(q*.8-T*.1+5.));vec3 v=vo(q,T*.35);float h=S(.02,.24+.1*sin(T*.9+v.z*6.)-.12*E,v.y);float lv=.5+.5*fb(q*2.5-vec2(0,T*.5))+.15*sin(T*1.6+v.z*9.);vec3 rock=vec3(.1,.06,.06)*(.5+1.3*fb(q*5.))+vec3(.5,.1,.02)*S(.45,.1,v.y)*.6;vec3 c=mix(fire(lv),rock,h);return c+vec3(1.,.35,.05)*.18*(1.-h)+E*vec3(1.,.4,.1)*S(.9,0.,abs(k-(1.-E)*1.3));}
vec3 rim(float a,float x,vec2 u){float f=fb(vec2(a*10.,x*3.));return vec3(.09,.06,.06)*(.5+1.4*f)+fire(.95)*S(.045,.0,abs(f-.5-.05*sin(T+a*3.)))*(.7+.4*sin(T*2.+a*5.));}
vec4 aura(vec2 u,float d,float a){float up=.5+.5*sin(a);float hg=mix(.06,.27,up)+.12*E;vec2 q=vec2(u.x*9.,u.y*6.-T*1.7);float n=fb(q+vec2(fb(q*1.4)*1.3,0.));float f=S(1.,0.,d/hg+ (1.-n)*.95-.25)*step(-.05,d);vec3 c=fire(f*1.15);float e=0.;for(int j=0;j<2;j++){float s=9.+6.*float(j);vec2 g=u*s+vec2(sin(T*1.3+u.y*6.+float(j))*.5,-T*(1.6+float(j)));vec2 i=floor(g);e+=S(.11,.0,length(fract(g)-.5-.6*(h2(i)-.5)))*step(.78,h1(i+3.));}e*=S(.5,.05,d)*(.35+.65*up);float gl=.35*exp(-max(d,0.)*7.);return vec4(c*S(0.,.3,f)+vec3(1.,.55,.15)*e*1.5+vec3(1.,.3,.05)*gl,clamp(S(0.,.5,f)*.9+e+gl*.3,0.,1.));}`,
    'O vulcão entra em erupção e a lava salta por cima da borda.',
  ),
  T(
    'caos',
    'Portal do caos',
    4,
    'A mesa abre-se num túnel de cores sem fim. As runas da borda rodam ao contrário e saem anéis para o ar.',
    '#ffffff',
    'vec3(1.,.9,1.)',
    'vec3(1.,1.,1.)',
    `
#define LIT 0.
vec3 tun(vec2 q){float r=length(q)+1e-3,a=atan(q.y,q.x),z=.55/r+T*.55+(1.-E)*E*6.,tw=a+.35*sin(z*1.3)+T*.12;float n=8.,f=abs(mod(tw*n/6.2832,1.)-.5)*2.;vec2 g=vec2(f*1.6,z*2.);float v=0.;vec2 s=g;for(int i=0;i<4;i++){s=abs(fract(s*.5)*2.-1.)*1.35-.25;s=rt(.6+.15*sin(T*.3))*s;v+=exp(-6.*abs(s.x*s.y));}
 vec3 c=pal(z*.13+f*.16+v*.1)*(.25+.38*v);c+=pal(z*.13+.5)*S(.1,0.,abs(fract(z)-.5))*.9;c*=S(.0,.3,r)*(.55+.55*S(0.,.9,r));return c+vec3(1.,.95,1.)*.028/(r*r+.03);}
vec3 felt(vec2 u,float k){vec2 q=u/vec2(.94,.36);q.y-=.06;return tun(q*(1.+.05*sin(T*1.7+length(q)*9.)))*.82;}
vec3 rim(float a,float x,vec2 u){float n=40.,f=(a/6.2832+T*.025)*n,i=floor(f);vec2 q=vec2(fract(f)-.5,(x-.5)*1.5);float h=h1(vec2(i,2.)),l=9.;l=min(l,seg(q,vec2(-.22,-.45),vec2(-.22+.44*step(.5,h),.45)));l=min(l,seg(q,vec2(-.22,.45*(h*2.-1.)),vec2(.24,.45*(fract(h*7.)*2.-1.))));l=min(l,abs(length(q-vec2(.05,.3*(fract(h*13.)-.5)))-.17));vec3 c=pal(a*.32-T*.2);return vec3(.05,.03,.1)+c*(S(.07,.02,l)*1.3+.035/(l+.05))*(.6+.5*sin(T*2.5+h*20.));}
vec4 aura(vec2 u,float d,float a){float k=length(u/vec2(1.,.42));float z=fract((k-1.)*2.6-T*.45);float rg=S(.1,.0,abs(z-.5))*S(.5,.0,d)*.7;vec3 c=pal(k*.7-T*.3+a*.16);float g=.5*exp(-max(d,0.)*9.);float n=14.,f=(a/6.2832-T*.04)*n,i=floor(f),h=h1(vec2(i,5.));vec2 q=vec2((fract(f)-.5)*.42,d-.12-.07*h-.03*sin(T*1.6+h*20.));q=rt(T*(.6+h)+h*9.)*q;float s=S(.012,.0,abs(q.x)*1.7+abs(q.y)-.045);return vec4(c*(rg+g)+mix(c,vec3(1),.55)*s,clamp(rg*.5+g*.35+s,0.,1.));}`,
    'O túnel dispara e as cores viram do avesso.',
  ),
];

// ============ FICHAS ============
const CHIP = (src) =>
  LIB +
  `
${src}
${/vec2 warp\(/.test(src) ? '' : 'vec2 warp(vec2 p){return p;}'}
${/vec4 aura\(/.test(src) ? '' : 'vec4 aura(vec2 p,float r,float a,bool hit){return vec4(0);}'}
#ifndef GLOSS
#define GLOSS .25
#endif
#ifndef GLOW
#define GLOW 0.
#endif
#ifndef INK
#define INK vec3(1)
#endif
#ifndef EDGE
#define EDGE vec3(.02,.015,.03)
#endif
#ifndef PLATE
#define PLATE vec4(0)
#endif
vec4 shade(vec2 p){
  p=warp(p);float cx=cos(O.x),sx=sin(O.x),cy=cos(O.y),sy=sin(O.y);mat3 M=mat3(cy,0,-sy,0,1,0,sy,0,cy)*mat3(1,0,0,0,cx,sx,0,-sx,cx);
  vec3 ro=p.x*M[0]+p.y*M[1]+4.*M[2],rd=-M[2],n=vec3(0),q;float H=.13,s=-sign(rd.z),t=(s*H-ro.z)/rd.z;vec3 c=vec3(0);bool hit=false;float r=0.,a=0.;vec2 nu=vec2(9);
  q=ro+rd*t;
  if(length(q.xy)<1.){hit=true;n=vec3(0,0,s);vec2 u=q.xy;u.x*=s;u=rt(O.z)*u;r=length(u);a=atan(u.y,u.x);nu=u;c=face(u,r,a);n=normalize(n+vec3(q.xy/max(r,.01),0)*S(.9,1.,r)*.9);}
  else{float A2=dot(rd.xy,rd.xy),b=dot(ro.xy,rd.xy),g=dot(ro.xy,ro.xy)-1.,D=b*b-A2*g;if(D>0.&&A2>1e-5){t=(-b-sqrt(D))/A2;q=ro+rd*t;if(abs(q.z)<H){hit=true;n=vec3(q.xy,0);a=atan(q.y,q.x*s)-O.z;c=side(a,q.z/H);}}}
  vec4 o4=vec4(0);
  if(hit){vec3 w=vec3(dot(n,M[0]),dot(n,M[1]),dot(n,M[2])),L=normalize(vec3(-.4,.7,.75));float df=max(0.,dot(w,L)),sp=pow(max(0.,dot(reflect(-L,w),vec3(0,0,1))),22.);float sw=S(.16,0.,abs(dot(q.xy,vec2(.7,.5))-O.y*2.6-.15))*step(.5,abs(n.z));c=mix(c*(.42+.72*df),c,GLOW)+GLOSS*(sp+.5*sw);
    // o valor fica por cima da luz e do brilho, para se ler sempre: prato, contorno e número
    float d=length(nu),R0=.46*NS,pl=PLATE.a;c=mix(c,PLATE.rgb,pl*S(.02,-.02,d-R0));c=mix(c,K*1.15+.06,step(.01,pl)*S(.035,.015,abs(d-R0)));
    c=mix(c,EDGE,.95*rim(NPOS(nu)));c=mix(c,INK,num(NPOS(nu)));o4=vec4(c,1);}
  vec4 g=aura(p,length(p),atan(p.y,p.x),hit);return vec4(o4.rgb*(1.-g.a)+g.rgb,o4.a+g.a*(1.-o4.a));
}
void main(){vec2 p=(gl_FragCoord.xy-C)/A;
#ifdef SPLIT
  float s=SPLIT;vec4 a=shade(p+vec2(s,0)),b=shade(p),c=shade(p-vec2(s,0));o=vec4(a.r,b.g,c.b,max(a.a,max(b.a,c.a)));
#else
  o=shade(p);
#endif
}`;
// N traz o número no vermelho e o contorno dele no verde; NS é o tamanho a que se pinta
const NUM = `
uniform float NS;
vec2 nuv(vec2 u){return u*.9/NS+.5;}
float num(vec2 u){vec2 v=nuv(u);return v.x>0.&&v.x<1.&&v.y>0.&&v.y<1.?texture(N,v).r:0.;}
float rim(vec2 u){vec2 v=nuv(u);return v.x>0.&&v.x<1.&&v.y>0.&&v.y<1.?texture(N,v).g:0.;}
float nsh(vec2 u){return rim(u);}
#define NPOS(u) (u)
`;
const F = (id, name, rank, about, fx, glsl) => ({
  id,
  kind: 'chip',
  name,
  rank,
  about,
  fx,
  src: CHIP(NUM + glsl),
});
export const CHIPS = [
  F(
    'classica',
    'Ficha clássica',
    0,
    'A ficha que já tens hoje.',
    { trail: 0, hit: 0, cols: ['#fff6e0'] },
    `
vec3 spot(float a){return mix(vec3(1.,.96,.88),K,S(-.25,-.15,cos(a*6.)-.05));}
vec3 face(vec2 u,float r,float a){vec3 c=r>.74?spot(a):K;c=mix(c,vec3(1.,.97,.9),S(.03,.01,abs(r-.7)));return mix(c*(1.-.5*nsh(u)),vec3(1),num(u));}
vec3 side(float a,float z){return spot(a)*.85;}`,
  ),
  // --- comuns
  F(
    'marfim',
    'Marfim',
    1,
    'Marfim polido com um friso azul. Cai na mesa com um toque seco.',
    { trail: 0, hit: 6, cols: ['#fff6e0', '#e8d8b0'] },
    `
#define INK K*.38
#define EDGE vec3(.98,.95,.86)
vec3 iv(vec2 u){return vec3(.95,.9,.78)*(.9+.12*fb(u*vec2(3.,14.)));}
vec3 face(vec2 u,float r,float a){vec3 c=iv(u);float g=S(.02,.008,abs(r-.86))+S(.02,.008,abs(r-.56));float w=S(.03,.01,abs(r-.71-.07*sin(a*12.)));c=mix(c,K*.8,g);c=mix(c,K,w);return mix(c,K*.55,num(u));}
vec3 side(float a,float z){return mix(iv(vec2(a,z)),K*.8,S(.3,.2,abs(z)));}`,
  ),
  F(
    'cobre',
    'Cobre escovado',
    1,
    'Metal quente que apanha a luz quando roda no ar.',
    { trail: 0, hit: 8, cols: ['#ffb27a', '#c8693a'] },
    `
#define INK vec3(1.,.93,.82)
#define PLATE vec4(.2,.07,.03,.9)
#define GLOSS .5
vec3 cu(float a,float r){float s=pow(abs(cos(a-.6-O.z)),6.)+.6*pow(abs(cos(a+1.1-O.z)),14.);return mix(vec3(.45,.19,.1),vec3(1.,.68,.45),s*.9+.12*ns(vec2(r*140.,a*3.)));}
vec3 face(vec2 u,float r,float a){vec3 c=cu(a,r);c*=1.-.5*S(.02,.0,abs(r-.82))-.5*S(.02,0.,abs(r-.58));if(r>.6&&r<.8)c=mix(c,K,.75*S(.06,.02,abs(fract(a*1.9099)-.5)-.28));return mix(c,vec3(.22,.08,.04),num(u))+.35*(num(u+vec2(.012,-.014))-num(u))*step(num(u),.5);}
vec3 side(float a,float z){return cu(a*1.,1.)*(.7+.3*step(0.,sin(a*60.)));}`,
  ),
  F(
    'carvalho',
    'Carvalho',
    1,
    'Rodela de madeira com os naipes gravados a fogo.',
    { trail: 0, hit: 8, cols: ['#c98d52', '#7a4a24'] },
    `
#define INK vec3(1.,.93,.8)
#define PLATE vec4(.16,.07,.03,.9)
#define GLOSS .1
vec3 wd(vec2 u){float r=length(u+vec2(.12,.05))+.05*ns(u*4.);return mix(vec3(.74,.5,.28),vec3(.5,.29,.14),.5+.5*sin(r*60.))*(.85+.25*ns(u*vec2(30.,30.)));}
vec3 face(vec2 u,float r,float a){vec3 c=wd(u);c=mix(c,vec3(.24,.13,.07),S(.88,.92,r));float k=floor(a/1.5708+.5);vec2 q=rt(k*1.5708)*u-vec2(.71,0.);q=rt(1.5708)*q;c=mix(c,vec3(.17,.07,.03),.9*S(.05,-.05,suit(q/.17,mod(k+4.,4.))));c=mix(c,K,.85*S(.02,.01,abs(r-.52)));return mix(c,vec3(.15,.06,.02),num(u));}
vec3 side(float a,float z){return vec3(.3,.17,.09)*(.7+.5*ns(vec2(a*20.,z*2.)));}`,
  ),
  // --- raras
  F(
    'esmeralda',
    'Esmeralda',
    2,
    'Pedra lapidada. As faces acendem à vez e deixa faíscas verdes por onde passa.',
    { trail: 2, hit: 16, cols: ['#8dffc4', '#1fd884', '#e6fff4'] },
    `
#define PLATE vec4(.0,.15,.09,.88)
#define GLOSS .6
vec3 em(float s){return mix(vec3(.0,.3,.18),mix(vec3(.08,.9,.52),vec3(.8,1.,.9),S(.6,1.,s)),s);}
vec3 face(vec2 u,float r,float a){float n=8.,f=a/6.2832*n,i=floor(f),x=abs(fract(f)-.5)*2.;float ring=r+.06*x;float z=ring>.86?2.:ring>.6?1.:0.;float h=h1(vec2(i+(z==1.?step(.5,fract(f))*9.:0.),z));float s=.25+.65*pow(.5+.5*sin(h*20.+T*1.7+O.y*6.),3.);if(z==0.)s=.28+.16*sin(u.x*4.+u.y*6.+T);vec3 c=em(s);c+=.35*S(.02,0.,min(abs(ring-.86),abs(ring-.6)))+.25*S(.05,0.,1.-x)*step(.6,ring);c=mix(c,K,.55*S(.025,.01,abs(ring-.73)));return mix(c*(1.-.4*nsh(u)),vec3(.95,1.,.97),num(u));}
vec3 side(float a,float z){return em(.3+.6*pow(.5+.5*sin(a*16.+T),4.));}
vec4 aura(vec2 p,float r,float a,bool h){float s=0.;for(int i=0;i<4;i++){float f=float(i);vec2 q=p-vec2(cos(f*1.9+.4),sin(f*2.4))*.8;float t=pow(max(0.,sin(T*1.6+f*1.7)),8.);s+=t*(.012/(abs(q.x)+.012)*S(.3,0.,abs(q.y))*S(.3,0.,abs(q.x))+.012/(abs(q.y)+.012)*S(.3,0.,abs(q.x))*S(.3,0.,abs(q.y)))*.6;}return vec4(vec3(.8,1.,.9)*s,min(1.,s));}`,
  ),
  F(
    'vinil',
    'Disco de vinil',
    2,
    'Está sempre a girar. Ao cair, solta notas de música.',
    { trail: 2, hit: 12, cols: ['#ff5fa2', '#5fd0ff', '#ffe066'], note: 1 },
    `
#define GLOSS .2
vec3 face(vec2 u,float r,float a){vec2 v=rt(T*2.4)*u;float b=atan(v.y,v.x);vec3 c=vec3(.045)+.035*sin(r*190.);float w=atan(u.y,u.x);c+=vec3(.5,.55,.65)*(pow(abs(cos(w-.7)),40.)+.5*pow(abs(cos(w+.9)),50.))*(.6+.4*sin(r*160.));c*=1.-.6*S(.01,0.,abs(r-.8));if(r<.52){c=mix(K,K*.55,S(.2,.5,r));c=mix(c,vec3(1.,.95,.85),S(.015,.005,abs(r-.47)));c+=.16*step(.5,fract(b*1.2732))*step(.4,r);}return mix(c,vec3(1),num(u));}
vec3 side(float a,float z){return vec3(.06)+.1*pow(abs(cos(a)),20.);}`,
  ),
  F(
    'donut',
    'Donut',
    2,
    'Cobertura cor-de-rosa e pepitas. Ao bater na mesa salta açúcar para todo o lado.',
    { trail: 2, hit: 22, cols: ['#ff9ac8', '#fff3a8', '#8fe3ff', '#b8ff9a'], conf: 1 },
    `
#define INK vec3(.42,.04,.22)
#define EDGE vec3(1.,.97,.9)
#define GLOSS .35
vec3 face(vec2 u,float r,float a){vec3 d=vec3(.86,.58,.3)*(.85+.25*fb(u*9.));float e=.86+.05*sin(a*7.)+.025*sin(a*11.+1.);vec3 ic=mix(vec3(1.,.5,.72),vec3(1.,.72,.85),.5+.5*sin(r*8.-1.));vec3 c=mix(ic,d,S(-.01,.015,r-e));c*=1.-.25*S(.05,.0,abs(r-e-.01));
 for(int i=0;i<26;i++){float f=float(i);vec2 h=h2(vec2(f,2.));float q=.52+.29*h.x,b=f*2.4+.12*sin(T*2.+f);vec2 v=rt(h.y*6.)*(u-vec2(cos(b),sin(b))*q);c=mix(c,i%4==0?K:pal(h.y),S(.02,.0,length(vec2(max(abs(v.x)-.035,0.),v.y))-.014));}
 if(r<.47)c=mix(vec3(1.,.96,.88),vec3(.93,.8,.62),S(.3,.47,r));return mix(c,vec3(.55,.12,.3),num(u));}
vec3 side(float a,float z){return mix(vec3(.9,.64,.36),vec3(1.,.55,.75),S(.1,.3,z-.35*sin(a*7.)));}`,
  ),
  // --- lendárias
  F(
    'dragao',
    'Olho de dragão',
    3,
    'Um olho vivo que te segue, pestaneja e abre a pupila quando apostas.',
    { trail: 5, hit: 34, cols: ['#ffb52e', '#ff5a1e', '#7a1408'], ring: '#ff9a2e' },
    `
#undef NPOS
#define NPOS(u) ((u)-.5*EYE)
#define EYE (.13*vec2(sin(T*.8)+.5*sin(T*2.1),cos(T*.6)*.6))
#define INK vec3(1.,.95,.7)
#define EDGE vec3(.08,.01,.0)
#define GLOSS .35
#define GLOW .55
vec3 scl(vec2 u){vec2 g=u*7.;g.x+=.5*mod(floor(g.y),2.);vec2 q=fract(g)-vec2(.5,.0);float d=length(q);return mix(vec3(.75,.14,.08),vec3(.2,.02,.03),S(.2,.75,d))*(.7+.5*ns(u*9.));}
vec3 face(vec2 u,float r,float a){vec2 l=EYE;float bl=S(.93,.97,fract(T*.23))*S(1.,.985,fract(T*.23));vec2 e=u/.9;float op=(1.-bl)*.78*(1.-e.x*e.x);float lid=abs(u.y)-op;
 vec2 q=u-l;float rr=length(q),b=atan(q.y,q.x);float fi=fb(vec2(b*7.,rr*3.-T*.15))+.35*sin(b*36.+fb(vec2(b*9.,rr*5.))*6.);vec3 c=mix(vec3(1.,.82,.2),vec3(.95,.25,.03),S(.2,.72,rr+.2*fi))*(.65+.6*fi);c=mix(c,vec3(.12,.02,.01),S(.68,.84,rr));
 float w=.27+.05*sin(T*1.3)+.2*E,p=abs(q.x)/w+pow(abs(q.y)/.62,2.);c=mix(vec3(.02,.005,.01),c,S(.86,1.06,p));c+=vec3(1.,.5,.1)*.25*S(.25,0.,abs(p-1.03));c+=S(.1,.03,length(u-vec2(-.25,.34)))*.8;
 c=mix(c,scl(u),S(-.02,.02,lid));c=mix(c,vec3(.06,.0,.01),S(.05,.0,abs(lid))*.8);return mix(c,K,.9*S(.025,.012,abs(r-.94)));}
vec3 side(float a,float z){return scl(vec2(a*1.2,z*.2));}
vec4 aura(vec2 p,float r,float a,bool h){float g=.45*exp(-max(r-1.,0.)*6.)*(h?0.:1.)*(.7+.3*sin(T*2.));return vec4(vec3(1.,.4,.08)*g,g*.3);}`,
  ),
  F(
    'plasma',
    'Plasma',
    3,
    'Bola de eletricidade. Os raios saltam para fora e estoiram quando cai.',
    { trail: 5, hit: 34, cols: ['#c79bff', '#7a5cff', '#e9f0ff'], ring: '#a98bff', bolt: 1 },
    `
#define PLATE vec4(.07,.02,.17,.88)
#define GLOSS .5
#define GLOW .8
float arcs(vec2 u,float n,float s){float a=atan(u.y,u.x),r=length(u),g=0.;for(int i=0;i<7;i++){if(float(i)>=n)break;float f=float(i);float t=f*6.2832/n+T*.35*(mod(f,2.)*2.-1.)+s+.7*(ns(vec2(r*2.6-T*1.8,f*7.+s))-.5)+.35*(ns(vec2(r*9.-T*5.,f*3.))-.5);float d=abs(mod(a-t+PI,6.2832)-PI)*r;g+=.011/(d+.007);}return g;}
vec3 face(vec2 u,float r,float a){vec3 c=mix(vec3(.16,.05,.36),vec3(.03,.01,.1),r);c+=vec3(.62,.42,1.)*arcs(u,7.,0.)*S(.98,.8,r)*(1.+E);c+=vec3(.75,.65,1.)*.1/(r+.12)+vec3(.5,.3,1.)*S(.12,0.,abs(r-.9))*.5;c=mix(c,K*1.1,.9*S(.03,.015,abs(r-.94)));return mix(c*(1.-.75*nsh(u)),vec3(1),num(u));}
vec3 side(float a,float z){return vec3(.15,.08,.32)+vec3(.6,.4,1.)*pow(.5+.5*sin(a*9.+T*5.),8.);}
vec4 aura(vec2 p,float r,float a,bool h){if(h)return vec4(0);float g=arcs(p,5.,1.)*S(1.55,1.,r)*S(.35,.65,ns(vec2(T*3.,a)))*.8+.35*exp(-(r-1.)*6.);g=min(g,2.);return vec4(vec3(.6,.42,1.)*g,min(1.,g*.45));}`,
  ),
  F(
    'dobrao',
    'Dobrão do pirata',
    3,
    'Ouro de um navio afundado: caveira em relevo, brilho a correr e uma chuva de moedas.',
    { trail: 5, hit: 30, cols: ['#ffe28a', '#ffb92e', '#fff7d0'], ring: '#ffd257', coin: 1 },
    `
#undef NPOS
#define NPOS(u) ((u)+vec2(0,.12))
#define INK vec3(.17,.06,.0)
#define EDGE vec3(1.,.88,.5)
#define GLOSS .7
vec3 au(float s){return mix(mix(vec3(.3,.13,.02),vec3(.92,.58,.12),S(0.,.55,s)),vec3(1.,.96,.68),S(.55,1.,s));}
float sk(vec2 p){p/=.3;float d=length(p*vec2(1.,1.1)-vec2(0,.12))-.52;d=min(d,max(abs(p.x)-.28,abs(p.y+.45)-.2));d=max(d,-(length(vec2(abs(p.x)-.2,p.y-.08))-.14));d=max(d,-(length((p+vec2(0,.17))*vec2(1.6,1.))-.09));d=max(d,-(max(abs(fract(p.x*5.+.5)-.5)/5.-.02,p.y+.42)));float b=min(seg(p,vec2(-.95,-.5),vec2(.95,.1)),seg(p,vec2(-.95,.1),vec2(.95,-.5)))-.07;b=min(b,min(length(vec2(abs(p.x)-.98,p.y+.5)),length(vec2(abs(p.x)-.98,p.y-.1)))-.13);return min(d,max(b,-(length(p*vec2(1.,1.1)-vec2(0,.02))-.6)));}
float hg(vec2 u){float r=length(u),a=atan(u.y,u.x);float h=.5*S(.02,-.02,sk(u-vec2(0,.5)));h+=.5*S(.05,.0,abs(r-.9+.018*sin(a*44.+r*30.)));h+=.3*S(.03,0.,abs(r-.8));h+=.4*S(.03,-.03,diam((u+vec2(0,.66))/.16));return h+.12*fb(u*8.);}
vec3 face(vec2 u,float r,float a){float e=.014,h=hg(u);vec2 n=vec2(hg(u+vec2(e,0))-h,hg(u+vec2(0,e))-h)/e;vec2 l=rt(-O.z)*vec2(-.5,.8);float s=.42+.05*dot(n,l)+.2*h+.35*S(.25,0.,abs(u.x+u.y*.6-mod(T*.9,4.)+1.6));vec3 c=au(clamp(s,0.,1.));return mix(c,K,.85*S(.02,.01,abs(r-.985)));}
vec3 side(float a,float z){return au(.35+.3*sin(a*70.)+.3*pow(abs(cos(a+.8)),8.));}
vec4 aura(vec2 p,float r,float a,bool h){float s=0.;for(int i=0;i<7;i++){float f=float(i);vec2 q=p-vec2(cos(f*2.1+1.),sin(f*1.7))*(.55+.1*mod(f,5.));q=rt(T*.5+f)*q;float t=pow(max(0.,sin(T*1.5+f*.9)),10.);s+=t*.0016/(abs(q.x*q.y)+.0012)*S(.3,0.,length(q))*.75;}float g=.3*exp(-max(r-1.,0.)*6.)*(h?0.:1.);return vec4(vec3(1.,.93,.65)*s+vec3(1.,.65,.15)*g,min(1.,s+g*.3));}`,
  ),
  // --- míticas
  F(
    'infinito',
    'Poço sem fundo',
    4,
    'Um espelho infinito: olhas para dentro da ficha e os naipes de néon descem sem nunca chegar ao fim. Ao cair, saltam naipes e anéis pela mesa.',
    {
      trail: 5,
      hit: 26,
      cols: ['#4fe3ff', '#ff5ad0', '#8a7bff', '#ffe066'],
      ring: '#4fe3ff',
      rings: 3,
      suit: 1,
      shake: 1,
    },
    `
#define GLOSS .18
#define GLOW .85
vec3 face(vec2 u,float r,float a){vec2 s=rt(O.z)*vec2(sin(O.y),-sin(O.x))*.6;vec3 c=vec3(.012,.008,.045);float ph=T*.55;
 for(int i=10;i>=0;i--){float z=(float(i)+1.-fract(ph))/11.,k=1./(1.+z*3.4),id=float(i)+floor(ph);vec2 q=(u-s*z)/k/.82;float d=mod(id,2.)<.5?abs(length(q)-.95):abs(suit(q*.66,mod(floor(id*.5),4.)))/.66;
  float f=pow(1.-z,1.6)*S(0.,.1,z);vec3 h=mix(pal(id*.11),K*1.5,.3);c*=1.-.45*S(.1,.04,d)*f;c+=h*(S(.05,.02,d)*.85+.012/(d+.05))*f;}
 vec3 m=mix(vec3(.1,.1,.17),vec3(.3,.32,.45),.5+.5*sin(a*2.-T))*(.8+.3*S(.9,.99,r));m=mix(m,K*1.15,step(.5,fract(a*1.2732)));c=mix(c,m,S(.84,.85,r));c=mix(c,vec3(.55,.95,1.),S(.02,.008,abs(r-.845)));
 return mix(c*(1.-.92*nsh(u)*(1.-num(u)))*(1.-.45*S(.5,.2,r)*(1.-num(u))),vec3(1),num(u));}
vec3 side(float a,float z){return mix(vec3(.12,.12,.2),K*1.1,step(.5,fract(a*1.2732)))+vec3(.3,.8,1.)*S(.2,.05,abs(z));}
vec4 aura(vec2 p,float r,float a,bool h){vec3 c=vec3(0);float al=0.;for(int i=0;i<2;i++){float f=float(i);vec2 e=rt(T*(.6-1.3*f)+f*1.3)*p;if(h&&e.y>0.)continue;float ob=abs(length(e/vec2(1.5,.4+.14*sin(T*.9+f*2.)))-1.)*.45;float m=S(.03,.014,ob)*(h?S(.4,.8,r):1.);c=mix(c,i==0?vec3(.2,.8,1.):vec3(1.,.3,.75),m);al=max(al,m);}
 float w=1.05+.75*(1.-E),m=E*S(.05,.01,abs(r-w))*(h?0.:1.);return vec4(c*al+vec3(.4,.9,1.)*m*.8,clamp(al+m*.6,0.,1.));}`,
  ),
  F(
    'kraken',
    'Kraken',
    4,
    'Há um bicho vivo debaixo da ficha: os tentáculos agarram-se à borda e mexem-se sempre. Ao cair, saem tentáculos gigantes da mesa.',
    {
      trail: 5,
      hit: 34,
      cols: ['#5fd6e0', '#2a9db0', '#d8fbff'],
      ring: '#8fe9ee',
      drop: 1,
      tent: 1,
      shake: 1,
    },
    `
#define PLATE vec4(.01,.1,.16,.6)
#define GLOSS .3
#define GLOW .35
vec3 sk(float x){return mix(vec3(.2,.04,.27),vec3(.78,.24,.5),x);}
vec3 face(vec2 u,float r,float a){vec2 q=rt(2.2/(r+.3)-T*.8)*u;float n=fb(q*3.4+3.),w=sin(a*3.+6.*log(r+.15)+T*2.4);vec3 c=mix(vec3(.01,.1,.2),vec3(.03,.52,.58),n+.12*w);c=mix(c,vec3(.82,1.,.97),.85*S(.56,.68,n+.1*w)*S(.25,.5,r));c*=.35+.75*S(0.,.6,r);
 if(r>.75){c=sk(.3+.35*ns(u*13.))*(.75+.35*sin((r-.75)*12.));vec2 g=vec2((fract(a/6.2832*16.)-.5)*.345,r-.875);float d=length(g);c=mix(c,K*1.2+.08,S(.085,.07,d));c=mix(c,K*.35,S(.045,.03,d));}c=mix(c,vec3(.8,1.,.95),.8*S(.022,.01,abs(r-.75+.012*sin(a*9.+T*2.))));return mix(c*(1.-.75*nsh(u)),vec3(1),num(u));}
vec3 side(float a,float z){return mix(sk(.35),K,S(.3,.5,fract(a/6.2832*16.)));}
vec4 aura(vec2 p,float r,float a,bool h){vec4 g=vec4(0);for(int i=0;i<8;i++){float f=float(i),sd=mod(f,2.)*2.-1.;bool fr=mod(f,3.)<.5;float L=.7+.1*sin(T*1.3+f*2.)+.2*E,t=(r-.92)/L;if(t<(fr?-.36:-.03)||t>1.||(h&&!fr))continue;float v=max(t,0.);
  float c=f*.7854+.12*sin(T*.8+f)+sd*v*v*(.55+.45*sin(T*1.1+f*1.7))+.2*v*sin(v*7.-T*2.6+f),d=(mod(a-c+PI,6.2832)-PI)*r,w=.185*pow(1.-v,.7)+.008;if(t<0.)w*=sqrt(max(0.,1.-pow(t/.36,2.)));float x=d/w;if(abs(x)>1.)continue;float e=sqrt(1.-x*x);vec3 k=sk(.1+.6*e+.2*x*sd)*(.55+.55*e);
  float sx=x*sd-.42,q=length(vec2(sx*w,(fract(r*8.5+f*.3)-.5)/8.5))/(w*.44+.003);k=mix(k,vec3(.97,.74,.74),S(1.,.75,q));k=mix(k,vec3(.45,.12,.32),S(.55,.35,q));g=mix(g,vec4(k,1.),S(1.,.86,abs(x)));}return g;}`,
  ),
  F(
    'prisma',
    'Cristal do caos',
    4,
    'Cristal rachado que se aguenta por magia: os pedaços respiram e há lascas a voar à volta. Ao cair parte-se todo, racha a mesa e volta a juntar-se.',
    {
      trail: 4,
      hit: 30,
      cols: ['#bff3ff', '#ffc4f2', '#fff3b8', '#c9c2ff'],
      ring: '#e9d9ff',
      shard: 1,
      crack: 1,
      shake: 1,
    },
    `
#define GLOSS .4
#define GLOW .55
vec3 iri(float t){return mix(vec3(.96,.97,1.),pal(t),.66);}
vec3 face(vec2 u,float r,float a){vec3 v=vo(u*2.6+3.,1.3);float gp=.04+.02*sin(T*1.4+v.z*20.)+.26*E,h=v.z*6.2832,s=dot(u,vec2(cos(h),sin(h))),sh=.5+.5*sin(s*5.+O.y*3.+O.x*2.+h*3.+T*.6);
 vec3 c=iri(v.z*1.4+s*.4+O.y*.5+T*.04)*(.3+.62*sh*sh);c+=.28*S(.045,0.,abs(v.y-gp-.035));c=mix(c,K*(.75+.6*sh),.92*S(.03,.015,abs(r-.84)-.075));c=mix(c,iri(a*.3+T*.1)*.9,S(.02,.008,abs(abs(r-.84)-.09)));
 c=mix(mix(vec3(.13,.02,.26),vec3(.5,.1,.5),.5+.5*sin(T*2.+v.z*9.)),c,S(gp-.025,gp+.01,v.y));float m=S(.5,.475,r);c=mix(c,vec3(.07,.05,.15)+.22*c,m);c=mix(c,vec3(1.,.9,.65),S(.022,.008,abs(r-.49)));return mix(c,vec3(1),num(u));}
vec3 side(float a,float z){float i=floor(a*4.);return iri(h1(vec2(i,2.))+T*.05)*(.35+.5*h1(vec2(i,5.)));}
vec4 aura(vec2 p,float r,float a,bool h){vec4 g=vec4(0);for(int i=0;i<16;i++){float f=float(i);vec2 k=h2(vec2(f,4.));float b=f*.3927+T*(.22+.2*k.x)*(mod(f,2.)*2.-1.),d=1.2+.24*k.y+.04*sin(T*2.+f)+1.5*E*(1.-E)*(.5+k.x);vec2 q=rt(T*(k.x-.5)*3.+f)*(p-vec2(cos(b),sin(b))*d);float z=.055+.07*k.y,e=abs(q.x)*1.7+abs(q.y)*.85-z;g=mix(g,vec4(iri(f*.17+q.y*3.+T*.1)*(q.x>0.?.95:.55)*(q.y>0.?1.:.8),1.),S(.012,-.004,e));}return g;}`,
  ),
];

// ============ FUNDOS ============
const BACK = (src) =>
  LIB +
  `${src}
void main(){vec2 p=(gl_FragCoord.xy-.5*R)/R.y,uv=gl_FragCoord.xy/R;vec3 c=bg(p,uv);c*=1.-.45*pow(length((uv-.5)*vec2(1.,.9))*1.35,3.);o=vec4(c,1.);}`;
const G = (id, name, rank, about, glsl) => ({ id, kind: 'bg', name, rank, about, src: BACK(glsl) });
const CLOUD = 'float cl(vec2 p){return fb(p+vec2(T*.03,0.)+.9*fb(p*1.6-vec2(T*.02,0.)));}\n';
export const BGS = [
  G(
    'madeira',
    'Madeira',
    0,
    'O fundo que já tens hoje.',
    `vec3 bg(vec2 p,vec2 uv){float y=p.y*6.4,i=floor(y);float g=ns(vec2(p.x*3.+i*7.,p.y*80.))*.25+ns(vec2(p.x*120.,i))*.12;vec3 c=mix(vec3(.37,.21,.12),vec3(.42,.25,.15),mod(i,2.))*(.8+g);c*=1.-.65*S(.04,.0,min(fract(y),1.-fract(y)));return c*(1.25-1.2*length(p*vec2(.62,.9)));}`,
  ),
  // --- comuns
  G(
    'papel',
    'Salão azul',
    1,
    'Papel de parede de hotel antigo, com dois candeeiros acesos.',
    `
vec3 bg(vec2 p,vec2 uv){vec2 g=p*5.;g.x+=.5*mod(floor(g.y),2.);vec2 i=floor(g),q=(fract(g)-.5)*2.1;float d=min(abs(suit(q,mod(i.y,4.))),abs(length(q)-.95)+.02);vec3 c=vec3(.07,.13,.27)*(.9+.15*ns(p*90.));c=mix(c,vec3(.17,.28,.47),S(.07,.02,d));
 c=mix(c,vec3(.2,.1,.06)*(.7+.5*ns(vec2(p.x*4.,p.y*60.))),S(-.3,-.302,p.y));c=mix(c,vec3(.62,.44,.18),S(.008,.004,abs(p.y+.3)));float l=0.;for(int n=0;n<2;n++){vec2 s=p-vec2(float(n)*1.3-.65,.2);l+=.07/(dot(s,s)+.06);c=mix(c,vec3(1.,.86,.55),S(.004,0.,max(abs(s.x)-.035-.2*(.05-s.y)*.5,abs(s.y)-.045)));}return c*(.45+.5*l*vec3(1.1,.9,.65));}`,
  ),
  G(
    'tijolo',
    'Cave de tijolo',
    1,
    'Parede de tijolo com duas lanternas a tremeluzir.',
    `
vec3 bg(vec2 p,vec2 uv){vec2 g=p*vec2(5.,11.);g.x+=.5*mod(floor(g.y),2.);vec2 i=floor(g),q=abs(fract(g)-.5);float m=S(.5,.455,q.x)*S(.5,.41,q.y);vec3 b=mix(vec3(.42,.17,.11),vec3(.58,.28,.18),h1(i))*(.65+.6*fb(g*3.));vec3 c=mix(vec3(.17,.14,.13),b,m);c*=1.+.25*(S(.3,.5,fract(g.y))-.3);
 float l=0.;for(int n=0;n<2;n++){float f=float(n);vec2 s=p-vec2(f*1.36-.68,.16);l+=(.075+.008*sin(T*7.+f*3.)*sin(T*3.3+f))/(dot(s,s)+.05);s.y-=.01*sin(T*9.+f);c=mix(c,vec3(0.07),S(.004,0.,max(abs(abs(s.x)-.05)-.006,abs(s.y)-.08)));}c*=.22+.62*l*vec3(1.2,.85,.5);for(int n=0;n<2;n++){vec2 s=p-vec2(float(n)*1.36-.68,.16);c+=vec3(1.,.65,.2)*S(.04,0.,length(s*vec2(1.5,.8)))*1.3;}return c;}`,
  ),
  G(
    'veludo',
    'Cortina de veludo',
    1,
    'Cortinas vermelhas de teatro que abanam devagar.',
    `
vec3 bg(vec2 p,vec2 uv){float x=p.x+.018*sin(p.y*3.+T*.7)*(1.-uv.y)+.01*sin(T*.5+p.x*4.);float f=sin(x*34.+1.4*sin(x*7.)),g=cos(x*34.+1.4*sin(x*7.));vec3 c=mix(vec3(.2,.01,.03),vec3(.68,.07,.1),.5+.5*f);c+=vec3(.5,.13,.12)*pow(max(0.,g*.6+f*.6),6.)*.5;c*=.9+.15*ns(p*vec2(300.,40.));
 float sw=.37-.05*abs(sin(p.x*5.2)),v=p.y-sw;vec3 t=mix(vec3(.3,.02,.04),vec3(.62,.06,.09),.5+.5*sin(p.x*60.+v*40.*cos(p.x*5.2)));c=mix(c*(1.-.5*S(-.06,0.,v)),t,S(-.002,.002,v));c=mix(c,vec3(.9,.66,.25)*(.65+.35*sin(p.x*500.)),S(.016,.013,abs(v)));return c*(1.15-.7*length(p));}`,
  ),
  // --- raros
  G(
    'chuva',
    'Chuva na janela',
    2,
    'Gotas a escorrer no vidro com as luzes da cidade desfocadas por trás.',
    `
vec3 city(vec2 p){vec3 c=mix(vec3(.04,.06,.14),vec3(.13,.1,.22),S(.5,-.4,p.y));for(int i=0;i<22;i++){float f=float(i);vec2 h=h2(vec2(f,1.));vec2 q=vec2(h.x*2.4-1.2+.02*T*(h.y-.5),h.y*.75-.45);q.x=mod(q.x+1.2,2.4)-1.2;float r=.035+.055*h1(vec2(f,5.)),d=length(p-q);c+=(h.x<.4?vec3(1.,.6,.2):h.x<.7?vec3(1.,.25,.25):vec3(.3,.65,1.))*(S(r,r-.02,d)*(.35+.25*S(r*.5,r,d)))*(.75+.25*sin(T*.9+f));}return c;}
vec3 dr(vec2 p,float s,float v){vec2 g=p*vec2(s*1.8,s*.7);float id=floor(g.x),h=h1(vec2(id,s));g.y+=T*v*(.6+.6*h)+h*9.;vec2 i=floor(g),f=fract(g)-vec2(.5,0.);float k=h1(i+s);float y=.25+.5*fract(k*7.);f.x+=.3*(k-.5)+.07*sin(g.y*6.);vec2 q=vec2(f.x/1.8,(f.y-y)/.7);float d=S(.1,.04,length(q*vec2(1.,.8)))*step(.35,k);float t=S(.045,.01,abs(f.x)/1.8)*S(y,y+.1,f.y)*S(1.,y,f.y)*step(.35,k);return vec3(q*d*5.,d+t*.35);}
vec3 bg(vec2 p,vec2 uv){vec3 a=dr(p,5.,.32),b=dr(p+3.1,9.,.22);vec2 o1=a.xy+b.xy;vec2 m=p*38.;vec2 mi=floor(m);float s=S(.3,.1,length(fract(m)-.5-.5*(h2(mi)-.5)))*step(.6,h1(mi+2.))*(1.-min(1.,a.z+b.z));vec3 c=city(p-o1*.35-s*.03);c+=(a.z+b.z)*.05+.1*max(0.,a.y+b.y);c+=s*.05;float w=min(abs(abs(p.x)-.45),abs(p.y-.12));return mix(c,vec3(.06,.04,.04),S(.016,.012,w));}`,
  ),
  G(
    'oceano',
    'Fundo do oceano',
    2,
    'Raios de sol na água, bolhas, algas e cardumes a passar.',
    `
float fs(vec2 p,float s){p/=s;p.y+=.1*sin(p.x*4.-T*8.);float b=length(p*vec2(1.,2.4))-.3;vec2 t=p+vec2(.38,0);return min(b,max(abs(t.y)-.9*(.1-t.x),max(t.x-.08,-t.x-.14)));}
vec3 bg(vec2 p,vec2 uv){vec3 c=mix(vec3(.01,.1,.25),vec3(.06,.55,.7),pow(uv.y,1.4));vec2 l=p-vec2(.15,1.);float a=atan(l.x,-l.y);float r=ns(vec2(a*13.+T*.15,1.))*ns(vec2(a*29.-T*.2,5.));c+=vec3(.5,.9,.95)*r*1.1*uv.y;
 for(int i=0;i<16;i++){float f=float(i),g=floor(f/8.),d=g*2.-1.;vec2 h=h2(vec2(f,4.));vec2 q=p-vec2(d*(mod(T*(.1+.02*g)+h.x*.35+g*1.4,3.)-1.5),.22-.38*g+.18*(h.y-.5)+.02*sin(T*1.4+f));q.x*=d;c=mix(c,mix(vec3(.02,.17,.3),vec3(1.,.72,.25),g*.8),.85*S(.06,-.03,fs(q,.06+.03*h.y)));}
 float sd=p.y+.4-.03*sin(p.x*4.)-.02*ns(p*9.);c=mix(c,vec3(.25,.4,.42)*(.7+.5*ns(p*60.)),S(.01,-.01,sd));for(int i=0;i<12;i++){float f=float(i);vec2 h=h2(vec2(f,7.));float x=(f+.5)/12.*2.2-1.1+.06*h.x,hg=.14+.22*h.y,y=p.y+.46;float w=x+.05*sin(y*9.+T*1.1+f)*y*3.;c=mix(c,mix(vec3(.02,.2,.2),vec3(.05,.42,.3),h.x),S(.003,-.003,abs(p.x-w)-.014*(1.-y/hg))*step(y,hg));}
 for(int i=0;i<14;i++){float f=float(i);vec2 h=h2(vec2(f,9.));vec2 q=p-vec2(h.x*2.2-1.1+.02*sin(T*2.+f),mod(T*(.06+.07*h.y)+h.y*3.,1.2)-.6);float z=.008+.016*h.y,d=length(q);c+=vec3(.7,1.,1.)*(.5*S(.004,0.,abs(d-z))+.5*S(.005,0.,length(q-z*.4)));}return c;}`,
  ),
  G(
    'pirilampos',
    'Floresta de pirilampos',
    2,
    'Floresta à noite, com nevoeiro e dezenas de pirilampos a piscar.',
    `
float tr(float x,float s){float i=floor(x*s),f=fract(x*s)-.5;float h=h1(vec2(i,s));return abs(f+.4*(h-.5))/s-(.012+.02*h)*6./s*.9;}
vec3 bg(vec2 p,vec2 uv){vec3 c=mix(vec3(.02,.1,.11),vec3(.1,.28,.27),S(-.5,.4,p.y));vec2 m=p-vec2(.4,.28);c+=vec3(.75,.95,.8)*(S(.075,.07,length(m))*.8+.018/(dot(m,m)+.04));
 for(int i=0;i<4;i++){float f=float(i),s=8.-1.6*f;float x=p.x+f*3.3+.012*sin(p.y*5.+f*3.);float d=tr(x,s);d-=.02*S(-.25,-.5,p.y);vec2 br=vec2(x,p.y)*(5.-f*.5);float lv=S(.52,.56,fb(br*1.7+f*9.)+.55*(p.y-.24-.04*f));vec3 k=mix(vec3(.07,.21,.2),vec3(.005,.025,.03),f/3.);c=mix(c,k,max(S(.004,-.002,d),lv));c+=vec3(.05,.12,.1)*fb(p*vec2(1.5,4.)+vec2(T*.04+f,f))*S(.1,-.45,p.y)*.6;}
 c=mix(c,vec3(.01,.04,.035),S(.02,-.02,p.y+.43-.05*ns(vec2(p.x*40.,1.))-.02*sin(p.x*3.)));for(int i=0;i<30;i++){float f=float(i);vec2 h=h2(vec2(f,6.));vec2 q=p-vec2(h.x*2.2-1.1+.1*sin(T*(.25+.3*h.y)+f),h.y*.75-.42+.06*sin(T*(.4+.3*h.x)+f*2.));float b=pow(.5+.5*sin(T*(.8+h.x)+f*3.),3.);c+=vec3(.85,1.,.3)*b*(.00035/(dot(q,q)+.00006)*.5);}return c;}`,
  ),
  // --- lendários
  G(
    'aurora',
    'Aurora boreal',
    3,
    'Cortinas de luz verde e roxa dançam por cima das montanhas e refletem-se no lago.',
    `
vec3 au(vec2 p){vec3 c=vec3(0);for(int i=0;i<22;i++){float f=float(i)/22.;float y=p.y-.02-f*.42;float x=p.x*1.5+.5*ns(vec2(p.x*1.5+T*.07,f*.7+T*.05))*2.;float w=.5+.5*sin(x*4.2+T*.23+3.*ns(vec2(x*1.1,T*.09))),w2=.5+.5*sin(x*2.3-T*.17+2.+4.*ns(vec2(x*.9+5.,T*.07)));float v=(pow(w,4.)+.8*pow(w2,5.))*(.35+.95*ns(vec2(x*26.+T*.5,f*1.5)));c+=mix(vec3(.1,1.,.5),vec3(.6,.18,1.),S(.15,.85,f))*v*exp(-f*2.1)*S(-.06,.05,y)*S(.5-f*.2,0.,y)*.24;}return c;}
vec3 sk(vec2 p){vec3 c=mix(vec3(.04,.11,.2),vec3(.01,.02,.08),S(-.1,.5,p.y));c+=sky(p,24.)*.9+sky(p+3.,45.)*.5;return c+au(p);}
float mt(float x,float s){return .11*ns(vec2(x*2.2+s,s))+.07*ns(vec2(x*6.+s,1.))+.02*ns(vec2(x*19.,s));}
vec3 bg(vec2 p,vec2 uv){float W=-.2;bool rf=p.y<W;vec2 q=p;if(rf){q.y=2.*W-p.y;q.x+=.012*sin(p.y*110.+T*1.6)*(W-p.y)*6.;}vec3 c=sk(q);float a=q.y-W-mt(q.x,2.)*1.25-.03;vec3 m=mix(vec3(.07,.13,.2),vec3(.55,.7,.82),S(.1,.18,q.y-W)*S(.4,.62,ns(q*vec2(30.,60.))+.3*ns(q*9.)));c=mix(c,m*.55,S(.002,-.002,a));float b=q.y-W-mt(q.x+5.,7.)*.5;b+=.02*abs(fract(q.x*45.)-.5);c=mix(c,vec3(.01,.035,.05),S(.002,-.002,b));if(rf)c=c*vec3(.55,.7,.8)+vec3(.0,.02,.04);return c;}`,
  ),
  G(
    'retro',
    'Estrada de néon',
    3,
    'Conduz sem fim em direção ao sol, com palmeiras e uma cidade de néon ao fundo.',
    `
vec3 bg(vec2 p,vec2 uv){float H=-.08;vec3 c;if(p.y>H){c=mix(vec3(.95,.25,.55),vec3(.07,.02,.22),S(H,.42,p.y));c+=sky(p,26.)*S(.05,.3,p.y);vec2 s=p-vec2(0,.13);float r=length(s);float st=step(.0,sin((s.y-.02)*90.+T*1.5)+.1+s.y*12.);vec3 sn=mix(vec3(1.,.15,.5),vec3(1.,.88,.25),S(-.18,.2,s.y));c=mix(c,sn,S(.222,.217,r)*max(st,step(.06,s.y)));c+=vec3(1.,.3,.5)*.03/(r*r+.06)*.6;
  float i=floor(p.x*24.),h=.03+.15*h1(vec2(i,3.))*S(.16,.5,abs(p.x));float b=step(p.y-H,h);vec2 w=fract(vec2(p.x*24.*4.,p.y*70.));float on=step(.55,h1(floor(vec2(p.x*96.,p.y*70.))+floor(T*.4)))*step(.3,w.x)*step(.35,w.y);c=mix(c,vec3(.05,.01,.14)+on*mix(vec3(0.,.9,1.),vec3(1.,.5,.8),h1(vec2(i,8.))),b);}
 else{float z=.16/(H-p.y+.004);vec2 g=vec2(p.x*z*2.2,z*1.3+T*1.5);vec2 f=abs(fract(g)-.5);vec2 fw=fwidth(g)*1.2+.02;float l=max(S(.5-fw.x,.5,f.x),S(.5-fw.y,.5,f.y));c=mix(vec3(.05,.01,.15),vec3(.16,.03,.3),S(-.5,H,p.y))+mix(vec3(0.,.9,1.),vec3(1.,.15,.75),S(1.,6.,z))*l*(1.1/(1.+z*.16));c+=vec3(1.,.3,.5)*.35*exp(-abs(p.x)*7.)*S(-.5,H,p.y);}
 c+=vec3(1.,.5,.85)*.006/(abs(p.y-H)+.006);for(int i=0;i<6;i++){float f=float(i),d=mod(f,2.)*2.-1.,t=fract(T*.13+f/6.),z=mix(.06,1.5,t*t);vec2 q=(p-vec2(d*(.12+.75*z),H-.14*z))/z;q.x*=d;float k=seg(q,vec2(0,0),vec2(-.04,.55))-.012;vec2 l=q-vec2(-.04,.55);float an=atan(l.y,l.x),r=length(l);float lf=max(r-.26,-.018+r*r*.9*0.+abs(sin(an*3.5+.6*r*4.))*r*.55-.02);c=mix(c,vec3(.03,.0,.09),S(.008,-.004,min(k,lf))*S(0.,.1,t));}return c;}`,
  ),
  G(
    'ilhas',
    'Ilhas no céu',
    3,
    'Ilhas a flutuar por cima de um mar de nuvens ao pôr do sol, com cascatas que caem no vazio e balões a passar.',
    CLOUD +
      `
vec4 il(vec2 p,float s,float k){p/=s;float gr=.05*ns(vec2(p.x*5.,k))+.1*(1.-p.x*p.x),D=.95*pow(max(0.,1.-abs(p.x)),.8)*(.55+.6*ns(vec2(p.x*2.6+k,k)))+.16*ns(vec2(p.x*13.,k))*S(1.,.7,abs(p.x));vec4 g=vec4(0);float px=.006/s;
 for(int i=0;i<2;i++){float f=float(i),x=(f*1.15-.6)+.1*sin(k*3.+f),w=.055+.02*f;vec2 q=vec2(p.x-x-.02*sin(p.y*3.),p.y);float m=S(w*(1.-.25*q.y),w*.5,abs(q.x))*S(.1,.0,q.y)*S(-2.7,-.5,q.y);m*=.6+.5*ns(vec2(q.x*50.,q.y*5.+T*5.));g=mix(g,vec4(.93,.97,1.,1.),clamp(m,0.,1.)*.9);}
 float in1=S(px,-px,p.y-gr)*S(-px,px,p.y+D)*S(1.,.99,abs(p.x));vec3 r=mix(vec3(.3,.17,.17),vec3(.86,.52,.33),S(.35,.75,fb(vec2(p.x*7.+k,p.y*2.5))-.35*p.x+.1*sin(p.y*26.+p.x*5.)));r*=.55+.5*S(-1.,.1,p.y);r=mix(r,mix(vec3(.16,.33,.16),vec3(.62,.72,.25),S(.3,.7,ns(p*vec2(22.,9.))-.4*p.x)),S(-.02,.02,p.y-gr+.1+.1*ns(vec2(p.x*16.,k+2.))));g=mix(g,vec4(r,1.),in1);
 for(int i=0;i<5;i++){float f=float(i);vec2 h=h2(vec2(f,k));float x=-.78+.37*f+.14*h.x,z=.09+.08*h.y,y=.1*(1.-x*x)+.02;vec2 q=p-vec2(x,y);g=mix(g,vec4(.3,.17,.12,1.),S(px,-px,max(abs(q.x)-.014,abs(q.y-z*.5)-z*.6)));q.y-=z*1.5;float e=length(q*vec2(1.,.85))-z*(.85+.3*ns(q*22.+f));g=mix(g,vec4(mix(vec3(.13,.28,.17),vec3(.78,.7,.26),S(.07,-.1,q.x+q.y*-.6+.05*ns(q*40.)))  ,1.),S(px,-px,e));}return g;}
vec4 bal(vec2 p,float s,float h){p/=s;float l=length(p*vec2(1.,.92)),b=max(l-.5,-9.);float cone=max(abs(p.x)-(.41+(p.y+.3)*.5),max(p.y+.26,-p.y-.72));float d=min(b,cone),x=asin(clamp(p.x/.5,-1.,1.));vec3 c=mix(pal(h)*.8+.15,vec3(1.,.93,.78),step(.5,fract(x*1.6)))*(.55+.6*S(.4,-.5,p.x));vec4 g=vec4(c,1.)*S(.03,-.01,d);float k=max(abs(p.x)-.1,abs(p.y+.93)-.08);g=mix(g,vec4(.35,.2,.12,1.),S(.02,-.01,k));g=mix(g,vec4(.3,.2,.15,1.),.7*S(.02,0.,max(abs(abs(p.x)-.09),abs(p.y+.78)-.09)));return g;}
vec3 bg(vec2 p,vec2 uv){vec3 c=mix(vec3(1.,.72,.45),vec3(.24,.42,.72),S(-.2,.5,p.y));c=mix(c,vec3(.95,.5,.5),.55*exp(-pow((p.y-.04)*6.,2.)));vec2 m=p-vec2(-.58,-.02);float l=length(m);c+=vec3(1.,.75,.4)*(.035/(l*l+.05)*.8+S(.085,.08,l)*.8);float a=atan(m.y,m.x);c+=vec3(1.,.8,.5)*.14*S(.45,.8,ns(vec2(a*7.+T*.06,1.)))*S(1.3,.1,l);
 float n=cl(p*vec2(1.6,3.4)+4.);c=mix(c,mix(vec3(.75,.45,.5),vec3(1.,.9,.78),S(.4,1.,n)),.75*S(.5,.9,n)*S(-.1,.2,p.y));
 vec4 g;g=il(p-vec2(.16,.3+.008*sin(T*.5)),.09,5.);c=mix(c,g.rgb*.7+vec3(.32,.2,.2)*g.a,g.a*.85)+0.*c;g=bal(p-vec2(mod(T*.012+.9,2.4)-1.2,.33+.02*sin(T*.4)),.085,.05);c=c*(1.-g.a)+g.rgb;
 g=il(p-vec2(-.24,.2+.01*sin(T*.4+2.)),.11,9.);c=mix(c,g.rgb*.8+vec3(.2,.12,.12),g.a);
 float lo=cl(p*vec2(2.2,5.)+vec2(T*.02,9.));c=mix(c,mix(vec3(.72,.42,.5),vec3(1.,.86,.72),S(.35,1.,lo)),S(-.02,-.3,p.y+.16*(lo-.6)));
 g=il(p-vec2(.62,.1+.014*sin(T*.45+1.)),.25,2.);c=mix(c,g.rgb,g.a);g=il(p-vec2(-.72,.13+.014*sin(T*.5)),.19,7.);c=mix(c,g.rgb,g.a);g=bal(p-vec2(1.2-mod(T*.02+.55,2.4),.2+.02*sin(T*.5)),.13,.6);c=c*(1.-g.a)+g.rgb;
 for(int i=0;i<7;i++){float f=float(i);vec2 h=h2(vec2(f,3.)),q=p-vec2(mod(h.x*.5+T*(.03+.01*h.y),2.4)-1.2,.37+.08*h.y+.02*sin(T+f));q/=.022;float w=abs(q.y-.5*abs(q.x)*(.5+.6*sin(T*6.+f*2.))+.3*q.x*q.x*.5);c=mix(c,vec3(.25,.14,.2),S(.22,.05,w)*S(1.,.8,abs(q.x)));}
 float fr=cl(p*vec2(1.5,3.2)-vec2(T*.03,2.));c=mix(c,mix(vec3(.8,.5,.55),vec3(1.,.93,.82),S(.4,1.,fr)),S(.0,-.34,p.y+.28-.24*(fr-.5)));return c*(.96+.3*E);}`,
  ),
  // --- míticos
  G(
    'hiper',
    'Hiperespaço',
    4,
    'A mesa vai a voar mais depressa do que a luz. Passam estrelas, galáxias e um planeta com anéis mesmo ao teu lado.',
    `
vec3 bg(vec2 p,vec2 uv){vec2 q=p-vec2(.06*sin(T*.3),.05+.04*cos(T*.23));float r=length(q)+1e-3,a=atan(q.y,q.x);vec3 c=vec3(.01,.0,.04);vec2 tn=vec2(cos(a+.3*sin(T*.1)+.5*r),sin(a+.3*sin(T*.1)+.5*r))*1.4;float z=.22/r+T*(.7+2.*E);float f=fb(tn*1.6+vec2(z*.9,-z*.5)),g=fb(tn*2.3-vec2(z*.6,z)+7.);c+=(vec3(.25,.1,.95)*pow(f*1.35,3.)+vec3(.95,.1,.6)*pow(g*1.3,4.)+vec3(.0,.55,.9)*pow(f*g*2.6,3.)*.6)*S(.0,.45,r)*1.25;
 for(int j=0;j<4;j++){float s=34.+26.*float(j),i=floor(a/6.2832*s),h=h1(vec2(i,float(j)+1.)),k=fract(h*9.+T*(.28+.35*h)*(1.+2.*E));float fa=abs(fract(a/6.2832*s)-.5),rr=k*k*1.5;float len=.02+.35*k*k;float m=S(rr+.005,rr-.01,r)*S(rr-len,rr,r)*S(.32,.05,fa)*step(.3,h);c+=mix(vec3(.6,.8,1.),vec3(1.,.85,.95),h)*m*(.3+1.6*k);}c+=vec3(.75,.8,1.)*.0035/(r*r+.0025);
 float t=fract(T*.045+.25),e=pow(t,2.4);vec2 o1=mix(vec2(.03,.05),vec2(1.35,.42),e);float z2=.005+.52*e;vec2 d=(p-o1)/z2;float l=length(d);if(t<.97){vec2 w=rt(.45)*d;float ring=length(w*vec2(1.,3.4));float rm=S(1.3,1.35,ring)*S(2.25,2.2,ring)*(.55+.45*sin(ring*26.))*step(l<1.?0.:-9.,-w.y);if(l<1.){vec3 n=vec3(d,sqrt(1.-l*l));float b=fb(vec2(w.x*1.2+T*.06,w.y*5.+.6*fb(w*3.)));c=mix(vec3(.95,.55,.3),vec3(.35,.14,.4),b)*(.07+1.1*max(0.,dot(n,normalize(vec3(-.7,.45,.5)))));c+=vec3(.5,.5,1.)*pow(1.-n.z,3.)*.8;}else c+=vec3(.5,.45,1.)*.05/(l-.93)*S(2.,1.,l)*.5;c=mix(c,vec3(1.,.82,.6),rm*.8);}return c;}`,
  ),
  G(
    'serpente',
    'Serpente do mundo',
    4,
    'Uma serpente maior do que o mar enrola-se à volta da mesa. As escamas passam sem fim, a cabeça vigia-te e abre a boca quando alguém faz blackjack.',
    CLOUD +
      `
float cp(vec2 p,vec2 a,vec2 b,float r,float s){vec2 d=b-a;float h=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*h)-mix(r,s,h);}
float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
vec3 scb(vec2 g){g.x+=.5*mod(floor(g.y),2.);vec2 q=fract(g)-vec2(.5,.1);float d=length(q*vec2(1.,.95));return vec3(S(.86,.25,d),S(.3,.0,abs(d-.62)),h1(floor(g)));}
vec3 skin(float al,float x,vec2 nr,float fl){float y=asin(clamp(x,-1.,1.));vec3 s=scb(vec2(al*2.4,y*3.2));float e=sqrt(max(0.,1.-x*x));vec3 n=normalize(vec3(nr*x,e+.15)),L=normalize(vec3(-.3,.75,.45));float df=max(0.,dot(n,L));
 vec3 c=mix(vec3(.01,.1,.13),vec3(.07,.5,.44),s.x*(.5+.6*s.z));c=mix(c,vec3(.75,.62,.3)*(.55+.45*S(.1,.3,abs(fract(al*1.5)-.5))),S(-.35,-.6,x));c*=.16+1.05*df;c+=vec3(.25,.95,.8)*pow(1.-e,3.)*.35+vec3(.7,1.,.95)*pow(df,14.)*s.x*.5;return c+fl*vec3(.35,.42,.6)*(df*s.x+.2);}
vec4 coil(vec2 p,vec2 o1,float R0,float w,float v,float fl){vec2 q=p-o1;float l=length(q),x=(l-R0)/w,al=atan(q.y,q.x)*R0/w+T*v;vec4 g=vec4(0);float sp=abs(fract(al*.6)-.5)*2.;float fin=x-1.-.55*(1.-sp)*(1.-sp);if(x>.8)g=vec4(mix(vec3(.02,.12,.14),vec3(.1,.62,.5),S(1.,1.5,x)),1.)*S(.06,-.03,fin);if(abs(x)<1.)g=mix(g,vec4(skin(al,x,q/l,fl),1.),S(1.,.95,abs(x)));return g;}
float up(vec2 p){float d=cp(p,vec2(-.34,.03),vec2(.05,.1),.27,.25);d=sm(d,cp(p,vec2(0,.05),vec2(.74,-.01),.23,.1),.12);d=sm(d,cp(p,vec2(-.05,.33),vec2(.34,.2),.07,.05),.08);return sm(d,length(p-vec2(.76,.07))-.06,.08);}
float lo(vec2 p,float k){p=rt(-k)*(p-vec2(-.16,-.08));return sm(cp(p,vec2(0,-.06),vec2(.8,-.07),.16,.05),cp(p,vec2(.74,-.08),vec2(.8,-.2),.045,.0),.05);}
vec3 lit(float d,vec2 g,vec2 p,vec3 b,float fl){vec3 n=normalize(vec3(g*S(-.22,0.,d),.55));float df=max(0.,dot(n,normalize(vec3(.35,.75,.5))));vec3 s=scb(p*vec2(15.,15.));return b*(.14+1.1*df)*(.55+.6*s.x)+vec3(.3,1.,.85)*pow(1.-n.z,2.)*.35+fl*vec3(.4,.5,.7)*df;}
vec4 head(vec2 p,float fl){vec4 g=vec4(0);float k=.16+.07*sin(T*.7)+.38*E,px=.012;
 for(int i=0;i<4;i++){float f=float(i);g=mix(g,vec4(vec3(.05,.34,.32)*(.5+.3*f),1.),S(px,-px,cp(p,vec2(-.4,.12-.1*f),vec2(-.86+.05*f,.36-.24*f+.03*sin(T*1.3+f)),.07,.0)));}
 float h=min(cp(p,vec2(-.26,.28),vec2(-.58,.56),.085,.05),cp(p,vec2(-.58,.56),vec2(-1.06,.58+.02*sin(T)),.05,.0));g=mix(g,vec4(mix(vec3(.45,.36,.25),vec3(.98,.88,.66),S(.02,-.05,h+.03*sin(length(p)*60.)*.4)),1.),S(px,-px,h));
 float u=up(p),l=lo(p,k),e=.01;float mo=max(max(-p.x-.05,p.x-.68-.9*min(p.y,0.)),max(p.y-.02,-(p.y+.1+(p.x+.16)*tan(k)*.95)));g=mix(g,vec4(mix(vec3(.25,.02,.05),vec3(.3,1.,.75),S(.5,-.1,p.x)*(.35+.65*E+.15*sin(T*2.))),1.),S(px,-px,mo));
 vec2 gl=vec2(lo(p+vec2(e,0),k)-l,lo(p+vec2(0,e),k)-l)/e;g=mix(g,vec4(lit(l,gl,p,vec3(.1,.45,.38),fl),1.),S(px,-px,l));
 float tx=abs(fract(p.x*8.)-.5)/8.,ty=p.y+.075+.05*p.x*-1.;float t1=max(tx-.05*(1.+ty/.13),max(ty,max(.08-p.x,p.x-.8)));g=mix(g,vec4(.97,.93,.8,1.),S(.008,-.004,t1)*step(-.13,ty));vec2 lp=rt(-k)*(p-vec2(-.16,-.08));float t2=max(abs(fract(lp.x*8.+.5)-.5)/8.-.045*(1.-(lp.y-.0)/.1),max(-lp.y-.03,max(.25-lp.x,lp.x-.8)));g=mix(g,vec4(.9,.86,.72,1.),S(.008,-.004,t2)*step(lp.y,.1));
 vec2 gu=vec2(up(p+vec2(e,0))-u,up(p+vec2(0,e))-u)/e;g=mix(g,vec4(lit(u,gu,p,mix(vec3(.03,.3,.3),vec3(.12,.62,.5),S(-.2,.3,p.y)),fl),1.),S(px,-px,u));g.rgb*=1.-.7*S(.035,.01,length((p-vec2(.77,.07))*vec2(1.,1.6)));
 vec2 z=rt(-.22)*(p-vec2(.14,.175));float ey=length(z*vec2(1.,1.75))-.085,bl=S(.94,.965,fract(T*.17))*S(1.,.985,fract(T*.17));g.rgb*=1.-.75*S(.06,0.,ey);g.rgb=mix(g.rgb,mix(vec3(1.,.9,.3),vec3(1.,.3,.02),S(0.,.09,length(z)))*(1.-S(.014,.006,abs(z.x-.012*sin(T*.5))-.006*(1.-abs(z.y)*9.)))*1.25,S(.008,-.008,ey)*(1.-bl));return g;}
vec3 bg(vec2 p,vec2 uv){float fl=pulse(.1,.29)+.7*pulse(.55,.21)+E*.8;float n=cl(p*2.);vec3 c=mix(vec3(.015,.05,.09),vec3(.2,.36,.42),S(.35,1.1,n)*S(-.5,.4,p.y));c+=fl*vec3(.45,.55,.85)*(.12+.7*n*n);float bx=.9*h1(vec2(floor(T*.29+.1),3.))-.45;c+=fl*vec3(.8,.9,1.)*.004/(bolt(p-vec2(bx,0.),floor(T*.29),3.)+.002)*S(-.25,0.,p.y);
 vec4 g=coil(p,vec2(-.18,.12),.3,.06,.5,fl);c=mix(c,mix(g.rgb,vec3(.1,.2,.25)*g.a,.55),g.a*.9);c=mix(c,vec3(.12,.22,.27)+fl*.2,.5*S(.5,1.,cl(p*3.+7.)));
 g=coil(p,vec2(-.66,.02),.29,.095,-.55,fl);c=mix(c,g.rgb,g.a);g=coil(p,vec2(0.,-.42),.84,.085,.45,fl);c=mix(c,g.rgb,g.a);g=coil(p,vec2(.72,-.11),.29,.09,.55,fl);c=mix(c,g.rgb,g.a);
 vec2 hp=vec2(.6+.012*sin(T*.6),.185+.012*sin(T*.9));vec2 q=(p-hp);q.x=-q.x;q=rt(.12*sin(T*.45))*q/.34;g=head(q,fl);c=mix(c,g.rgb,clamp(g.a,0.,1.));vec2 ge=q-vec2(.14,.175);c+=vec3(1.,.5,.1)*.006/(dot(ge,ge)+.03);
 float m=cl(p*vec2(1.5,3.)+vec2(T*.05,0.));c=mix(c,vec3(.13,.25,.3)*(.7+.6*m)+fl*.12,.75*S(.1,-.35,p.y-.3*(m-.6)));for(int i=0;i<3;i++){float f=float(i),w=p.y+.27+.07*f-.035*sin(p.x*(5.+2.*f)+T*(.9+.3*f)+f*2.)-.02*ns(vec2(p.x*9.+T*1.2,f));vec3 k=mix(vec3(.02,.13,.17),vec3(.01,.05,.08),f*.5);k+=vec3(.5,.8,.85)*(S(.016,.0,abs(w+.004))*.55*ns(vec2(p.x*22.-T,f*3.))+.12*S(.55,.75,ns(vec2(p.x*9.+T,w*40.+f))));c=mix(c,k+fl*.05,S(.004,-.004,w));}
 vec2 rn=rt(.18)*p;float ri=step(.86,h1(vec2(floor(rn.x*110.),floor(rn.y*3.5+T*7.+h1(vec2(floor(rn.x*110.),1.))*9.))));return c+ri*.07*vec3(.7,.9,1.);}`,
  ),
  G(
    'cidade',
    'Cidade sem gravidade',
    4,
    'Voas por dentro de uma cidade de néon que se dobra sobre si: há arranha-céus por baixo, dos lados e por cima da tua cabeça, com trânsito em todas as ruas.',
    `
const float RR=3.2,NN=20.;
vec2 bd(float z){return vec2(sin(z*.13),cos(z*.1))*1.3;}
float hh(vec2 c){float h=h1(c+.5);return .12+1.25*h*h+.55*step(.9,h);}
vec3 bg(vec2 p,vec2 uv){float z0=T*1.5;vec2 b0=bd(z0),b1=(bd(z0+2.)-b0)*.5;vec3 ro=vec3(b0,z0),rd=normalize(vec3((rt(T*.045)*p)*1.75+b1,1.));float t=.4,cs=6.2832*RR/NN,ht=0.,H0=0.;vec2 g,id,dd;bool hit=false;vec3 gw=vec3(0);
 for(int i=0;i<110;i++){vec3 q=ro+rd*t;q.xy-=bd(q.z);float r=length(q.xy);ht=RR-r;g=vec2(atan(q.y,q.x)*NN/6.2832+.5,q.z/cs);id=floor(g);id.x=mod(id.x,NN);vec2 f=abs(fract(g)-.5),sz=vec2(cs*r/RR,cs);H0=hh(id);dd=(f-.36)*sz;float db=max(ht-H0,max(dd.x,dd.y)),d=min(db,ht);if(d<.0035*t){hit=true;break;}
  vec2 nx=(.5-f)*sz+.03;float lim=ht<1.95?min(nx.x/max(.1,length(rd.xy)),nx.y)+.01:9.;t+=clamp(min(d/length(rd),lim),.006,1.2);if(t>34.)break;}
 vec3 fg=mix(vec3(.55,.1,.6),vec3(.08,.3,.75),.5+.5*sin(T*.15+p.x*1.3));vec2 vp=p-b1*.0;vec3 c=fg*.55;
 if(hit){float s=h1(id+3.);vec3 ne=s<.33?vec3(.1,.9,1.):s<.66?vec3(1.,.2,.7):vec3(1.,.65,.2);vec2 f=fract(g);
  if(ht<.02){vec2 e=abs(f-.5);vec3 rd1=vec3(.025,.02,.05);float along=e.x>.36?1.:0.,al=along>.5?g.y:g.x,la=along>.5?(f.x<.5?f.x/.14:(f.x-.86)/.14):(f.y<.5?f.y/.14:(f.y-.86)/.14),dr=f.x<.5&&along>.5||f.y<.5&&along<.5?1.:-1.;float ca=fract(al*2.5-dr*T*1.3+h1(vec2(floor(along>.5?id.x:id.y),along))*3.);rd1+=(dr>0.?vec3(1.,.9,.7):vec3(1.,.12,.08))*S(.12,.02,abs(ca-.5))*S(.34,.1,abs(la-.5))*1.5*step(.36,max(e.x,e.y));rd1+=ne*.18*S(.03,0.,abs(max(e.x,e.y)-.37));c=rd1;}
  else if(ht>H0-.02&&max(dd.x,dd.y)<-.012){c=vec3(.05,.04,.1)+ne*S(.03,.0,abs(max(dd.x,dd.y)+.03))*.9+ne*.5*S(.05,.02,length(f-.5))*(.5+.5*sin(T*4.+s*30.));}
  else{bool sx=dd.x>dd.y;float w=sx?g.y:g.x;vec2 k=vec2(w*13.,ht*15.),ki=floor(k),kf=fract(k);float on=step(.52,h1(ki+id*7.+floor(T*.25+h1(ki)*9.)));float win=S(.12,.2,kf.x)*S(.88,.8,kf.x)*S(.2,.28,kf.y)*S(.85,.77,kf.y);vec3 b=mix(vec3(.05,.045,.12),vec3(.12,.07,.2),sx?0.:1.);c=b+win*on*mix(vec3(1.,.78,.45),vec3(.55,.8,1.),h1(ki+2.))*.75;
   float fa=S(9.,3.,t);c=mix(b+.16*vec3(1.,.75,.7),c,.35+.65*fa);c+=ne*(S(.035,.0,abs(ht-H0+.03))+.0);if(s>.72){float sg=S(.07,.05,abs((sx?f.y:f.x)-.5));c=mix(c,ne*(.45+.75*step(.35,fract(ht*9.-T*1.2))),sg*step(.15,ht)*step(ht,H0-.1));}}
  c*=1.15;c=mix(fg*(.45+.35*S(4.,26.,t)),c,exp(-t*t*.0055));}
 c+=vec3(1.,.55,.85)*.02/(dot(p,p)+.06);for(int i=0;i<7;i++){float f=float(i);vec2 h=h2(vec2(f,6.));float k=fract(h.x+T*(.1+.08*h.y)),a=h.y*6.2832+f,zz=1./(1.03-k);vec2 q=p-vec2(cos(a),sin(a))*.045*zz;vec2 di=vec2(cos(a),sin(a));float u=dot(q,di),v=dot(q,vec2(-di.y,di.x));c+=(mod(f,2.)<.5?vec3(.4,.9,1.):vec3(1.,.45,.6))*S(.006*zz*.3+.001,.0,abs(v))*S(-.02*zz*.6,0.,u)*S(.003,0.,u)*S(0.,.3,k);}
 return c*(1.+.6*E);}`,
  ),
];

// ============ DEALERS ============
const D = (id, name, rank, about) => ({ id, kind: 'dealer', name, rank, about });
export const DEALERS = [
  D('croupier', 'Croupier clássico', 0, 'O dealer que já tens hoje.'),
  D(
    'casino',
    'Croupier de casino',
    1,
    'Faz vénia, desliza as cartas pelo pano e abre-as em leque.',
  ),
  D('pirata', 'Pirata', 1, 'Bate com as cartas na mesa e baralha numa roda de leme.'),
  D('cowboy', 'Cowboy', 1, 'Saca as cartas da anca e baralha com um laço.'),
  D('gato', 'Gato', 1, 'Empurra as cartas com a pata e lambe-se enquanto espera.'),
  D('rainha', 'Rainha de Copas', 2, 'Bate palmas e a carta vira-se. Baralha com dois leques.'),
  D('bobo', 'Bobo da corte', 2, 'Gira a carta na ponta do dedo e baralha em malabarismo.'),
  D('robo', 'Robô', 2, 'Dispara as cartas, roda a cabeça inteira e baralha em cascata.'),
  D('ninja', 'Ninja', 2, 'Aparece numa nuvem de fumo e baralha em estrelas.'),
  D('mumia', 'Múmia', 3, 'As cartas sobem da areia. Baralha a montar uma pirâmide.'),
  D(
    'esqueleto',
    'Esqueleto',
    3,
    'Tira a própria cabeça, dá murros na mesa e atira o baralho ao ar.',
  ),
  D('feiticeiro', 'Feiticeiro', 3, 'Não toca nas cartas: levitam e rodam à volta dele.'),
  D('diva', 'Diva do casino', 3, 'Vira a carta com um beijo e o baralho abre-se como uma rosa.'),
  D(
    'cosmos',
    'Cosmos',
    4,
    'Tem a pele feita de espaço, quatro mãos e planetas à volta. As cartas passam por portais, e um buraco negro engole a dele para a virar.',
  ),
  D(
    'ceifeiro',
    'Ceifeiro',
    4,
    'Almas levam as cartas até ti. Pára o tempo, vira a carta com um golpe de foice e baralha numa ampulheta.',
  ),
  D('dragao', 'Dragão', 4, 'Ruge, cospe fogo para virar as cartas e baralha dentro de um tornado.'),
];

// ============ FIDGETS ============
// os desenhos e os gestos estão em src/skins/fidgets
const FD = (id, name, rank, about) => ({ id, kind: 'toy', name, rank, about });
export const TOYS = [
  FD('nenhum', 'Sem fidget', 0, 'Jogas de mãos vazias.'),
  FD(
    'ficha',
    'Ficha na mão',
    1,
    'Toca para a atirar ao ar. Segura e ela põe-se de pé a rodar. Usa o design das tuas fichas.',
  ),
  FD(
    'popit',
    'Pop-it',
    1,
    'Arrasta por cima das bolhas para as rebentar. No fim vira-se e recomeça.',
  ),
  FD('gelatina', 'Gelatina', 1, 'Carrega para a esborrachar, puxa para a esticar e larga.'),
  FD(
    'neve',
    'Bolas de neve',
    1,
    'Clica em qualquer sítio da mesa. A bola rebenta lá, fica 2 segundos e derrete.',
  ),
  FD('aviao', 'Avião de papel', 1, 'Clica onde queres que ele aterre. Dá uma volta no ar antes.'),
  FD('setas', 'Setas', 2, 'Clica e a seta sai do teu lugar e espeta-se onde apontaste.'),
  FD('isqueiro', 'Isqueiro', 2, 'Toca para abrir, outra vez para acender e outra para fechar.'),
  FD(
    'foguete',
    'Fogo de artifício',
    2,
    'Clica e rebenta lá: bola, coração, estrela ou chuva de ouro.',
  ),
  FD(
    'martelo',
    'Martelo do trovão',
    3,
    'Clica e ele voa até lá, cai com relâmpagos, racha o pano e volta para ti.',
  ),
  FD(
    'dragao',
    'Dragão de estimação',
    3,
    'Voa por baixo das cartas atrás do teu rato. Clica e ele cospe fogo.',
  ),
  FD(
    'varinha',
    'Varinha mágica',
    4,
    'Desenha na mesa e todos veem durante 7 segundos. Um círculo abre um portal.',
  ),
  FD(
    'buraco',
    'Buraco negro',
    4,
    'Carrega e segura: puxa a luz e as cartas. Arrasta-o e larga para explodir.',
  ),
  FD(
    'kraken',
    'Kraken',
    4,
    'Clica e abre-se o mar: um olho espreita e oito tentáculos batem na mesa.',
  ),
  FD(
    'pacote',
    'Pacote de leite',
    4,
    'Arrasta para entornar leite. Quando largas, vem um gato lamber tudo.',
  ),
  FD(
    'meteoro',
    'Meteoro',
    4,
    'Clica e cai um meteoro do céu. Fica uma cratera de lava a arrefecer.',
  ),
];
export const KINDS = {
  dealer: ['Dealers', DEALERS],
  chip: ['Fichas', CHIPS],
  table: ['Mesas', TABLES],
  bg: ['Fundos', BGS],
  toy: ['Fidgets', TOYS],
  damas: ['Damas', [DAMAS0, ...DAMAS]],
  xadrez: ['Xadrez', [XADREZ0, ...XADREZ]],
};
export const RANKS = ['De origem', 'Comum', 'Raro', 'Lendário', 'Mítico'];
export const find = (kind, id) => KINDS[kind][1].find((i) => i.id === id);
