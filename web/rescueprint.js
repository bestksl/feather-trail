// An optional end-of-story souvenir. Nothing is drawn, decoded or exported
// while the player is in the field. Only this player's own evidence is used.
const RescuePrint=(()=>{
  const W=1600,H=1000;
  const dark='#153c35',sage='#527567',paper='#f6f2df',red='#9f4834',rule='#b7c4ab';
  const day=ms=>new Date(ms).toLocaleDateString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit'}).replaceAll('/','.');
  function choices(s){
    const out=[];
    const add=(entry,id,place)=>{
      if(!entry?.capture)return;
      const p=photos.find(p=>p.id===entry.capture&&p.bird===id&&p.place===place);
      if(p)out.push({p,id,place});
    };
    for(const r of s.records){
      const c=RescueBook.cases[r.chapter];
      add(r,c.bird,c.site);
    }
    for(const r of s.stamps||[]){
      if(r.micro)out.push({p:r,id:r.insect,place:r.place});
      else if(r.job!==2)add(r,r.bird,r.place);
    }
    out.push({id:6,place:8});
    return out;
  }
  async function cover(item){
    const p=item.p;
    let src;
    if(p?.micro){
      src=await Macro.albumPhoto(p.micro,p.insect,p.place);
      if(!src)throw Error('微距照片无法读取');
    }else if(p){
      try{src=validImage(p.src||(await db.original(p.id))?.src)}catch{}
      if(!src)src=validImage(p.thumb);
      if(!src)throw Error('照片无法读取');
    }
    const img=new Image();img.src=src||file(item.id);
    await img.decode();
    return img;
  }
  function draw(canvas,s,item,img){
    const g=canvas.getContext('2d'),art=!item.p;
    canvas.width=W;canvas.height=H;
    const box=(x,y,w,h,fill)=>{g.fillStyle=fill;g.fillRect(x,y,w,h)};
    function line(x,y,w){box(x,y,w,2,rule)}
    function text(str,x,y,size,weight=500,color=dark,align='left',style='sans-serif'){
      g.font=weight+' '+size+'px '+style;
      g.fillStyle=color;g.textAlign=align;
      g.fillText(str,x,y);
    }
    function loop(x,y,r,c,weight){
      g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.strokeStyle=c;g.lineWidth=weight;g.stroke();
    }
    box(0,0,W,H,paper);box(0,0,W,15,dark);
    text('旷 野 之 翼',62,86,34,700);
    text('／  合肥生态摄影',304,84,28,500,sage);
    text('北雁湖    ×    大蜀山',1538,84,30,600,sage,'right');
    line(62,115,1476);
    const x=62,y=160,w=910,h=606;
    g.save();g.beginPath();g.rect(x,y,w,h);g.clip();
    if(art){
      box(x,y,w,h,'#c6d9be');
      for(let i=0;i<15;i++)loop(106,786,128+i*34,'#95b79a',1.7);
      for(let i=0;i<7;i++)loop(967,199,155+i*34,'#95b79a',1.7);
      g.beginPath();g.arc(640,368,150,0,2*Math.PI);g.fillStyle='#f7e4a5';g.fill();
    }
    const k=art?Math.min(.85*w/img.width,.84*h/img.height):Math.max(w/img.width,h/img.height);
    const iw=img.width*k,ih=img.height*k;
    g.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih);g.restore();
    const insect=item.p?.micro?MacroField.species[item.id]:null;
    const name=(insect??birds[item.id]).name;
    text(name,x,825,38,700);
    const latin=(insect??Catalog[item.id]).latin;
    if(latin){
      g.save();g.fillStyle=sage;g.font='italic 28px Georgia, serif';
      const left=x+name.length*38+24,space=624-left;
      if(space>120)g.fillText(latin,left,825,space);
      g.restore();
    }
    text(art?'图鉴绘本':habitats[item.place][0]+'  ·  游戏实拍',972,825,26,500,sage,'right');
    text('归野手记',1048,250,86,700,dark,'left','"Songti SC", "Noto Serif CJK SC", serif');
    text(PatrolBoard.title||'山湖巡护员',1054,323,42,600,red);
    text('三次放归，一次重逢。',1054,389,32);
    line(1054,438,482);
    const stamps=s.stamps||[];
    text('伙伴签章',1054,501,32,650);
    text(stamps.length+' / '+RescueBook.jobs.length,1536,501,28,500,sage,'right');
    for(const [i,job] of RescueBook.jobs.entries()){
      const mx=1091+253*(i%2),my=602+132*Math.floor(i/2);
      const pass=stamps.some(p=>p.job===i),who=RescueBook.people[job.giver];
      g.save();g.translate(mx,my);g.rotate([-.12,.1,.07,-.1][i]);
      const ink=pass?red:'#8d9e8b';
      if(!pass)g.setLineDash([6,7]);
      loop(0,0,40,pass?red:rule,3);
      if(pass)loop(0,0,34,red,1.6);
      text(pass?['巡','湖','林','护'][i]:'·',0,14,40,650,ink,'center','"Songti SC", serif');
      g.restore();
      text(who.name,mx+58,my+11,32,pass?700:500,pass?dark:sage);
    }
    line(62,874,1476);
    text('望蜀台    —    北门    —    火山瀑    —    望蜀台',62,944,28,500,sage);
    text('回访日  '+day(s.records[3].when),1538,944,28,600,dark,'right');
  }
  function open(s,back){
    const list=choices(s),swap=list.length>1;
    panel('巡护纪念卡','归野手记',
      '<div class="postcard"><canvas id="patrolPrint" role="img" aria-label="归野手记纪念卡"></canvas>'+
      '<div><p id="cardCaption" role="status">正在翻看巡护记录…</p>'+
      '<button id="coverNext" class="secondary"'+(swap?'':' hidden')+'>换张封面</button>'+
      '<button id="cardSave" class="primary" disabled>保存纪念卡</button></div></div>','rescuePanel',back);
    const canvas=$('patrolPrint'),save=$('cardSave'),next=$('coverNext'),caption=$('cardCaption');
    let index=0;
    async function display(){
      if(!canvas.isConnected)return;
      save.disabled=next.disabled=true;
      const item=list[index];
      try{
        const img=await cover(item);
        if(!canvas.isConnected)return;
        draw(canvas,s,item,img);
        caption.textContent=(item.p?'本次巡护的实拍照片。':'图鉴插画封面。')+'完成摄影委托，收集伙伴签章。';
        if(s.stamps?.length===RescueBook.jobs.length)caption.textContent='四枚签章都收齐了，感谢你和我们一起巡护。';
        save.disabled=false;
      }catch{
        if(item.p&&canvas.isConnected){list.splice(index,1);return await display()}
        caption.textContent='封面未能读取，请稍后重试。';
      }finally{
        next.disabled=false;next.hidden=list.length<2;
      }
    }
    save.onclick=()=>{
      try{
        const a=document.createElement('a');
        a.download='旷野之翼-归野手记-'+day(s.records[3].when)+'.jpg';
        a.href=canvas.toDataURL('image/jpeg',.95);
        document.body.append(a);a.click();a.remove();
      }catch{caption.textContent='浏览器无法保存，可以截屏留念。'}
    };
    next.onclick=()=>{index=(index+1)%list.length;display()};
    display();
  }
  return {open};
})();
