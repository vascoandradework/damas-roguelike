// Os 15 conjuntos do xadrez. A forma das peças vem de formas.js; aqui está o material, o tabuleiro e os efeitos.
import { BOARD, CHESS, OVER } from './lib.js';
const G = (id, name, rank, about, cap, win, form, fx, acc, edge, board, piece, over) => {
  const d = `#define ACC ${acc}\n#define EDGE ${edge}\n`,
    big = ['dragao', 'tita', 'morto'].includes(form),
    scl = big ? 1.17 : 1.06;
  return {
    id,
    kind: 'xadrez',
    game: 'xadrez',
    name,
    rank,
    about,
    cap,
    win,
    form,
    scl,
    fx,
    board: BOARD(d + board),
    piece: CHESS(d + LIT + piece, scl.toFixed(2)),
    over: over && OVER(d + over),
  };
};
const LIT = `
vec3 lit(vec3 c,vec3 n,float g,float w){return c*(.4+.72*max(0.,dot(n,LD)))+g*pow(max(0.,dot(reflect(-LD,n),vec3(0,0,1))),w);}
`;

export const XADREZ = [
  // ---------------- comuns
  G(
    'marfim',
    'Marfim e ébano',
    1,
    'Peças torneadas de marfim e de ébano com frisos dourados, num tabuleiro de couro verde.',
    'A peça desfaz-se em serradura.',
    '',
    'torno',
    { k: 'dust', n: 14, cols: ['#f7ecd2', '#c9a46a', '#3a2a22'] },
    'vec3(1.,.9,.6)',
    'vec3(.85,.67,.32)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec3 c=k<.5?vec3(.92,.89,.78):vec3(.34,.52,.38);c*=.9+.16*fb(b*14.);vec2 s=abs(f);return mix(c,k<.5?vec3(.7,.62,.42):vec3(.72,.66,.4),.5*S(.012,.004,abs(max(s.x,s.y)-.44)));}
vec3 rim(vec2 b,float x,float s){return mix(vec3(.24,.12,.07),vec3(.42,.23,.13),fb(vec2(s*.8,x*9.)));}`,
    `
vec4 mat(vec2 p,vec3 n,float d,float h,float ln,float ac){vec3 c=mix(vec3(.97,.91,.77)*(.92+.12*fb(p*vec2(5.,22.)+Z)),vec3(.17,.12,.11)*(.7+.8*fb(p*vec2(6.,30.)+Z)),B);c=mix(c,mix(vec3(.62,.42,.2),vec3(.95,.72,.32),B),max(ln*.9,ac));return vec4(lit(c,n,.5,18.),1.);}`,
  ),

  G(
    'vidro',
    'Vidro',
    1,
    'Vidro fosco branco contra vidro fumado, num tabuleiro espelhado.',
    'O vidro parte-se em estilhaços.',
    '',
    'moderno',
    { k: 'shard', n: 20, cols: ['#ffffff', '#bfe6f2', '#56707e'] },
    'vec3(.8,1.,1.)',
    'vec3(.9,.96,1.)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec3 c=k<.5?vec3(.83,.9,.93):vec3(.36,.48,.56);c+=.09*sin((b.x+b.y)*1.1+1.)+.05*sin((b.x-b.y*.4)*3.);vec2 s=abs(f);c+=.14*S(.47,.5,max(s.x,s.y));return c+.22*S(.5,0.,abs(b.x+b.y*.5-mod(T*1.3,24.)+12.));}
vec3 rim(vec2 b,float x,float s){return vec3(.5,.58,.64)+.25*pow(abs(sin(s*.7+x*2.)),6.);}`,
    `
#define OUTL mix(vec3(.2,.36,.46),vec3(.8,.93,1.),B)
vec4 mat(vec2 p,vec3 n,float d,float h,float ln,float ac){float fr=pow(1.-n.z,1.5);vec3 a=mix(vec3(.9,.97,1.),vec3(.1,.15,.21),B),e=mix(vec3(.45,.7,.82),vec3(.5,.68,.8),B);vec3 c=mix(a,e,clamp(fr*1.3,0.,1.));c+=.22*S(.0,.5,dot(n.xy,vec2(.5,-.6)))*mix(vec3(.3,.1,0.),vec3(.35,.6,.8),B);c=mix(c,e,ln*.7+ac*.6);
 c+=1.1*pow(max(0.,dot(reflect(-LD,n),vec3(0,0,1))),40.);return vec4(c,mix(.93,.95,B));}`,
  ),

  G(
    'origami',
    'Origami',
    1,
    'Tudo em papel dobrado, com vincos a sério. Papel branco contra papel azul-escuro.',
    'O papel rasga-se em confetes.',
    '',
    'dobra',
    { k: 'conf', n: 20, cols: ['#ffffff', '#2d3c74', '#ef6a4c', '#e8dfc8'], hop: 1 },
    'vec3(1.,.9,.8)',
    'vec3(.93,.42,.3)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){float p=.95+.07*fb(b*30.);vec3 c;if(k<.5){c=vec3(.97,.95,.9);vec2 g=abs(fract(b*6.)-.5);c=mix(c,vec3(.6,.78,.88),.45*S(.46,.49,max(g.x,g.y)));}else{c=vec3(.84,.62,.42);c*=1.-.1*step(0.,f.x+f.y);}return c*p;}
vec3 rim(vec2 b,float x,float s){float t=abs(fract(s*1.+.5*x)-.5);return mix(vec3(.9,.4,.28),vec3(.98,.55,.4),step(.25,t));}`,
    `
#define OUTL mix(vec3(.38,.36,.42),vec3(.72,.78,.95),B)
vec4 mat(vec2 p,vec3 n,float d,float h,float ln,float ac){vec2 g=p*7.5;g.x+=g.y*.5;vec2 i=floor(g),f=fract(g);float u=step(1.,f.x+f.y);vec2 q=i+mix(vec2(.33),vec2(.67),u);q.x-=q.y*.5;q/=7.5;vec3 m=normalize(mix(nrm(q),n,.25)+.22*vec3(h2(i+u*7.+K*3.)-.5,0.));
 float l=max(0.,dot(m,LD));vec3 c=mix(mix(vec3(.66,.68,.78),vec3(1.,1.,.98),S(.25,.85,l)),mix(vec3(.06,.08,.2),vec3(.3,.4,.72),S(.2,.95,l)),B);c*=.96+.07*ns(p*160.);c=mix(c,mix(vec3(.5,.52,.62),vec3(.55,.66,.95),B),ln*.55);return vec4(mix(c,vec3(.93,.4,.28),ac),1.);}`,
  ),

  G(
    'giz',
    'Quadro de giz',
    1,
    'Desenhado a giz no quadro da escola, com o traço sempre a tremer um bocadinho.',
    'Passa o apagador e fica só pó.',
    '',
    'torno',
    { k: 'dust', n: 26, cols: ['#ffffff', '#cfe6dc', '#ffd59a'] },
    'vec3(1.)',
    'vec3(.85,.9,.86)',
    `
float ck(vec2 p){return S(.3,.75,ns(p*46.)*.65+ns(p*17.)*.5);}
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec3 c=vec3(.13,.24,.2)*(.85+.4*fb(b*1.2+3.));vec2 s=abs(f);if(k<.5){float h=S(.34,.12,abs(fract((b.x+b.y)*6.5+.15*ns(b*6.))-.5));c=mix(c,vec3(.72,.8,.75),(.4+.3*h)*mix(.72,1.,ck(b)));}return mix(c,vec3(.9,.95,.9),.55*S(.03,.008,abs(.5-max(s.x,s.y)))*ck(b+3.));}
vec3 rim(vec2 b,float x,float s){return mix(vec3(.6,.4,.22),vec3(.78,.56,.33),fb(vec2(s*1.,x*8.)));}`,
    `
#define OW .0
#define OUTL mix(vec3(.1,.18,.15),vec3(.05,.1,.09),B)
vec2 warp(vec2 p){float s=floor(T*3.5+Z);return p+.011*(vec2(ns(p*9.+s*7.),ns(p*9.+s*3.+40.))-.5);}
vec4 mat(vec2 p,vec3 n,float d,float h,float ln,float ac){float g=S(.22,.72,ns(p*52.+Z)*.65+ns(p*19.)*.5),ha=S(.4,.1,abs(fract((p.x*.8+p.y)*11.+.3*ns(p*8.+floor(T*3.5)))-.5));vec3 k=mix(vec3(.98,1.,.97),vec3(1.,.68,.36),B);vec3 c=mix(mix(vec3(.55,.64,.6),vec3(.97,1.,.97),ha)*mix(.8,1.,g),vec3(.06,.12,.1)+.07*ha*g,B);
 float e=S(.02,.008,abs(d+.02));c=mix(c,k*mix(.8,1.,g),e);c=mix(c,mix(vec3(.12,.24,.2),k,B),max(ln,ac)*.95);return vec4(c,1.);}`,
  ),

  // ---------------- raras
  G(
    'gomas',
    'Gomas',
    2,
    'Gomas de limão contra gomas de uva. Abanam como gelatina e esticam quando saltam.',
    'Plof! Rebenta em gotas pegajosas.',
    'O tabuleiro todo abana.',
    'moderno',
    { k: 'drop', n: 26, cols: ['#ffe45c', '#8b3fd1', '#ffffff', '#ff8fb8'], hop: 1 },
    'vec3(1.,.8,.9)',
    'vec3(1.,.95,.97)',
    `
#define BEND 1
vec2 bend(vec2 b){return b+(X>1.5?E*.14*sin(b.yx*3.+T*16.):vec2(0));}
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec3 c=k<.5?vec3(1.,.93,.94):vec3(.95,.62,.73);vec2 g=b*11.;float s=h1(floor(g));c+=.13*S(.3,.1,length(fract(g)-.5-.4*(h2(floor(g))-.5)))*step(.6,s)*(.6+.4*sin(T*2.+s*50.));vec2 q=abs(f);return c*(1.-.12*S(.42,.5,max(q.x,q.y)));}
vec3 rim(vec2 b,float x,float s){float t=step(.5,fract(s*1.2+x*.6));return mix(vec3(1.,.97,.97),vec3(.93,.25,.38),t);}`,
    `
