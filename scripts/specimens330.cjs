// node scripts/specimens330.cjs [--preview] [30 50 ...]
// node scripts/specimens330.cjs --corrections  (rebuild replacement cutouts only)
// node scripts/specimens330.cjs --check  (read-only check of all 300 sprites)
// Rebuild bird sprites from the transparent field plates. Only the requested
// plate IDs are replaced when one or more starting numbers are provided.
const fs = require('node:fs/promises');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const sharp = require('sharp');
process.chdir(require('node:path').join(__dirname,'..'));

// Original pixel coordinates of the visible eye and the center of the feet.
// Floating waterbirds sit on the waterline at the bottom of their bellies.
const plates = {
  30:[
    [244,139],[500,89],[779,93],[1054,82],[1344,100],
    [234,366],[497,349],[785,372],[1058,365],[1345,368],
    [233,631],[506,634],[782,637],[1069,668],[1346,662],
    [225,919],[493,918],[765,914],[1036,916],[1324,918]
  ],
  50:[
    [218,99],[489,106],[762,110],[1032,108],[1327,101],
    [224,367],[497,370],[768,373],[1057,356],[1332,387],
    [220,644],[494,634],[772,628],[1053,648],[1317,555,1243,797],
    [206,855,121,1090],[473,853,383,1086],[762,833,683,1097],[1031,849,964,1094],[1306,857,1259,1091]
  ],
  70:[
    [256,41,163,276],[516,46,433,276],[780,48,704,276],[1062,53,985,276],[1321,48,1263,275],
    [218,310,142,560],[479,318,417,560],[760,320,690,557],[1038,313,961,557],[1325,347,1254,550],
    [236,600,148,815],[503,599,422,814],[768,592,691,820],[1045,598,972,815],[1333,605,1263,818],
    [233,877,137,1089],[495,873,418,1088],[772,865,715,1088],[1060,872,1006,1089],[1330,877,1276,1086]
  ],
  90:[
    [220,76,166,273],[499,67,445,274],[775,52,715,275],[1061,67,1005,275],[1340,80,1286,274],
    [215,356,164,547],[471,343,421,545],[786,339,736,541],[1037,342,986,546],[1287,325,1248,547],
    [204,598,153,821],[459,596,402,822],[737,618,684,821],[1024,618,978,820],[1305,605,1260,820],
    [205,889,147,1087],[476,891,420,1087],[749,884,683,1088],[1049,895,978,1085],[1323,892,1258,1088]
  ],
  110:[
    [234,74,165,283],[506,64,436,283],[775,74,710,284],[1054,62,989,284],[1329,67,1269,284],
    [220,344,164,559],[513,357,447,552],[785,353,712,551],[1060,356,992,556],[1324,359,1265,555],
    [230,627,169,816],[505,638,449,808],[779,629,711,815],[1050,633,990,815],[1326,624,1265,817],
    [227,902,155,1080],[479,882,413,1080],[774,881,726,1082],[1054,898,1003,1069],[1330,888,1287,1070]
  ],
  130:[
    [240,85,202,261],[506,91,470,264],[768,88,738,262],[1054,89,1012,261],[1340,95,1299,263],
    [239,357,200,540],[506,357,464,540],[772,359,731,540],[1052,347,1011,540],[1359,344,1317,542],
    [220,616,151,803],[506,615,467,798],[781,621,751,797],[1060,615,1031,793],[1349,613,1309,794],
    [232,885,202,1063],[512,885,473,1063],[780,884,747,1063],[1071,885,1027,1061],[1350,886,1305,1070]
  ],
  150:[
    [254,44,192,258],[530,47,478,258],[807,44,765,259],[1082,41,1033,259],[1351,100,1320,249],
    [213,319,168,533],[499,341,454,532],[776,349,742,530],[1053,357,1025,531],[1348,334,1302,528],
    [244,585,190,808],[521,599,480,803],[790,604,750,807],[1074,591,1033,809],[1349,584,1312,810],
    [249,870,182,1089],[528,873,466,1086],[799,872,741,1087],[1081,870,1035,1087],[1366,874,1324,1086]
  ],
  170:[
    [245,42,194,258],[523,47,477,256],[800,48,750,255],[1078,52,1029,255],[1354,47,1314,253],
    [237,324,187,540],[508,322,469,537],[777,344,735,530],[1033,363,997,529],[1307,362,1266,524],
    [198,618,162,807],[476,619,442,799],[770,616,722,806],[1034,631,996,797],[1319,610,1275,801],
    [206,894,170,1076],[503,883,456,1088],[787,884,734,1087],[1058,880,1014,1088],[1351,878,1297,1089]
  ],
  190:[
    [238,51,204,252],[523,56,484,251],[803,59,762,254],[1083,64,1040,253],[1347,71,1326,252],
    [227,328,204,521],[513,327,484,515],[792,341,756,512],[1060,337,1032,530],[1335,337,1306,533],
    [229,617,194,815],[517,627,485,816],[786,621,752,815],[1075,617,1033,802],[1340,616,1303,814],
    [232,881,203,1087],[515,889,471,1090],[791,882,744,1091],[1067,880,1021,1090],[1340,885,1303,1092]
  ],
  210:[
    [243,53,197,280],[520,102,483,277],[787,93,744,277],[1063,96,1022,272],[1325,91,1292,276],
    [239,373,190,560],[515,379,472,560],[779,379,748,558],[1052,372,1019,554],[1330,374,1286,562],
    [223,630,186,836],[521,646,459,830],[784,642,756,826],[1066,641,1032,826],[1344,661,1314,819],
    [240,924,189,1092],[502,924,453,1090],[779,924,728,1091],[1057,926,1008,1090],[1336,927,1292,1090]
  ],
  230:[
    [234,67,180,255],[499,71,440,256],[778,79,730,256],[1067,75,1014,257],[1339,73,1294,254],
    [229,349,180,535],[508,351,452,536],[778,352,736,534],[1057,353,1017,536],[1330,350,1288,533],
    [237,615,188,815],[503,623,461,813],[777,629,734,811],[1047,625,1010,812],[1334,618,1289,812],
    [228,910,194,1087],[496,925,455,1088],[765,908,725,1084],[1044,902,997,1086],[1338,899,1287,1089]
  ],
  250:[
    [242,63,188,259],[529,62,467,259],[812,64,745,258],[1067,71,1021,261],[1338,65,1299,261],
    [224,372,177,539],[499,334,451,543],[770,337,730,542],[1061,337,1006,543],[1327,336,1280,543],
    [223,612,180,817],[503,613,459,820],[777,605,735,812],[1054,606,1011,813],[1336,607,1295,814],
    [227,879,182,1094],[509,877,465,1094],[781,880,744,1091],[1054,878,1018,1093],[1337,880,1299,1093]
  ],
  270:[
    [225,50,194,272],[520,53,477,268],[802,56,757,269],[1094,65,1060,267],[1328,63,1320,266],
    [212,340,188,547],[489,333,470,543],[770,341,748,542],[1042,342,1021,539],[1325,344,1303,542],
    [214,612,185,826],[485,613,454,822],[786,618,755,819],[1062,613,1027,825],[1330,626,1299,820],
    [228,891,200,1089],[487,897,462,1093],[769,895,748,1093],[1047,896,1030,1089],[1324,898,1298,1088]
  ],
  290:[
    [227,64,192,266],[513,60,481,262],[780,58,761,268],[1068,65,1024,265],[1331,64,1302,263],
    [226,341,192,550],[498,345,462,551],[772,348,735,549],[1051,350,1017,547],[1332,352,1293,546],
    [248,622,217,816],[521,622,492,811],[783,621,758,815],[1072,624,1044,813],[1335,614,1303,815],
    [228,889,191,1085],[506,886,473,1087],[775,890,742,1086],[1059,890,1027,1088],[1338,891,1302,1085]
  ],
  310:[
    [245,69,201,283],[523,60,476,283],[785,63,752,282],[1066,63,1031,282],[1339,72,1306,283],
    [231,358,197,569],[513,362,478,568],[781,369,746,567],[1060,365,1029,568],[1340,365,1299,569],
    [244,642,192,839],[511,645,475,840],[784,641,748,840],[1061,646,1029,841],[1342,644,1303,840],
    [230,905,198,1096],[506,903,470,1098],[787,904,747,1097],[1056,903,1026,1097],[1335,904,1305,1098]
  ],
};

