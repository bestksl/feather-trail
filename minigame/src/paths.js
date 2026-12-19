// The wing artwork uses explicit absolute SVG commands. Keep the current
// path after painting so the same outline also clips veins and scales.
function traceWing(c,d){
  const tokens=d.match(/[A-Za-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
  let i=0,x=0,y=0,qx,qy,previous;
  function number(){
    const n=Number(tokens[i++]);
    if(!Number.isFinite(n))throw Error('Invalid wing coordinates '+d);
    return n;
  }
  c.beginPath();
  while(i<tokens.length){
    const op=tokens[i++];
    switch(op){
      case 'M':c.moveTo(x=number(),y=number());break;
      case 'L':c.lineTo(x=number(),y=number());break;
      case 'H':c.lineTo(x=number(),y);break;
      case 'V':c.lineTo(x,y=number());break;
      case 'C':c.bezierCurveTo(number(),number(),number(),number(),x=number(),y=number());break;
      case 'Q':
      case 'T':{
        const reflect=previous==='Q'||previous==='T';
        qx=op==='Q'?number():reflect?2*x-qx:x;
        qy=op==='Q'?number():reflect?2*y-qy:y;
        c.quadraticCurveTo(qx,qy,x=number(),y=number());
        break;
      }
      case 'Z':c.closePath();break;
      default:throw Error('Unsupported wing command '+op);
    }
    previous=op;
  }
}

function canvasEllipse(c,x,y,rx,ry,angle,start,end){
  if(typeof c.ellipse==='function')return c.ellipse(x,y,rx,ry,angle,start,end);
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.scale(rx,ry);
  c.arc(0,0,1,start,end);
  c.restore();
}