#define OUTL mix(vec3(.66,.36,.02),vec3(.95,.78,1.),B)
vec2 warp(vec2 p){float y=p.y+.42;p.x+=.045*sin(T*3.2+Z*1.7-y*3.)*y+L*.0;p.x*=1.+.22*E*sin(E*18.)+.25*L;p.y=(p.y+.42)*(1.-.22*E*sin(E*18.)-.2*L)-.42;return p;}
vec4 mat(vec2 p,vec3 n,float d,float h,float ln,float ac){vec3 a=mix(vec3(1.,.84,.16),vec3(.4,.1,.62),B),b=mix(vec3(1.,.97,.6),vec3(.78,.42,.98),B);float th=S(.0,.8,h);vec3 c=mix(b,a,th);c+=mix(vec3(.3,.25,.1),vec3(.35,.12,.4),B)*S(.1,.7,dot(n.xy,vec2(.45,-.65)));c*=1.-.28*ln;c=mix(c,b,ac*.6);vec2 g=p*13.+Z*3.;float bu=S(.16,.08,length(fract(g)-.5-.5*(h2(floor(g))-.5)))*step(.8,h1(floor(g)+2.));c+=.22*bu;return vec4(c+.95*pow(max(0.,dot(reflect(-LD,n),vec3(0,0,1))),28.),.95);}`,
  ),

  G(
    'neon',
    'Néon',
    2,
    'Tubos de néon azuis contra cor-de-rosa. Zumbem, e de vez em quando um falha.',
    'O tubo estoira em faíscas.',
    'Curto-circuito: as luzes correm pelo tabuleiro todo.',
    'moderno',
    { k: 0, n: 26, cols: ['#5ff2ff', '#ff4fa8', '#ffffff'], ring: '#9ff6ff' },
    'vec3(.4,.95,1.)',
    'vec3(.5,.35,1.)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec3 c=k<.5?vec3(.27,.25,.4):vec3(.07,.06,.13);c*=.85+.3*fb(b*7.);vec2 s=abs(f);float e=.5-max(s.x,s.y);vec3 n=mix(vec3(.2,.5,1.),vec3(.8,.2,.9),.5+.5*sin(b.x*.5+b.y*.4+T*.5));c+=n*(S(.02,0.,e)*.8+.008/(e+.02));float r=length(b-vec2(3.*sin(T*.3),3.*cos(T*.23)));return c+n*.12*exp(-r*r*.3);}
vec3 rim(vec2 b,float x,float s){float l=min(abs(x-.32),abs(x-.68));vec3 n=x<.5?vec3(.2,.9,1.):vec3(1.,.25,.65);return vec3(.05,.04,.1)+n*(S(.07,.03,l)+.03/(l+.06))*(.75+.25*sin(s*3.-T*4.*(x<.5?1.:-1.)));}
vec4 aura(vec2 b,float d){float g=.4*exp(-max(d,0.)*5.);return vec4(mix(vec3(.2,.6,1.),vec3(1.,.2,.7),.5+.5*sin(atan(b.y,b.x)*2.+T))*g,g*.25);}`,
    `
#define OW .0
float fl(){float s=h1(vec2(floor(T*13.),Z));return 1.-.65*step(.97,h1(vec2(floor(T*.7),Z+2.)))*step(.45,s);}
vec4 mat(vec2 p,vec3 n,float d,float h,float ln,float ac){vec3 k=mix(vec3(.3,.93,1.),vec3(1.,.2,.58),B);vec3 c=mix(vec3(.1,.34,.42),vec3(.13,.02,.09),B);float e=abs(d+.032),t=S(.026,.013,e);vec3 w=mix(k,vec3(1.),.75*S(.014,.002,e));c+=k*.012/(e+.022);c=mix(c,w,t);float a=max(S(.35,.75,ln),ac);c=mix(c,mix(k,vec3(1.),.45),a);return vec4(c*mix(.55,1.,fl()),1.);}
vec4 aura(vec2 p,float d){if(d<0.)return vec4(0);vec3 k=mix(vec3(.25,.85,1.),vec3(1.,.15,.5),B);float g=.34*exp(-d*19.)*fl();return vec4(k*g,g*.5);}`,
  ),

  G(
    'pixel',
    '8 bits',
    2,
    'Peças em píxeis que saltitam no lugar, como num jogo de consola antigo.',
    'A peça pisca e rebenta em quadradinhos.',
    'Passa um clarão de nível completo.',
    'pixel',
    { k: 'px', n: 24, cols: ['#ffffff', '#7fd3ff', '#e0433a', '#ffd23f'], hop: 1, pts: 1 },
    'vec3(1.,1.,.6)',
    'vec3(.16,.12,.1)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec2 g=floor((f+.5)*12.);float h=h1(g+i*17.);vec3 c=k<.5?mix(vec3(.9,.8,.55),vec3(.83,.71,.45),step(.75,h)):mix(vec3(.4,.62,.33),vec3(.32,.53,.28),step(.7,h));if(k>.5&&h>.95)c=vec3(.6,.8,.4);if(k>.5&&h1(i+3.)>.8){vec2 q=abs(g-vec2(9.,2.));if(q.x+q.y<1.5)c=q.x+q.y<.5?vec3(1.,.9,.3):vec3(1.,.55,.6);}return c*(g.y<.5?.86:1.);}
vec3 rim(vec2 b,float x,float s){vec2 g=floor(vec2(s*12.,x*5.));float r=mod(floor(g.y/2.5),2.);vec2 q=vec2(mod(g.x+r*3.,6.),mod(g.y,2.5));vec3 c=mix(vec3(.5,.42,.42),vec3(.62,.54,.52),h1(floor(g/vec2(6.,2.5))));return q.x<.5||q.y<.5?vec3(.26,.2,.22):c;}`,
    `
#define OW .0
vec2 warp(vec2 p){float q=SCL/24.;p.y-=q*step(.5,fract(T*1.1+Z*.37))*step(-.3,p.y);return p;}
vec4 mat(vec2 p,vec3 n,float d,float h,float ln,float ac){float q=SCL/24.;vec2 g=(floor(p/q)+.5)*q;vec4 t=tx(g);vec3 m=nrm(g);float l=dot(m,LD);vec3 c=mix(l>.72?vec3(1.):l>.45?vec3(.8,.87,.97):vec3(.55,.64,.85),l>.8?vec3(.85,.3,.3):l>.45?vec3(.5,.11,.18):vec3(.28,.06,.15),B);if(t.z>.5)c=mix(vec3(.38,.46,.72),vec3(.9,.55,.2),B);if(t.w>.5)c=mix(vec3(.2,.5,.95),vec3(1.,.82,.25),B);if(t.x>-q*.95)c=mix(vec3(.13,.15,.3),vec3(.08,.01,.05),B);return vec4(c,1.);}
vec4 aura(vec2 p,float d){if(B<.5)return vec4(0);float q=SCL/24.;vec2 g=(floor(p/q)+.5)*q;float e=tx(g).x;return e>0.&&e<q*.9&&d>.0?vec4(.98,.78,.5,1.)*.85:vec4(0);}`,
  ),

  G(
    'vitral',
    'Vitral',
    2,
    'Vidros de igreja com chumbo à volta. A luz atravessa-os e pinta o chão de cores.',
    'O vitral cai aos bocados, cada um da sua cor.',
    'O sol entra e acende os vidros todos.',
    'torno',
    { k: 'shard', n: 24, cols: ['#ffd95a', '#ff8a5c', '#3f6ff0', '#a23fe0', '#4fe0a0'] },
    'vec3(1.,.9,.6)',
    'vec3(.2,.18,.2)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec3 c=(k<.5?vec3(.82,.77,.69):vec3(.42,.39,.4))*(.8+.35*fb(b*4.+i*2.));vec2 q=rt(.5)*b+vec2(T*.12,0.);vec3 w=vo(q*.9,1.);float be=S(.25,.75,ns(vec2(q.x*.6,T*.1)));c*=mix(vec3(1.),.55+.95*pal(w.z*1.3+.05),.55*be*S(.02,.1,w.y));vec2 s=abs(f);return c*(1.-.45*S(.465,.5,max(s.x,s.y)));}
vec3 rim(vec2 b,float x,float s){float u=fract(s*1.)-.5;float r=length(vec2(u,(x-.5)*.5));vec3 c=pal(floor(s)*.19+(r<.17?.4:0.))*(.5+.3*sin(T+s))+.1;float l=min(abs(r-.17),min(.5-abs(u),min(x,1.-x)*.42));return mix(c,vec3(.1,.09,.11),S(.04,.02,l));}`,
    `
#define OUTL mix(vec3(.12,.1,.12),vec3(.03,.02,.05),B)
#define OW .022
vec4 mat(vec2 p,vec3 n,float d,float h,float ln,float ac){vec3 w=vo(p*6.2+K*4.+B*9.,1.);float q=w.z;vec3 a=q<.3?vec3(1.,.97,.86):q<.55?vec3(1.,.82,.3):q<.75?vec3(1.,.68,.5):q<.9?vec3(.75,.93,.9):vec3(1.,.9,.6);vec3 e=q<.3?vec3(.1,.16,.62):q<.55?vec3(.36,.07,.55):q<.75?vec3(.62,.05,.2):q<.9?vec3(.03,.34,.42):vec3(.2,.1,.5);vec3 c=mix(a,e,B);
 float li=.72+.35*S(.5,.0,abs(p.x+p.y*.6-mod(T*.35+Z*.1,2.4)+1.2))+.16*ns(p*26.);c*=li;c+=.3*pow(max(0.,dot(reflect(-LD,n),vec3(0,0,1))),20.);float le=max(S(.075,.035,w.y),max(S(.35,.7,ln),S(.035,.025,-d)));c=mix(c,mix(vec3(.2,.17,.18),vec3(.55,.52,.6),B)*(.6+.8*max(0.,dot(n,LD))),le*(1.-ac));return vec4(c,1.);}`,
  ),

  // ---------------- lendárias
  G(
    'relojoeiro',
    'Relojoeiro',
    3,
    'Latão contra aço negro, com as engrenagens a rodar dentro de cada peça e debaixo do tabuleiro.',
    'As molas saltam e as rodas dentadas espalham-se pela mesa.',
    'Tocam as doze: o mecanismo dispara.',
    'torno',
    {
      k: 'gear',
      n: 20,
      cols: ['#ffd27a', '#c98a35', '#e8eef5', '#7c5a34'],
      ring: '#ffe2a0',
      shake: 1,
    },
    'vec3(1.,.85,.5)',
    'vec3(.95,.74,.36)',
    `
float gs(vec2 b,float t,out float w){float d=9.;w=0.;for(int i=0;i<7;i++){float f=float(i);vec2 c=vec2(-3.1+1.05*f+.3*sin(f*3.),2.2*sin(f*2.1));float r=1.05+.35*sin(f*5.),s=mod(f,2.)*2.-1.;vec2 q=rt(s*t/r+f)*(b-c);float g=gear(q,floor(r*11.),r);float l=length(q);g=max(g,-max(max(l-r*.74,.26*r-l),.07-abs(abs(q.x)-0.)*step(abs(q.y),9.)*min(1.,abs(q.y)*99.)));g=max(g,-(l-.09));if(g<d){d=g;w=f;}}return d;}
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec2 s=abs(f);float m=max(s.x,s.y);if(k<.5){float br=.5+.5*ns(vec2(b.x*3.,b.y*90.));vec3 c=mix(vec3(.82,.68,.43),vec3(.95,.84,.6),br);vec2 q=s-.4;float l=length(q);c=mix(c,vec3(.5,.34,.15),S(.05,.035,l));c=mix(c,vec3(1.,.93,.7),S(.03,.015,length(q+vec2(.01,-.01)*sign(f))));return c*(1.-.35*S(.47,.5,m));}
 float w;float t=T*.8+(X>1.5?E*E*14.:0.);float g=gs(b,t,w);vec3 c=vec3(.21,.16,.14)+.05*fb(b*6.);float g2=gs(b+vec2(.07,-.09),t,w);c*=1.-.4*S(.06,-.03,g2);g=gs(b,t,w);vec3 me=mod(w,2.)<.5?vec3(.5,.36,.2):vec3(.36,.35,.37);c=mix(c,me*(.8+.3*ns(b*30.)),S(.012,-.012,g));c+=.16*S(.03,0.,abs(g+.02));return c*(1.-.45*S(.45,.5,m));}
vec3 rim(vec2 b,float x,float s){float t=T*.5+(X>1.5?E*E*9.:0.);float te=S(-.3,.3,sin((s-t)*12.));float h=.35+.22*te;vec3 c=x<h?mix(vec3(.55,.36,.14),vec3(1.,.82,.45),x/h):vec3(.2,.13,.1);float u=abs(fract((s+t)*2.)-.5);return mix(c,vec3(.9,.93,1.)*.75,S(.13,.1,length(vec2(u,(x-.78)*.7))));}`,
    `
#define OUTL mix(vec3(.26,.13,.03),vec3(1.,.72,.42),B)
vec4 mat(vec2 p,vec3 n,float d,float h,float ln,float ac){vec3 a=mix(vec3(1.,.84,.47),vec3(.2,.23,.29),B),hi=mix(vec3(1.,.97,.8),vec3(.62,.72,.85),B);float br=.9+.16*ns(vec2(p.x*9.,p.y*110.));float ev=S(-.2,1.,n.y+.5*sin(n.x*3.));vec3 c=mix(a*.5,a*br,ev);c+=hi*.55*pow(max(0.,dot(reflect(-LD,n),vec3(0,0,1))),12.)+hi*.22*S(.12,0.,abs(n.y+.35));
 c=mix(c,a*.25,ln*.85);float yc=K<1.5?-.0:-.06;vec2 q=p-vec2(K>1.5&&K<2.5?.07:0.,yc-.03);float R1=K<1.5?.075:.105,l=length(q);if(K<1.5)q.y-=.15,l=length(q);
 if(d<-.02){float wi=S(.012,-.004,l-R1);vec3 in1=vec3(.07,.04,.04);float t=T*1.1+Z;float g1=gear(rt(t)*q,8.,R1*.72),g2=9.;g1=max(g1,-max(abs(l-R1*.43)-R1*.13,.012-min(abs((rt(t)*q).x),abs((rt(t)*q).y))));vec3 gm=mix(vec3(.93,.6,.3),vec3(1.,.62,.28),B)*(.8+2.5*q.y);in1=mix(in1,gm*.6,S(.008,-.004,g2));in1=mix(in1,gm,S(.008,-.004,g1));in1=mix(in1,vec3(.15,.08,.05),S(.016,.008,l));c=mix(c,in1,wi);c=mix(c,hi,S(.014,.005,abs(l-R1)));}
 c=mix(c,mix(vec3(.85,.15,.12),vec3(1.,.6,.25),B)*(.5+.6*max(0.,dot(n,LD)))+.2,ac);return vec4(c,1.);}
vec4 aura(vec2 p,float d){if(d<0.)return vec4(0);float k=fract(T*.35+Z*.29);vec2 q=p-vec2(.2+.06*sin(Z),-.02+.34*k);float s=S(.11+.1*k,.0,length(q)+.07*fb(p*14.+T))*(1.-k)*S(0.,.15,k)*.38*step(.5,h1(vec2(floor(T*.35+Z*.29),Z)));return vec4(vec3(1.,.97,.92)*s,s);}`,
  ),

  G(
    'metal',
    'Metal vivo',
    3,
    'Ouro líquido contra petróleo negro. As peças derretem-se para andar e voltam a formar-se na casa nova.',
    'A peça derrete-se numa poça.',
    'O rei funde-se e o metal corre pelas juntas do tabuleiro.',
    'moderno',
    {
      k: 'drop',
      n: 26,
      cols: ['#ffe79a', '#e0a02a', '#2a2338', '#9a7bff'],
      ring: '#ffe9b0',
      move: 'melt',
      die: 'melt',
      dur: 1.15,
    },
    'vec3(1.,.85,.45)',
    'vec3(.98,.82,.45)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){float n=fb(b*1.2+1.5*vec2(f3(b*1.1),f3(b+4.)));float v=S(.03,0.,abs(n-.55));vec3 c=k<.5?mix(vec3(.9,.88,.85),vec3(.72,.7,.72),v):mix(vec3(.4,.38,.46),vec3(.6,.56,.64),v);vec2 s=abs(f);float e=.5-max(s.x,s.y);float fl=.5+.5*sin(b.x*2.+b.y*1.6-T*1.8+3.*ns(b*1.5));vec3 g=mix(vec3(.7,.42,.1),vec3(1.,.93,.6),fl);return mix(c,g,S(.03,.018,e)*.95);}
vec3 rim(vec2 b,float x,float s){float h=fb(vec2(s*1.2-T*.15,x*1.5)+f3(vec2(s*2.,x*2.+T*.2)));return mix(mix(vec3(.4,.2,.03),vec3(.95,.62,.15),S(.2,.5,h)),vec3(1.,.96,.7),S(.52,.72,h+.1*sin(x*9.)));}`,
    `
#define OUTL mix(vec3(.38,.18,.02),vec3(.72,.62,1.),B)
vec2 warp(vec2 p){if(U>0.){float y=p.y+.42,m=1.-.86*U;y/=m;p=vec2(p.x/mix(1.,1.5*(1.1-clamp(y,0.,1.)*.75),U)+.05*U*sin(y*14.+T*9.),y-.42);}return p+.006*vec2(sin(p.y*19.+T*2.4+Z),sin(p.x*17.-T*2.+Z));}
vec3 env(vec3 r){float y=r.y+.25*sin(r.x*3.+T*.5);vec3 g=mix(mix(vec3(.3,.13,.02),vec3(.97,.66,.16),S(-.7,.1,y)),vec3(1.,.97,.72),S(.15,.62,y));g=mix(g,vec3(.62,.34,.05),.75*S(.09,.0,abs(y-.02)));float q=r.x*.45+r.y*.6+T*.06;vec3 oil=vec3(.035,.03,.06)+pow(pal(q*1.3)*vec3(.75,.55,1.),vec3(1.6))*S(.1,.85,abs(y))*.55+vec3(.8,.85,1.)*S(.55,.85,y)*.6;return mix(g,oil,B);}
vec4 mat(vec2 p,vec3 n,float d,float h,float ln,float ac){float e=.02;vec2 q=p*5.+vec2(0,T*.35)+Z;vec2 w=vec2(f3(q+vec2(e,0))-f3(q),f3(q+vec2(0,e))-f3(q))/e;vec3 m=normalize(vec3(n.xy-.16*w,n.z));vec3 c=env(reflect(vec3(0,0,-1),m));c*=1.-.4*ln;c+=.25*ac;return vec4(c+.9*pow(max(0.,dot(reflect(-LD,m),vec3(0,0,1))),34.),1.);}
vec4 aura(vec2 p,float d){vec2 q=p-vec2(0,-.42);float pu=length(q*vec2(1.,2.3))-.34-.02*sin(T*1.3+Z)-.1*U;if(d<0.||p.y>-.28)return vec4(0);float m=S(.02,-.01,pu);return vec4(env(vec3(q.x*2.,.35+q.y*6.,.5)),1.)*m*.95;}`,
  ),

  G(
    'olimpo',
    'Olimpo',
    3,
    'Elmos, pégasos e colunas: mármore com veios de ouro contra obsidiana com relâmpagos lá dentro. O tabuleiro está por cima das nuvens.',
    'Cai um raio do céu e parte a estátua.',
    'Zeus manda uma tempestade inteira em cima do rei.',
    'olimpo',
    {
      k: 'shard',
      n: 30,
      cols: ['#ffffff', '#ffd76a', '#a98bff', '#3a3050'],
      ring: '#cfe2ff',
      pre: 0.55,
      at: 0.12,
      dt: 0.4,
      dur: 1.1,
      shake: 1,
    },
    'vec3(.8,.88,1.)',
    'vec3(1.,.84,.45)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec2 q=b*.55+vec2(T*.05,0);float c=fb(q+fb(q*1.7-T*.04)*.9);vec3 a=k<.5?mix(vec3(.78,.84,.93),vec3(1.,.99,.95),S(.35,.75,c)):mix(vec3(.3,.42,.62),vec3(.55,.66,.82),S(.35,.8,c));float p=pulse(.3,.35)*S(.5,.9,fb(b*.6+floor(T*.35)));a+=vec3(.75,.8,1.)*p*.5;vec2 s=abs(f);float e=.5-max(s.x,s.y);return mix(a,vec3(1.,.83,.42),.8*S(.022,.008,abs(e-.0)));}
vec3 rim(vec2 b,float x,float s){float u=abs(fract(s*1.5)-.5),v1=abs(x-.5);float m=min(abs(max(u*1.3,v1)-.36),min(abs(max(u*1.3,v1)-.18)+step(0.,fract(s*1.5)-.5)*step(x,.5),9.));vec3 c=mix(vec3(.93,.92,.9),vec3(.75,.75,.8),S(.45,.7,fb(b*3.)));return mix(c,mix(vec3(.72,.47,.12),vec3(1.,.9,.5),.5+.5*sin(s*2.-T)),S(.08,.045,m));}
vec4 aura(vec2 b,float d){if(d>.95)return vec4(0);float n=fb(b*1.1+vec2(T*.12,T*.03)+fb(b*2.-T*.05)*.8);float f=S(.0,.55,n+.35-d*.95)*S(.95,.5,d);vec3 c=mix(vec3(.5,.56,.72),vec3(1.,.98,.95),S(.3,.8,n+.15*sign(b.y)));c+=vec3(.6,.7,1.)*pulse(.6,.4)*.6*S(.3,.9,ns(b*.8+floor(T*.4+.6)));return vec4(c*f*.9,f*.9);}`,
    `
#define OUTL mix(vec3(.3,.26,.34),vec3(.74,.62,1.),B)
vec4 mat(vec2 p,vec3 n,float d,float h,float ln,float ac){vec2 q=p*4.5+K*3.+Z*.0;float w=fb(q+.9*vec2(f3(q),f3(q+5.))),v1=S(.03,.0,abs(w-.5)),v2=S(.016,0.,abs(fb(q*1.7+9.)-.5));float r=.5+.5*sin(w*30.+p.y*9.-T*3.+Z);vec3 a=mix(vec3(.97,.96,.94),vec3(.11,.08,.17),B);vec3 c=lit(a,n,mix(.3,.75,B),16.);vec3 g=mix(mix(vec3(.85,.55,.12),vec3(1.,.9,.5),r),vec3(.72,.5,1.)*(.55+1.1*pow(r,3.)),B);c=mix(c,g,clamp(v1+v2*.6,0.,1.)*.92);c*=1.-.42*ln;
 vec3 x=mix(vec3(1.,.78,.25),vec3(.75,.6,1.),B);return vec4(mix(c,x*(.55+.6*max(0.,dot(n,LD)))+.12,ac),1.);}
vec4 aura(vec2 p,float d){if(d<0.||d>.2)return vec4(0);float a=atan(p.y,p.x),t=floor(T*9.+Z*3.);float l=abs(d-.035-.07*ns(vec2(a*6.+t*5.,t)));float on=step(.72,h1(vec2(floor(T*1.8+Z*.7),Z)))*S(.35,.6,ns(vec2(a*1.6+t,Z)));float g=on*.0045/(l+.004)*S(.2,.05,d);vec3 k=mix(vec3(1.,.9,.6),vec3(.7,.55,1.),B);return vec4(k*min(g,1.3),min(g,1.)*.6);}`,
    `
vec4 over(vec2 b,float t){vec4 g=vec4(0);int n=X>1.5?6:1;for(int i=0;i<n;i++){float f=float(i),u=X>1.5?clamp((t-f*.11)*2.6,0.,1.):t;if(u<=0.||u>=1.)continue;vec2 p=b-P-(i==0?vec2(0):vec2(2.6*sin(f*2.4),2.*cos(f*1.7)));float fl=S(.0,.04,u)*pow(1.-u,1.4)*(.65+.35*sin(u*60.));if(p.y>-.3){float s=floor(u*9.)+f*7.;float h=S(0.,1.2,p.y+.3);vec2 q=vec2(p.x/max(h,.05),p.y*.42);float l=bolt(q,s,1.)*max(h,.05),l2=bolt(vec2(q.x*1.-.25*p.y*.3,q.y),s+3.,1.3)*max(h,.05);float a=.045/(l+.03)+.35*.03/(l2+.03);a=min(a,1.5)*fl*S(9.,5.,p.y);g+=vec4(mix(vec3(.45,.5,1.),vec3(1.),S(.5,1.4,a))*a,min(a*.7,1.));}
  float r=length(p*vec2(1.,1.5)),w=S(.18,0.,abs(r-u*2.6))*(1.-u)*.7+exp(-r*r*5.)*fl;g+=vec4(vec3(.75,.82,1.)*w,w*.6);}return vec4(min(g.rgb,1.2),min(g.a,1.));}`,
  ),

  G(
    'bosque',
    'Bosque encantado',
    3,
    'Bétula em flor contra madeira queimada com cogumelos que brilham. As folhas mexem-se com o vento e há pirilampos.',
    'A peça volta à terra e nasce lá uma flor.',
    'O bosque todo floresce de uma vez.',
    'torno',
    { k: 'petal', n: 30, cols: ['#ffd0e0', '#fff6e8', '#7cf0a8', '#c8a06a'], ring: '#c9ffcf' },
    'vec3(.75,1.,.6)',
    'vec3(.45,.6,.25)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec2 s=abs(f);float m=max(s.x,s.y)+.05*(ns(b*8.)-.5);vec3 mo=mix(vec3(.32,.5,.22),vec3(.56,.72,.34),fb(b*7.))*(.75+.4*ns(b*40.));vec3 c;if(k<.5){c=mix(vec3(.78,.77,.68),vec3(.9,.88,.8),fb(b*3.+i*4.));c*=1.-.25*S(.03,0.,abs(fb(b*2.+i)-.5));c=mix(c,mo,S(.43,.48,m));}else{c=mo;vec2 g=b*5.,j=floor(g);float h=h1(j);vec2 q=fract(g)-.5-.4*(h2(j)-.5);float a=atan(q.y,q.x),l=length(q);if(h>.8){c=mix(c,h>.9?vec3(1.,.95,.9):vec3(.95,.75,.9),S(.03,-.03,l-.17-.06*cos(a*5.)));c=mix(c,vec3(1.,.8,.25),S(.07,.04,l));}}
 float fi=0.;for(int n=0;n<9;n++){float q=float(n);vec2 w=vec2(3.9*sin(T*.13*(1.+.2*q)+q*2.4),3.9*cos(T*.11*(1.+.15*q)+q*1.7));vec2 d=b-w;fi+=.012/(dot(d,d)+.012)*pow(.5+.5*sin(T*1.3+q*2.),2.);}return c+vec3(.9,1.,.4)*fi*.6;}
