if(!Object.fromEntries)Object.fromEntries=pairs=>pairs.reduce((o,a)=>{o[a[0]]=a[1];return o},{})
if(!Array.prototype.flatMap)Object.defineProperty(Array.prototype,'flatMap',{value:function(f){return [].concat(...this.map(f))}})
;