// A separate plate revisits species with distinctive plumage. Keep the
// original eye seeds above so adjacent cutouts stay unchanged on rebuild.
const corrections={
  150:[360,116,294,424], 193:[766,119,726,415],
  203:[1193,110,1144,400], 206:[1580,116,1534,423],
  234:[340,602,277,858], 263:[761,566,689,862],
  300:[1208,570,1134,864], 323:[1596,570,1533,866]
};

// Grow all connected components from the eyes simultaneously to preserve
// long bills and tails, including those extending into neighboring cells.
function extract({data,info:{width:w,height:h}}, marks, ids) {
  const owner=new Uint8Array(w*h), queue=new Uint32Array(w*h);
  const alpha=p=>data[p*4+3];
  const birds=marks.map(([x,y])=>({x,y,l:x,r:x,t:y,b:y,n:0}));
  let end=0;
  for (const [i,{x,y}] of birds.entries()) {
    const p=y*w+x;
    assert(alpha(p)>185,`Eye ${ids[i]} is transparent at ${x},${y}`);
    owner[p]=i+1;
    queue[end++]=p;
  }
  for (const limit of [88,20,6]) {
    for (let k=0; k<end; k++) {
      const p=queue[k], x=p%w;
      for (let row=p-w; row<=p+w; row+=w) {
        for (let q=row-(x>0); q<=row+(x<w-1); q++) {
          if (owner[q]===0 && alpha(q)>=limit) {
            owner[q]=owner[p];
            queue[end++]=q;
          }
        }
      }
    }
  }
  let skipped=0;
  for (let p=0; p<owner.length; p++) {
    if (!owner[p]) {
      if(alpha(p)>80) skipped++;
      continue;
    }
    const a=birds[owner[p]-1], x=p%w, y=Math.floor(p/w);
    a.l=Math.min(a.l,x); a.r=Math.max(a.r,x);
    a.t=Math.min(a.t,y); a.b=Math.max(a.b,y);
    a.n++;
  }
  if(skipped>35)console.warn('Plate',ids[0],'detached pixels:',skipped);
  return birds.map(({l,r,t,b,n},i)=>{
    assert(n>w*h/700 && n<w*h/marks.length,'Unexpected silhouette size '+ids[i]);
    const width=r-l+5, height=b-t+5, rgba=Buffer.alloc(width*height*4);
    for (let y=t; y<=b; y++) for (let x=l; x<=r; x++) {
      const p=y*w+x;
      if (owner[p]===i+1) rgba.writeUInt32LE(data.readUInt32LE(p*4),((y-t+2)*width+x-l+2)*4);
    }
    return {left:l-2,top:t-2,width,height,rgba};
  });
}