vec3 rim(vec2 b,float x,float s){float n=fb(vec2(s*1.3,x*7.+.8*sin(s*1.1)));vec3 c=mix(vec3(.25,.16,.09),vec3(.5,.35,.2),n);return mix(c,vec3(.35,.52,.2)*(.7+.5*ns(b*20.)),S(.55,.68,fb(b*1.7+4.)));}
vec4 aura(vec2 b,float d){vec4 g=vec4(0);if(d>.5)return g;vec2 q=b*3.1;for(int j=0;j<2;j++){vec2 r=q+float(j)*vec2(.5,.37),i=floor(r),f=fract(r)-.5;float h=h1(i+float(j)*7.);f=rt(h*6.3+.25*sin(T*1.1+h*30.))*f;float l=length(vec2(f.x*1.1,abs(f.y)+.16))-.36;float m=S(.03,-.03,l)*step(d,.36*h+.02);vec3 c=mix(vec3(.2,.4,.13),vec3(.52,.68,.26),h)*(.8+.5*f.y)*(1.-.35*S(.03,0.,abs(f.y)));if(h>.86)c=vec3(.98,.72,.82);g=ov(g,vec4(c,1.)*m);}return g;}`,
    `
#define OUTL mix(vec3(.25,.17,.1),vec3(.8,1.,.82),B)
vec4 mat(vec2 p,vec3 n,float d,float h,float ln,float ac){vec3 a=vec3(.95,.92,.84);float k=S(.62,.72,ns(vec2(p.x*7.+Z,p.y*34.))*.7+.3*ns(p*9.+Z));a=mix(a,vec3(.25,.2,.17),k*.8);float gr=fb(vec2(p.x*16.+.6*sin(p.y*9.),p.y*3.)+Z);vec3 e=mix(vec3(.09,.06,.06),vec3(.27,.18,.14),gr);vec3 c=lit(mix(a,e,B),n,.12,9.);c*=1.-.5*ln;
 if(B>.5){float v1=S(.025,.0,abs(gr-.5));c+=vec3(.25,1.,.5)*v1*(.3+.35*sin(T*1.6+p.y*9.+Z));vec2 g=p*8.5+K,i=floor(g),q=fract(g)-.5-.35*(h2(i)-.5);if(h1(i+2.)>.72&&d<-.03){float cp=max(length(q*vec2(1.,1.35))-.26,-q.y-.03);float st=max(abs(q.x)-.05,abs(q.y+.12)-.14);c=mix(c,vec3(.75,.95,.85),S(.03,-.02,st));c=mix(c,mix(vec3(.1,.75,.55),vec3(.6,1.,.75),S(-.05,.25,q.y))*(.85+.25*sin(T*2.+h1(i)*9.)),S(.03,-.02,cp));}}
 return vec4(mix(c,mix(vec3(.95,.5,.65),vec3(.4,1.,.65),B)*(.6+.5*max(0.,dot(n,LD))),ac),1.);}
