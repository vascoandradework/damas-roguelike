// Os 15 conjuntos das damas: cada um tem tabuleiro, peças dos dois lados e dama.
import { BOARD, DISC, OVER } from './lib.js';
const G = (id, name, rank, about, cap, win, fx, acc, edge, board, piece, over) => {
  const d = `#define ACC ${acc}\n#define EDGE ${edge}\n`;
  return {
    id,
    kind: 'damas',
    game: 'damas',
    name,
    rank,
    about,
    cap,
    win,
    fx,
    board: BOARD(d + board),
    piece: DISC(d + piece),
    over: over && OVER(d + over),
  };
};
const ICO = `
float ball(vec3 n,out float seam){const float f=1.618;vec3 q=abs(n);float m=max(dot(q,vec3(0,1,f)),max(dot(q,vec3(1,f,0)),dot(q,vec3(f,0,1))))/1.902;
 float a=-1.,b=-1.;for(int i=0;i<20;i++){vec3 c;float s1=(i&1)==0?1.:-1.,s2=(i&2)==0?1.:-1.,s3=(i&4)==0?1.:-1.;
  if(i<8)c=vec3(s1,s2,s3);else{int j=i-8;int g=j/4;c=g==0?vec3(0,s1/f,s2*f):g==1?vec3(s1/f,s2*f,0):vec3(s1*f,0,s2/f);}
  float t=dot(n,c)/1.732;if(t>a){b=a;a=t;}else b=max(b,t);}seam=a-b;return m;}
mat3 rot(float a,float b){float c=cos(a),s=sin(a),e=cos(b),f=sin(b);return mat3(c,0,-s,0,1,0,s,0,c)*mat3(1,0,0,0,e,f,0,-f,e);}`;

export const DAMAS = [
  // ---------------- comuns
  G(
    'marmore',
    'Mármore',
    1,
    'Mármore branco contra mármore negro, num tabuleiro de pedra verde com friso dourado.',
    'A peça parte-se em lascas de pedra.',
    '',
    { k: 'shard', n: 14, cols: ['#f2efe8', '#b9b4aa', '#3a3d42'] },
    'vec3(1.,.9,.6)',
    'vec3(.82,.64,.28)',
    `
float ve(vec2 p){float n=fb(p*1.3+1.2*vec2(fb(p*2.),fb(p*2.+4.)));return S(.07,0.,abs(n-.55))*.7+S(.02,0.,abs(fb(p*2.3+9.)-.5))*.35;}
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec2 p=b+i*3.7;float w=ve(p);return k<.5?mix(vec3(.91,.89,.84),vec3(.6,.6,.58),w*.6):mix(vec3(.2,.39,.33),vec3(.62,.76,.68),w*.55);}
vec3 rim(vec2 b,float x,float s){return mix(vec3(.13,.24,.2),vec3(.5,.62,.55),ve(b*1.4)*.5);}`,
    `
#define GLOSS .5
float ve(vec2 p){float n=fb(p*1.3+1.2*vec2(fb(p*2.),fb(p*2.+4.)));return S(.07,0.,abs(n-.55))*.8+S(.025,0.,abs(fb(p*2.3+9.)-.5))*.5;}
vec3 st(vec2 p){float w=ve(p*1.6+Z*5.);return mix(mix(vec3(.95,.94,.91),vec3(.55,.56,.6),w*.75),mix(vec3(.08,.085,.1),vec3(.75,.7,.62),w*.6),B);}
vec3 face(vec2 u,float r,float a){vec3 c=st(u);float g=S(.03,.0,abs(r-.78))+S(.03,0.,abs(r-.5));c*=1.-.45*g;c+=.25*(S(.03,0.,abs(r-.82))+S(.03,0.,abs(r-.54)))*max(0.,u.y-u.x*.5)*mix(1.,.8,B);return mix(c,vec3(.85,.64,.25),.9*B*S(.025,.01,abs(r-.66)));}
vec3 side(float a,float z){return st(vec2(a,z*.3+2.));}`,
  ),

  G(
    'azulejo',
    'Azulejo',
    1,
    'Cerâmica pintada à mão. As claras têm uma flor azul, as escuras são azul forte com flor amarela.',
    'A cerâmica estala em cacos azuis e brancos.',
    '',
    { k: 'shard', n: 16, cols: ['#f4f6f4', '#2b57a8', '#f0c64a'] },
    'vec3(.6,.8,1.)',
    'vec3(.95,.8,.42)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){float r=length(f),a=atan(f.y,f.x);vec2 s=abs(f);float c0=length(s-.5);
 float l=S(.025,.0,abs(c0-.3))+S(.02,0.,abs(r-.2-.06*cos(a*8.)))*.8+S(.04,.02,c0-.1)+S(.02,0.,abs(s.x-s.y))*step(.24,r)*step(r,.4);l=clamp(l,0.,1.);
 vec3 c=k<.5?mix(vec3(.92,.93,.9),vec3(.45,.6,.82),l*.55):mix(vec3(.4,.58,.8),vec3(.8,.88,.95),l*.6);
 c*=1.-.3*S(.47,.5,max(s.x,s.y));return c*(.95+.1*ns(b*9.))+.25*S(.3,0.,abs(b.x+b.y*.8-mod(T*1.6,22.)+11.))*(.4+.6*h1(i));}
vec3 rim(vec2 b,float x,float s){vec3 c=mix(vec3(.66,.33,.2),vec3(.8,.45,.28),fb(b*5.));return c*(1.-.35*S(.03,0.,abs(fract(s*1.)-.5)));}`,
    `
#define GLOSS .55
vec3 face(vec2 u,float r,float a){vec3 base=mix(vec3(.95,.95,.92),vec3(.07,.15,.42),B),ink=mix(vec3(.1,.27,.66),vec3(.98,.8,.32),B),in2=mix(vec3(.45,.62,.88),vec3(.93,.95,.95),B);
 vec3 c=base*(.95+.08*ns(u*7.+Z));float pt=abs(cos(a*4.)),f=r-.2-.36*pow(pt,.7);c=mix(c,in2,S(.03,-.01,f));c=mix(c,ink,S(.025,.005,abs(f)));c=mix(c,ink,S(.02,.0,r-.13));
 c=mix(c,ink,S(.022,.008,abs(r-.74)));float dt=length(vec2((fract(a/6.2832*16.)-.5)*.34,r-.86));return mix(c,ink,S(.06,.035,dt));}
vec3 side(float a,float z){return mix(vec3(.85,.86,.84),vec3(.06,.12,.33),B);}`,
  ),

  G(
    'bolachas',
    'Bolachas',
    1,
    'Piquenique: bolachas de manteiga contra bolachas de chocolate com recheio, em cima da toalha.',
    'Alguém dá uma dentada e ficam só migalhas.',
    '',
    { k: 'crumb', n: 26, cols: ['#e3b062', '#b87b36', '#4a2716', '#fff0d2'] },
    'vec3(1.,.9,.7)',
    'vec3(.98,.95,.9)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec2 w=step(.5,fract(b*16.));float th=.93+.07*mod(w.x+w.y,2.)+.05*ns(b*60.);vec3 c=k<.5?vec3(.97,.93,.87):vec3(.8,.27,.25);
 vec2 s=abs(f);if(k>.5)c=mix(c,vec3(.9,.55,.5),.45*step(.28,max(s.x,s.y))*step(.5,fract((f.x+f.y)*20.)));return c*th;}
vec3 rim(vec2 b,float x,float s){float l=S(.17,.13,length(vec2(fract(s*2.)-.5,(x-.45)*.8)));vec3 c=mix(vec3(.95,.91,.85),vec3(.72,.18,.18),l);return c*(.93+.1*ns(b*40.));}`,
    `
#define GLOSS .06
#define ROUND .7
#define CR mix(vec3(.86,.3,.42),vec3(1.,.62,.72),B)
float rad(float a){return 1.+(1.-B)*.035*cos(a*18.);}
vec3 dough(vec2 p){return mix(vec3(.93,.72,.4),vec3(.25,.13,.08),B)*(.78+.42*fb(p*7.+Z*3.));}
vec3 face(vec2 u,float r,float a){vec3 c=dough(u);
 if(B<.5){c=mix(c,vec3(.7,.42,.16),S(.72,1.,r)*.75);for(int i=0;i<7;i++){float f=float(i);vec2 q=i==0?vec2(0):.45*vec2(cos(f*1.0472),sin(f*1.0472));float l=length(u-q);c=mix(c,vec3(.45,.24,.08),S(.075,.045,l));c+=.18*S(.03,0.,abs(l-.085))*step(u.y,q.y);}}
 else{float e=S(.05,0.,abs(r-.87-.02*cos(a*26.)));c*=1.-.45*e;c+=vec3(.16,.1,.07)*S(.05,0.,abs(r-.7-.05*cos(a*10.)));c+=vec3(.15,.09,.06)*S(.05,0.,abs(r-.42));c+=vec3(.15,.09,.06)*S(.04,0.,abs(abs(cos(a*2.+.8))*r-.12))*step(r,.4);}return c;}
vec3 side(float a,float z){float y=K>.5?fract(z*2.):z;return B<.5?dough(vec2(a*2.,z))*.95:mix(vec3(.25,.13,.08),vec3(1.,.95,.84),S(.24,.32,y)*S(.76,.68,y));}`,
  ),

  G(
    'botoes',
    'Caixa de costura',
    1,
    'Botões de madrepérola contra botões de tartaruga, cosidos num tabuleiro de ganga e linho.',
    'A linha rebenta e o botão salta.',
    '',
    { k: 'conf', n: 14, cols: ['#ffe9c2', '#d6453d', '#f2f4f8'], hop: 1 },
    'vec3(1.,.9,.75)',
    'vec3(.9,.66,.3)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){float tw=.5+.5*sin((b.x+b.y)*85.);float wv=.5+.25*sin(b.x*120.)+.25*sin(b.y*120.);vec3 c=k<.5?vec3(.9,.85,.74)*(.86+.18*wv):mix(vec3(.27,.4,.6),vec3(.42,.55,.74),tw)*(.85+.25*fb(b*5.));
 vec2 s=abs(f);float e=.5-max(s.x,s.y),al=s.x>s.y?f.y:f.x;return mix(c,k<.5?vec3(.78,.32,.28):vec3(.95,.76,.42),S(.016,.008,abs(e-.065))*S(.34,.28,abs(fract(al*9.)-.5)));}
