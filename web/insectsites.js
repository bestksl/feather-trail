// Each row follows MacroField.routes. Metres [x, z, viewing x, viewing z].
// The last two coordinates point back towards a path, so close-ups approach
// from the walkable side. Walking or changing lenses never moves a patch.
const InsectSites=(()=>{
  const patches=[
    // 溪谷（无 3DGS 的林荫步道）
    [[1.34,9.55,0,11.6],[-3.3,3.47,-1.57,4.8],[-.1,-7.05,-1.59,-6.2],[-2.36,-15.4,-.28,-14.7],[-3.45,14.57,-1.63,15.52]],
    // 春樱花径
    [[-1.46,9.6,0,11.6],[.23,3.9,-1.84,4.82],[-3.57,-7.91,-1.65,-7.86],[1.45,-13.82,0,-12.2],[10.44,13.37,11.35,15.22]],
    // 牛角大圩
    [[1.68,9.73,0,11.6],[2.08,3.3,.58,4.18],[1.91,-11.3,.05,-10.6],[-4.75,-1.7,-2.95,-1.73],[-3.28,18.56,-1.61,17.02]],
    // Keep the first dragonfly on the verge, clear of the phone shutter
    // and lens-down button in both observation and 100 mm framing.
    [[.82,11.4,0,13.9],[-6.86,7.55,-6.26,9.41],[8.1,8.22,8,9.75],[3.77,-.73,3.57,1.19],[-8.88,13.99,-6.83,13.88]],
    // Snap the waterfall and flower-slope patches to 2/3 m terrain vertices
    // so the insect bases follow both the visible and the walking surface.
    // 大蜀山 · 环山路、火山瀑、南坡花谷、蜀峰湾、湖畔疏林
    [[-1.24,13.15,0,16],[-46/3,-22/3,-13,-7.33],[-52/3,158/3,-18,50],[9.28,10.37,11.75,11],[10,-19.72,10.5,-22]],
    // 夜观 · 林间树皮和北山口
    [[2.02,14.51,0,16],[-46/3,-22/3,-13,-7.33],[9.27,10.48,11.75,11],[10,-19.72,10.5,-22],[-19.35,-52.57,-18,-50]],
    // 巢湖 · 从浮码头沿栈桥上岸，首丛花在湖街入口旁
    [[-79.2,30.7,-80.8,30.7],[-2,-46,0,-46],[4,-54,2,-54],[-88,209,-88,207],[-9,-386,-11,-386]],
    // First patch uses [lateral offset, distance from spawn] on the curved towpath.
    [[-4.26,1.99,-2.98,.48],[-497.5,-290,-495.5,-290],[-105.146,132,-105.146,130],[54.07,-22,55.47,-21.4],[68.9,58.1,69.0,60.1]],
    [[-308.3,346.3,-307.5,347.9],[-438,-164,-436,-164],[20,165,22,165],[46,-761,48,-760],[-407,618,-407,620]]
  ];
  // The scanned trail is only three metres wide. Stagger the two verges.
  const grove=[[1.18,9.54,0,11.6],[-1.18,7.06,0,8],[-.79,13.93,0,12.7],[1.08,4.8,0,5.35],[-1.01,2.58,0,3.3]];

  // Each landing is paired with a walkable approach. The two larger lowland
  // maps had a second circuit, formerly repeating the same five species.
  const farther=[
    [[8.84,9.55,8.44,11],[-10.23,6.34,-8.73,6.28],[-5.4,-1.75,-4.34,-2.81],[-7.66,-10.1,-6.6,-11.16],[1.85,19.87,0.79,18.81]],
    [[-1.46,17.1,-1.46,15.6],[-6.7,6.77,-5.31,6.2],[1.73,-2.61,0.67,-3.67],[8.38,-10.95,6.99,-11.52],[15.74,18.67,14.68,17.61]],
    [[-36,-49,-36,-51],[34,10,36,10],[20,45,21.4,45],[-21,49,-21,51],[-6,-49,-6,-51]],
    [[-51,1,-49,1],[45,4,47,4],[-52,37,-54,37],[1.8,47,0,47],[51,42,53,42]],
    [[5.69,16.02,4.3,15.45],[-7.83,-7.33,-8.82,-6.2],[-9.83,52.67,-11.33,52.67],[12.15,17.3,11.58,15.91],[7.13,-12.79,7.7,-14.18]],
    [[12.15,17.3,11.58,15.91],[-7.83,-7.33,-8.82,-6.2],[2.34,7.61,3.73,8.18],[7.13,-12.79,7.7,-14.18],[-11.85,-52.57,-13.35,-52.57]],
    [[-79.2,38.2,-79.2,36.7],[5.5,-46,4,-46],[11.5,-54,10,-54],[-80.5,209,-82,209],[-1.5,-386,-3,-386]],
    [[195.92,-665.08,196.49,-666.47],[-490,-290,-491.5,-290],[-99.84,137.3,-100.9,136.24],[61,-19.13,59.61,-19.7],[75.83,60.97,74.44,60.4]],
    [[-304.98,362.97,-305.37,361.01],[-427,-164,-429,-164],[31,165,29,165],[57,-761,55,-761],[-396,618,-398,618]]
  ];
  const groveSide=[[1.21,2.46,-0.29,2.46],[-1.21,4.46,0.29,4.46],[1.21,6.71,-0.29,6.71],[-1.21,8.96,0.29,8.96],[1.21,13.71,-0.29,13.71]];
  function layout(place){
    // 5.0 moved the gate and resurveyed the trails. Use actual verges
    // by the north gate, waterfall, peach grove, pine ridge and lake.
    const points=(place===4||place===5)&&Shushan.v5?[
      [483.75,-757.75,483.75,-760.25],[227.75,-251.75,227.75,-254.25],
      [-1580,-259,-1581.875,-256.5],[135.5,-463,137.375,-460.5],[1130.5,-100,1130.5,-102.5],
      [494.75,-757.75,492.75,-757.75],[238.75,-251.75,236.75,-251.75],[-1569,-259,-1571,-259],[146.5,-463,144.5,-463],[1141.5,-100,1139.5,-100]
    ]:(place===4||place===5)&&Shushan.big?[
      [143,-1246,145,-1248],[461,-383,457.5,-382.5],[101,744,96,742.5],
      [1092,12,1096.5,12],[1084,-544,1087.5,-544.5],
      [135.5,-1246,137,-1246],[468.5,-383,467,-383],[108.5,744,107,744],[1099.5,12,1098,12],[1086.87,-537.07,1086.3,-538.46]
    ]:place===0&&TrailGS.active?grove.concat(groveSide):patches[place].concat(farther[place]);
    return points.map(([x,z,u,v],i)=>{
      if(place===7&&i===0){
        z+=Heng.plan.spawn.z;v+=Heng.plan.spawn.z;
        x+=Heng.spine(z);u+=Heng.spine(v);
      }
      if(place===6){
        // The last patch is on the pagoda platform. Keep its camera
        // approach and flowers together when the ridge changes.
        if(i%5===4){x+=Laoshan.towerX;u+=Laoshan.towerX}
        if(i%5!==0){z=Laoshan.worldZ(z);v=Laoshan.worldZ(v)}
      }
      const id=MacroField.routes[place][i];
      // On the scanned trail, lift low leaves above the fern fronds.
      const height=MacroField.species[id].kind==='bark'?.075:[0,16,17].includes(id)&&!(place===0&&TrailGS.active)?.095:.235;
      return {id,x,y:Trail.floor(x,z,place),z,height,yaw:Math.atan2(u-x,v-z)};
    });
  }
  return {layout};
})();