vec4 aura(vec2 p,float d){vec4 g=vec4(0);if(d>.13||d<-.06||p.y<-.36)return g;vec2 q=p*9.5;for(int j=0;j<2;j++){vec2 r=q+float(j)*vec2(.5,.43)+Z,i=floor(r),f=fract(r)-.5;float h=h1(i+float(j)*5.);if(h<.55)continue;f=rt(h*40.+.35*sin(T*1.7+h*30.+p.y*3.))*f;float l=length(vec2(f.x*1.,abs(f.y)+.17))-.38;vec3 c=B<.5?(h>.78?vec3(1.,.72,.82):vec3(.5,.72,.32)):(h>.85?vec3(.3,.85,.55):vec3(.13,.24,.15));c*=.85+.6*f.y;vec2 ce=(i+.5-float(j)*vec2(.5,.43)-Z)/9.5;g=ov(g,vec4(c,1.)*S(.04,-.04,l)*step(abs(tx(ce).x-.02),.045));}return g;}`,
  ),

  // ---------------- míticas
  G(
    'dragoes',
    'Guerra dos dragões',
    4,
    'Cada peça é um dragão, do ovo a nascer até ao rei de asas abertas. Os brancos deitam fogo azul, os negros deitam fogo vermelho.',
    'Um tornado de fogo engole a peça e só ficam cinzas.',
    'O xeque-mate pega fogo ao tabuleiro todo.',
    'dragao',
    {
      k: 'ember',
      n: 44,
      cols: ['#ffd35a', '#ff7a1e', '#7ad7ff', '#ffffff'],
      die: 'ash',
      pre: 1.2,
      at: 0.3,
      dt: 0.5,
      dur: 1.9,
      shake: 1,
    },
    'vec3(1.,.65,.2)',
    'vec3(1.,.7,.25)',
    `
