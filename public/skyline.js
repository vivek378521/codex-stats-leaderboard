// An isometric field of token stacks. Draw once at double resolution.
(() => {
  const ctx = document.querySelector(".art canvas").getContext("2d");
  if (!ctx) return;
  ctx.scale(2,2);
  const tile = 24, rise = 12;
  const project = (i,j,z) => [330+(i-j)*tile,170+(i+j)*rise-z];
  function path(points, fill, stroke) {
    ctx.beginPath();
    for (const point of points) ctx.lineTo(...point);
    if (fill) {
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }
  for (let i = -13; i < 26; i++) {
    path([project(i,-18,0),project(i,28,0)],null,"#7683ff28");
    path([project(-18,i,0),project(28,i,0)],null,"#7683ff28");
  }
  const blue = ["#808dff","#4650ec","#2429ac"];
  const aqua = ["#a3fff2","#3edad1","#148eac"];
  const purple = ["#d0a6ff","#9058fa","#5b36c2"];
  const dim = ["#37468b","#232d69","#1b2151"];
  function block(i,j,z,h,colors) {
    const [x,y] = project(i,j,z);
    const a = [x-22,y], b = [x,y+11], c = [x+22,y], d = [x,y-11];
    path([a,b,[x,y+11+h],[x-22,y+h]],colors[1],"#aab6ff42");
    path([b,c,[x+22,y+h],[x,y+11+h]],colors[2],"#aab6ff26");
    path([a,b,c,d],colors[0],"#f2f8ff59");
  }
  // The frontmost stacks are painted last so their edges occlude the far rows.
  for (let i=0;i<12;i++) {
    for (let j=0;j<12;j++) {
      const hill = (u,v,r) => Math.exp(-((i-u)**2+(j-v)**2)/r);
      const height = Math.round(10*hill(6,3,5)+6*hill(3,7,4)+5*hill(9,7,3)+1.8*Math.sin(i*9+j*42));
      if (height < 0) continue;
      block(i,j,4,6,dim);
      for (let k=1;k<=height;k++) {
        let colors = blue;
        if (i+j>12 && i>=7) colors = purple;
        if (j>=6 && i<=5) colors = aqua;
        if (height===1 && (i+j)%3) colors = dim;
        ctx.globalAlpha = .45+.55*k/height;
        block(i,j,4+k*19,17,colors);
      }
      ctx.globalAlpha = 1;
    }
  }
  for (const [i,j,z,color] of [[3,7,174,aqua],[6,3,248,blue],[9,7,152,purple],[1,4,107,blue],[8,0,96,aqua]]) {
    const [x,y] = project(i,j,z);
    ctx.setLineDash([3,5]);
    path([[x,y-43],[x,y+16]],null,color[0]);
    ctx.setLineDash([]);
    ctx.shadowColor = color[1];
    ctx.shadowBlur = 28;
    block(i,j,z,18,color);
    ctx.shadowBlur = 0;
    path([[x-4,y-43],[x+4,y-43]],null,color[0]);
  }
})();
