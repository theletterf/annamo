/* GLSL to words: takes out comments, follows #include, #if and #define, and leaves a flat list of tokens for parse.js. */
import {evaluate,Reader} from './parse.js';

const WORD=/\s*(0[xX][\da-fA-F]+u?|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?[fFuU]?|[A-Za-z_]\w*|<<=|>>=|\+\+|--|\+=|-=|\*=|\/=|%=|&=|\|=|\^=|<=|>=|==|!=|&&|\|\||\^\^|<<|>>|[^\s\w])/y;
export function words(line){
  const out=[];
  WORD.lastIndex=0;
  for(let m;(m=WORD.exec(line));) out.push(m[1]);
  return out;
}

// The arguments of a macro that stands at `i`, and where they end.
function argumentsAt(list,i){
  const args=[[]];
  let depth=0;
  for(let j=i;j<list.length;j++){
    const w=list[j];
    if(w==='(' && depth++===0) continue;
    if(w===')' && --depth===0) return [args,j];
    if(w===',' && depth===1) args.push([]); else args.at(-1).push(w);
  }
  return null;
}
function expand(list,macros,busy=new Set()){
  const out=[];
  for(let i=0;i<list.length;i++){
    const w=list[i], macro=busy.has(w) ? undefined : macros.get(w);
    if(!macro){ out.push(w); continue; }
    const found=macro.params && list[i+1]==='(' ? argumentsAt(list,i+1) : null;
    if(macro.params && !found){ out.push(w); continue; }
    const body=found ? macro.body.flatMap(b=>{ const k=macro.params.indexOf(b); return k<0 ? [b] : found[0][k]; }) : macro.body;
    out.push(...expand(body,macros,new Set(busy).add(w)));
    if(found) i=found[1];
  }
  return out;
}

function condition(text,macros){
  const plain=text.replace(/defined\s*\(?\s*(\w+)\s*\)?/g,(_,n)=>macros.has(n)?'1':'0');
  const list=expand(words(plain),macros).map(w=>/^[A-Za-z_]/.test(w)?'0':w);
  return !!evaluate(new Reader(list).expression());
}

/** \`chunks\` holds what #include names; one it does not hold is left out. \`defines\` is a plain object. */
export function preprocess(source,chunks,defines={}){
  const macros=new Map(), out=[], open=[];
  const define=text=>{
    const m=/^(\w+)(\(([^)]*)\))?\s*(.*)$/s.exec(text);
    if(m) macros.set(m[1],{params:m[2] && m[3].split(',').map(s=>s.trim()),body:words(m[4])});
  };
  for(const [k,v] of Object.entries(defines)) define(`${k} ${v===true?'':v}`);
  const live=()=>open.every(o=>o.on);
  const branch=on=>{ const o=open.at(-1); o.on=!o.done && on; o.done||=o.on; };
  const orders={
    ifdef:t=>{ open.push({done:false}); branch(macros.has(t)); },
    ifndef:t=>{ open.push({done:false}); branch(!macros.has(t)); },
    if:t=>{ const outer=live(); open.push({done:false}); branch(outer && condition(t,macros)); },
    elif:t=>branch(!open.at(-1).done && condition(t,macros)),
    else:()=>branch(true),
    endif:()=>open.pop(),
    define:t=>{ if(live()) define(t); },
    undef:t=>{ if(live()) macros.delete(t); },
    include:t=>{ if(live()) read(chunks[/<\s*(.+?)\s*>/.exec(t)?.[1]] ?? ''); },
  };
  function read(text){
    const lines=text.replace(/\/\*[\s\S]*?\*\//g,' ').replace(/\/\/[^\n]*/g,'').replace(/\\\n/g,' ').split('\n');
    for(const line of lines){
      const order=/^\s*#\s*(\w+)\s*(.*?)\s*$/.exec(line);
      if(order) orders[order[1]]?.(order[2]);
      else if(live()) out.push(...expand(words(line),macros));
    }
  }
  read(source);
  return out;
}
