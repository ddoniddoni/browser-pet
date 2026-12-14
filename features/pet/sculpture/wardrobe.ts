import type { Outfit } from '../../../shared/contracts/character';
import type { HatId } from '../../../shared/contracts/hats';
import { Clay, mark, smooth, type Vec } from './clay';

const fleece: Vec=[255,235,200], berry: Vec=[181,63,70], pine: Vec=[65,114,82], gold: Vec=[238,186,85];
// 몸통의 법선 좌표를 옷감의 좌표로 쓴다. 뒷면까지 한 벌로 이어진다.
export function coatPaint(outfit: Outfit, x:number, y:number, z:number, fur:Vec):Vec {
  if (outfit==='none' || y<-.64 || y>.82) return fur;
  if (outfit==='denim') {
    if (y>.27 && !(Math.abs(Math.abs(x)-.46)<.13 && y<.78)) return fur;
    if (z>.5 && mark(Math.abs(x)-.46,y-.2,.1,.1)>.45) return gold;
    if (z>.6 && Math.abs(x)<.33 && y<.05 && y>-.30) return [112,147,161];
    return [82,116,139];
  }
  if (outfit==='santa') {
    if(y<-.47 || (z>.6 && Math.abs(x)<.095)) return fleece;
    if(y>-.21 && y<-.035) return z>.6 && Math.abs(x)<.16?gold:[86,62,57];
    return berry;
  }
  if (outfit==='elf') return y>.32+.12*Math.cos(9*Math.atan2(x,z))?[154,177,116]:pine;
  return Math.abs(y-(.14+.3*Math.abs(x)))<.10?fleece:[169,116,77];
}
export function headwear(m: Clay, outfit: Outfit, hat?: HatId) {
  // 뽑은 모자를 쓰면 옷에 딸린 머리 장식 대신 모자를 얹는다.
  if(hat){hatwear[hat](m);return;}
  if(outfit==='none'||outfit==='denim')return;
  if(outfit==='reindeer'){
    for(const s of [-1,1]) {
      m.tube([[s*.26,2.04,.16],[s*.33,2.25,.13],[s*.32,2.48,.10]],t=>.043*(1-.70*t),()=>[167,116,73],15,10);
      m.tube([[s*.33,2.27,.12],[s*.45,2.34,.10],[s*.49,2.43,.12]],t=>.032*(1-.78*t),()=>[167,116,73],12,10);
    }
    m.egg([0,2.032,.12],[.4,.085,.31],berry); return;
  }
  const santa=outfit==='santa', sign=santa?1:-1;
  m.grid(32,18,(u,v)=>{
    const a=u*Math.PI*2, r=(1-v)**.85, dx=sign*.30*v*v;
    return [dx+.36*r*Math.sin(a),2.045+.39*v-.13*v**4,.10+.30*r*Math.cos(a),
      .86*Math.sin(a),.48,.86*Math.cos(a),...(santa?berry:pine)];
  });
  m.egg([0,2.042,.1],[.38,.085,.322],santa?fleece:berry);
  m.egg([sign*.30,2.31,.10],[.077,.085,.078],santa?fleece:gold);
}

