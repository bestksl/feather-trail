  function mount(img,body,optic){
    const key=Shelf.asset(body,optic);
    if(asset===key&&skin)return;
    point=points[key];
    if(!point)return;
    const scale=clamp(.66+Math.min(550,optic.length)*.00083+optic.diameter*.00065,.72,1.24);
    heavy=clamp(.8+optic.weight/5400,.86,1.5);
    reset();
    if(skin){
      holder.remove(skin);skin.material.uniforms.photo.value.dispose();
      skin.material.dispose();skin.geometry.dispose();skin=null;
    }
    asset=key;skin=model(img,optic,scale);sight();
  }