vec3 scl(vec2 b,float s){vec2 g=b*s;g.y/=.38;float r=floor(g.y);for(int k=1;k>=0;k--){float y=r+float(k),x=g.x+.5*mod(y,2.);vec2 q=vec2(fract(x)-.5,(g.y-y-1.)*.38);float d=length(q);if(d<.56||k==0)return vec3(min(d/.56,1.),h1(vec2(floor(x),y)),q.y);}return vec3(0);}
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec3 s=scl(b,4.);vec3 c;if(k<.5){c=mix(vec3(.93,.84,.68),vec3(.7,.55,.38),S(.35,.85,s.x))*(.88+.2*s.y);}else{c=mix(vec3(.36,.25,.25),vec3(.16,.09,.1),S(.3,.85,s.x))*(.8+.4*s.y);float he=S(.45,.8,fb(b*.9+vec2(T*.08,-T*.06)));c+=fire(.35+.6*he)*S(.8,1.,s.x)*(.35+.75*he);}
 if(X>1.5){float w=(1.-E)*9.,r=length(b-P);float q=S(1.6,0.,abs(r-w+.8))*S(0.,.2,E);c=mix(c,fire(.6+.6*fb(b*3.-vec2(0,T*3.))),q*.75);}vec2 m=abs(f);return c*(1.-.35*S(.45,.5,max(m.x,m.y)));}