vec3 rim(vec2 b,float x,float s){vec3 c=vec3(.5,.28,.16)*(.8+.35*fb(b*9.));return mix(c,vec3(.95,.8,.55),S(.06,.03,abs(x-.5))*S(.34,.28,abs(fract(s*5.)-.5)));}`,
    `
#define GLOSS .5
#define ROUND 1.5
vec3 m(vec2 p){if(B<.5){float n=fb(p*2.5+Z*4.);return vec3(.93,.92,.9)+.11*(pal(n*2.2+p.x*.4)-.5);}float n=fb(p*3.+Z*4.);return mix(vec3(.17,.04,.03),vec3(.6,.22,.06),S(.45,.75,n));}
vec3 face(vec2 u,float r,float a){vec2 q=rt(Z*2.3)*u;vec3 c=m(u);c*=1.-.35*S(.72,.66,r)*S(.4,.7,r);c+=.2*S(.05,0.,abs(r-.74))*(.6-u.y*.6);
 vec2 h=abs(q)-.19;float l=length(h);c=mix(c,vec3(.1,.07,.08),S(.1,.08,l));float t=min(seg(q,vec2(-.19),vec2(.19)),seg(q,vec2(-.19,.19),vec2(.19,-.19)));vec3 th=mix(vec3(.8,.25,.22),vec3(.95,.82,.55),B);return mix(c,th*(.8+.3*sin((q.x+q.y)*90.)),S(.06,.045,t));}
vec3 side(float a,float z){return m(vec2(a,z));}`,
  ),

  // ---------------- raras
  G(
    'lagoa',
    'Lagoa',
    2,
    'Nenúfares brancos e nenúfares roxos a abrir e a fechar numa lagoa com carpas por baixo.',
    'A flor desfaz-se em pétalas e salpicos.',
    'Passa uma onda por toda a lagoa.',
    { k: 'petal', n: 22, cols: ['#ffe3ef', '#ff9fc4', '#8b4bd0', '#c5f4ff'], ring: '#dffcff' },
    'vec3(.7,1.,.95)',
    'vec3(.55,.75,.4)',
    `
float ko(vec2 p){p.y+=.1*sin(p.x*5.-T*5.);float b=length(p*vec2(1.,2.7))-.32;vec2 t=p+vec2(.42,0);return min(b,max(abs(t.y)-.9*(.12-t.x),max(t.x-.1,-t.x-.16)));}
vec3 sq(vec2 b,vec2 i,vec2 f,float k){if(k<.5){vec3 c=mix(vec3(.68,.77,.55),vec3(.85,.88,.7),fb(b*4.+i));vec2 s=abs(f);return c*(1.-.35*S(.4,.5,max(s.x,s.y)+.05*ns(b*9.)))-.06*S(.55,.7,fb(b*9.));}
 vec3 c=mix(vec3(.08,.38,.42),vec3(.16,.55,.52),fb(b*.8+T*.05));for(int n=0;n<5;n++){float q=float(n),dr=mod(q,2.)*2.-1.;vec2 p=b-vec2(dr*(mod(T*(.3+.07*q)+q*2.3,11.)-5.5),-3.+1.5*q+.25*sin(T*.6+q));p.x*=dr;c=mix(c,mix(vec3(1.,.45,.15),vec3(1.,.93,.85),S(.4,.6,ns(p*5.+q))),.7*S(.06,-.03,ko(p*1.2)));}
 float w=sin(length(b-vec2(-2.,1.))*9.-T*2.)+sin(length(b-vec2(2.5,-2.))*8.-T*1.6);return c+vec3(.5,.8,.75)*.14*S(.9,2.,w+ns(b*3.+T*.3));}
vec3 rim(vec2 b,float x,float s){vec2 g=vec2(s*2.6,x*1.1);vec3 w=vo(g,2.);return mix(vec3(.2,.26,.2),mix(vec3(.5,.52,.46),vec3(.72,.72,.64),w.z),S(.02,.14,w.y));}`,
    `
#define GLOSS .1
#define CR vec3(1.,.8,.25)
float op(){return .82+.14*sin(T*1.1+Z*1.7);}
vec3 face(vec2 u,float r,float a){vec3 lf=mix(vec3(.36,.62,.27),vec3(.07,.24,.2),B)*(.8+.3*fb(u*4.+Z));lf*=1.-.35*S(.02,0.,abs(sin(a*5.+Z))*r*.3)*step(.2,r);vec3 c=lf;c=mix(c,lf*.5,S(.9,1.,r));
 for(int j=0;j<3;j++){float f=float(j),n=8.-f,R0=(.9-.24*f)*op(),b=a+Z+f*.5,x=abs(mod(b*n/6.2832,1.)-.5)*2.;float e=r-R0*(1.-.42*pow(x,1.6));vec3 k=mix(mix(vec3(1.,.6,.76),vec3(1.,.97,.97),S(0.,.75,r/R0)),mix(vec3(.75,.35,.95),vec3(.28,.07,.5),S(.1,.8,r/R0)),B);k*=.84+.2*(1.-x);c*=1.-.3*S(.07,0.,e)*step(0.,e);c=mix(c,k,S(.02,-.02,e));}
 return mix(c,vec3(1.,.8,.2)*(.75+.4*ns(u*22.)),S(.17,.13,r));}
vec3 side(float a,float z){return mix(vec3(.25,.45,.2),vec3(.05,.17,.15),B);}`,
  ),

  G(
    'arcada',
    'Salão de jogos',
    2,
    'Tudo em píxeis: moedas amarelas contra invasores, num ecrã antigo com linhas a passar.',
    'Explosão de píxeis e sobem pontos.',
    'O ecrã todo pisca como um recorde novo.',
    { k: 'px', n: 26, cols: ['#ffe14a', '#ff3f8e', '#47e6ff', '#ffffff'], pts: 1 },
    'vec3(.4,1.,1.)',
    'vec3(.3,.9,1.)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec2 g=floor((f+.5)*12.);float e=step(10.5,max(g.x,g.y))+step(max(-g.x,-g.y),-11.5);vec3 c=k<.5?vec3(.5,.45,.83):vec3(.13,.11,.32);
 if(k<.5)c*=.94+.1*mod(g.x+g.y,2.);else c+=vec3(.1,.2,.35)*step(.965,h1(g+i*13.+floor(T*1.5)));if(max(g.x,g.y)>10.5)c*=.72;if(min(g.x,g.y)<.5)c*=1.2;
 return c*(.93+.07*sin(b.y*150.))+.05*S(.5,0.,abs(b.y-4.+mod(T*1.7,9.)));}
vec3 rim(vec2 b,float x,float s){float i=floor(s*3.),on=mod(i-floor(T*5.),4.)<.5?1.:.25;vec2 q=abs(vec2(fract(s*3.)-.5,x-.5));vec3 k=pal(i*.13+.1);return vec3(.07,.05,.16)+k*on*step(max(q.x,q.y*.9),.24);}`,
    `
#define GLOSS .0
#define ROUND .0
#define CR vec3(1.,1.,1.)
#define PXL 15.
bool bit(int r0,int r1,int r2,int r3,int r4,int r5,int r6,int r7,vec2 g){int x=int(abs(g.x)),y=int(3.5-g.y);if(x>5||y<0||y>7)return false;int r=y==0?r0:y==1?r1:y==2?r2:y==3?r3:y==4?r4:y==5?r5:y==6?r6:r7;return ((r>>x)&1)==1;}
float rad(float a){vec2 q=vec2(cos(a),sin(a));return 1.;}
vec3 face(vec2 u,float r,float a){vec2 g=floor(u*PXL*.5+.5);vec2 w=g/(PXL*.5);float R1=length(w);bool an=mod(floor(T*2.5+Z),2.)<.5;
 vec3 c=mix(vec3(1.,.84,.18),vec3(.85,.1,.42),B);if(R1>.82)c=mix(vec3(.93,.55,.08),vec3(.45,.02,.28),B);else if(w.y-w.x*.6>.62)c=mix(vec3(1.,.97,.7),vec3(1.,.5,.7),B);
 if(B<.5){vec2 q=abs(w);if(K<.5&&(q.x<.1&&q.y<.48||q.x<.22&&abs(q.y-.45)<.06))c=vec3(.75,.42,.04);}
 else if(K<.5&&bit(an?1:0,7,15,27,31,an?10:6,an?17:9,0,g*1.25+vec2(0.,.0)))c=vec3(.5,1.,1.);
 return c;}
vec3 side(float a,float z){return mix(vec3(.75,.4,.05),vec3(.3,.0,.2),B);}`,
  ),

  G(
    'sushi',
    'Sushi bar',
    2,
    'Rolos de salmão contra rolos de ovas, servidos em bambu e ardósia.',
    'Vêm uns pauzinhos e levam a peça.',
    'Chuva de sésamo.',
    { k: 'crumb', n: 10, cols: ['#fff7ea', '#ff8a4f', '#2f4a35'], die: 'chop', dt: 1 },
    'vec3(1.,.8,.55)',
    'vec3(.2,.13,.09)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){if(k<.5){float s=fract(b.y*7.);vec3 c=mix(vec3(.9,.77,.5),vec3(.8,.64,.36),ns(vec2(b.x*3.,floor(b.y*7.)*3.)))*(.75+.35*sin(s*PI));c*=1.-.5*S(.02,.0,abs(abs(f.x)-.25));return c;}
 vec3 c=vec3(.37,.41,.45)*(.75+.5*fb(b*6.))+.06*S(.62,.7,fb(b*13.+4.));vec2 s=abs(f);return c*(1.-.35*S(.44,.5,max(s.x,s.y)));}
