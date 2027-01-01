/* The tree of parse.js, written out as WGSL. Every name gets a letter in front, so that none meets a word of WGSL or a name of
   three.js: l_ for a local, g_ for what a whole shader shares, f_ for a function, S_ for a struct. What comes from outside is left
   as @U{name}, @T{name} and @S{name}, for bridge.js to fill in once three.js has named its bindings. */
import {Reader,evaluate} from './parse.js';
import {picture,isSampler,isMatrix,isArray,element,width,scalar,vector,shape,wgsl} from './types.js';
import {BUILT,POLYFILL} from './built.js';

const SAME=/^(mix|min|max|clamp|step|smoothstep|mod|pow)$/;
const GIVEN={gl_FragCoord:'vec4',gl_FrontFacing:'bool',gl_PointCoord:'vec2',gl_FragColor:'vec4',gl_Position:'vec4',gl_PointSize:'float',gl_VertexID:'int',gl_InstanceID:'int'};
const truthy=op=>['==','!=','<','>','<=','>=','&&','||','^^'].includes(op);

export class Emitter{
  constructor(found,{stage,given={},looks={}}){
    this.found=found; this.stage=stage; this.given={...GIVEN,...given};
    this.looks=looks; this.output=[...found.globals].find(([,g])=>g.kind==='out')?.[0] ?? 'gl_FragColor';
    this.uniforms=new Map(); this.inputs=new Map(); this.varyings=new Map();
    this.shared=new Map(); this.consts=[]; this.made=new Map(); this.polyfills=new Map(); this.structs=new Set();
    this.scopes=[]; this.lines=[]; this.count=0; this.changed=new Set();
  }

  // ---- lines
  put(s){ this.lines.push(s); }
  /** What \`work\` writes, apart from the lines written so far. */
  aside(work){
    const was=this.lines;
    this.lines=[];
    try{ const value=work(); return [this.lines,value]; } finally{ this.lines=was; }
  }
  fresh(type,value){
    const name=`t_${this.count++}`;
    this.put(value===undefined ? `var ${name}:${wgsl(type)};` : `var ${name}:${wgsl(type)}=${value};`);
    return name;
  }
  within(work){ this.scopes.push(new Map()); try{ return work(); } finally{ this.scopes.pop(); } }