vec3 rim(vec2 b,float x,float s){float t=fract(s*1.5)-.5,i=floor(s*1.5);float cl=S(.06,-.03,abs(t)-.4*pow(x,.8))*S(1.,.93,x);float n=fb(b*3.);vec3 c=vec3(.15,.08,.08)*(.5+n)+fire(.55+.45*sin(T*1.5+s))*S(.06,0.,abs(n-.5));return mix(c,mix(vec3(.95,.87,.7),vec3(.5,.33,.2),x+.4*abs(t)),cl);}
vec4 aura(vec2 b,float d){if(d>1.05)return vec4(0);float a=atan(b.y,b.x),up=.55+.45*sin(a);float hg=mix(.3,.95,up)*(1.+.3*E);float n=fb(vec2(b.x*2.+.4*sin(b.y*3.+T*2.),b.y*1.6-T*2.1)+fb(b*3.-vec2(0,T*2.5))*.5);float f=S(1.,0.,d/hg+(1.-n)*1.05-.35);vec3 c=mix(fire(f*1.15),fire(f*1.15).bgr*vec3(.6,1.,1.),S(.5,-1.5,b.y));return vec4(c,S(0.,.45,f)*.92)*S(1.05,.85,d);}`,
    `
#define OUTL mix(vec3(.28,.16,.06),vec3(1.,.5,.2),B)
#define OW .016
vec3 scl(vec2 b,float s){vec2 g=b*s;g.y/=.38;float r=floor(g.y);for(int k=1;k>=0;k--){float y=r+float(k),x=g.x+.5*mod(y,2.);vec2 q=vec2(fract(x)-.5,(g.y-y-1.)*.38);float d=length(q);if(d<.56||k==0)return vec3(min(d/.56,1.),h1(vec2(floor(x),y)),q.y);}return vec3(0);}
vec4 mat(vec2 p,vec3 n,float d,float h,float ln,float ac){vec3 w=scl(p,9.);float s=w.x,i=w.y;vec3 a=mix(mix(vec3(1.,.97,.88),vec3(.86,.74,.5),S(.3,.9,s)),mix(vec3(.34,.1,.12),vec3(.07,.02,.04),S(.2,.85,s)),B)*(.9+.2*i);vec3 m=normalize(n+.3*vec3(0.,.3+w.z,0.));vec3 c=lit(a,m,mix(.45,.6,B),14.);
 float hb=.5+.5*sin(T*2.+Z*2.);c+=mix(vec3(.1,.45,.9),vec3(1.,.28,.03),B)*S(.7,.95,s)*hb*mix(.3,.9,B)*S(-.02,-.09,d);c=mix(c,mix(vec3(.55,.35,.12),vec3(1.,.55,.15),B),ln*.7);c+=mix(vec3(.1,.25,.4),vec3(.7,.2,.03),B)*pow(1.-n.z,2.)*.55;
 vec3 x=mix(mix(vec3(.05,.4,.9),vec3(.6,.95,1.),hb),mix(vec3(1.,.42,.02),vec3(1.,.9,.35),hb),B);if(K>4.5&&p.y>.19)x=mix(vec3(.95,.66,.18),vec3(1.,.95,.6),max(0.,dot(n,LD)));return vec4(mix(c,x,ac),1.);}
vec4 aura(vec2 p,float d){if(d<.0||d>.3)return vec4(0);float up=S(-.45,.5,p.y);float n=fb(vec2(p.x*8.+Z*3.,p.y*5.5-T*2.3)+.5*fb(p*12.-vec2(0,T*3.)));float f=S(1.,0.,d/(.05+.16*up)+(1.-n)*1.05-.3);vec3 c=fire(f*1.1);if(B<.5)c=c.bgr*vec3(.55,.95,1.1);return vec4(c*.95,S(0.,.5,f)*.85);}`,
    `