vec3 rim(vec2 b,float x,float s){return vec3(.45,.12,.09)*(.8+.3*fb(vec2(s*1.5,x*14.)))+vec3(.8,.6,.25)*S(.05,.02,abs(x-.5))*.6;}`,
    `
#define GLOSS .18
#define CR mix(vec3(.3,.55,.2),vec3(1.,.85,.35),B)
vec3 rice(vec2 u){vec3 w=vo(u*6.5+Z*3.,1.);return vec3(.97,.96,.92)*(.72+.3*S(.0,.3,w.y));}
vec3 face(vec2 u,float r,float a){vec3 c=rice(u);
 if(B<.5){vec2 q=rt(Z*2.)*u;float m=max(abs(q.x),abs(q.y))-.42+.06*ns(q*4.);vec3 s=mix(vec3(1.,.5,.28),vec3(1.,.8,.65),S(.35,.0,abs(fract(q.x*3.2+q.y*1.4+.15*sin(q.y*6.))-.5)));c*=1.-.3*S(.08,0.,abs(m));c=mix(c,s,S(.03,-.02,m));c=mix(c,vec3(.13,.2,.14),S(.93,.955,r));}
 else{c=mix(c,vec3(.05,.09,.07)*(.8+.6*fb(u*12.)),S(.66,.69,r));vec3 w=vo(u*5.+Z,T*.25);vec3 g=mix(vec3(.75,.1,.03),vec3(1.,.5,.12),S(.5,.05,w.x));g+=.8*S(.16,.08,length(vec2(w.x-.12,0.))+.06);c=mix(c,g,S(.63,.6,r));}return c;}
vec3 side(float a,float z){return mix(mix(vec3(.96,.95,.9)*(.85+.2*ns(vec2(a*12.,z*6.))),vec3(.14,.22,.15),.85),vec3(.05,.08,.07),B);}`,
  ),

  G(
    'estadio',
    'Estádio',
    2,
    'Bolas a sério que rolam pela relva: a clássica contra a preta e laranja. As bancadas fazem a onda.',
    'Remate! A bola sai disparada para fora do campo.',
    'A dama é a bola de ouro e caem confetes.',
    { k: 'conf', n: 22, cols: ['#ffffff', '#ffd94a', '#e33f3f', '#3fa45a'], die: 'kick', dt: 0.7 },
    'vec3(1.,1.,.8)',
    'vec3(.97,.98,.95)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec3 c=k<.5?vec3(.62,.82,.42):vec3(.27,.55,.26);c*=.85+.28*ns(b*vec2(70.,28.))*.7+.1*ns(b*6.);float l=min(abs(b.y),abs(length(b)-1.25));l=min(l,abs(max(abs(b.x)-1.5,3.-abs(b.y))));return mix(c,vec3(.97,1.,.95),.6*S(.045,.025,l));}
vec3 rim(vec2 b,float x,float s){vec2 g=vec2(s*9.,x*4.),i=floor(g),q=fract(g)-.5;float an=atan(b.y,b.x),w=pow(.5+.5*sin(an*2.-T*2.),10.);float h=h1(i+step(0.,b.x)*9.+step(0.,b.y)*31.);q.y-=.25*w;vec3 k=h<.35?vec3(.85,.15,.15):h<.6?vec3(.95,.95,.9):h<.8?vec3(.15,.5,.25):vec3(.95,.75,.2);vec3 c=vec3(.16,.18,.22);c=mix(c,k*(.65+.5*w),S(.42,.34,length(q*vec2(1.,.9)+vec2(0,.18))));return mix(c,vec3(.95,.75,.6),S(.2,.14,length(q-vec2(0,.25))));}`,
    ICO +
      `
#define GLOSS .0
#define ROUND .0
#define CR vec3(1.,.9,.45)
vec3 face(vec2 u,float r,float a){vec3 n=vec3(u,sqrt(max(0.,1.-r*r)));float sm;float m=ball(rot(T*.35+Z+O.x*2.6,Z*1.7-O.y*2.6)*n,sm);
 vec3 w=mix(vec3(.97),vec3(.14,.14,.17),B),k=mix(vec3(.1,.1,.13),vec3(1.,.47,.08),B);if(K>.5){w=mix(vec3(1.,.9,.55),vec3(.16,.12,.05),B);k=mix(vec3(.8,.5,.08),vec3(1.,.72,.15),B);}
 vec3 c=mix(w,k,S(.925,.935,m));c=mix(c,mix(vec3(.5),vec3(.45,.45,.5),B),S(.028,.01,sm)*S(.94,.925,m));float df=max(0.,dot(n,normalize(vec3(-.45,.65,.6))));return c*(.38+.75*df)+.45*pow(max(0.,dot(reflect(vec3(0,0,-1),n),normalize(vec3(-.45,.65,.6)))),24.);}
vec3 side(float a,float z){return mix(vec3(.5),vec3(.1),B);}`,
  ),

  // ---------------- lendárias
  G(
    'fogogelo',
    'Fogo e gelo',
    3,
    'Metade do tabuleiro está gelada e a outra metade arde. As peças de gelo deitam neve, as de magma deitam chamas.',
    'O gelo estilhaça e o magma rebenta.',
    'O gelo e a lava invadem o lado um do outro.',
    {
      k: 'shard',
      n: 26,
      cols: ['#dff8ff', '#8fdcff', '#ff8a2a', '#ffd35a'],
      ring: '#ffd9a0',
      shake: 1,
    },
    'vec3(1.,.8,.5)',
    'vec3(.8,.85,.9)',
    `
float fr(vec2 b){return b.y-.25*sin(b.x*1.7+T*.4)-.5*(fb(b*1.5+T*.08)-.5)-(X>1.5?3.*E*sin(b.x*1.5+T*3.):0.);}
vec3 ice(vec2 b,vec2 i,float k){vec3 w=vo(b*1.9,1.);vec3 c=mix(vec3(.86,.95,.99),vec3(.34,.62,.82),k)*(.88+.2*fb(b*3.));c+=.3*S(.05,0.,w.y)*(k>.5?1.:.3);return c+S(.985,1.,h1(floor(b*40.)))*(.5+.5*sin(T*3.+h1(floor(b*40.)+1.)*40.))*.6;}
vec3 hot(vec2 b,vec2 i,float k){vec3 w=vo(b*1.7+5.,T*.25);float f=fb(b*3.);vec3 c=k<.5?vec3(.86,.68,.5)*(.75+.4*f):vec3(.42,.25,.21)*(.6+.8*f);float cr=S(.1,.0,w.y);return mix(c,fire(.78+.2*sin(T*1.5+w.z*9.)),cr*(k<.5?.55:.9));}
vec3 sq(vec2 b,vec2 i,vec2 f,float k){float t=fr(b);vec3 c=mix(ice(b,i,k),hot(b,i,k),S(-.05,.05,t));c=mix(c,vec3(1.),.7*S(.14,.0,abs(t+.07)));c+=vec3(1.,.5,.1)*.5*S(.3,.0,abs(t-.1));vec2 s=abs(f);return c*(1.-.25*S(.45,.5,max(s.x,s.y)));}
vec3 rim(vec2 b,float x,float s){float t=fr(b);float n=fb(b*4.);vec3 a=mix(vec3(.45,.7,.88),vec3(1.),S(.45,.7,n+.3*x)),c=vec3(.16,.1,.09)*(.6+n)+fire(.9)*S(.05,0.,abs(n-.5));return mix(a,c,S(-.1,.1,t));}
vec4 aura(vec2 b,float d){float t=b.y/4.;float f=fb(vec2(b.x*2.,b.y*1.6-T*1.6)),h=S(1.,0.,d/.75+(1.-f)*1.1-.3)*S(-.1,.4,t);float s=0.;for(int n=0;n<2;n++){float q=float(n);vec2 g=b*(2.2+q)+vec2(sin(T*.5+q)*.5,T*(.7+.3*q)),i=floor(g);s+=S(.12,.03,length(fract(g)-.5-.5*(h2(i+q)-.5)))*step(.6,h1(i+q*5.));}s*=S(.9,.1,d)*S(.1,-.3,t);return vec4(fire(h*1.1)+vec3(.9,.97,1.)*s,clamp(h*.9+s,0.,1.));}`,
    `
#define GLOSS .35
#define CR mix(vec3(.2,.5,.85),vec3(1.,.8,.25),B)
#define BACK mix(vec3(.93,.98,1.),vec3(.1,.03,.02),B)
vec3 face(vec2 u,float r,float a){if(B<.5){vec3 w=vo(u*2.3+Z*3.,2.);float s=.5+.5*sin(dot(u,vec2(cos(w.z*6.3),sin(w.z*6.3)))*5.+w.z*9.);vec3 c=mix(vec3(.55,.83,.97),vec3(.96,1.,1.),s*.8);c+=.35*S(.05,0.,w.y);c=mix(c,vec3(1.),S(.78,.95,r+.1*ns(u*8.+Z)));float q=min(abs(u.x),min(abs(dot(u,vec2(.5,.866))),abs(dot(u,vec2(.5,-.866)))));return mix(c,vec3(.2,.5,.85),.75*S(.05,.03,q)*S(.62,.58,r)*(1.-K));}
 vec3 w=vo(u*2.2+Z*3.,T*.4);float f=fb(u*5.+Z);vec3 c=vec3(.17,.08,.07)*(.6+1.1*f);c+=vec3(.8,.18,.03)*.5*S(.4,.05,w.y);return mix(c,fire(.85+.25*sin(T*2.+w.z*9.)),S(.13,.05,w.y));}
vec3 side(float a,float z){return mix(vec3(.5,.78,.93)+.25*ns(vec2(a*9.,z*2.)),vec3(.13,.06,.05)+fire(.8)*S(.6,.75,ns(vec2(a*7.,z*2.-T*.3))),B);}
vec4 aura(vec2 p,float d,float a){if(d<-.05)return vec4(0);if(B<.5){float s=0.;vec2 g=p*9.+vec2(sin(T+Z)*.4,T*1.1+Z*3.),i=floor(g);s=S(.16,.04,length(fract(g)-.5-.5*(h2(i)-.5)))*step(.66,h1(i))*S(.2,.02,d)*step(0.,d);return vec4(vec3(1.)*s,s);}
 float up=.5+.5*sin(a),hg=mix(.03,.2,up);float n=fb(vec2(p.x*9.+Z*3.,p.y*7.-T*2.4));float f=S(1.,0.,d/hg+(1.-n)*.9-.2)*step(-.02,d);return vec4(fire(f*1.15),S(0.,.5,f)*.9);}`,
  ),

  G(
    'medusas',
    'Medusas',
    3,
    'Medusas que brilham no fundo do mar. Pulsam, e os tentáculos ondulam para fora das casas.',
    'A medusa apaga-se numa nuvem de bolhas.',
    'O mar inteiro acende-se.',
    {
      k: 'bub',
      n: 26,
      cols: ['#bffcff', '#7ad9ff', '#ff6fb5', '#ffffff'],
      ring: '#9ff3ff',
      rings: 2,
    },
    'vec3(.5,1.,1.)',
    'vec3(.35,.8,.85)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec2 q=b*1.9;float c=0.;for(int n=0;n<3;n++){q+=.55*vec2(sin(q.y*1.3+T*.5+float(n)),cos(q.x*1.3-T*.4));c+=.33*abs(sin(q.x)*cos(q.y));}c=pow(1.-c,5.);vec3 a=k<.5?vec3(.33,.66,.74):vec3(.05,.2,.38);a*=.8+.35*fb(b*1.5-T*.04);a+=vec3(.4,.9,.9)*c*(k<.5?.5:.35);
 if(k>.5){vec2 g=b*3.,j=floor(g);a+=vec3(.3,1.,.85)*S(.08,.0,length(fract(g)-.5-.5*(h2(j)-.5)))*step(.8,h1(j+3.))*pow(.5+.5*sin(T*1.5+h1(j)*40.),4.);}vec2 s=abs(f);return a*(1.-.2*S(.46,.5,max(s.x,s.y)));}
