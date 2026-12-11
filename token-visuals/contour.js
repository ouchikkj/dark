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

// Integrate shadows cast by different parts of a broad overhead light.
function groundShadow(ctx,w,h) {
  const pixels=ctx.getImageData(0,0,w,h).data;
  const outline=traceAlpha(pixels,w,h);
  if (!outline.length) return [];
  let floor=0;
  for(const command of outline) if(command.length>1) floor=Math.max(floor,command[2]);
  // Estimate the support plane separately under each shoe, including staggered feet.
  const supports=[];
  for(let x=0;x<w;x++){
    for(let y=Math.min(h-1,Math.floor(floor));y>=floor-h*.13;y--){
      if(pixels[(y*w+x)*4+3]>=128){supports.push({x,y:y+.5});break;}
    }
  }
  const baseline=Array.from({length:w},(_,x)=>{
    const nearest=supports.reduce((best,p)=>!best||Math.abs(p.x-x)<Math.abs(best.x-x)?p:best,null);
    return nearest?.y??floor;
  });
  const pad=Math.ceil(h*.24)+4;
  const canvas=document.createElement('canvas');
  canvas.width=w+pad*2; canvas.height=h+pad*2;
  const surface=canvas.getContext('2d',{willReadFrequently:true});
  surface.globalCompositeOperation='lighter';
  const samples=36;
  surface.globalAlpha=1/samples;
  for(let i=0;i<samples;i++){
    const radius=Math.sqrt((i+.5)/samples), angle=i*2.39996323;
    const drift=.016+.05*radius*Math.cos(angle);
    const depth=.052+.04*radius*Math.sin(angle);
    for(let x=0;x<w;){
      const foot=baseline[x];
      let end=x+1;
      while(end<w && baseline[end]===foot) end++;
      surface.setTransform(1,0,-drift,-depth,pad+foot*drift,pad+foot*(1+depth));
      surface.drawImage(ctx.canvas,x,0,end-x,h,x,0,end-x,h);
      x=end;
    }
  }
  return maskBands(surface,pad,[16,52,94,138,184,224]);
}

function maskBands(surface,pad,thresholds){
  const {width,height}=surface.canvas;
  const mask=surface.getImageData(0,0,width,height).data;
  const cut=new Uint8ClampedArray(mask.length);
  return thresholds.map(threshold=>{
    for(let j=3;j<cut.length;j+=4) cut[j]=128+mask[j]-threshold;
    return traceAlpha(cut,width,height).map(([op,x,y])=>
      op===5?[5]:[op,x-pad,y-pad]);
  }).filter(band=>band.length);
}

function silhouetteShadow(ctx,w,h){
  const size=Math.max(w,h);
  const blur=Math.max(2,size*.012);
  const pad=Math.ceil(blur*5);
  const canvas=document.createElement('canvas');
  canvas.width=w+2*pad;
  canvas.height=h+2*pad;
  const surface=canvas.getContext('2d',{willReadFrequently:true});
  surface.filter='blur('+blur+'px)';
  surface.drawImage(ctx.canvas,pad+size*.004,pad+size*.006);
  // Ambient contact is weakest at head height and stronger toward the ground.
  const weight=surface.createLinearGradient(0,pad,0,pad+h);
  weight.addColorStop(0,'rgba(0,0,0,.18)');
  weight.addColorStop(.55,'rgba(0,0,0,.50)');
  weight.addColorStop(1,'rgba(0,0,0,.90)');
  surface.globalCompositeOperation='destination-in';
  surface.fillStyle=weight;
  surface.fillRect(0,0,canvas.width,canvas.height);
  return maskBands(surface,pad,Array.from({length:14},(_,i)=>9+18*i));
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
      const bands=groundShadow(ctx,w,h);
      const back=bands.length?silhouetteShadow(ctx,w,h):[];
      cache.set(url,{bands,back,w,h});
      refresh();
    } catch { /* The contact shadow also works with restricted images. */ }
  };
  image.src=url;
  return null;
}
