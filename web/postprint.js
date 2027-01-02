// Hand-drawn rubber stamps. The same outlines are used for the book and for
// the optional local print, with no external fonts, network or saved copies.
const PostPrint=(()=>{
  'use strict';
  const emblems={
    film:'M11 19h11l4-5h12l4 5h11v25H11ZM32 24a8 8 0 1 0 .1 0M44 24h4',
    together:'M9 17v-5h9M46 12h9v5M9 36v5h9m28 0h9v-5M23 25a5 5 0 1 0-.01 0M42 29a4 4 0 1 0-.01 0M15 38q0-11 8-11t8 11M36 38q0-7 6-7t6 7M30 18q3 0 5 3 2-3 5-3',
    gate:'M8 33l14-15 11 12 8-9 15 15M13 27l9-1 5 3M9 40h46M18 39V29h28v10M14 29q18-2 18-7 0 5 18 7M27 39v-6h10v6',
    moon:'M27 11a15 15 0 1 0 18 22A18 18 0 0 1 27 11ZM42 13v11m-5-6h10M14 38l8-5 12 7 10-5 6 3',
    bridge:'M9 28h46M13 28v9m38-9v9M18 36c0-10 28-10 28 0M12 23h40M17 21v6m10-6v6m10-6v6m10-6v6M12 41q5-4 10 0t10 0 10 0 10 0M23 17q5-5 9 0 5-5 10 0',
    flower:'M32 27c-19-19 19-19 0 0-4-24 24-3 0 0 25-10 11 21 0 0 14 20-14 20 0 0-12 21-25-10 0 0-24-3 4-24 0 0M32 29q2 12-13 15M30 38q7-5 14 1-6 4-14-1',
    marsh:'M19 42l8-18 9 18M28 25l-7-12 4-2 3 14 12-7 2 4-14 3 6 12-4 1-2-13-12 6-2-4 14-2M11 42h42M40 35h10l-4-6-4 6v7m6-7v7',
    bench:'M31 43V25m-11 9q-7-3-8-13l6 2 2-9 7 7 5-11 5 11 7-7 2 9 6-2q-1 10-8 13l-6-1-7 5-7-5ZM19 41h25',
    ship:'M9 33h47l-7 8H18ZM15 29h34l-5-9H20ZM25 19v-5h11v5M25 24v2m6-2v2m6-2v2M15 45q5-3 10 0t10 0 10 0',
    river:'M9 30l12-13 12 13 10-8 11 9M14 34h28q4 2-9 4t6 6M24 13q4-3 8 0 3-3 7 0M11 40h10m21-1h9',
    sound:'M11 26v4m5-9v13m5-19v24m5-17v11m6-15v22m5-26v26m5-20v14m5-11v8m5-5v3M13 43h37',
    wings:'M8 14q17 2 25 12 8-8 23-9L44 28 33 38 21 39l6-7ZM32 33l-2-5M12 41h12m14-4h9m-13 6h7',
    small:'M31 24C15 1 4 18 23 28 4 33 21 48 31 31ZM33 24C49 1 60 18 41 28 60 33 43 48 33 31ZM32 23q-1-5-5-7m5 7q1-5 5-7M32 23v15',
    year:'M32 12v30M17 20l30 15m0-15L17 35m10-20 5 5 5-5m-10 25 5-5 5 5M16 26l7-2-2-7m27 9-7-2 2-7M16 30l7 1-2 7m27-8-7 1 2 7'
  };
  const ring='M32 2a30 30 0 1 1-.01 0M32 5a27 27 0 1 1-.01 0';
  function mark(set){
    return '<svg class="poMark" viewBox="0 0 64 64" aria-hidden="true" style="color:'+(set?.color||'#9c4936')+'">'+
      '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="'+ring+'"/>'+
      '<path stroke-width="1.7" d="'+emblems[set?.key||'film']+'"/></g><text x="32" y="53" text-anchor="middle" font-size="9" fill="currentColor" font-weight="650">'+(set?.stamp||'山湖')+'</text></svg>';
  }
  const serif='"Songti SC","STSong","Noto Serif CJK SC",serif';
  function stamp(g,set){
    g.save();g.translate(1764,1040);g.rotate(-.18);g.scale(4.15,4.15);g.translate(-32,-32);
    g.lineJoin=g.lineCap='round';g.strokeStyle=g.fillStyle=set?.color||'#9c4936';g.lineWidth=1;
    g.stroke(new Path2D(ring));g.lineWidth=1.75;g.stroke(new Path2D(emblems[set?.key||'film']));
    g.textAlign='center';g.font='bold 9px sans-serif';g.fillText(set?.stamp||'山湖',32,53);
    g.restore();
  }
  const line=edition=>edition?.quote||'这两张照片，想放在一起看。';
  function draw(canvas,pictures,rows,edition,seal,width,caption){
    canvas.width=width;canvas.height=width*.625;
    const g=canvas.getContext('2d',{alpha:false});g.scale(width/2000,width/2000);
    const paper=g.createLinearGradient(0,0,1980,1170);
    paper.addColorStop(0,'#fff9e9');paper.addColorStop(1,'#f0e3c7');
    g.fillStyle=paper;g.fillRect(0,0,2000,1250);
    const ink='#183c35',red='#994b3e',black='#15221e';
    function label(str,x,y,size,color=ink,font='sans-serif',weight='500'){
      g.font=weight+' '+size+'px '+font;g.fillStyle=color;g.fillText(str,x,y);
    }
    label('旷野之翼　/　山 湖 来 信',106,107,32,ink,serif,'700');
    g.textAlign='right';
    label(edition?'第 35、36 格    ·    合影':'私人影集    ·    双幅',1890,107,29,red,serif);
    g.textAlign='left';g.fillStyle=black;g.fillRect(76,163,1848,670);
    g.fillStyle='#eee2c7';
    for(let i=0;i<41;i++)for(const y of [183,792])g.fillRect(88+i*45, y,24,18);
    pictures.forEach((img,i)=>{
      const x=i?1014:103,h=503,w=882;
      const k=Math.min(w/img.naturalWidth,h/img.naturalHeight);
      const a=img.naturalWidth*k,b=img.naturalHeight*k;
      g.drawImage(img,x+(w-a)/2,222+(h-b)/2,a,b);
      const p=rows[i],info=p.bird==null?'风景':birds[p.bird]?.name||'飞羽';
      const id=(edition?35:1)+i;
      label('▶  '+String(id).padStart(2,'0')+'     '+habitats[p.place][0]+'  /  '+info,x,767,24,'#eddba9');
      g.textAlign='right';label(p.mm+' mm',x+w,767,23,'#eddba9','monospace');g.textAlign='left';
    });
    label(edition?edition.title:'在山湖之间',104,984,82,ink,serif,'700');
    label(caption||line(edition),109,1083,42,ink,serif);
    g.fillStyle='#bbab90';g.fillRect(110,1130,1440,2);
    label('摄于《旷野之翼》　·　'+(seal?seal.name:'山湖照相馆'),108,1181,25,red);
    stamp(g,seal);
  }
  async function render(canvas,rows,edition,seal,original=false,caption=''){
    const pictures=[];
    for(const p of rows){
      const source=original?(await db.original(p.id))?.src:p.thumb;
      if(!validImage(source))throw Error('照片已移除');
      const img=new Image();img.src=source;await img.decode();pictures.push(img);
    }
    draw(canvas,pictures,rows,edition,seal,original?2000:960,caption);
  }
  async function download(rows,edition,seal,attached,caption=''){
    const canvas=document.createElement('canvas');
    try{
      await render(canvas,rows,edition,seal,true,caption);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.94));
      if(!blob)throw Error('无法导出');
      if(!attached())return;
      const a=document.createElement('a'),url=URL.createObjectURL(blob);
      a.href=url;a.download='山湖来信-'+(edition?.title||'双幅')+'-'+rows[0].time+'.jpg';
      document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    }finally{canvas.width=canvas.height=1}
  }
  const bonus={key:'together',stamp:'同框',color:'#ab482c',name:'第三十七格'};

  // A drawing on the inside of the envelope. Both halves use the same
  // landscape so the horizon, the bird and the two hands all meet.
  // Mounted only while the optional darkroom page is open.
  function keepsake(){
    return `<svg viewBox="0 0 640 448" role="img" aria-label="信封里侧的画，母女在湖边牵手看鸟">
      <defs>
        <linearGradient id="poEvening" x2="0" y2="1">
          <stop stop-color="#b85f40"/><stop offset=".46" stop-color="#efab65"/>
          <stop offset=".65" stop-color="#ffda8a"/><stop offset="1" stop-color="#ffd391"/>
        </linearGradient>
        <linearGradient id="poWater" x2=".2" y2="1">
          <stop stop-color="#ffd988"/><stop offset=".7" stop-color="#b27351"/><stop offset="1" stop-color="#774941"/>
        </linearGradient>
        <pattern id="poDots" width="4" height="5" patternUnits="userSpaceOnUse"><circle r=".9" fill="#843523" opacity=".21"/></pattern>
        <pattern id="poHoles" width="32" height="20" patternUnits="userSpaceOnUse"><rect x="6" y="4" width="17" height="12" rx="2" fill="#e0b075"/></pattern>
        <clipPath id="poHalfA"><path d="M16 43H320V405H16z"/></clipPath>
        <clipPath id="poHalfB"><path d="M320 43H624V405H320z"/></clipPath>
        <g id="poDraw">
          <path fill="url(#poEvening)" d="M0 -60H640V447H0Z"/>
          <circle cx="396" cy="171" r="60" fill="#ffedac"/>
          <path fill="#ffda92" opacity=".42" d="M0 108q111 16 151 11l128 15H144L0 124ZM345 90l171-15 124-26v35L508 89Z"/>
          <path fill="#c37e55" d="M0 190L94 155l26 8 39-11 147 69 73-20 36 4 95-41 130-26v124H0Z"/>
          <path fill="#995144" d="M0 147q64 9 121 47t172 47q81-20 156-22l75-28 30-2 86-38v105H0Z"/>
          <path fill="#60393a" d="M0 180l62 22 22 22q91 30 170 24h149l63-7 54-23 105-30 15 71H0Z"/>
          <path fill="url(#poWater)" d="M0 253H640V430H0Z"/>
          <g fill="none" stroke="#ffde92" stroke-width="4" stroke-linecap="round">
            <path d="M348 258h70m-56 9h76m-86 10h54m-22 11h55m-60 15h23m-69 11h73m-31 17h61M117 276h34m-76 24h54m345-37h59m-29 33h36"/>
          </g>
          <g fill="none" stroke="#4c3037" stroke-linecap="round" stroke-linejoin="round">
            <path stroke-width="6" d="M293 110q21-4 36 15 5-23 32-34"/>
            <path stroke-width="4" d="M392 70q9 1 15 8 5-13 14-15M450 130q11-3 20 5 3-10 13-15"/>
          </g>
          <g fill="#352935">
            <path d="M0 22h126Q108 64 73 84l23 3-50 17 20 2L0 156ZM640 18v58q-30 53-74 52l11-19q-26-2-44-20l23-3-44-25h44l-15-12Z"/>
            <path d="M0 359q94-26 221 14 67 13 189 3 89-8 230-36v140H0Z"/>
            <path d="M223 172q-5-16 10-24 21-9 32 9l3 14 5 9-6 3q0 12-12 13l3 12-31 2 5-20q-10-7-9-18Z"/>
            <path d="M235 163q-14-18-27-4-13 17-3 47-4-19 12-26l10-10Z"/>
            <path d="M234 198q-26 9-28 44l-4 39-12 35q32 12 86 5l-7-64-1-32q-3-25-20-26Z"/>
            <path d="M205 309l5 61-16 10 3 6 29-2 3-70Zm38-4 11 77h32q1-8-19-12l-2-62Z"/>
            <path d="M260 212q13 4 21 31l12 21 28 15 3 12-40-11-30-36Z"/>
            <circle cx="320" cy="284" r="8"/>
            <path d="M324 280l47-12 3 15-53 7Z"/>
            <path d="M366 267q6-14 26-8l16 29 5 30 11 15q-35 10-72 1l9-26Z"/>
            <path d="M369 330l-3 42-13 6 1 5h23l6-53Zm19 0 13 54h24q-2-8-14-11l-5-45Z"/>
            <circle cx="378" cy="243" r="19"/>
            <path d="M363 237l-7 16 15 1 11 18 9-13Zm26-1q24-18 27 11t-10 20q5-12-16-20Z"/>
            <path d="M391 261l23 9 17-31 7 3-16 44-31-6Z"/>
            <path d="M430 245l6-15 2-11 3-1 1 14 5 3-10 13Z"/>
          </g>
          <path fill="none" stroke="#d26b41" stroke-width="5" d="M210 222l21 52 13 8M394 235l6-4M227 202q15 8 31 0"/>
          <g transform="translate(209 259) rotate(9)">
            <rect width="37" height="25" rx="4" fill="#ce8555"/><circle cx="18" cy="13" r="9" fill="#402c32"/>
          </g>
          <path fill="#271f2a" d="M0 254l34 86q5-44 20-50l-5 47 31-22-17 38 64 22L0 397Zm640 19-52 53 1-34-18 30-6-45-6 51-20-21 3 38-66 32 164 24Z"/>
          <path fill="url(#poDots)" d="M0 -60H640V448H0Z"/>
        </g>
      </defs>
      <rect width="640" height="448" rx="8" fill="#1b191a"/>
      <path fill="url(#poHoles)" d="M8 0H632V25H8ZM8 424H632V447H8Z"/>
      <g clip-path="url(#poHalfA)"><use href="#poDraw"/></g>
      <g clip-path="url(#poHalfB)"><use id="poFragment" href="#poDraw"/></g>
      <path d="M320 32V414" stroke="#372529" stroke-width="2" opacity=".38"/>
      <text x="21" y="36" font-family="monospace" font-size="13" fill="#ffd086">37 A</text>
      <text x="330" y="36" font-family="monospace" font-size="13" fill="#ffd086">37 B</text>
    </svg>`;
  }
  return {mark,render,download,bonus,keepsake,line};
})();