vec3 rim(vec2 b,float x,float s){float n=ns(vec2(s*3.,x*2.)),m=fb(b*5.);vec3 c=mix(vec3(.5,.2,.35),vec3(.95,.55,.5),m);float p=S(.16,.1,length(vec2(fract(s*3.)-.5,(x-.5)*.9)*(.8+n*.6)));return mix(c*.75,vec3(1.,.8,.7),p*.5)*(.9+.2*sin(T+s));}
vec4 aura(vec2 b,float d){if(d>.9)return vec4(0);float g=.35*exp(-max(d,0.)*4.);vec2 q=b*2.2+vec2(.2*sin(T+b.y*2.),-T*.6),i=floor(q);vec2 f=fract(q)-.5-.4*(h2(i)-.5);float l=length(f),w=.1+.12*h1(i+4.);float u=step(.72,h1(i+2.))*(S(.03,0.,abs(l-w))*.7+S(.05,0.,length(f-vec2(-.05,.06))))*S(.85,.1,d);return vec4(vec3(.15,.6,.75)*g+vec3(.8,1.,1.)*u,g*.4+u*.8);}`,
    `
#define GLOSS .3
#define CR mix(vec3(.05,.45,.7),vec3(1.,.85,.5),B)
float pu(){return pow(.5+.5*sin(T*1.7+Z*2.1),2.);}
float rad(float a){return 1.-.07*pu()+.03*cos(a*12.);}
vec3 face(vec2 u,float r,float a){float b=a+.12*sin(r*4.-T*1.5+Z);vec3 hi=mix(vec3(.93,1.,1.),vec3(1.,.45,.62),B),lo=mix(vec3(.45,.85,.95),vec3(.36,.03,.22),B);float rb=pow(abs(cos(b*6.)),3.);vec3 c=mix(lo,hi,.25+.5*rb*S(.1,.7,r)+.35*S(.75,1.,r));
 for(int i=0;i<4;i++){vec2 q=u-.27*vec2(cos(float(i)*1.5708+.78),sin(float(i)*1.5708+.78));float l=length(q);vec3 go=mix(vec3(.1,.5,.85),vec3(1.,.7,.45),B);c=mix(c,go,S(.19,.15,l)*.4);c=mix(c,go,S(.05,.015,abs(l-.19))*S(-.12,.06,dot(q,vec2(cos(float(i)*1.5708+.78),sin(float(i)*1.5708+.78)))+.1));}
 c+=hi*(.12+.35*pu())*S(.06,0.,abs(r-.25-.75*fract(T*.27+Z*.33)));return c*(.85+.3*S(1.,.2,r));}
vec3 side(float a,float z){return mix(vec3(.5,.88,.95),vec3(.42,.05,.26),B);}
vec4 aura(vec2 p,float d,float a){if(d<0.)return vec4(0);vec3 k=mix(vec3(.75,1.,1.),vec3(1.,.3,.55),B);float n=14.,w=a+.25*sin(d*22.-T*3.+Z)*S(0.,.12,d),x=abs(fract(w*n/6.2832)-.5),h=.16+.07*h1(vec2(floor(w*n/6.2832),Z));float t=S(.2*(1.-d/h)+.02,.0,x)*step(d,h)*S(h,h*.4,d);float g=.28*exp(-d*13.)*(.6+.6*pu());return vec4(k*(t*.85+g),t*.8+g*.5);}`,
  ),

  G(
    'farao',
    'Tesouro do faraó',
    3,
    'Escaravelhos de ouro contra obsidiana com o olho de Hórus. Os hieróglifos acendem-se em fila.',
    'A peça desfaz-se em areia, levada pelo vento.',
    'Todos os hieróglifos acendem ao mesmo tempo.',
    { k: 'sand', n: 60, cols: ['#f5d68a', '#d9a441', '#fff1c4', '#3fd8cf'], ring: '#ffe08a' },
    'vec3(1.,.8,.35)',
    'vec3(1.,.8,.35)',
    `
float gl(vec2 q,float h){float a=9.;if(h<.2){a=min(abs(length(q*vec2(1.,1.3)-vec2(0,.16))-.1),min(seg(q,vec2(0,.05),vec2(0,-.28)),seg(q,vec2(-.13,0.),vec2(.13,0.))));}
 else if(h<.4){a=min(abs(length(q*vec2(.8,1.6))-.18),length(q)-.05);a=min(a,seg(q,vec2(0,-.1),vec2(-.06,-.27)));}
 else if(h<.6){for(int i=0;i<3;i++)a=min(a,abs(q.y-.16+.15*float(i)-.035*asin(sin(q.x*26.)))+step(.22,abs(q.x)));}
 else if(h<.8){a=min(abs(max(abs(q.x)*1.5+q.y*.8,-q.y*1.2)-.17),seg(q,vec2(-.2,-.2),vec2(.2,-.2)));}
 else{a=min(abs(length(q-vec2(0,.1))-.1),min(seg(q,vec2(-.22,-.05),vec2(.22,-.05)),seg(q,vec2(-.14,-.2),vec2(.14,-.2))));}return a;}
vec3 sq(vec2 b,vec2 i,vec2 f,float k){float n=fb(b*4.+i*3.);vec3 c=k<.5?mix(vec3(.94,.82,.56),vec3(.78,.61,.36),n):mix(vec3(.13,.33,.52),vec3(.22,.47,.62),n);float w=pow(.5+.5*sin((i.x-i.y)*.7-T*1.3),12.)+(X>1.5?E:0.);float g=S(.03,.012,gl(f,h1(i+3.)));if(k<.5)c=mix(c,mix(vec3(.55,.36,.16),vec3(1.,.55,.1),min(w,1.)),g*.75);else c+=vec3(1.,.72,.25)*g*(.22+.9*w);vec2 s=abs(f);return c*(1.-.4*S(.46,.5,max(s.x,s.y)));}
vec3 rim(vec2 b,float x,float s){float t=fract(s*2.);vec3 g=mix(vec3(.75,.48,.12),vec3(1.,.86,.45),.5+.5*sin(s*1.5-T*.8+x*3.));float m=step(.5,t);vec3 c=mix(g,mix(vec3(.1,.28,.55),vec3(.1,.6,.58),step(.5,fract(s))),m*S(.3,.2,abs(x-.5)));return c;}
vec4 aura(vec2 b,float d){if(d>.8)return vec4(0);float n=f3(vec2(b.x*2.-T*1.1,b.y*5.+sin(b.x+T)*.7));float s=S(.62,.9,n)*S(.8,.0,d)*.6;float g=.3*exp(-max(d,0.)*5.);return vec4(vec3(1.,.8,.45)*s+vec3(1.,.65,.2)*g,s+g*.35);}`,
    `