  // ---- names
  lookup(n){
    for(let i=this.scopes.length;i--;) if(this.scopes[i].has(n)) return this.scopes[i].get(n);
    return this.#global(n);
  }
  #global(n){
    const g=this.found.globals.get(n);
    if(g) return this.#declared(n,g);
    if(this.shared.has(n)) return {type:this.shared.get(n),ref:`g_${n}`};
    const type=this.given[n];
    if(!type) throw Error(`GLSL: nobody knows ${n}`);
    this.inputs.set(n,type);
    return this.share(n,type);
  }
  share(n,type){ this.shared.set(n,type); this.useStruct(type); return {type,ref:`g_${n}`}; }
  #declared(n,g){
    if(g.kind==='uniform'){ this.uniforms.set(n,g.type); return {type:g.type,ref:isSampler(g.type)?`@T{${n}}`:`@U{${n}}`,sampler:`@S{${n}}`,uniform:true,look:this.looks[n]}; }
    if(g.kind==='const') return this.#constant(n,g);
    if(g.kind==='varying' || g.kind==='in' && this.stage==='fragment') this.varyings.set(n,{type:g.type,flat:g.flat});
    if(g.kind==='attribute' || g.kind==='in' && this.stage==='vertex') this.inputs.set(n,g.type);
    return this.share(n,g.type);
  }
  #constant(n,g){
    if(!this.made.has(n)){
      this.made.set(n,true);
      const [,e]=this.aside(()=>this.expression(g.value));
      this.consts.push(`const g_${n}:${wgsl(g.type)}=${this.turn(e,g.type)};`);
    }
    return {type:g.type,ref:`g_${n}`};
  }
  useStruct(type){
    const name=isArray(type)?element(type):type;
    if(this.found.structs.has(name)) this.structs.add(name);
  }

  // ---- expressions: each gives {s,t}
  expression(e){ return this[`e_${e.k}`](e); }
  e_num({v,t}){
    const s=v.replace(/[fF]$/,'');
    if(t==='int') return {s,t};
    if(t==='uint') return {s:s.replace(/U$/,'u'),t};
    return {s:/^0[xX]/.test(s)||/[.eE]/.test(s)?s:`${s}.0`,t};
  }
  e_bool({v}){ return {s:v,t:'bool'}; }
  e_id({n}){ const f=this.lookup(n); return {s:f.ref,t:f.type,sampler:f.sampler,uniform:f.uniform,look:f.look}; }
  e_seq({a,b}){ this.effect(a); return this.expression(b); }
  e_array({t,args}){
    const list=args.map(a=>this.turn(this.expression(a),t));
    return {s:`array<${wgsl(t)},${list.length}>(${list.join()})`,t:`${t}[${list.length}]`};
  }
  e_mem({a,n}){
    const o=this.expression(a), fields=this.found.structs.get(o.t);
    if(fields){ this.useStruct(o.t); return {s:`${o.s}.${n}`,t:fields.get(n)}; }
    if(n==='length') return {s:/\[(\d+)\]$/.exec(o.t)[1],t:'int'};
    const letters=n.replace(/[stpq]/g,c=>'xyzw'['stpq'.indexOf(c)]);
    if(width(o.t)===1) return {s:`vec${n.length}(${o.s})`,t:vector(o.t,n.length)};
    return {s:`${o.s}.${letters}`,t:vector(scalar(o.t),n.length)};
  }
  e_idx({a,i}){
    const o=this.expression(a), at=this.expression(i).s;
    if(isArray(o.t)){
      const t=element(o.t), part={1:'.x',2:'.xy',3:'.xyz'}[width(t)] ?? '';
      return {s:`${o.s}[${at}]${o.uniform?part:''}`,t}; // a uniform array keeps each of its entries in four numbers
    }
    return {s:`${o.s}[${at}]`,t:isMatrix(o.t)?vector('float',shape(o.t)[1]):scalar(o.t)};
  }
  e_un({op,a}){ const o=this.expression(a); return op==='+' ? o : {s:`(${op}${o.s})`,t:o.t}; }
  e_step(e){
    const {a,op,before}=e, o=this.expression(a), one=scalar(o.t)==='float'?'1.0':'1';
    if(before){ this.put(`${o.s}=${o.s}${op[0]}${one};`); return o; }
    const old=this.fresh(o.t,o.s);
    this.put(`${o.s}=${o.s}${op[0]}${one};`);
    return {s:old,t:o.t};
  }
  e_bin({op,a,b}){
    const l=this.expression(a), r=this.expression(b);
    return this.join(op,l,r);
  }
  join(op,l,r){
    if(op==='^^') return {s:`(${l.s}!=${r.s})`,t:'bool'};
    if((op==='==' || op==='!=') && (width(l.t)>1 || isMatrix(l.t))) return {s:`${op==='=='?'all':'any'}(${l.s}${op}${r.s})`,t:'bool'};
    if(truthy(op)) return {s:`(${l.s}${op}${r.s})`,t:'bool'};
    if(op==='<<' || op==='>>') return {s:`(${l.s}${op}${width(r.t)>1?wgsl(vector('uint',width(r.t))):'u32'}(${r.s}))`,t:l.t};
    if(isMatrix(l.t) && width(r.t)===1 && op==='/') return {s:`(${l.s}*(1.0/${r.s}))`,t:l.t};
    return {s:`(${l.s}${op}${r.s})`,t:product(op,l.t,r.t)};
  }
  e_cond({c,a,b}){
    const ask=this.expression(c).s;
    const [first,x]=this.aside(()=>this.expression(a)), [second,y]=this.aside(()=>this.expression(b));
    const simple=!first.length && !second.length && width(x.t) && !/[a-zA-Z]\w*\(/.test((x.s+y.s).replace(/vec\d<\w+>\(|[fiu]32\(/g,'('));
    if(simple) return {s:`select(${y.s},${x.s},${ask})`,t:x.t};
    const out=this.fresh(x.t);
    this.put(`if(${ask}){`);
    for(const l of [...first,`${out}=${x.s};`,'} else {',...second,`${out}=${y.s};`,'}']) this.put(l);
    return {s:out,t:x.t};
  }
  e_assign({op,a,b}){
    const to=this.expression(a), from=this.expression(b);
    const value=op==='=' ? from : this.join(op.slice(0,-1),to,from);
    this.store(a,to,value.s);
    return to;
  }
  // WGSL does not write to two letters at once.
  store(a,to,value){
    if(a.k==='mem' && !this.found.structs.size && a.n.length===1 || a.k!=='mem' || !this.swizzles(a)){ this.put(`${to.s}=${value};`); return; }
    const base=this.expression(a.a).s, part=this.fresh(to.t,value), letters=a.n.replace(/[stpq]/g,c=>'xyzw'['stpq'.indexOf(c)]).replace(/[rgba]/g,c=>'xyzw'['rgba'.indexOf(c)]);
    [...letters].forEach((c,i)=>this.put(`${base}.${c}=${part}.${'xyzw'[i]};`));
  }
  swizzles(a){ return a.n.length>1 && !this.found.structs.has(this.expression(a.a).t); }
  effect(e){
    if(e.k==='seq'){ this.effect(e.a); this.effect(e.b); return; }
    if(e.k==='step'){ this.expression({...e,before:true}); return; }
    const {s,t}=this.expression(e);
    if(e.k==='call') this.put(t==='void' ? `${s};` : `_=${s};`);
  }

  /** The same value in another kind: GLSL's constructors turn numbers into each other on the way. */
  turn(o,t){
    if(o.t===t || !width(t) || !width(o.t)) return o.s;
    if(scalar(o.t)===scalar(t)) return width(o.t)===1 ? `${wgsl(t)}(${o.s})` : `${o.s}.${'xyzw'.slice(0,width(t))}`;
    return `${wgsl(t)}(${o.s})`;
  }

  // ---- calls
  e_call(e){
    const own=this.found.functions.get(e.f);
    if(own && e.f!=='main') return this.ours(e,own);
    const args=e.args.map(a=>this.expression(a));
    if(width(e.f) || isMatrix(e.f)) return {s:this.make(e.f,args),t:e.f};
    if(this.found.structs.has(e.f)){ this.useStruct(e.f); return {s:`S_${e.f}(${args.map(a=>a.s).join()})`,t:e.f}; }
    const act=BUILT[e.f];
    if(!act) throw Error(`GLSL: no function ${e.f}`);
    return act(this,SAME.test(e.f) ? this.alike(args) : args);
  }
  /** mix(vec3,vec3,float) and the like: WGSL wants all of one size. */
  alike(args){
    const most=args.reduce((m,a)=>width(a.t)>width(m.t)?a:m);
    return args.map(a=>width(a.t)===width(most.t) ? a : {s:`${wgsl(most.t)}(${a.s})`,t:most.t});
  }
  make(type,args){
    if(isMatrix(type)) return this.matrix(type,args);
    const n=width(type), s=scalar(type);
    if(args.length===1) return this.turn(args[0],type);
    let left=n;
    const parts=[];
    for(const a of args){
      const w=Math.min(width(a.t),left);
      if(!w) break;
      left-=w;
      parts.push(this.turn(a,vector(s,w)));
    }
    return `${wgsl(type)}(${parts.join()})`;
  }
  matrix(type,args){
    const [c,r]=shape(type), [a]=args;
    if(args.length>1) return `${wgsl(type)}(${args.map(x=>width(x.t)===1?this.turn(x,'float'):x.s).join()})`;
    const columns=Array.from({length:c},(_,i)=>i);
    if(!isMatrix(a.t)) return `${wgsl(type)}(${columns.flatMap(i=>columns.map(j=>i===j?a.s:'0.0')).join()})`;
    if(a.t===type) return a.s;
    const m=this.fresh(a.t,a.s);
    return `${wgsl(type)}(${columns.map(i=>`${m}[${i}].${'xyzw'.slice(0,r)}`).join()})`;
  }
  polyfill(name,types){
    const key=`p_${name}_${types.join('_')}`;
    if(!this.polyfills.has(key)) this.polyfills.set(key,POLYFILL[name](key,types.map(wgsl)));
    return key;
  }
  ours(e,same){
    const args=e.args.map(a=>this.expression(a));
    const f=same.length===1 ? same[0] : same.find(x=>x.params.length===args.length && x.params.every((p,i)=>p.type===args[i].t)) ?? same.find(x=>x.params.length===args.length);
    // A function that looks at a picture is written once for each kind of picture it is handed.
    const looks=f.params.map((p,i)=>isSampler(p.type) ? args[i].look ?? '' : ''), kind=looks.filter(Boolean).map(l=>`_${l}`).join('');
    const name=(same.length===1 ? `f_${f.name}` : `f_${f.name}_${f.params.map(p=>p.type.replace(/\W/g,'')).join('_')}`)+kind;
    this.write(f,name,looks);
    const back=[], given=f.params.map((p,i)=>{
      if(isSampler(p.type)) return `${args[i].s},${args[i].sampler}`;
      if(!p.out) return args[i].s;
      const t=this.fresh(p.type,args[i].s);
      back.push([e.args[i],args[i],t]);
      return `&${t}`;
    });
    const call=`${name}(${given.join()})`;
    if(!back.length) return {s:call,t:f.type};
    let out={s:'',t:'void'};
    if(f.type==='void') this.put(`${call};`); else out={s:this.fresh(f.type,call),t:f.type};
    for(const [tree,to,t] of back) this.store(tree,to,t);
    return f.type==='void' ? {s:'_done()',t:'void'} : out;
  }

  // ---- functions
  write(f,name,looks=[]){
    if(this.made.has(name)) return;
    this.made.set(name,'');
    const scopes=this.scopes;
    this.scopes=[];
    this.useStruct(f.type);
    const [lines]=this.aside(()=>this.within(()=>{
      const tree=new Reader(f.body.slice(1),this.found.types,this.found.known).block();
      const written=assigned(tree), heads=f.params.map((p,i)=>this.parameter(p,written,looks[i]));
      this.within(()=>tree.list.forEach(s=>this.statement(s)));
      f.head=heads.join();
    }));
    this.scopes=scopes;
    this.made.set(name,`fn ${name}(${f.head})${f.type==='void'?'':`->${wgsl(f.type)}`}{\n${lines.join('\n')}\n}`);
  }
  parameter(p,written,look){
    const l=`l_${p.name}`, scope=this.scopes.at(-1);
    this.useStruct(p.type);
    if(isSampler(p.type)){ scope.set(p.name,{type:p.type,ref:l,sampler:`${l}_s`,look}); return `${l}:${picture(p.type,look)},${l}_s:sampler`; }
    if(p.out){ scope.set(p.name,{type:p.type,ref:`(*${l})`}); return `${l}:ptr<function,${wgsl(p.type)}>`; }
    scope.set(p.name,{type:p.type,ref:l});
    if(!written.has(p.name)) return `${l}:${wgsl(p.type)}`;
    this.put(`var ${l}=${l}_in;`);
    return `${l}_in:${wgsl(p.type)}`;
  }

  // ---- statements
  statement(s){ this[`s_${s.k}`](s); }
  s_block({list}){ if(!list.length) return; this.put('{'); this.within(()=>list.forEach(s=>this.statement(s))); this.put('}'); }
  s_word({w}){ this.put(`${w};`); }
  s_do({e}){ this.effect(e); }
  s_return({e}){ this.put(e ? `return ${this.expression(e).s};` : 'return;'); }
  s_decl({marks,items}){
    for(const {name,type,value} of items){
      this.useStruct(type);
      const first=value && this.turn(this.expression(value),type);
      if(!this.scopes.length){ // a local of main(), which every part of it may ask for later
        const {ref}=this.share(name,type);
        if(first) this.put(`${ref}=${first};`);
        continue;
      }
      this.scopes.at(-1).set(name,{type,ref:`l_${name}`});
      this.put(`${marks.has('const')&&first?'let':'var'} l_${name}:${wgsl(type)}${first?`=${first}`:''};`);
    }
  }
  s_if({c,a,b}){
    this.put(`if(${this.expression(c).s}){`);
    this.within(()=>this.statement(a));
    if(b){ this.put('} else {'); this.within(()=>this.statement(b)); }
    this.put('}');
  }
  s_for({first,c,after,body}){
    this.put('{');
    this.within(()=>{
      if(first) first.k==='block' ? first.list.forEach(s=>this.statement(s)) : this.statement(first);
      this.put('loop {');
      if(c){ const ask=this.expression(c).s; this.put(`if(!(${ask})){ break; }`); }
      this.within(()=>this.statement(body));
      if(after){ this.put('continuing {'); this.effect(after); this.put('}'); }
      this.put('}');
    });
    this.put('}');
  }
  s_until({c,body}){ this.put('loop {'); this.within(()=>this.statement(body)); this.put('continuing {'); this.put(`break if !(${this.expression(c).s});`); this.put('} }'); }

  /** main(), cut where the text says annamo_cut(); each part becomes a function of its own. */
  main(){
    const [f]=this.found.functions.get('main');
    const tree=new Reader(f.body.slice(1),this.found.types,this.found.known).block();
    const parts=[[]];
    for(const s of tree.list) if(s.k==='do' && s.e.f==='annamo_cut') parts.push([]); else parts.at(-1).push(s);
    // A bare return ends only its own part.
    const names=parts.map((list,i)=>{
      const [lines]=this.aside(()=>list.forEach(s=>this.statement(s)));
      this.made.set(`main_${i}`,`fn main_${i}(){\n${lines.join('\n')}\n}`);
      return lines.length ? `main_${i}` : null;
    });
    const structs=[...this.structs].map(n=>`struct S_${n} {\n${[...this.found.structs.get(n)].map(([k,t])=>`${k}:${wgsl(t)}`).join(',\n')}\n}`);
    const shared=[...this.shared].map(([n,t])=>`var<private> g_${n}:${wgsl(t)};`);
    const code=[...structs,...this.consts,...shared,...this.polyfills.values(),...[...this.made.values()].filter(v=>typeof v==='string')].join('\n').replace(/\n_done\(\);/g,'');
    return {code,parts:names,uniforms:this.uniforms,inputs:this.inputs,varyings:this.varyings,shared:this.shared,output:this.output};
  }
}

// What multiplying gives, where the sides differ.
function product(op,l,r){
  if(op==='*' && isMatrix(l) && isMatrix(r)) return l;
  if(op==='*' && isMatrix(l) && width(r)>1) return vector('float',shape(l)[1]);
  if(op==='*' && width(l)>1 && isMatrix(r)) return vector('float',shape(r)[0]);
  if(isMatrix(l) || isMatrix(r)) return isMatrix(l) ? l : r;
  return width(l)>=width(r) ? l : r;
}
function rootOf(tree){ let a=tree; while(a.a) a=a.a; return a.n; }
function handedOn(tree){ let b=tree; while(b.a && (b.k==='mem' || b.k==='idx')) b=b.a; return b.k==='id' ? b.n : undefined; }
function written(tree){
  if(tree.k==='assign' || tree.k==='step') return [rootOf(tree.a)];
  return tree.k==='call' ? tree.args.map(handedOn) : []; // handed on as an out parameter it may be written to as well
}
// Names that are written to somewhere in a function: a parameter of WGSL cannot be.
function assigned(tree,out=new Set()){
  if(!tree || typeof tree!=='object') return out;
  for(const name of written(tree)) if(name) out.add(name);
  for(const v of Object.values(tree)) if(v && typeof v==='object' && !(v instanceof Set)) assigned(v,out);
  return out;
}
export {evaluate};
