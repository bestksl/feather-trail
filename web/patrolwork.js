// Illustrated close work happens at the station. No raycasts, extra 3D
// textures or hit targets in the camera view.
const PatrolWork=(()=>{
  const art=(box,content)=>'<svg viewBox="0 0 '+box+'" aria-hidden="true" fill="none" xmlns="http://www.w3.org/2000/svg">'+content+'</svg>';
  const spot=(name,body,label)=>'<button type="button" data-pick="'+name+'">'+body+'<span>'+label+'</span></button>';
  const shore=art('700 190',
    '<path fill="#c9b68d" d="M0 0H700V190H0Z"/><path fill="#73a89c" d="M0 0H700V47Q535 36 406 51T118 45L0 67Z"/>'+
    '<path stroke="#e7f2cd" opacity=".8" stroke-width="3" d="M0 67Q87 39 176 54T407 53T700 51M49 22h90m185-3h123m-49 15h70m104-12h49"/>'+
    Array.from({length:110},(_,i)=>'<ellipse cx="'+(23+i*89%665)+'" cy="'+(75+i*37%103)+'" rx="'+(1+i%6)+'" ry="1.7" fill="'+(i%3?'#997f57':'#efe4bc')+'" opacity=".42"/>').join('')+
    '<g fill="#65724b"><path d="M0 86Q-1 47 12 20L10 60Q13 46 35 40L14 66 6 94ZM674 98Q684 73 673 45L692 78 700 31V89Z"/></g>');
  const objects={
    branch:['枯枝','<path stroke="#69452c" stroke-width="6" stroke-linecap="round" d="M15 61 42 43 53 29 91 15M36 48 56 53 74 43M52 30 41 19 27 15"/><path fill="#526031" d="M72 45Q77 28 93 34Q83 46 72 45Z"/>'],
    can:['易拉罐','<g transform="rotate(-28 55 40)"><rect x="36" y="14" width="38" height="53" rx="7" fill="#b44831"/><path d="M36 34h38v15H36Z" fill="#fff1c4"/><ellipse cx="55" cy="15" rx="17" ry="5" fill="#e1ddd3" stroke="#6c7976" stroke-width="2"/><ellipse cx="61" cy="15" rx="5" ry="2.5" fill="#49504b"/><path stroke="#f1ecd6" stroke-width="4" d="M38 64q16 4 34 0"/></g>'],
    shell:['空螺壳','<path d="M20 52Q21 22 43 15Q69 10 84 38L93 52 64 58Q38 73 20 52Z" fill="#ebd7a7" stroke="#97744d" stroke-width="3"/><path d="M70 55Q31 66 33 40Q34 21 53 25T58 46Q43 52 45 38L51 36M70 37Q70 47 82 51" stroke="#a87a45" stroke-width="4"/>'],
    bottle:['塑料瓶','<g transform="rotate(32 55 40)"><path d="M47 14h16v10q12 4 11 15v27q-20 7-38 0V39q0-11 11-15Z" fill="#b2d8d3" stroke="#467884" stroke-width="2"/><rect x="44" y="5" width="22" height="12" rx="3" fill="#244754"/><path fill="#247999" d="M36 37h38v18H36Z"/><path d="M42 31v30" stroke="white" opacity=".72" stroke-width="4"/></g>']
  };
  function bank(){
    const order=Object.keys(objects);
    for(let i=3;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    return shore+order.map(id=>spot(id,art('110 80','<ellipse cx="55" cy="66" rx="37" ry="6" fill="#714b27" opacity=".34"/>'+objects[id][1]),objects[id][0])).join('');
  }
  function panes(n){
    let html='';
    for(let i=0;i<3;i++){
      const pane=art('214 130',
        '<g transform="translate('+(-214*i)+' 0)"><rect width="642" height="130" fill="#a9c9c5"/>'+
        '<circle cx="451" cy="31" r="19" fill="#e6dfba"/>'+
        '<path d="M0 77Q85 19 144 52T258 49L315 16 331 29 352 22 488 79 596 37 642 50V130H0Z" fill="#729b8d"/>'+
        '<path d="M0 87Q49 54 106 83T234 81T417 87T560 63T642 93V130H0Z" fill="#3d695a"/>'+
        '<path d="M0 118Q56 88 105 106T214 90T428 107T642 78V130H0Z" fill="#224b42"/>'+
        '<path d="M133 30q9 0 11 6 1-6 10-6M101 18q8 1 9 5 0-4 7-4M171 23q7-1 10 4 1-5 8-4" stroke="#33534c" stroke-width="2.2"/></g>'+
        '<path d="M-10 74 114-10M-10 96 150-10" stroke="#fff" opacity=".25" stroke-width="9"/>'+
        (i<n?'<defs><pattern id="window'+i+'" width="13" height="13" patternUnits="userSpaceOnUse"><circle cx="6" cy="6" r="2.2" fill="#fff9d8"/></pattern></defs><rect width="214" height="130" fill="url(#window'+i+')"/>':''));
      html+=spot(String(i),pane,(i<n?'✓ 已标记':i===n?'贴上点阵':'待标记')+' · '+['左','中','右'][i]+'窗');
    }
    return html;
  }
  // Each bank has its own continuous line. The highlighted offcut must be
  // traced to the empty reel, not the decoys. A halo separates crossings.
  function line(n){
    const paths=n?['M50 38C234 38 304 155 484 155S536 35 625 35','M50 151C300 151 268 20 433 24S515 154 625 154','M50 94C188 94 203 177 260 121S413 87 625 94']:
      ['M50 96C200 96 181 22 303 22S432 153 625 154','M50 37C243 37 231 154 344 154S415 34 625 35','M50 154C259 154 309 64 378 71S550 94 625 94'];
    const start=n?38:96;
    const canvas='<path fill="#416d63" d="M0 0h700v190H0Z"/><path fill="#739378" d="M0 0q118 64 20 190H0ZM700 0q-134 67-50 190h50Z"/>'+
      paths.map(d=>'<path d="'+d+'" stroke="#254840" stroke-width="11"/><path d="'+d+'" stroke="#fbe7af" stroke-width="4"/>').join('')+
      '<circle cx="49" cy="'+start+'" r="15" fill="#ffc55e" stroke="#fff0bf" stroke-width="4"/>'+
      '<path d="M15 '+(start-8)+'v16l12-8Z" fill="#fff0bf"/>';
    return art('700 190',canvas)+['甲','乙','丙'].map((v,i)=>spot(String(i),'',v+' 线轴')).join('');
  }
  function path(){
    return art('700 190','<rect width="700" height="190" fill="#6e9466"/>'+
      '<path d="M0 0H700V28Q491 94 388 45T0 55Z" fill="#5f9a9d"/>'+
      '<path d="M44 119Q285 56 520 128T700 102V190H0Z" fill="#89a968"/>'+
      '<path d="M25 100C173 100 152 23 321 23S503 97 660 97M25 100Q398 125 660 97M25 100C166 101 145 168 315 168S553 97 660 97" stroke="#f1dab3" stroke-width="10"/>'+
      '<g stroke="#416442" stroke-width="3"><path d="M283 116l-10-35 20 31 11-39 4 42M340 115l5-41 13 35 18-29-6 37"/></g>'+
      '<g fill="#fff3c6"><ellipse cx="313" cy="103" rx="7" ry="11"/><ellipse cx="330" cy="104" rx="7" ry="10"/></g>'+
      '<path d="M294 104q22 32 51 0Z" fill="#8c552f"/>'+
      '<g fill="#172c25" font-size="19" font-weight="600"><text x="348" y="31">浅水</text><text x="392" y="115">草窝</text><text x="365" y="171">步道</text></g>'+
      '<circle cx="25" cy="100" r="11" fill="#ffd367"/><path d="M651 114 660 66 669 114" fill="#e8d4ad"/>'+
      '<path stroke="#fbe9c9" stroke-width="7" d="M641 45 679 84M642 84 679 46"/>')+
      ['甲 · 过浅水','乙 · 穿草窝','丙 · 沿步道'].map((v,i)=>spot(String(i),'',v)).join('');
  }
  const feedback={
    bank:'点选两件垃圾，别把天然物也带走。',pane:'从左到右，为玻璃外侧贴满标记。',
    line:'从金色断头顺着线找右侧的线轴。',path:'从左侧入口到风车，走哪一条线？'
  };
  function open(t,n,solve,back){
    const draw={bank,pane:panes,line,path}[t.id];
    const label=t.id==='line'?(n?'白鹭洲':'听瀑滩'):t.where;
    panel(t.title,label,'<div class="workbench"><div id="workHint" role="status">'+feedback[t.id]+'</div>'+
      '<div class="taskScene '+t.id+'">'+draw(n)+'</div></div>','rescuePanel patrolWork',back);
    let removed=0;
    const hint=$('workHint');
    for(const button of $('panel').querySelectorAll('[data-pick]'))button.onclick=()=>{
      if(!button.isConnected||button.disabled)return;
      const k=button.dataset.pick;
      if(t.id==='bank'){
        if(k==='branch'||k==='shell'){hint.textContent=k==='branch'?'留下枯枝，小虫喜欢藏在下面。':'这是自然留下的螺壳。再找找人造物。';return}
        button.disabled=true;button.classList.add('removed');
        if(++removed<2){hint.textContent='已收好一件，还有一件。';return}
      }
      if(t.id==='pane'&&+k!==n){hint.textContent='从'+['左窗','中窗','右窗'][n]+'开始贴，避免漏掉一扇。';return}
      if(t.id==='line'&&+k!==(n?0:2)){hint.textContent='这条线没有连到金色断头，沿着交叉处再看一遍。';return}
      if(t.id==='path'&&k!=='2'){hint.textContent=k==='0'?'浅水里有正在觅食的涉禽。':'这条路会直接经过草窝。';return}
      solve();
    };
  }
  return {open};
})();
