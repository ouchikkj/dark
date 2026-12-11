const cache = new Map();

// Trace the half-opacity isoline, interpolating where it crosses each pixel edge.
export function traceAlpha(alpha, width, height) {
  const sample=(x,y)=>x<0 || y<0 || x>=width || y>=height ? 0 : alpha[(y*width+x)*4+3];
  if ([0,width-1].every(x=>[0,height-1].every(y=>sample(x,y)>127))) return [];
  const nodes=new Map();
  function vertex(x,y,vertical,a,b) {
    const key=((y+1)*(width+2)+x+1)*2+Number(vertical);
    if (!nodes.has(key)) {
      const t=(127.5-a)/(b-a);
      nodes.set(key,{x:x+.5+(vertical?0:t),y:y+.5+(vertical?t:0),links:[]});
    }
    return nodes.get(key);
  }
  for(let y=-1;y<height;y++) for(let x=-1;x<width;x++) {
    const a=sample(x,y), b=sample(x+1,y), c=sample(x+1,y+1), d=sample(x,y+1);
    const crosses=(p,q)=>(p>127)!==(q>127);
    const edges=[];
    if(crosses(a,b)) edges.push(vertex(x,y,false,a,b));
    if(crosses(b,c)) edges.push(vertex(x+1,y,true,b,c));
    if(crosses(d,c)) edges.push(vertex(x,y+1,false,d,c));
    if(crosses(a,d)) edges.push(vertex(x,y,true,a,d));
    if(edges.length===4 && a>127) edges.push(edges.shift());
    for(let i=0;i<edges.length;i+=2){
      edges[i].links.push(edges[i+1]); edges[i+1].links.push(edges[i]);
    }
  }
  const commands=[];
  for(const start of nodes.values()){
    if(start.visited) continue;
    let current=start;
    do {
      commands.push([current===start?0:1,current.x,current.y]);
      current.visited=true;
      current=current.links.find(point=>!point.visited);
    } while(current);
    commands.push([5]);
  }
  return commands;
}

export function getContour(url, refresh) {
  if (cache.has(url)) return cache.get(url);
  cache.set(url,null);
  const image=new Image();
  image.crossOrigin='anonymous';
  image.onload=()=>{
    try {
      const factor=256/Math.max(image.naturalWidth,image.naturalHeight);
      const w=Math.max(1,Math.round(image.naturalWidth*factor)), h=Math.max(1,Math.round(image.naturalHeight*factor));
      const canvas=document.createElement('canvas');
      canvas.width=w; canvas.height=h;
      const ctx=canvas.getContext('2d');
      ctx.drawImage(image,0,0,w,h);
      const commands=traceAlpha(ctx.getImageData(0,0,w,h).data,w,h);
      cache.set(url,{commands,w,h});
      refresh();
    } catch { /* The contact shadow also works with restricted images. */ }
  };
  image.src=url;
  return null;
}