#define GLOSS .5
#define CR mix(vec3(.75,.16,.1),vec3(1.,.8,.3),B)
#define BACK mix(vec3(1.,.88,.5),vec3(.05,.04,.06),B)
vec3 au(float s){return mix(mix(vec3(.42,.2,.03),vec3(.95,.65,.17),S(0.,.55,s)),vec3(1.,.96,.68),S(.55,1.,s));}
float sc(vec2 p){vec2 q=vec2(abs(p.x),p.y);float b=length((p+vec2(0,.1))*vec2(1.25,.95))-.36;float h=max(length((p-vec2(0,.3))*vec2(1.,1.3))-.2,-(length(p-vec2(0,.52))-.1));float l=min(seg(q,vec2(.25,.1),vec2(.52,.34)),min(seg(q,vec2(.28,-.1),vec2(.56,-.06)),seg(q,vec2(.24,-.3),vec2(.46,-.48))))-.035;l=min(l,length(p-vec2(0,.58))-.09);return min(min(b,h),l);}
float ey(vec2 p){float y=.2*(1.-pow(abs(p.x)/.55,2.));float a=abs(abs(p.y-.06)-y)+step(.55,abs(p.x));a=min(a,length(p-vec2(0,.06))-.1);a=min(a,abs(p.y-.38+.5*p.x*p.x)+step(.5,abs(p.x)));a=min(a,seg(p,vec2(-.05,-.14),vec2(-.1,-.5)));return min(a,min(seg(p,vec2(.1,-.12),vec2(.35,-.42)),abs(length(p-vec2(.42,-.36))-.08)));}
vec3 face(vec2 u,float r,float a){float w=S(.3,0.,abs(u.x+u.y*.6-mod(T*.9+Z*.7,5.)+2.5));if(B<.5){float d=sc(u),e=.02;vec2 g=vec2(sc(u+vec2(e,0))-d,sc(u+vec2(0,e))-d)/e;float s=.5+.06*sin(r*40.)*step(.72,r)+.3*w;if(K<.5)s+=dot(g,vec2(-.5,.8))*-.35*S(.06,0.,abs(d))+.12*S(.0,-.1,d);vec3 c=au(clamp(s,0.,1.));if(K<.5){c=mix(c,c*.45,S(.025,0.,abs(d)));c=mix(c,vec3(.08,.5,.55),S(0.,-.04,d)*.75*step(u.y,.14)*S(.02,.04,abs(u.x)));}return mix(c,vec3(.1,.35,.62),S(.05,.03,abs(r-.84))*step(.5,fract(a*1.9099)));}
 vec3 c=vec3(.07,.06,.09)+.1*S(.5,.8,fb(u*3.+Z))+.16*w;float d=ey(u);float gw=.75+.35*sin(T*2.+Z);if(K<.5)c=mix(c,vec3(.2,1.,.9)*gw,S(.05,.03,d))+vec3(.1,.6,.55)*.05/(max(d,0.)+.08)*.35;return mix(c,vec3(1.,.76,.3),S(.05,.03,abs(r-.86)));}
vec3 side(float a,float z){return mix(au(.35+.3*sin(a*30.)),mix(vec3(.05,.05,.07),vec3(.95,.7,.28),S(.1,.05,abs(z-.5))),B);}
vec4 aura(vec2 p,float d,float a){if(d<0.)return vec4(0);float g=.25*exp(-d*14.);vec3 k=mix(vec3(1.,.75,.25),vec3(.15,.9,.8),B);return vec4(k*g,g*.3);}`,
  ),

  G(
    'sollua',
    'Sol e Lua',
    3,
    'Sóis com labaredas contra luas que mudam de fase. Meio tabuleiro é dia, meio é noite, e vão trocando.',
    'Eclipse: a peça apaga-se com um anel de luz.',
    'O céu dá a volta inteira, do dia à noite.',
    { k: 0, n: 34, cols: ['#ffd36b', '#ff9a3a', '#cfe0ff', '#ffffff'], ring: '#fff0b8', rings: 3 },
    'vec3(1.,.9,.6)',
    'vec3(.95,.82,.5)',
    `
float day(vec2 b){return S(-1.6,1.6,dot(b,vec2(cos(T*.12+(X>1.5?E*6.28:0.)),sin(T*.12+(X>1.5?E*6.28:0.)))));}
vec3 sq(vec2 b,vec2 i,vec2 f,float k){float dy=day(b);float cl=S(.45,.8,fb(b*1.1+vec2(T*.06,0)));vec3 d=mix(k<.5?vec3(1.,.9,.66):vec3(.36,.6,.84),k<.5?vec3(1.,.97,.9):vec3(.72,.85,.95),cl);vec3 n=(k<.5?vec3(.55,.58,.8):vec3(.1,.11,.28))+vec3(.15,.1,.25)*fb(b*1.3+4.);
 n+=sky(b,3.5)*.9*(k<.5?.5:1.);if(k>.5){vec2 a=.3*(h2(i)-.5),c=.7*(h2(i+4.)-.5);float l=S(.012,.0,seg(f,a,c));n+=vec3(.7,.8,1.)*(l*.35+S(.06,.0,length(f-a))+S(.05,0.,length(f-c)));}vec2 s=abs(f);return mix(n,d,dy)*(1.-.22*S(.46,.5,max(s.x,s.y)));}
vec3 rim(vec2 b,float x,float s){float a=atan(b.y,b.x);vec3 c=mix(vec3(.16,.14,.34),vec3(.85,.58,.2),day(b));float r=abs(fract(a/6.2832*24.)-.5);c=mix(c,vec3(1.,.9,.6),.7*S(.16,.1,r*(.4+x)));return c;}
vec4 aura(vec2 b,float d){float dy=day(b),g=exp(-max(d,0.)*4.);float a=atan(b.y,b.x),r=S(.55,.9,ns(vec2(a*9.,T*.4)))*S(.95,.0,d)*dy*.55;float s=sky(b,2.6)*(1.-dy)*S(1.,.2,d);vec3 c=mix(vec3(.35,.4,.9),vec3(1.,.7,.25),dy);return vec4(c*g*.4+vec3(1.,.85,.5)*r+s,g*.2+r*.5+s);}`,
    `
#define GLOSS .0
#define ROUND .3
#define CR mix(vec3(.8,.2,.03),vec3(.95,.96,1.),B)
#define BACK mix(vec3(1.,.9,.5),vec3(.07,.08,.17),B)
vec3 face(vec2 u,float r,float a){vec3 n=vec3(u,sqrt(max(0.,1.-r*r)));if(B<.5){vec2 q=u*(1.+.35*r*r);float f=fb(q*3.2+vec2(T*.13,Z)+fb(q*5.-T*.18)*1.1);vec3 c=mix(vec3(1.,.5,.08),vec3(1.,.95,.55),S(.3,.75,f+.25*n.z-.05));c=mix(c,vec3(.9,.3,.02),.6*S(.72,1.,r));return c+.25*S(.72,.85,f);}
 vec2 q=rt(.3)*u/(.55+.45*n.z)+Z*3.;float cr=0.,l=0.;for(int i=0;i<3;i++){float s=1.5+1.7*float(i);vec2 g=q*s,j=floor(g),f=fract(g)-.5-.3*(h2(j+float(i))-.5);float w=.2+.14*h1(j+5.),d=length(f);if(h1(j+8.)>.35){cr+=S(w,w-.07,d)*.5;l+=S(.06,0.,abs(d-w))*sign(f.y*-.6+f.x*.5)*.4;}}vec3 c=vec3(.5,.55,.72)*(.75+.4*fb(q*3.))*(1.-.45*min(cr,1.))+.12*l;float ph=sin(T*.35+Z*1.3)*.9;float lit=S(-.25,.25,dot(n,normalize(vec3(ph,.25,.45))));return c*(.24+.55*lit)+vec3(.6,.7,1.)*.35*pow(1.-n.z,3.);}
vec3 side(float a,float z){return mix(vec3(.95,.5,.1),vec3(.2,.22,.36),B);}
vec4 aura(vec2 p,float d,float a){if(d<0.)return vec4(0);if(B<.5){float n=fb(vec2(a*3.,d*9.-T*.9+Z*4.)),f=S(.55,1.,n+.45-d*5.5)*S(.22,.03,d);float g=.45*exp(-d*13.);return vec4(mix(vec3(1.,.4,.05),vec3(1.,.9,.45),f)*f+vec3(1.,.55,.12)*g,f*.9+g*.4);}float g=.33*exp(-d*16.)*(.7+.3*sin(T*1.3+Z));return vec4(vec3(.65,.75,1.)*g,g*.3);}`,
  ),

  // ---------------- míticas
  G(
    'singularidade',
    'Singularidade',
    4,
    'Estrelas de neutrões contra buracos negros. O espaço do tabuleiro dobra-se a sério à volta de cada peça, e acompanha-a quando ela anda.',
    'Abre-se um buraco negro, a peça é esticada lá para dentro e rebenta uma supernova.',
    'A dama nasce com um jato de luz que atravessa o tabuleiro.',
    {
      k: 0,
      n: 40,
      cols: ['#bcd8ff', '#ff9d4a', '#c77bff', '#ffffff'],
      die: 'suck',
      pre: 1.25,
      at: 0.3,
      dt: 0.55,
      dur: 2,
      shake: 1,
    },
    'vec3(.8,.7,1.)',
    'vec3(.8,.65,1.)',
    `