vec4 over(vec2 b,float t){vec2 p=b-P;if(X>1.5){vec4 g=vec4(0);float y=b.y+4.6-S(0.,.25,t)*7.*S(1.,.5,t);float n=fb(vec2(b.x*1.3,b.y*.9-T*3.)+fb(b*1.7-vec2(0,T*4.))*.6);float q=y+(1.-n)*4.-1.5;float f=S(.4,-3.2,q)*S(-6.2,-2.2,q)*(.35+.75*n);return vec4(fire(f*.95)*S(0.,.25,f)*.85,S(0.,.5,f)*.6);}
 float op=S(0.,.2,t)*S(1.,.72,t);if(abs(p.x)>1.7||p.y<-.9||p.y>4.)return vec4(0);float h=p.y+.5,w=(.34+.24*h+.07*sin(h*5.-T*9.))*op;float cx=.14*sin(h*3.-T*6.)*h*.6;float x=(p.x-cx)/max(w,.01);if(h<-.25)return vec4(0);float sp=fb(vec2(asin(clamp(x,-1.,1.))*1.3+T*5.-h*2.6,h*2.2-T*3.2));float sp2=sin(asin(clamp(x,-1.,1.))*2.+h*7.-T*17.);float bo=S(1.15,.55,abs(x)+.3*(sp-.5))*S(3.1*op+.02,1.2*op,h+.8*(sp-.5))*S(-.25,.05,h);float f=bo*(.4+.95*sp+.18*sp2);vec3 c=fire(f*1.2);float ba=exp(-dot(p*vec2(1.,2.)+vec2(0,.8),p*vec2(1.,2.)+vec2(0,.8))*1.6)*op;c+=vec3(1.,.45,.1)*ba*.55;return vec4(c,clamp(S(.1,.55,f)*.93+ba*.25,0.,1.));}`,
  ),

  G(
    'titas',
    'Titãs',
    4,
    'Robôs gigantes de guerra em cima de uma cidade vista do céu. Têm viseiras acesas, propulsores e escudos.',
    'Um satélite faz mira e dispara um laser sobre a casa.',
    'O satélite varre o tabuleiro inteiro com o raio.',
    'tita',
    {
      k: 'spark',
      n: 46,
      cols: ['#9ff4ff', '#ffffff', '#ff5a4a', '#ffc35a'],
      pre: 1.25,
      at: 0.5,
      dt: 0.3,
      dur: 1.9,
      shake: 1,
    },
    'vec3(.4,.95,1.)',
    'vec3(.45,.9,1.)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec2 s=abs(f);float m=max(s.x,s.y);vec3 c;if(k<.5){c=vec3(.62,.7,.77)*(.93+.1*ns(vec2(b.x*70.,b.y*3.)));float l=min(abs(s.x-.3)+step(.3,s.y)*9.,abs(s.y-.3)+step(.3,s.x)*9.);c*=1.-.25*S(.014,.004,l);c=mix(c,vec3(.35,.42,.5),S(.035,.025,length(s-.4)));c=mix(c,vec3(.95,.72,.2),step(.44,m)*step(.5,fract((f.x+f.y)*9.))*step(.86,h1(i+4.)));}
 else{vec2 g=(f+.5)*6.,j=floor(g),q=fract(g);float h=h1(j+i*9.);c=vec3(.09,.13,.19)*(.7+.9*h);float st=max(S(.14,.06,q.x),S(.14,.06,q.y));c=mix(c,vec3(.04,.06,.1),st);vec2 w=fract(q*4.);float on=step(.55,h1(floor(q*4.)+j*5.+i*31.+floor(T*.3+h)*.1));c+=mix(vec3(1.,.8,.45),vec3(.5,.9,1.),step(.6,h))*on*step(.35,w.x)*step(.35,w.y)*(1.-st)*.42;float tr=fract(b.x*.5-T*.5*(mod(j.y,2.)*2.-1.)+h1(vec2(j.y,i.y))*3.);c+=vec3(1.,.55,.3)*S(.06,0.,abs(tr-.5))*S(.07,.03,q.y)*.9;}
 float sc=S(.25,.0,abs(b.y-4.5+mod(T*1.2,11.)));c+=vec3(.2,.8,1.)*sc*.16;return c+vec3(.2,.8,1.)*.35*S(.03,.0,.5-m);}
vec3 rim(vec2 b,float x,float s){vec3 c=vec3(.2,.25,.32)*(.9+.2*ns(vec2(s*50.,x*3.)));float u=fract(s*.5+.25)-.5;if(abs(u)<.16)c=mix(vec3(.12,.11,.1),vec3(1.,.75,.1),step(.5,fract(s*4.+x*1.2)));float l=S(.07,.03,abs(x-.5))*step(.2,abs(u));return c+vec3(.25,.9,1.)*l*(.3+.9*pow(.5+.5*sin(s*2.5-T*5.),6.));}
vec4 aura(vec2 b,float d){if(d>1.)return vec4(0);vec2 a=abs(b);float g=.35*exp(-max(d,0.)*5.);float s=a.x>a.y?b.y:b.x;float w=S(.05,.0,abs(d-.22-.1*sin(T+s*.0)))*step(.5,fract(s*1.5-T*.35))*.55;float h=S(.03,.0,abs(d-.45))*step(.7,fract(s*3.+T*.25))*.5;vec2 q=b-sign(b)*4.6;float c=length(q),e=atan(q.y,q.x)+T*.8;float t=(S(.03,.01,abs(c-.34))*step(.3,fract(e*.955))+S(.03,.01,abs(c-.2))*step(.5,fract(-e*.64)))*.9*step(0.,d);float z=w+h+t;return vec4(vec3(.3,.9,1.)*(g+z),clamp(g*.35+z*.7,0.,1.));}`,
    `
#define OUTL mix(vec3(.1,.17,.28),vec3(1.,.42,.3),B)
#define OW .016
vec4 mat(vec2 p,vec3 n,float d,float h,float ln,float ac){vec3 a=mix(vec3(.93,.95,.98),vec3(.17,.16,.2),B),a2=mix(vec3(.25,.5,.88),vec3(.7,.1,.1),B);vec2 g=p*5.+K*2.7;vec2 i=floor(g+.35*floor(g.yx));float pn=h1(i);vec3 c=mix(a,a2,step(.8,pn));vec2 q=abs(fract(g+.35*floor(g.yx))-.5);float pl=S(.465,.495,max(q.x,q.y));float fl=S(.1,.6,abs(n.x)+abs(n.y));vec3 m=normalize(vec3(floor(n.xy*3.+.5)/3.,n.z));c*=.5+.72*max(0.,dot(m,LD));c*=1.-.4*pl;c+=.45*pow(max(0.,dot(reflect(-LD,m),vec3(0,0,1))),22.);c*=1.-.6*ln;c+=.18*S(.018,.004,abs(d+.03))*fl;
 vec3 e=mix(vec3(.15,.85,1.),vec3(1.,.2,.08),B);float sw=S(.1,.0,abs(p.x-.35*sin(T*1.8+Z)));vec3 gl=e*(.85+.2*sin(T*5.+Z))+vec3(.9)*sw;return vec4(mix(c,gl,ac),1.);}
vec4 aura(vec2 p,float d){if(d<0.)return vec4(0);vec3 e=mix(vec3(.25,.85,1.),vec3(1.,.3,.1),B);vec4 g=vec4(0);for(int i=0;i<2;i++){float s=float(i)*2.-1.;vec2 q=p-vec2(s*.25,-.42);float l=.13+.03*sin(T*31.+Z*5.+s);float f=S(.045*(1.+q.y/l),.0,abs(q.x))*step(-l,q.y)*step(q.y,.02);g+=vec4(mix(e,vec3(1),.35),.6)*f*.9;}if(K>4.5){vec2 q=p-vec2(0,-.02);float r=length(q*vec2(1.,.95)),a=atan(q.y,q.x);float sh=S(.022,.006,abs(r-.56))*step(.45,fract(a*.955+T*.25*(B<.5?1.:-1.)));g+=vec4(e,.6)*sh*.75;}float q=.2*exp(-d*22.);return g+vec4(e*q,q*.4);}`,
    `
vec4 over(vec2 b,float t){vec2 p=b-P;vec4 g=vec4(0);vec3 k=vec3(.35,.95,1.);if(X>1.5){float x=mix(-5.5,5.5,S(.12,.85,t));float w=S(0.,.1,t)*S(1.,.88,t);float l=abs(b.x-x+.25*b.y*.3);float a=(.07/(l+.05)+.5*S(.16,.05,l))*w;float tr=S(1.6,0.,x-b.x)*step(b.x,x)*w*.55*fb(b*3.-vec2(0,T*3.));return vec4(mix(k,vec3(1),S(.6,1.3,a))*min(a,1.4)+vec3(1.,.45,.12)*tr,clamp(a*.7+tr*.6,0.,1.))*step(max(abs(b.x),abs(b.y)),4.5);}
 float r=length(p),an=atan(p.y,p.x);float q=S(0.,.1,t)*S(.5,.44,t);float R0=mix(2.6,.62,S(0.,.38,t));float m=S(.035,.01,abs(r-R0))*step(.25,fract(an*.6366+t*2.5))+S(.03,.01,abs(r-R0*.72))*step(.5,fract(an*.955-t*4.))+S(.025,.008,min(abs(p.x),abs(p.y)))*step(R0*.85,r)*step(r,R0*1.35);float bk=.6+.4*step(.5,fract(t*16.));g=vec4(vec3(1.,.25,.15)*m*bk,m*.9)*q;
 float f=S(.42,.46,t)*S(.86,.66,t);if(f>0.){float w=.34*f*(1.+.08*sin(T*70.));float l=abs(p.x);if(p.y>-.45){float c=S(w,w*.45,l);float gl=.3*exp(-max(l-w,0.)*3.5)*f;float n=.85+.25*ns(vec2(p.x*9.,p.y*3.+T*26.));g=ov(g,vec4(mix(k,vec3(1.),c)*(c*n+gl),clamp(c+gl*.7,0.,1.)));}float e=exp(-dot(p*vec2(1.,1.6)+vec2(0,.5),p*vec2(1.,1.6)+vec2(0,.5))*1.3)*f;g=ov(g,vec4(mix(k,vec3(1.,.97,.9),.6)*e,e*.85));}
 float s=clamp((t-.46)/.5,0.,1.);if(s>0.){vec2 z=p*vec2(1.,1.35)+vec2(0,.3);float l=length(z);float w=S(.3,0.,abs(l-s*5.))*(1.-s)+.5*S(.14,0.,abs(l-s*3.))*(1.-s);g+=vec4(mix(k,vec3(1.,.7,.4),.3)*w*.85,w*.5);}return vec4(g.rgb,min(g.a,1.));}`,
  ),

  G(
    'mortos',
    'Exército dos mortos',
    4,
    'Esqueletos com fogo azul contra demónios de ferro com fogo vermelho, em cima de um cemitério com almas a passar.',
    'Saem mãos da terra, agarram a peça e puxam-na para baixo.',
    'A terra abre-se e as almas sobem todas.',
    'morto',
    {
      k: 'soul',
      n: 30,
      cols: ['#8fffe0', '#4fd8c0', '#e9fff8'],
      die: 'sink',
      pre: 1.4,
      at: 0.45,
      dt: 0.5,
      dur: 2,
      shake: 1,
    },
    'vec3(.4,1.,.8)',
    'vec3(.35,.4,.38)',
    `
vec3 sq(vec2 b,vec2 i,vec2 f,float k){vec2 s=abs(f);float n=fb(b*4.+i*5.),cr=S(.022,.0,abs(fb(b*1.7+i*.35)-.5));vec3 c=k<.5?mix(vec3(.66,.67,.62),vec3(.84,.83,.76),n):mix(vec3(.19,.24,.23),vec3(.34,.38,.35),n);c*=1.-.45*cr;float gl=.55+.45*sin(T*1.4+b.x+b.y);c+=vec3(.15,.95,.65)*cr*gl*(k>.5?.8:.25);if(X>1.5)c+=vec3(.2,1.,.7)*E*S(.1,.0,abs(fb(b*1.7+i*.35)-.5))*.9;
 if(k<.5){float e=min(abs(f.x)+step(.16,abs(f.y)),abs(f.y-.05)+step(.1,abs(f.x)));c*=1.-.28*S(.035,.02,e)*step(.6,h1(i+2.));}else c=mix(c,vec3(.25,.34,.2),.5*S(.55,.75,fb(b*3.+9.)));
 float fg=fb(b*.7+vec2(T*.12,T*.03)+fb(b*1.3-T*.07));c=mix(c,vec3(.55,.75,.7),.42*S(.5,.85,fg));return c*(1.-.5*S(.455,.5,max(s.x,s.y)));}
vec3 rim(vec2 b,float x,float s){float u=fract(s*1.)-.5;vec2 q=vec2(u,(x-.5)*.42/1.);float sk=length((q-vec2(0,.02))*vec2(1.,1.05))-.15;sk=min(sk,max(abs(q.x)-.085,abs(q.y+.12)-.07));float ey=length(vec2(abs(q.x)-.06,q.y-.01))-.04;vec3 c=vec3(.15,.16,.16)*(.6+.9*fb(b*5.));float bo=min(abs(abs(u)-.5)*.6+abs(q.y)*.5-.05,9.);c=mix(c,vec3(.8,.77,.66),S(.02,-.02,sk));float id=floor(s);float on=pow(.5+.5*sin(T*1.6+id*2.3),3.);return mix(c,mix(vec3(.04),vec3(.3,1.,.75),on),S(.012,-.012,ey));}
vec4 aura(vec2 b,float d){vec4 g=vec4(0);if(d>1.05)return g;float n=fb(b*1.3+vec2(T*.18,-T*.1)+fb(b*2.2-T*.1)*.7);float m=S(.35,.85,n+.25-d*.55)*S(1.05,.4,d)*.6;g=vec4(vec3(.3,.55,.5)*m,m*.8);for(int i=0;i<9;i++){float f=float(i);float w=f*.698+T*(.16+.03*mod(f,3.))*(mod(f,2.)*2.-1.);vec2 dr=vec2(cos(w),sin(w));vec2 o1=dr/max(abs(dr.x),abs(dr.y))*(4.85+.16*sin(T*1.7+f));vec2 q=b-o1;float r=length(q)-.15;float e=min(length(q-vec2(-.055,.02)),length(q-vec2(.055,.02)))-.032;e=min(e,length((q-vec2(0,-.07))*vec2(1.4,1.))-.032);vec2 tl=vec2(-dr.y,dr.x)*(mod(f,2.)*-2.+1.);float al=dot(q,tl),ac=dot(q,dr)+.07*sin(al*9.-T*5.+f);float ta=S(.13*(1.-al/.95),.0,abs(ac))*step(0.,al)*S(.95,.1,al);float a=max(S(.05,-.04,r),ta*.75);g=ov(g,vec4(mix(vec3(.25,.85,.7),vec3(.9,1.,.97),S(.1,-.1,r)),1.)*a*.8);g=ov(g,vec4(.02,.14,.12,1.)*S(.012,-.01,e)*.9);}return g;}`,
    `
#define OUTL mix(vec3(.18,.14,.1),vec3(1.,.36,.24),B)
#define OW .016
vec4 mat(vec2 p,vec3 n,float d,float h,float ln,float ac){vec3 a=mix(mix(vec3(.97,.93,.8),vec3(.74,.66,.5),S(.45,.75,fb(p*8.+K))),mix(vec3(.13,.11,.13),vec3(.25,.2,.21),fb(p*9.+K)),B);float cr=S(.014,.0,abs(fb(p*5.+K*3.)-.5));vec3 c=lit(a,n,mix(.2,.7,B),mix(8.,18.,B));c*=1.-.35*cr*(1.-B);vec3 e=mix(vec3(.1,.85,.95),vec3(1.,.16,.04),B);c+=e*cr*B*(.7+.4*sin(T*2.4+Z));c*=1.-.6*ln;if(K>4.5&&p.y>.13&&ac<.5){vec3 g=mix(vec3(.9,.62,.18),vec3(.55,.1,.1),B);c=mix(c,lit(g,n,.7,12.),S(.13,.15,p.y));}
 vec3 dk=mix(vec3(.05,.03,.03),vec3(.0),B);float fl=.5+.5*ns(vec2(p.x*30.,p.y*30.-T*6.)+Z);vec3 ey=mix(dk,e*1.1+.25*fl,S(.15,1.,ac)*(.6+.4*fl));return vec4(mix(c,ey,S(.3,.6,ac)),1.);}
vec4 aura(vec2 p,float d){if(d<0.||d>.3)return vec4(0);float up=S(-.1,.5,p.y);float n=fb(vec2(p.x*9.+Z*3.,p.y*6.-T*2.)+.4*fb(p*11.-vec2(0,T*2.4)));float f=S(1.,0.,d/(.02+.17*up)+(1.-n)*1.05-.28);vec3 c=mix(mix(vec3(.02,.4,.55),vec3(.65,1.,1.),f),mix(vec3(.6,.02,.02),vec3(1.,.7,.25),f),B)*f;return vec4(c,S(0.,.6,f)*.8);}`,
    `
float cap(vec2 p,vec2 a,vec2 b,float r){return seg(p,a,b)-r;}
float hand(vec2 p,float g){float d=min(cap(p,vec2(-.035,-2.),vec2(-.03,-.12),.035),cap(p,vec2(.045,-2.),vec2(.04,-.12),.03));d=min(d,length(p*vec2(1.,1.2))-.11);for(int i=0;i<4;i++){float f=float(i)-1.5;vec2 a=vec2(f*.055,.07),b=a+vec2(f*.05,.17-.02*abs(f)),c=b+mix(vec2(f*.03,.15),vec2(-.02-f*.03,-.02)+vec2(.1,.03),g);d=min(d,min(cap(p,a,b,.024),cap(p,b,c,.021)));}vec2 t=vec2(.19,.06);return min(d,min(cap(p,vec2(.07,-.03),t,.025),cap(p,t,t+mix(vec2(.06,.12),vec2(-.06,.11),g),.021)));}
vec4 over(vec2 b,float t){vec4 g=vec4(0);if(X>1.5){for(int i=0;i<16;i++){float f=float(i),h=h1(vec2(f,2.)),u=clamp(t*1.5-h*.45,0.,1.);if(u<=0.||u>=1.)continue;vec2 q=b-vec2(-3.9+f*.52+.25*sin(u*9.+f),-4.+u*9.*(.6+.5*h));float r=length(q)-.24;float e=min(length(vec2(abs(q.x)-.085,q.y-.03)),length((q+vec2(0,.1))*vec2(1.3,.9)))-.05;float ta=S(.2*(1.+q.y/1.4),.0,abs(q.x+.08*sin(q.y*6.+T*8.+f)))*step(q.y,0.)*S(-1.4,-.1,q.y);float a=max(S(.06,-.05,r),ta*.7)*S(1.,.7,u);g=ov(g,vec4(mix(vec3(.2,.9,.7),vec3(.95,1.,.98),S(.1,-.15,r)),1.)*a*.82);g=ov(g,vec4(.02,.15,.12,1.)*S(.015,-.01,e)*a);}return g;}
 vec2 p=b-P;if(abs(p.x)>1.5||abs(p.y)>1.5)return g;float o1=S(0.,.14,t)*S(1.,.85,t);vec2 q=p-vec2(0,-.4);float ho=length(q*vec2(1.,2.2))-.62*o1+.06*ns(p*9.);float ri=S(.14,.0,abs(ho))*o1;g=vec4(vec3(.15,1.,.7)*ri*.75,ri*.5);if(t>.5)g=ov(g,vec4(.01,.05,.04,1.)*S(.03,-.03,ho)*o1*S(.5,.72,t)*.95);
 for(int j=0;j<5;j++){float f=j==0?0.:j==1?4.:j==2?1.:j==3?3.:2.,x=(f-2.)*.3;float rise=S(.06+.03*f,.3+.02*f,t)*(1.-S(.5,.84,t));float gr=S(.3,.42,t);float top=-1.15+1.25*rise-.1*abs(f-2.)+(j==4?-.3:0.);float bs=-.42-.1*(1.-abs(f-2.)*.5);vec2 h=p-vec2(x,top);h=rt(-x*.9*(1.-gr*.3)+.1*sin(T*7.+f*2.)*(1.-gr))*h;h.x*=f>1.5?-1.:1.;float d=hand(h*.8,gr);float vis=S(bs-.03,bs+.05,p.y)*step(.02,rise);vec3 c=mix(vec3(.93,.89,.74),vec3(.4,.36,.28),S(-.03,.0,d))*(.8+.25*S(-.1,.1,h.x));g=ov(g,vec4(.03,.07,.06,1.)*S(.035,.01,d)*vis);g=ov(g,vec4(c,1.)*S(.01,-.008,d)*vis);}return g;}`,
  ),
];

// metade de cada cor: roda quando as escuras estão em baixo, para cada um ficar na sua cor
XADREZ.find((s) => s.id === 'dragoes').turn = true;

// o aspeto de sempre do jogo, para quem nao tem skin equipada
export const ORIGEM = {
  ...XADREZ.find((s) => s.id === 'marfim'),
  id: 'origem',
  name: 'De origem',
  rank: 0,
  about: 'O tabuleiro de madeira de sempre.',
  board: BOARD(`#define ACC vec3(1.,.8,.36)
#define EDGE vec3(.85,.62,.25)
vec3 sq(vec2 b,vec2 i,vec2 f,float k){float g=(f.x-f.y)*.5+.5;vec3 c=k<.5?mix(vec3(.925,.816,.604),vec3(.847,.702,.459),g):mix(vec3(.541,.322,.188),vec3(.435,.239,.125),g);return c*(.96+.08*ns(vec2(b.x*3.,b.y*40.)));}
vec3 rim(vec2 b,float x,float s){return mix(vec3(.42,.23,.115),vec3(.56,.32,.17),.5+.1*b.y)*(.9+.2*ns(vec2(s*3.,x*16.)));}`),
};