async function validate(frames) {
  const species=JSON.parse(await fs.readFile('art/species330.json','utf8'));
  assert.equal(species.length,300);
  assert.deepEqual(Object.keys(frames).map(Number),species.map(b=>b.id));
  const hashes=new Set();
  let bytes=0;
  for(const [id,{width,height,eye,foot,right}] of Object.entries(frames)) {
    assert([...eye,...foot].every(v=>v>0 && v<1),'Bad anchor '+id);
    assert(eye[1]<foot[1] && typeof right==='boolean','Bad pose '+id);
    const buf=await fs.readFile('web/assets/'+id+'.webp');
    bytes+=buf.length;
    const hash=createHash('sha256').update(buf).digest('hex');
    assert(!hashes.has(hash),'Duplicate sprite '+id);
    hashes.add(hash);
    const {data,info}=await sharp(buf).raw().toBuffer({resolveWithObject:true});
    assert(info.width===width && info.height===height && info.channels===4,'Bad dimensions or alpha '+id);
    const alpha=(x,y)=>data[(y*width+x)*4+3];
    assert(alpha(Math.round(eye[0]*width),Math.round(eye[1]*height))>190,'Missing eye '+id);
    for(let x=0;x<width;x++)assert(!alpha(x,0)&&!alpha(x,height-1),'Clipped row '+id);
    for(let y=0;y<height;y++)assert(!alpha(0,y)&&!alpha(width-1,y),'Clipped column '+id);
    // The contact point is between the feet, so test a horizontal band.
    const fx=Math.round(foot[0]*width), fy=Math.round(foot[1]*height);
    const dx=Math.round(.15*width);
    let count=0;
    for(let y=Math.max(0,fy-4);y<=Math.min(height-1,fy+4);y++)
      for(let x=Math.max(0,fx-dx);x<=Math.min(width-1,fx+dx);x++)
        if(alpha(x,y)>=80)count++;
    assert(count>0,'No foot or waterline contact '+id);
  }
  console.log(hashes.size,'unique sprites verified,',bytes,'bytes');
}