// 모자의 기준은 고양이 머리 꼭대기다. 강아지는 sculpt에서 같은 만큼 옮긴다.
const top=2.04, mid=.10, ink: Vec=[52,40,36], cream: Vec=[250,238,214];
function ring(m: Clay, y0: number, rx: number, rz: number, height: (a: number) => number, paint: (a: number, v: number) => Vec) {
  m.grid(40,10,(u,v)=>{
    const a=u*Math.PI*2, sn=Math.sin(a), cs=Math.cos(a);
    return [rx*sn,y0+height(a)*v,mid+rz*cs,sn,0,cs,...paint(a,v)];
  });
}
function cone(m: Clay, base: number, rx: number, rz: number, tall: number, lean: number, color: (v: number) => Vec) {
  m.grid(32,18,(u,v)=>{
    const a=u*Math.PI*2, r=(1-v)**.9;
    return [lean*v**3+rx*r*Math.sin(a),base+tall*v,mid+rz*r*Math.cos(a),.86*Math.sin(a),.45,.86*Math.cos(a),...color(v)];
  });
}
// 단위 구면 위의 점무늬. 방향이 가까우면 1에 가깝다.
function spots(dirs: Vec[], x: number, y: number, z: number, size: number) {
  return Math.max(0,...dirs.map(d=>smooth(((d[0]*x+d[1]*y+d[2]*z)-(1-size))/size*3)));
}
const mushroomDots: Vec[] = [[0,1,0],[.55,.55,.62],[-.55,.55,.62],[.8,.45,-.4],[-.8,.45,-.4],[0,.45,-.9],[.9,.42,.12],[-.9,.42,.12]];
const hatwear: Record<HatId,(m: Clay)=>void> = {
  acorn(m) {
    const shell: Vec=[146,97,58], seam: Vec=[112,72,44];
    m.egg([0,top+.03,mid],[.37,.17,.32],(x,y,z)=>Math.sin(10*Math.atan2(x,z))*Math.sin(y*14)>.15?seam:shell,32,18);
    m.tube([[0,top+.16,mid],[.02,top+.25,mid-.01],[.07,top+.31,mid-.02]],t=>.034*(1-.4*t),()=>[96,64,40],10,8);
  },
  beanie(m) {
    const knit: Vec=[214,110,74], rib: Vec=[192,92,62];
    m.egg([0,top+.04,mid],[.40,.25,.34],(x,_y,z)=>Math.sin(16*Math.atan2(x,z))>0?knit:rib,36,18);
    m.egg([0,top+.005,mid],[.42,.075,.36],[236,156,104],32,10);
    m.egg([0,top+.29,mid],[.10,.10,.10],cream,16,12);
  },
  straw(m) {
    const straw: Vec=[234,198,122], weave: Vec=[214,174,98];
    m.egg([0,top+.01,mid],[.64,.028,.56],(x,_y,z)=>Math.sin(Math.hypot(x,z)*40)>.6?weave:straw,40,10);
    m.egg([0,top+.09,mid],[.30,.15,.27],straw,30,16);
    m.egg([0,top+.055,mid],[.306,.045,.276],[190,72,64],30,8);
  },
  beret(m) {
    m.egg([.07,top+.08,mid-.02],[.44,.11,.39],[62,74,112],34,16,-.16);
    m.egg([.12,top+.19,mid-.02],[.03,.05,.03],[48,58,90],10,8);
  },
  frog(m) {
    const green: Vec=[118,171,92];
    m.egg([0,top+.04,mid],[.41,.23,.35],(_x,y,z)=>z>.55&&y<.1?[156,198,118]:green,34,18);
    for(const s of [-1,1]){
      m.egg([s*.17,top+.24,mid+.15],[.095,.09,.085],green,16,12);
      m.egg([s*.17,top+.25,mid+.21],[.062,.062,.04],[250,248,236],14,10);
      m.egg([s*.17,top+.255,mid+.245],[.032,.036,.015],ink,10,8);
    }
  },
  mushroom(m) {
    m.egg([0,top+.10,mid],[.50,.23,.44],(x,y,z)=>y<-.5?[240,222,196]:spots(mushroomDots,x,y,z,.05)>.5?cream:[196,60,58],44,22);
  },
  wizard(m) {
    const cloth: Vec=[92,70,150], gold: Vec=[238,186,85];
    m.egg([0,top+.01,mid],[.52,.03,.46],[78,58,130],36,10);
    cone(m,top,.34,.30,.78,-.16,v=>Math.abs(v-.55)<.035||Math.abs(v-.3)<.03?gold:cloth);
    m.egg([0,top+.05,mid],[.345,.045,.305],gold,30,8);
    m.egg([-.16,top+.80,mid],[.05,.05,.05],gold,12,10);
  },
  tophat(m) {
    const felt: Vec=[50,45,54];
    m.egg([0,top+.01,mid],[.50,.03,.44],felt,36,10);
    ring(m,top,.28,.25,()=>.42,(_a,v)=>v<.17?[150,52,74]:felt);
    m.egg([0,top+.42,mid],[.28,.02,.25],felt,30,8);
  },
  cloud(m) {
    const puff: Vec=[250,251,255];
    const bands: [number,Vec][] = [[.40,[226,96,92]],[.34,[240,196,92]],[.28,[110,176,120]],[.22,[104,148,214]]];
    for(const [r,color] of bands) {
      const arc: Vec[]=[];
      for(let i=0;i<=8;i++){const a=Math.PI*i/8; arc.push([r*Math.cos(a),top+.10+r*.9*Math.sin(a),mid-.04]);}
      m.tube(arc,()=>.032,()=>color,28,8);
    }
    for(const [x,y,z,s] of [[-.30,.08,.10,.15],[.30,.08,.10,.15],[-.13,.13,.18,.16],[.14,.13,.18,.16],[0,.06,.0,.22]] as const)
      m.egg([x,top+y,mid+z],[s,s*.85,s*.9],puff,18,12);
  },
  crown(m) {
    const gold: Vec=[238,186,85], deep: Vec=[205,146,58];
    const peak=(a: number)=>.16+.15*(.5+.5*Math.cos(5*a))**5;
    ring(m,top-.01,.33,.29,peak,(_a,v)=>v<.25?deep:gold);
    for(let i=0;i<5;i++){
      const a=i*Math.PI*2/5;
      m.egg([.33*Math.sin(a),top+.30,mid+.29*Math.cos(a)],[.04,.04,.04],gold,10,8);
    }
    m.egg([0,top+.07,mid+.30],[.055,.05,.03],[200,52,70],12,10);
    for(const s of [-1,1]) m.egg([s*.21,top+.07,mid+.23],[.04,.04,.025],[70,120,200],10,8);
  },
  // 새해 한정: 머리띠 위로 붉은 해가 뜨고 작은 구름이 받친다.
  sunrise(m) {
    const band: Vec=[214,64,58], sun: Vec=[232,72,52], gold: Vec=[244,190,82];
    const arc: Vec[]=[];
    for(let i=0;i<=10;i++){const a=Math.PI*i/10; arc.push([-.40*Math.cos(a),top-.16+.22*Math.sin(a),mid+.02]);}
    m.tube(arc,()=>.035,()=>band,34,10);
    m.egg([0,top+.25,mid+.03],[.19,.19,.06],sun,26,16);
    m.egg([0,top+.25,mid+.005],[.215,.215,.05],gold,26,12);
    for(let i=0;i<7;i++){
      const a=Math.PI*(.1+.8*i/6);
      m.tube([[.24*Math.cos(a),top+.25+.24*Math.sin(a),mid+.02],[.31*Math.cos(a),top+.25+.31*Math.sin(a),mid+.02]],()=>.018,()=>gold,6,6);
    }
    for(const [x,s] of [[-.13,.075],[.0,.085],[.13,.075]] as const) m.egg([x,top+.09,mid+.09],[s,s*.8,s*.8],[252,250,246],14,10);
  },
  // 새해 한정: 정수리가 트인 겨울 쓰개. 앞뒤로 붉은 끈과 구슬이 지나간다.
  jobawi(m) {
    const silk: Vec=[56,48,82], trim: Vec=[198,62,70], jade: Vec=[96,170,140], coral: Vec=[232,112,96];
    // 앞은 이마에서 멈추고 옆은 귀 아래까지 내려와 볼을 감싼다.
    m.grid(48,12,(u,v)=>{
      const a=u*Math.PI*2, sn=Math.sin(a), cs=Math.cos(a), low=top-.12-.30*sn*sn*(cs<.3?1:.55);
      // 머리 달걀의 단면을 따라 감싸고 조금 띄운다.
      const y=low+(top+.12-low)*v, fit=Math.sqrt(Math.max(.12,1-((y-1.53)/.6)**2)), puff=.05+.03*Math.sin(Math.PI*v);
      return [(.63*fit+puff)*sn,y,mid+(.51*fit+puff)*cs,sn,.2,cs,...(v<.12||v>.88?trim:silk)];
    });
    const over: Vec[]=[];
    for(let i=0;i<=8;i++){const a=Math.PI*i/8; over.push([0,top+.06+.12*Math.sin(a),mid+.31*Math.cos(a)]);}
    m.tube(over,()=>.022,()=>trim,26,8);
    m.egg([0,top+.02,mid+.38],[.07,.07,.045],coral,14,10);
    for(const s of [-1,1]) m.egg([s*.12,top-.03,mid+.37],[.04,.04,.03],jade,10,8);
    m.tube([[0,top+.04,mid-.33],[0,top-.14,mid-.40],[0,top-.32,mid-.42]],t=>.03*(1-.4*t),()=>trim,14,8);
    m.egg([0,top-.36,mid-.42],[.05,.07,.05],coral,12,8);
  },
};
