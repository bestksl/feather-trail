// Bake clusters of leaves and twigs once on the map's independent seed.
// No individual leaf meshes, texture transfers or per-frame generation.
function groundLitter(season,texture,blossom=false){
  const {floor,min,PI}=Math;
  const tile=document.createElement('canvas'),n=512;
  tile.width=tile.height=n;
  const c=tile.getContext('2d');
  let state=167;
  const rand=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
  const colors=[['#947040','#795334','#bca866','#737338','#ceaf70'],
    ['#91623a','#b38549','#785839','#bca25d','#8c8239'],
    ['#c97028','#a45125','#eeb848','#c59647','#994927'],
    ['#a17c56','#a79076','#997353','#855939','#a57248']][season];
  for(let i=0;i<180;i++){
    const x=rand()*n,y=rand()*n,count=i<82?1:3+floor(rand()*6);
    for(let j=0;j<count;j++){
      const l=5+rand()*13,w=l*(.17+.26*rand());
      const u=(x+rand()*58)%n,v=(y+rand()*58)%n;
      if(min(u,v,n-u,n-v)<l*.63)continue;
      c.save();c.translate(u,v);c.rotate(rand()*2*PI);
      if(blossom&&i%4){
        // Paired lobes at the tip and a translucent folded base.
        const d=l*.32;
        c.beginPath();c.moveTo(-d,0);
        c.bezierCurveTo(-d*.18,-d*.75,d*1.32,-d*.8,d*.72,0);
        c.bezierCurveTo(d*1.3,d*.78,-d*.11,d*.73,-d,0);
        c.fillStyle=i%3?'#ffccd6':'#fff1e9';c.fill();
        c.strokeStyle='rgba(152,73,65,.48)';c.lineWidth=.8;c.stroke();
        c.restore();continue;
      }
      c.strokeStyle='rgba(39,26,12,.69)';c.lineWidth=.9;
      c.beginPath();c.moveTo(-.61*l,0);c.lineTo(0,.65);c.lineTo(l*.45,-.55);c.stroke();
      if(i%9){
        c.beginPath();c.moveTo(-l*.4,0);
        c.bezierCurveTo(-l*.17,w,l*.13,w*.55,l*.51,-.55);
        c.quadraticCurveTo(0,-w,-l*.4,0);
        c.fillStyle=colors[floor(rand()*colors.length)];c.fill();c.stroke();
        c.strokeStyle='rgba(255,229,161,.51)';c.lineWidth=.65;
        c.beginPath();c.moveTo(-l*.4,.2);c.lineTo(l*.35,-.5);c.stroke();
      }
      c.restore();
    }
  }
  return texture(tile);
}