#define BEND 1
vec2 bend(vec2 b){vec2 q=b;for(int i=0;i<32;i++){if(W[i].z==0.)continue;vec2 d=b-W[i].xy;float l=dot(d,d);q+=d*W[i].z*.085*exp(-l*1.7);}if(E>0.){vec2 d=b-P;float l=length(d);q+=d*(X<1.5?1.5:.5)*S(0.,.35,1.-E)*S(0.,.5,E)*exp(-l*.95)+.35*E*d/max(l,.1)*sin(l*5.-(1.-E)*26.)*exp(-l*.35)*.5;}return q;}
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec2 s=abs(f);float e=.5-max(s.x,s.y);vec2 w=rt(T*.02)*b;float n=fb(w*.7+vec2(T*.03,fb(w*.9-T*.04)*1.4));vec3 c=k>.5?vec3(.035,.025,.1)+vec3(.35,.12,.55)*pow(n*1.35,4.)+vec3(.05,.3,.55)*pow(fb(w*.8+9.)*1.35,5.):mix(vec3(.42,.36,.72),vec3(.68,.58,.92),n);
 c+=(sky(b,4.)+.7*sky(b+5.,8.))*(k>.5?1.:.35);vec3 g=mix(vec3(.3,.75,1.),vec3(.95,.4,1.),.5+.5*sin(b.x*.6+b.y*.5+T*.6));return c+g*(S(.03,.0,e)*.55+S(.1,0.,e)*.15)+(k>.5?g*.1*(S(.02,0.,abs(f.x))+S(.02,0.,abs(f.y))):vec3(0));}
vec3 rim(vec2 b,float x,float s){float a=atan(b.y,b.x);float n=fb(vec2(a*6.-T*.5,x*2.5));float w=pow(.5+.5*sin(a*2.-T*1.7+x*2.),10.);return vec3(.07,.05,.14)+vec3(.25,.12,.45)*n+vec3(1.,.6,.25)*w*1.2+vec3(.4,.8,1.)*pow(.5+.5*sin(a*3.+T*1.3),22.)+sky(b,5.);}
vec4 aura(vec2 b,float d){if(d>.95)return vec4(0);float a=atan(b.y,b.x),l=length(b);vec2 q=rt(l*.35-T*.25)*b;float f=pow(fb(q*1.3)*1.3,3.)*S(.95,0.,d);float z=fract(-T*.35-h1(vec2(floor(a*16.),1.))*7.);float st=S(.3,.0,abs(fract(a*16.)-.5))*S(.1,0.,abs(d-.9*(1.-z)))*step(.4,h1(vec2(floor(a*16.),2.)));vec3 c=mix(vec3(1.,.5,.2),vec3(.5,.3,1.),S(0.,.6,d));float g=.5*exp(-max(d,0.)*5.);return vec4(c*(f+g)+st,clamp(f*.6+g*.45+st,0.,1.));}`,
    `
#define GLOSS .0
#define ROUND .0
#define CR mix(vec3(.15,.3,.95),vec3(1.,.78,.35),B)
#define BACK mix(vec3(.95,.98,1.),vec3(.0),B)
vec3 dk(vec2 q,float r){vec2 s=rt(T*.9+1.3/(r+.2)+Z)*q;float f=fb(s*3.5+fb(s*7.)*.6);vec3 h=mix(vec3(1.,.3,.05),vec3(1.,.92,.7),S(1.05,.55,r));return h*pow(f*1.6,2.2);}
vec3 face(vec2 u,float r,float a){if(B<.5){vec2 q=rt(-T*.8-Z)*u;float f=fb(q*3.+fb(q*4.+T*.3));vec3 c=mix(vec3(.45,.65,1.),vec3(1.),S(.25,.7,f+.35*(1.-r)));float sw=atan(q.y,q.x)+4.*log(r+.25);c=mix(c,vec3(.16,.34,.95),.6*pow(.5+.5*sin(sw*2.),4.)*S(.1,.35,r));c=mix(c,vec3(.25,.4,1.),.55*S(.8,1.,r));float b=abs(dot(u,vec2(sin(T*1.6+Z),cos(T*1.6+Z))));return c+.3*S(.1,0.,b);}
 float h=.5;vec3 c=dk(u,r)*S(h-.02,h+.08,r)*1.15;c*=1.+.5*u.x/max(r,.1);c+=vec3(1.,.86,.6)*(S(.055,.0,abs(r-h-.03))*1.1);return c*S(1.1,.9,r);}
vec3 side(float a,float z){return mix(vec3(.45,.6,1.),vec3(.9,.35,.08)*(.5+.5*ns(vec2(a*6.-T*3.,z))),B);}
vec4 aura(vec2 p,float d,float a){vec4 g=vec4(0);if(B<.5){float w=T*1.6+Z;vec2 j=rt(w*.35)*p;float bm=S(.035+.05*abs(j.y),.0,abs(j.x))*S(.62,.3,abs(j.y))*step(0.,d);g=vec4(vec3(.6,.8,1.),.55)*bm*(.6+K*.5);if(d>0.){float q=.45*exp(-d*13.);g+=vec4(vec3(.5,.7,1.)*q,q*.35);}vec2 e=rt(.5+.2*sin(T+Z))*p;float ob=abs(length(e/vec2(.53,.15))-1.)*.15;float m=S(.016,.004,ob)*(e.y>0.?step(.02,d):1.)*(1.-K*step(d,0.));return ov(g,vec4(vec3(.4,.65,1.),1.)*m*.85);}
 if(d<0.)return g;float l=length(p);float f=S(.24,.0,d);vec3 c=dk(p/.385,l/.385)*f*.8;float q=.4*exp(-d*12.);g=vec4(c+vec3(1.,.45,.12)*q,clamp(f*.5*fb(rt(T)*p*9.)+q*.5,0.,1.));return g;}`,
    `
vec4 over(vec2 b,float t){vec2 p=b-P;float r=length(p),a=atan(p.y,p.x);if(X>1.5){float w=S(.0,.12,t)*S(1.,.5,t);float j=w*(.02/(abs(p.x)+.02))*(.7+.3*sin(p.y*9.-T*30.))*S(.55,.1,abs(p.x));float rg=S(.18,0.,abs(r-t*7.))*(1.-t);return vec4(vec3(.7,.85,1.)*(j+rg),clamp(j*.6+rg*.5,0.,1.));}
 float o1=S(0.,.14,t)*S(.66,.5,t);vec4 g=vec4(0);if(o1>0.){float R0=.72*o1;vec2 s=rt(T*2.+1.6/(r+.25)-t*8.)*p;float f=fb(s*3.+fb(s*6.));float dsk=S(R0*.8,R0*1.1,r)*S(R0*3.,R0*1.1,r);vec3 h=mix(vec3(1.,.3,.06),vec3(1.,.93,.75),S(R0*2.2,R0,r))*pow(f*1.7,2.2)*1.3;g=vec4(h*dsk,dsk*.85);g=ov(g,vec4(0,0,0,1)*S(R0,R0-.06,r)*.0);g+=vec4(vec3(1.,.85,.6)*S(.06,0.,abs(r-R0))*o1,0);g=ov(g,vec4(0,0,0,.92)*S(R0*.55*S(.2,.5,t)+.01,R0*.4*S(.2,.5,t),r));}
 float n=clamp((t-.56)/.44,0.,1.);if(n>0.){float w=n*6.5,k=(1.-n);float ry=S(.5,.9,ns(vec2(a*12.,2.)))*S(w,w*.3,r)*k;float q=S(.5,0.,abs(r-w))*k+S(.25,0.,abs(r-w*.55))*k;float c=S(1.7,.0,r)*pow(k,5.)*1.6;vec3 h=mix(vec3(1.,.55,.25),vec3(.6,.5,1.),S(.0,3.5,r));g=ov(g,vec4(h*(q*.8+ry*.55)+vec3(1.,.97,.9)*c,clamp(q*.5+ry*.35+c,0.,1.)));}return g;}`,
  ),

  G(
    'vivo',
    'Tabuleiro vivo',
    4,
    'O tabuleiro é um bicho: respira, tem dentes na moldura e tentáculos à volta. As peças são olhos que seguem a jogada e pestanejam.',
    'Abre-se uma boca na casa, come a peça e mastiga.',
    'O olho acorda, o bicho ruge e todos os olhos se arregalam.',
    {
      k: 'drop',
      n: 26,
      cols: ['#b84bd8', '#6ff0b0', '#ff7fb0'],
      die: 'sink',
      pre: 1.35,
      at: 0.42,
      dt: 0.4,
      dur: 1.9,
      shake: 1,
    },
    'vec3(.5,1.,.7)',
    'vec3(.3,.07,.2)',
    `
