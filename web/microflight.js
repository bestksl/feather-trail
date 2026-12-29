// Slow-motion flights over a single leaf or flower. Paths have no frame history
// so the finder can sample ahead for tracking and replay the same exposure.
const MicroFlight=(()=>{
  'use strict';
  const {sin,cos,PI,min,max,tanh}=Math;
  const unit=x=>max(0,min(1,x));
  function ease(x){x=unit(x);return x*x*(3-2*x)}

  // Fraction of airborne time, lateral position, height, depth, next phase.
  // Equal coordinates at consecutive marks are deliberate hovering intervals.
  const cases=[
    [.19,-.46,.73,.28,'爬升'],[.34,-1,.93,.68,'盘飞'],
    [.53,-.28,1,.96,'盘飞'],[.72,.84,.82,.34,'回转'],[.81,.79,.69,-.13,'降落']
  ];
  const nectar=[
    [.20,-.71,.81,.46,'悬停'],[.34,-.71,.81,.46,'巡飞'],
    [.48,-.13,1,.96,'巡飞'],[.64,.86,.69,.54,'悬停'],[.78,.86,.69,.54,'降落']
  ];
  const dart=[
    [.17,-.57,.83,.31,'悬停'],[.38,-.57,.83,.31,'突飞'],
    [.56,.83,.98,-.41,'悬停'],[.76,.83,.98,-.41,'回转'],[.87,.21,.61,.49,'降落']
  ];
  const drift=[
    [.18,-.62,.74,.18,'翻飞'],[.28,-1,.91,.69,'翻飞'],
    [.47,-.08,.63,1,'翻飞'],[.61,.74,.99,.43,'滑翔'],
    [.68,.92,.93,.11,'滑翔'],[.82,.39,.66,-.39,'降落']
  ];
  const patrol=[
    [.19,-.89,.78,.71,'悬停'],[.32,-.89,.78,.71,'巡飞'],
    [.49,.08,.92,.25,'巡飞'],[.64,.96,.93,-.49,'悬停'],
    [.77,.96,.93,-.49,'降落']
  ];
  const spring=[
    [.12,-.52,.76,.48,'跃升'],[.22,-.96,1,.73,'展翅'],
    [.41,-.65,.63,.95,'平飞'],[.61,.55,.72,.18,'滑翔'],
    [.72,.89,.74,-.17,'滑翔'],[.83,.61,.56,-.52,'降落']
  ];
  const sweep=[
    [.18,-.52,.70,.56,'爬升'],[.31,-.94,.86,1,'巡飞'],
    [.51,-.11,.96,.47,'巡飞'],[.7,.98,.69,-.23,'回转'],[.8,.82,.62,-.49,'降落']
  ];

  // Insects.sizes is body length or open span, in mm. The longer subjects
  // turn more gently to keep both wing tips clear of the adjacent perch.
  // Path, duration (s), excursion along X/Y/Z, undulation (Hz and amplitude).
  const flights=[
    [cases,  5.90,1.53,1.49, .84,1.57,.046], // 七星瓢虫
    [nectar, 6.10,1.43,1.14, .79,1.89,.036], // 中华蜜蜂
    [drift,  6.25, .91, .83, .64,1.72,.091], // 菜粉蝶
    [drift,  6.80, .59, .66, .41,1.08,.072], // 柑橘凤蝶
    [drift,  5.90, .79, .79,-.48,1.96,.067], // 小红蛱蝶
    [patrol, 6.45, .82, .62, .43,1.11,.019], // 白尾灰蜻
    [patrol, 5.85, .89, .74,-.49,1.43,.024], // 红蜻
    [drift,  6.50, .82, .78, .55,1.41,.054], // 黑色蟌
    [spring, 5.75,1.15,1.11, .61,1.51,.052], // 斑衣蜡蝉
    [cases,  6.80, .83, .78, .46, .83,.042], // 独角仙
    [cases,  6.45, .89, .89,-.53,1.04,.049], // 扁锹甲
    [sweep,  6.25, .76, .76, .41,1.25,.041], // 中华大刀螳
    [spring, 5.65,1.13,1.03,-.65,1.07,.034], // 中华稻蝗
    [sweep,  5.35,1.05, .93,-.64,1.37,.024], // 黑蚱蝉
    [dart,   6.15,1.24,1.14, .76,2.13,.022], // 黑带食蚜蝇
    [drift,  6.65, .71, .68, .49,1.29,.082], // 大紫蛱蝶
    [cases,  5.55,1.13,1.12, .68,1.74,.061], // 铜绿丽金龟
    [sweep,  6.10,1.23,1.02, .72,1.53,.049], // 麻皮蝽
    [drift,  5.35, .92, .71,-.38,1.74,.047], // 青凤蝶
    [drift,  6.14, .78, .82, .56,1.47,.072], // 斐豹蛱蝶
    [drift,  5.53,1.12, .94,-.58,2.31,.098], // 宽边黄粉蝶
    [drift,  5.97, .87, .78, .51,1.86,.057], // 翠蓝眼蛱蝶
    [drift,  6.62, .66, .65,-.38,1.07,.067], // 碧凤蝶
    [drift,  6.33, .76, .69, .44,1.35,.068], // 玉带凤蝶
    [drift,  6.89, .54, .69, .36, .87,.093], // 柞蚕蛾
    [drift,  6.73, .62, .67,-.39,1.21,.084], // 绿尾大蚕蛾
    [drift,  6.17, .82, .74, .46,1.63,.087], // 红珠凤蝶
    [drift,  5.64,1.09,1.07, .71,2.57,.083], // 酢浆灰蝶
    [drift,  6.13, .99, .88,-.64,1.19,.036], // 小环蛱蝶
    [nectar, 5.87,1.11,1.13, .76,2.25,.018], // 咖啡透翅天蛾
    [patrol, 6.29, .92, .81, .53,1.26,.017], // 黄蜻
    [drift,  6.50, .78, .82, .43,1.81,.079], // 斑丽翅蜻
    [patrol, 5.62,1.01, .71,-.57,1.27,.022], // 玉带蜻
    [patrol, 6.21, .97, .72, .47,1.61,.025], // 晓褐蜻
    [drift,  6.35,1.14,1.05, .72,1.74,.054], // 东亚异痣蟌
    [patrol, 5.72,1.08, .83,-.58,1.59,.024], // 黄翅蜻
    [cases,  5.78,1.62,1.36, .79,1.81,.048], // 异色瓢虫
    [cases,  5.62,1.74,1.58,-.85,1.98,.054], // 龟纹瓢虫
    [cases,  6.18, .98,1.08, .66,1.21,.057], // 光肩星天牛
    [cases,  6.45, .94, .91,-.54, .96,.042], // 桑天牛
    [sweep,  5.79,1.37,1.05, .75,1.71,.045], // 茶翅蝽
    [sweep,  6.24,1.33,1.24,-.77,1.68,.049], // 绿蝽
    [drift,  6.46,1.34,1.26, .84,1.49,.089], // 中华草蛉
    [spring, 5.82,1.18,1.14, .76,1.04,.033], // 东亚飞蝗
    [spring, 5.47,1.15,1.10,-.67,1.51,.038], // 中华负蝗
    [dart,   5.66,1.33,1.12, .68,1.75,.028], // 黄脚胡蜂
    [nectar, 6.09,1.26,1.12,-.61,1.56,.045], // 竹木蜂
    [cases,  6.04,1.10,1.07, .78,1.47,.034]  // 白星花金龟
  ];
  // Monotone Hermite tangents give continuous speed without overshooting
  // the perch on touchdown or drifting into a neighbouring landing.
  for(const marks of [cases,nectar,dart,drift,patrol,spring,sweep]){
    marks.unshift([0,0,0,0,'起飞']);marks.push([1,0,0,0,'降落']);
    for(let i=0;i<marks.length;i++){
      const a=marks[i-1],b=marks[i],c=marks[i+1];
      for(let j=1;j<=3;j++){
        const left=a?(b[j]-a[j])/(b[0]-a[0]):0;
        const right=c?(c[j]-b[j])/(c[0]-b[0]):0;
        b.push(left*right>0?2*left*right/(left+right):0);
      }
    }
  }
  function sample(marks,u){
    let i=1;
    while(i<marks.length-1&&u>=marks[i][0])i++;
    const a=marks[i-1],b=marks[i],span=b[0]-a[0];
    const f=unit((u-a[0])/span),w=ease(f),v=span*f*(1-f);
    const value=j=>a[j]+(b[j]-a[j])*w+v*((1-f)*a[j+4]-f*b[j+4]);
    return {x:value(1),y:value(2),z:value(3),stage:a[4]};
  }
  function pose(id,seconds){
    const [path,duration,width,height,depth,hz,bob]=flights[id];
    const done=seconds>=duration;
    if(done||seconds<=0)return {x:0,y:0,z:0,yaw:0,roll:0,pitch:0,beat:0,stage:done?'停栖':'起飞',done};
    const heavy=path===cases,jump=path===spring,flutter=path===drift;
    // Open the wing cases before lifting. Jumpers leave the leaf on their
    // legs and only then spread their wings. Fold them once the feet settle.
    const delay=heavy?.28:jump?.025:.105,settle=heavy?.24:.11;
    const time=duration-delay-settle,u=unit((seconds-delay)/time);
    const p=sample(path,u),size=Insects.sizes[id];
    const airborne=ease(u/.17)*ease((1-u)/.17);
    const wave=seconds*2*PI*hz+id*.89;
    const ripple=airborne*bob;
    const open=heavy?.75:flutter?.60:.43;
    const beat=ease((seconds-(jump?.13:0))/open)*ease((duration-seconds)/open);
    const glide=(flutter||jump)?ease((u-.59)/.07)*ease((.84-u)/.07):0;
    const x=size*width*(p.x+ripple*.48*sin(.71*wave));
    // Gain clearance for the first downstroke, especially above broad
    // petals. The reciprocal on approach leaves room for the final beat.
    const edge=min(u,1-u)*time;
    const clearance=(flutter?.24:heavy?.13:jump?.03:.07)*ease(edge/.42)*(1-ease(edge/(time*.20)));
    const y=size*(height*(p.y+ripple*(1-.72*glide)*sin(wave+.42*cos(.57*wave)))+clearance);
    const z=size*depth*(p.z+ripple*.62*cos(.63*wave));

    // Smooth the turn over a short time window. Lead with the head, tilt
    // into horizontal acceleration and flare a little before landing.
    const back=sample(path,u-.05),ahead=sample(path,u+.05);
    const turn=tanh(1.75*(ahead.x-p.x+.42*(p.x-back.x))/(time*.071));
    const bank=tanh(4*(ahead.x-2*p.x+back.x));
    const rise=tanh((ahead.y-back.y)/(time*.10));
    const bias=[7,11,12].includes(Insects.form(id))?.84:flutter||path===patrol?.19:.57;
    const yaw=airborne*(bias+turn*(flutter?.78:1.04)+.078*sin(.34*wave));
    const roll=-airborne*bank*(flutter?.39:.26)+ripple*.87*cos(wave);
    const pitch=airborne*(.096-.21*rise-.23*ease((u-.81)/.14))+ripple*.47*sin(wave);
    return {x,y,z,yaw,roll,pitch,beat:beat*(1-.17*glide),stage:p.stage,done:false};
  }
  return {pose};
})();
