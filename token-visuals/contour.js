const cache = new Map();

// Each run is a filled strip. Feathered bands share the artwork's alpha cutout.
export function contourBands(alpha, width, height) {
  const occupied = (x,y) => x >= 0 && y >= 0 && x < width && y < height && alpha[(y*width+x)*4+3] >= 96;
  if ([0,width-1].every(x => [0,height-1].every(y => occupied(x,y)))) return [];
  const bands = [[],[]];
  for (let y=-3; y<height+3; y++) {
    let start=0, last=-1;
    for (let x=-3; x<=width+3; x++) {
      let band=-1;
      if (x<width+3) {
        if (occupied(x,y)) band=0;
        else {
          for (let dy=-3;dy<=3;dy++) for (let dx=-3;dx<=3;dx++) {
            const distance=dx*dx+dy*dy;
            if (distance<=9 && occupied(x+dx,y+dy)) {
              if (distance<=2) band=0;
              else if (band<0) band=1;
            }
          }
        }
      }
      if (last===band) continue;
      if (last>=0) bands[last].push([0,start,y],[1,x,y],[1,x,y+1],[1,start,y+1],[5]);
      start=x; last=band;
    }
  }
  return bands;
}

export function getContour(url, refresh) {
  if (cache.has(url)) return cache.get(url);
  cache.set(url,null);
  const image=new Image();
  image.crossOrigin='anonymous';
  image.onload=()=>{
    try {
      const factor=128/Math.max(image.naturalWidth,image.naturalHeight);
      const w=Math.max(1,Math.round(image.naturalWidth*factor)), h=Math.max(1,Math.round(image.naturalHeight*factor));
      const canvas=document.createElement('canvas');
      canvas.width=w; canvas.height=h;
      const ctx=canvas.getContext('2d');
      ctx.drawImage(image,0,0,w,h);
      const bands=contourBands(ctx.getImageData(0,0,w,h).data,w,h);
      cache.set(url,{bands,w,h});
      refresh();
    } catch { /* The contact shadow also works with restricted images. */ }
  };
  image.src=url;
  return null;
}