#define BEND 1
vec2 bend(vec2 b){return b+.035*vec2(sin(b.y*1.9+T*1.4),cos(b.x*1.7+T*1.2))+(X>1.5?E*.1*vec2(sin(b.y*6.+T*25.),cos(b.x*5.+T*22.)):vec2(0));}
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec3 w=vo(b*3.3,1.+.15*sin(T*1.3));float n=fb(b*2.5);vec3 c=k<.5?mix(vec3(.86,.62,.7),vec3(.96,.8,.8),n):mix(vec3(.38,.13,.38),vec3(.52,.2,.48),n);c*=.78+.3*S(.0,.35,w.y);
 float v1=abs(fb(b*1.15+3.)-.5),v2=abs(fb(b*2.1+8.)-.5);float pu=.5+.5*sin(T*2.6-length(b)*1.3);float ve=S(.03,.0,v1)+.5*S(.018,0.,v2);c=mix(c,k<.5?vec3(.68,.2,.42):vec3(.3,.95,.65)*(.35+.65*pu),ve*(k<.5?.5:.65));c+=.14*S(.5,.9,ns(b*3.+vec2(T*.2,0)))*S(.1,.3,w.y);vec2 s=abs(f);return c*(1.-.4*S(.43,.5,max(s.x,s.y)));}
vec3 rim(vec2 b,float x,float s){vec3 gum=mix(vec3(.6,.12,.28),vec3(.9,.38,.48),S(1.,.2,x)+.2*ns(b*6.));float n=3.,t=fract(s*n)-.5,i=floor(s*n);float h=(.8+.25*h1(vec2(i,sign(b.x+b.y))))*(.8+.14*sin(T*2.+i));float w=.42*(1.-pow(clamp((1.-x)/h,0.,1.),1.6));float m=S(.05,-.03,abs(t)-w)*S(1.,.9,x);vec3 to=mix(vec3(1.,.97,.86),vec3(.85,.68,.45),S(.45,1.,x)+.5*abs(t));return mix(gum,to,m);}
vec4 aura(vec2 b,float d){vec4 g=vec4(0);if(d>1.05)return g;for(int i=0;i<20;i++){float f=float(i),sd=floor(f/5.);vec2 q=sd<1.?b:sd<2.?vec2(b.y,-b.x):sd<3.?-b:vec2(-b.y,b.x);float x0=-3.5+1.75*mod(f,5.)+.3*sin(f*3.),y=q.y-4.25,H=.72+.16*sin(f*2.3)+.2*E;float v1=y/H;if(v1<-.1||v1>1.)continue;float v2=max(v1,0.);float cx=x0+v2*v2*.55*sin(T*1.5+f*1.9)+.1*v2*sin(v2*7.-T*3.+f);float w=.19*pow(1.-v2,.75)+.012;float e=(q.x-cx)/w;if(abs(e)>1.)continue;float z=sqrt(1.-e*e);vec3 c=mix(vec3(.2,.04,.24),vec3(.66,.24,.62),z)*(.6+.5*z);float su=length(vec2((e-.45)*w,(fract(y*7.)-.5)/7.))/(w*.42+.004);c=mix(c,vec3(.55,1.,.75),S(1.,.7,su));g=mix(g,vec4(c,1.),S(1.,.85,abs(e)));}return g;}`,
    `
#define GLOSS .0
#define ROUND .0
#define CR mix(vec3(.8,.3,.0),vec3(1.,.8,.25),B)
float bl(){float t=fract(T*.16+Z*.137);return S(.0,.025,t)*S(.075,.045,t);}
vec3 face(vec2 u,float r,float a){vec3 n=vec3(u,sqrt(max(0.,1.-r*r)));vec2 l=O*.34+.05*vec2(sin(T*1.3+Z*3.),cos(T*1.1+Z*5.));vec2 q=(u-l)/(.7+.3*n.z);float g=length(q),b=atan(q.y,q.x);
 vec3 sc=mix(vec3(.98,.96,.92),vec3(.13,.05,.12),B);float ve=S(.035,.0,abs(fb(vec2(a*2.5+Z,r*2.2))-.5))*S(.45,.95,r);sc=mix(sc,mix(vec3(.9,.25,.25),vec3(.9,.1,.35),B),ve*.75);float ir=.56;float f=.5+.5*sin(b*22.+fb(vec2(b*5.,g*6.))*6.);
 vec3 k=mix(mix(vec3(.15,.75,.65),vec3(1.,.8,.2),S(.5,.15,g)),mix(vec3(.7,.02,.05),vec3(1.,.55,.08),S(.52,.2,g)),B)*(.65+.5*f);vec3 c=mix(sc,k,S(ir,ir-.03,g));c=mix(c,vec3(.03,.0,.03),S(.06,.02,abs(g-ir+.01))*.8);float pw=.2+.05*sin(T*1.7+Z)+.14*E;float pu=B<.5?g-pw:abs(q.x)/(pw*.62)*.2+pow(abs(q.y)/.48,2.)*.2-.2;c=mix(c,vec3(.01,.0,.02),S(.02,-.01,pu));
 c*=.55+.55*max(0.,dot(n,normalize(vec3(-.4,.6,.7))));c+=.95*S(.15,.08,length(u-vec2(-.28,.36)))+.3*S(.09,.03,length(u-vec2(.25,-.3)));
 float lid=abs(u.y+.1*u.x*u.x)-(1.-bl())*1.02*sqrt(max(0.,1.-u.x*u.x))*(.86+.14*E);vec3 sk=mix(vec3(.9,.6,.7),vec3(.33,.1,.36),B)*(.8+.3*sin(u.y*14.));c=mix(c,sk,S(-.02,.02,lid));return mix(c,vec3(.12,.02,.1),.8*S(.05,0.,abs(lid)));}
vec3 side(float a,float z){return mix(vec3(.85,.5,.6),vec3(.28,.08,.3),B)*(.8+.3*ns(vec2(a*8.,z*3.)));}
vec4 aura(vec2 p,float d,float a){if(d<-.01||d>.16)return vec4(0);float n=16.,i=floor(a*n/6.2832),t=fract(a*n/6.2832)-.5+.12*sin(T*2.+i+Z)*d*6.;float h=.07+.05*h1(vec2(i,Z));float m=S(.03,-.03,abs(t)-.24*(1.-d/h))*step(d,h);vec3 c=mix(vec3(.75,.35,.5),vec3(.2,.05,.25),B);return vec4(c,1.)*m;}`,
    `
vec4 over(vec2 b,float t){vec2 p=b-P;float r=length(p),a=atan(p.y,p.x);if(X>1.5){float k=0.;for(int i=0;i<4;i++){float w=(t*1.5-float(i)*.13)*6.;k+=S(.14,0.,abs(r-w-.12*sin(a*9.+T*20.)))*step(0.,w)*(1.-t);}return vec4(vec3(.5,1.,.7)*k*.8,k*.45);}
 float op=S(0.,.16,t)*S(1.,.86,t);if(op<=0.)return vec4(0);float ch=t<.5?S(.4,.5,t):.86+.14*cos((t-.5)*55.);if(t<.4)ch=0.;float R0=1.12*op;vec2 q=p/R0;q.y*=1.08;float l=length(q);vec4 g=vec4(0);
 float lip=S(.05,-.02,l-1.13);vec3 lc=mix(vec3(.45,.07,.25),vec3(.95,.35,.5),S(1.13,.98,l))*(.85+.25*sin(a*18.));g=vec4(lc,1.)*lip;vec3 th=mix(vec3(.05,.0,.04),vec3(.45,.05,.16),S(.2,1.,l))*(.8+.25*sin(l*22.-T*9.));float mo=S(.02,-.02,l-.95);float se=S(.42,.3,t);g=ov(g*(1.-mo*se*.0),vec4(th,1.)*mo*(t<.42?S(.0,.25,l)*.85+.15*S(.1,.3,t):1.));
 if(t<.42)g*=mix(1.,S(.34,.5,length(p)),step(length(p),.5));
 for(int s=0;s<2;s++){float sg=s==0?1.:-1.;float e=sqrt(max(0.,1.-q.x*q.x))*.97;float jaw=mix(e,.0,ch);float n=6.;float tx=fract(q.x*n*.5+(s==0?0.:.5))-.5,ln=.34*(1.-.45*abs(q.x));float y=q.y*sg;float tip=jaw-ln*(1.-2.*abs(tx))*mix(1.,.7,ch);float sk=step(y,e)*S(-.02,.02,y-jaw);vec3 gu=mix(vec3(.75,.2,.38),vec3(.5,.1,.3),S(jaw,e,y));g=ov(g,vec4(gu,1.)*sk*step(l,.97));float tt=S(-.015,.015,y-tip)*step(y,jaw+.02)*step(l,.97);g=ov(g,vec4(mix(vec3(1.,.97,.86),vec3(.85,.7,.5),S(tip,jaw,y)),1.)*tt);}
 return g*S(1.,.93,t);}`,
  ),

  G(
    'espelho',
    'Dimensão espelho',
    4,
    'Cada casa escura é uma janela para um caleidoscópio sem fim. As peças são cristais que rodam em 3D dentro de vidro.',
    'A peça multiplica-se em reflexos e parte-se, e as casas viram-se todas em onda.',
    'O tabuleiro inteiro dobra-se como um leque de espelhos.',
    {
      k: 'shard',
      n: 40,
      cols: ['#ffd6f5', '#bdf6ff', '#fff3b0', '#cabdff'],
      pre: 1.0,
      at: 0.25,
      dt: 0.4,
      dur: 1.9,
      shake: 1,
    },
    'vec3(1.,.9,1.)',
    'vec3(1.,.95,1.)',
    `
