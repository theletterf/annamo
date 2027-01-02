/* GLSL words to a tree, as much of the language as the game and three.js write. emit.js turns the tree into WGSL. */
const PLAIN=/^(void|bool|int|uint|float|[iub]?vec[234]|mat[234](x[234])?|[iu]?sampler(2D|3D|Cube|2DArray)|sampler2DShadow)$/;
const MARKS=new Set(['highp','mediump','lowp','const','in','out','inout','flat','smooth','centroid','uniform','varying','attribute','invariant']);
const LEVELS=[['||'],['^^'],['&&'],['|'],['^'],['&'],['==','!='],['<','>','<=','>='],['<<','>>'],['+','-'],['*','/','%']];
const ASSIGN=new Set(['=','+=','-=','*=','/=','%=','&=','|=','^=','<<=','>>=']);

const DO={'||':(a,b)=>a||b,'&&':(a,b)=>a&&b,'==':(a,b)=>a===b,'!=':(a,b)=>a!==b,'<':(a,b)=>a<b,'>':(a,b)=>a>b,'<=':(a,b)=>a<=b,'>=':(a,b)=>a>=b,
  '+':(a,b)=>a+b,'-':(a,b)=>a-b,'*':(a,b)=>a*b,'/':(a,b)=>Math.trunc(a/b),'%':(a,b)=>a%b};
/** What a constant whole number comes to: the size of an array, or the question of an #if. */
export function evaluate(e,known={}){
  if(e.k==='num') return Number.parseFloat(e.v);
  if(e.k==='id') return known[e.n] ?? 0;
  if(e.k==='un') return e.op==='!' ? Number(!evaluate(e.a,known)) : e.op==='-' ? -evaluate(e.a,known) : evaluate(e.a,known);
  if(e.k==='bin') return Number(DO[e.op](evaluate(e.a,known),evaluate(e.b,known)));
  return 0;
}

export class Reader{
  constructor(list,structs=new Set(),known={}){ this.list=list; this.i=0; this.structs=structs; this.known=known; }
  get now(){ return this.list[this.i]; }
  ahead(n=1){ return this.list[this.i+n]; }
  take(w){ if(this.now!==w) return false; this.i++; return true; }
  need(w){ if(!this.take(w)) throw Error(`GLSL: expected ${w} at "${this.list.slice(Math.max(0,this.i-8),this.i+6).join(' ')}"`); }
  next(){ return this.list[this.i++]; }
  isType(w){ return PLAIN.test(w) || this.structs.has(w); }

  // Expressions.
  expression(){
    let e=this.assignment();
    while(this.take(',')) e={k:'seq',a:e,b:this.assignment()};
    return e;
  }
  assignment(){
    const a=this.ternary();
    if(!ASSIGN.has(this.now)) return a;
    const op=this.next();
    return {k:'assign',op,a,b:this.assignment()};
  }
  ternary(){
    const c=this.binary(0);
    if(!this.take('?')) return c;
    const a=this.assignment();
    this.need(':');
    return {k:'cond',c,a,b:this.assignment()};
  }
  binary(level){
    if(level===LEVELS.length) return this.unary();
    let a=this.binary(level+1);
    while(LEVELS[level].includes(this.now)){ const op=this.next(); a={k:'bin',op,a,b:this.binary(level+1)}; }
    return a;
  }
  unary(){
    if(['-','+','!','~'].includes(this.now)) return {k:'un',op:this.next(),a:this.unary()};
    if(['++','--'].includes(this.now)) return {k:'step',op:this.next(),a:this.unary(),before:true};
    return this.postfix(this.primary());
  }
  postfix(e){
    for(;;){
      if(this.take('.')) e={k:'mem',a:e,n:this.next()};
      else if(this.take('[')){ const i=this.expression(); this.need(']'); e={k:'idx',a:e,i}; }
      else if(this.now==='++' || this.now==='--') e={k:'step',op:this.next(),a:e};
      else return e;
    }
  }
  primary(){
    if(this.take('(')){ const e=this.expression(); this.need(')'); return e; }
    const w=this.next();
    if(/^[\d.]/.test(w)) return {k:'num',v:w,t:/[uU]$/.test(w)?'uint':/^0[xX]|^\d+$/.test(w)?'int':'float'};
    if(w==='true' || w==='false') return {k:'bool',v:w};
    if(this.isType(w) && this.now==='['){ const size=this.size(); return {k:'array',t:w,args:this.args(),size}; }
    if(this.now==='(') return {k:'call',f:w,args:this.args()};
    return {k:'id',n:w};
  }
  args(){
    const out=[];
    this.need('(');
    if(this.take(')')) return out;
    do{ if(this.now==='void' && this.ahead()===')') this.i++; else out.push(this.assignment()); } while(this.take(','));
    this.need(')');
    return out;
  }
  /** [3] gives 3, [] gives 0, nothing gives null. */
  size(){
    if(!this.take('[')) return null;
    if(this.take(']')) return 0;
    const n=evaluate(this.expression(),this.known);
    this.need(']');
    return n;
  }