async function cut(name,ids,marks) {
  const sheet=await sharp('art/field'+name+'.png').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const parts=extract(sheet,marks,ids);
  return new Map(ids.map((id,i)=>[id,{...parts[i],mark:marks[i]}]));
}

async function main() {
  if(process.argv.includes('--check'))
    return validate(JSON.parse(await fs.readFile('art/anchors330.json','utf8')));
  const preview=process.argv.includes('--preview');
  const onlyCorrections=process.argv.includes('--corrections');
  const ids=process.argv.slice(2).filter(v=>/^\d+$/.test(v)).map(Number);
  const frames=ids.length||onlyCorrections?JSON.parse(await fs.readFile('art/anchors330.json','utf8')):{};
  const replacements=await cut('Corrections',Object.keys(corrections).map(Number),Object.values(corrections));
  if(preview)await fs.mkdir('work',{recursive:true});
  for(const first of ids.length ? ids : Object.keys(plates).map(Number)) {
    const marks=plates[first], thumbs=[];
    assert.equal(marks.length,20);
    const keys=marks.map((_,i)=>first+i);
    if(onlyCorrections&&!keys.some(id=>replacements.has(id)))continue;
    const parts=onlyCorrections?new Map():await cut(first,keys,marks);
    const cell=500;
    for(const [i,id] of keys.entries()) {
      const part=replacements.get(id)??parts.get(id);
      if(!part)continue;
      const {left,top,width,height,rgba,mark:[ex,ey,fx,fy,right=true]}=part;
      const norm=(x,y)=>[+((x-left)/width).toFixed(4),+((y-top)/height).toFixed(4)];
      const eye=norm(ex,ey), foot=id<64?[.5,.94]:norm(fx,fy);
      assert([...eye,...foot].every(v=>v>0 && v<1),'Bad anchor '+id);
      frames[id]={eye,foot,right,width,height};
      const file='web/assets/'+id+'.webp';
      const {size}=await sharp(rgba,{raw:{width,height,channels:4}})
        .webp({quality:88,alphaQuality:88,effort:6,smartSubsample:true}).toFile(file);
      console.log(id,width,height,eye,foot,size);
      if(preview) {
        const guide=Buffer.from(`<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><g stroke="#05ffad" stroke-width="1.2" fill="none"><circle cx="${ex-left}" cy="${ey-top}" r="7"/><circle cx="${foot[0]*width}" cy="${foot[1]*height}" r="5"/><path d="M0 ${foot[1]*height}h${width}"/></g></svg>`);
        const input=await sharp(file).composite([{input:guide}]).png().toBuffer();
        thumbs.push({input,top:Math.floor(i/5)*cell+Math.floor((cell-height)/2),left:i%5*cell+Math.floor((cell-width)/2)});
      }
    }
    if(preview)await sharp({create:{width:5*cell,height:4*cell,channels:3,background:'#667b79'}})
      .composite(thumbs).jpeg({quality:92}).toFile('work/plates'+first+'.jpg');
  }
  await validate(frames);
  const rows=Object.entries(frames).map(([id,x])=>`  "${id}":${JSON.stringify(x)}`);
  await fs.writeFile('art/anchors330.json','{\n'+rows.join(',\n')+'\n}\n');
}
main().catch(e=>{console.error(e);process.exitCode=1});