vec3 tun(vec2 q){float r=length(q)+1e-3,a=atan(q.y,q.x),z=.5/r+T*.45,f=abs(mod((a+.3*sin(z))*8./6.2832,1.)-.5)*2.;vec2 s=vec2(f*1.5,z*1.8);float v=0.;for(int i=0;i<4;i++){s=abs(fract(s*.5)*2.-1.)*1.35-.25;s=rt(.6+.2*sin(T*.3))*s;v+=exp(-6.*abs(s.x*s.y));}return pal(z*.16+a*.318+f*.2+v*.12)*(.1+.3*v)*S(0.,.35,r);}
vec3 sq(vec2 b,vec2 i,vec2 f,float k){float fl=1.;if(E>0.){float d=length(i-3.5-P),w=clamp((1.-E)*2.6-d*.17,0.,1.);fl=cos(w*PI*(X>1.5?4.:2.));}vec2 q=vec2(f.x/max(abs(fl),.04),f.y*(1.+.25*(1.-abs(fl))*f.x));if(max(abs(q.x),abs(q.y))>.5)return pal(b.x*.1+T*.3)*.12;
 vec3 c;if(k>.5){vec2 m=b/4.;float n=6.,a=atan(m.y,m.x)+T*.05;a=abs(mod(a,6.2832/n)-PI/n);m=length(m)*vec2(cos(a),sin(a));c=tun(m*1.1+f*.25)*.8+vec3(.03,.02,.07);}else{float t=b.x*.09+b.y*.07+T*.05+.12*fb(b*1.2);c=mix(vec3(.93,.93,.98),pal(t),.24)*(.9+.1*S(-.5,.5,f.y-f.x));c+=.22*S(.12,0.,abs(f.x+f.y-mod(T*.8+h1(i)*7.,7.)+3.5));}
 vec2 s=abs(q);float e=.5-max(s.x,s.y);return c+(k>.5?.5:.15)*S(.035,.0,e)*pal(T*.2+i.x*.1+i.y*.13);}
vec3 rim(vec2 b,float x,float s){float f=s*2.-T*.4,i=floor(f);float u=fract(f)-.5;float d=abs(u)*1.4+abs(x-.5);vec3 c=pal(i*.17+T*.1+u*.3)*(.5+.6*S(.7,.1,d));return mix(vec3(.1,.07,.18),c,S(.72,.66,d))+.6*S(.04,0.,abs(d-.68));}
vec4 aura(vec2 b,float d){vec4 g=vec4(0);if(d>1.)return g;float a=atan(b.y,b.x),n=26.,f=(a/6.2832+T*.015)*n,i=floor(f),h=h1(vec2(i,5.));vec2 q=vec2((fract(f)-.5)*1.15,d-.45-.25*(h-.5)-.1*sin(T*1.4+h*20.));q=rt(T*(.5+h)+h*9.)*q;float s=abs(q.x)*1.7+abs(q.y)-.19-.1*h;vec3 c=pal(h+T*.1+q.y*2.)*(q.x>0.?1.:.6)+.12;float gl=.4*exp(-max(d,0.)*4.);g=vec4(pal(a*.16+T*.1)*gl,gl*.35);return ov(g,vec4(c,1.)*S(.02,-.01,s));}`,
    `
#define GLOSS .5
#define CR mix(vec3(.9,.45,.05),vec3(1.,.85,.4),B)
mat3 rot(vec3 a){vec3 c=cos(a),s=sin(a);return mat3(c.y*c.z,c.y*s.z,-s.y,s.x*s.y*c.z-c.x*s.z,s.x*s.y*s.z+c.x*c.z,s.x*c.y,c.x*s.y*c.z+s.x*s.z,c.x*s.y*s.z-s.x*c.z,c.x*c.y);}
float te(vec3 p){return (max(abs(p.x+p.y)-p.z,abs(p.x-p.y)+p.z)-.52)*.577;}
float mp(vec3 p){return min(te(p),te(-p));}
vec3 face(vec2 u,float r,float a){vec3 bg=mix(mix(vec3(1.,.98,.93),vec3(.95,.86,.7),S(.2,1.,r)),mix(vec3(.09,.05,.16),vec3(.03,.01,.07),r),B);float n=6.,k=abs(mod(a+T*.2+Z,6.2832/n)-PI/n);vec2 m=r*vec2(cos(k),sin(k));bg+=mix(-.07,.16,B)*S(.03,.0,abs(fract(m.x*3.+m.y*2.-T*.25)-.5)*.3)*mix(vec3(.3,.6,.9),pal(r+T*.2),B);
 vec3 c=bg;if(K<.5){mat3 M=rot(vec3(T*.7+Z,T*.9+Z*2.,T*.4));vec3 ro=vec3(u*1.05,1.6),rd=vec3(0,0,-1);float t=0.;bool h=false;for(int i=0;i<22;i++){float d=mp(M*(ro+rd*t));if(d<.006){h=true;break;}t+=d;if(t>3.)break;}
  if(h){vec3 p=M*(ro+rd*t);vec2 e=vec2(.01,0);vec3 g=normalize(vec3(mp(p+e.xyy)-mp(p-e.xyy),mp(p+e.yxy)-mp(p-e.yxy),mp(p+e.yyx)-mp(p-e.yyx)))*M;float df=.5+.5*dot(g,normalize(vec3(-.4,.7,.6)));vec3 ir=pal(dot(g,vec3(.4,.3,.2))+T*.08+Z*.1);c=mix(mix(vec3(.8,.45,.08),vec3(1.,.93,.6),df)+.12*(ir-.5),ir*(.35+.85*df)+.06,B);c+=.6*pow(max(0.,dot(reflect(rd,g),normalize(vec3(-.4,.7,.6)))),16.);}else c*=1.-.25*S(.75,.3,length(u-vec2(.06,-.08)));}
 return mix(c,mix(vec3(1.,.8,.4),pal(a*.16-T*.3),B),S(.05,.03,abs(r-.91)));}
vec3 side(float a,float z){return mix(vec3(.95,.82,.55),pal(a*.3+T*.2)*.45,B);}
vec4 aura(vec2 p,float d,float a){vec4 g=vec4(0);if(d<-.02)return g;for(int i=0;i<6;i++){float f=float(i),b=f*1.0472+T*.8*(B<.5?1.:-1.)+Z;vec2 q=p-vec2(cos(b),sin(b))*(.5+.03*sin(T*3.+f));q=rt(b*2.)*q;float s=abs(q.x)*1.8+abs(q.y)-.055;vec3 c=mix(vec3(1.,.85,.5),pal(f*.17+T*.15),B)*(q.x>0.?1.:.6);g=ov(g,vec4(c,1.)*S(.012,-.006,s));}return g;}`,
    `
vec4 over(vec2 b,float t){vec2 p=b-P;float r=length(p),a=atan(p.y,p.x);vec4 g=vec4(0);if(X>1.5){float n=10.,k=abs(mod(a+t*2.,6.2832/n)-PI/n);float w=S(.05,0.,abs(k-PI/n*.5)*r*.5)*S(t*9.,t*9.-2.5,r)*(1.-t)*S(.5,1.,r);vec3 c=pal(r*.12-T*.4);return vec4(c*w*.8,w*.55);}
 float k=S(0.,.12,t)*S(1.,.7,t);for(int i=0;i<12;i++){float f=float(i),h=h1(vec2(f,3.)),b2=f*.5236+t*3.;float R1=S(.08,.45,t)*(1.1+.8*h)*mix(1.,.0,S(.72,.98,t));vec2 q=p-vec2(cos(b2),sin(b2))*R1;q=rt(-b2+t*9.*(h-.5))*q;float s=max(abs(q.x)*1.5+abs(q.y)*.8,-q.y*1.2)-.24*(1.-.4*t);vec3 c=pal(f*.083+q.y*1.5+T*.2);c=c*(q.x>0.?.95:.6)+.15+.35*S(.03,0.,abs(s+.025));g=ov(g,vec4(c,1.)*S(.015,-.01,s)*k*.95);}
 float w=S(.12,0.,abs(r-t*7.))*(1.-t);return ov(g,vec4(pal(r*.15)*w*.7,w*.4));}`,
  ),
];

// metade de cada cor: roda quando as escuras estão em baixo, para cada um ficar na sua cor
DAMAS.find((s) => s.id === 'fogogelo').turn = true;

// o aspeto de sempre do jogo, para quem nao tem skin equipada
export const ORIGEM = G(
  'origem',
  'De origem',
  0,
  'O tabuleiro de madeira de sempre.',
  'A peça desfaz-se em pó.',
  '',
  { k: 'dust', n: 14, cols: ['#d8b375', '#8a5230'] },
  'vec3(1.,.8,.36)',
  'vec3(.85,.62,.25)',
  `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){float g=(f.x-f.y)*.5+.5;vec3 c=k<.5?mix(vec3(.925,.816,.604),vec3(.847,.702,.459),g):mix(vec3(.427,.231,.122),vec3(.325,.165,.078),g);return c*(.96+.08*ns(vec2(b.x*3.,b.y*40.)));}
vec3 rim(vec2 b,float x,float s){return mix(vec3(.42,.23,.115),vec3(.56,.32,.17),.5+.1*b.y)*(.9+.2*ns(vec2(s*3.,x*16.)));}`,
  `
vec3 side(float a,float z){return mix(vec3(.66,.55,.35),vec3(.1,.05,.04),B);}
vec3 face(vec2 u,float r,float a){vec3 c=mix(vec3(.957,.902,.776),vec3(.173,.102,.086),B),i=mix(vec3(.827,.729,.522),vec3(.357,.227,.188),B);return mix(c,i,max(S(.9,.94,r),S(.05,.02,abs(r-.72))));}`,
);