  // Declarations.
  marks(){
    const out=new Set();
    while(MARKS.has(this.now) || this.now==='layout'){
      if(this.take('layout')){ while(!this.take(')')) this.i++; } else out.add(this.next());
    }
    return out;
  }
  /** What follows the type: names, sizes and first values. */
  names(type,marks){
    const out=[], all=this.size();
    do{
      const name=this.next(), own=this.size() ?? all;
      const value=this.take('=') ? this.assignment() : null;
      const size=own===0 ? value?.args.length ?? 0 : own;
      out.push({name,type:size===null?type:`${type}[${size}]`,value});
      if(marks.has('const') && value && size===null && /^u?int$/.test(type)) this.known[name]=evaluate(value,this.known);
    } while(this.take(','));
    this.need(';');
    return {k:'decl',marks,items:out};
  }

  // Statements.
  statement(){
    if(this.take(';')) return {k:'block',list:[]};
    const act=ACTS[this.now];
    if(act && Object.hasOwn(ACTS,this.now)){ this.i++; return act(this); }
    if(MARKS.has(this.now) || this.isType(this.now) && /^[A-Za-z_]|^\[/.test(this.ahead())){
      const marks=this.marks();
      return this.names(this.next(),marks);
    }
    const e=this.expression();
    this.need(';');
    return {k:'do',e};
  }
  block(){
    const list=[];
    while(!this.take('}')) list.push(this.statement());
    return {k:'block',list};
  }
  parameters(){
    const out=[];
    this.need('(');
    while(!this.take(')')){
      const marks=this.marks(), type=this.next();
      if(type!=='void'){
        const all=this.size(), name=/^\w/.test(this.now) && this.now!==',' ? this.next() : '_', size=this.size() ?? all;
        out.push({name,type:size===null?type:`${type}[${size}]`,out:marks.has('out') || marks.has('inout')});
      }
      this.take(',');
    }
    return out;
  }
  skipBraces(){
    const from=this.i;
    let depth=0;
    do{ const w=this.next(); depth+=w==='{' ? 1 : w==='}' ? -1 : 0; } while(depth);
    return this.list.slice(from,this.i);
  }
}

function choice(r){
  r.need('('); const c=r.expression(); r.need(')');
  const a=r.statement();
  return {k:'if',c,a,b:r.take('else') ? r.statement() : null};
}
function loop(r){
  r.need('('); const first=r.statement();
  const c=r.now===';' ? null : r.expression(); r.need(';');
  const after=r.now===')' ? null : r.expression(); r.need(')');
  return {k:'for',first,c,after,body:r.statement()};
}
const ACTS={
  '{':r=>r.block(),
  if:choice,
  for:loop,
  while(r){ r.need('('); const c=r.expression(); r.need(')'); return {k:'for',first:null,c,after:null,body:r.statement()}; },
  do(r){ const body=r.statement(); r.need('while'); r.need('('); const c=r.expression(); r.need(')'); r.need(';'); return {k:'until',c,body}; },
  return(r){ const e=r.now===';' ? null : r.expression(); r.need(';'); return {k:'return',e}; },
  break(r){ r.need(';'); return {k:'word',w:'break'}; },
  continue(r){ r.need(';'); return {k:'word',w:'continue'}; },
  discard(r){ r.need(';'); return {k:'word',w:'discard'}; },
};

/** A whole shader: its structs, globals and functions. Bodies stay words until somebody calls for them, since most of three.js's are never used. */
export function outline(list){
  const r=new Reader(list), found={structs:new Map(),globals:new Map(),functions:new Map(),known:r.known,types:r.structs};
  while(r.i<list.length){
    if(r.take(';')) continue;
    if(r.take('precision')){ while(!r.take(';')) r.i++; continue; }
    if(r.take('struct')) struct(r,found); else declared(r,found);
  }
  return found;
}
function struct(r,found){
  const name=r.next(), fields=new Map();
  r.structs.add(name);
  r.need('{');
  while(!r.take('}')){
    const marks=r.marks();
    for(const f of r.names(r.next(),marks).items) fields.set(f.name,f.type);
  }
  found.structs.set(name,fields);
  if(r.now!==';') for(const g of r.names(name,new Set()).items) found.globals.set(g.name,{...g,kind:'plain'}); else r.i++;
}
const kindOf=marks=>['uniform','varying','attribute','const','in','out'].find(k=>marks.has(k)) ?? 'plain';
function declared(r,found){
  const marks=r.marks(), type=r.next();
  if(/^\w/.test(r.now) && r.ahead()==='('){
    const name=r.next(), params=r.parameters();
    if(r.take(';')) return;
    const body=r.skipBraces(), same=found.functions.get(name) ?? [];
    // Said twice, the later one counts.
    const key=params.map(p=>p.type).join(), at=same.findIndex(f=>f.key===key), f={name,type,params,body,key};
    if(at<0) same.push(f); else same[at]=f;
    found.functions.set(name,same);
    return;
  }
  for(const g of r.names(type,marks).items) found.globals.set(g.name,{...g,kind:kindOf(marks),flat:marks.has('flat')});
}
