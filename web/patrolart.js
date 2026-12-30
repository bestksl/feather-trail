// Enamel field pins. A single inline path per icon keeps the gallery sharp
// at phone sizes, and the journal stays usable without a network connection.
const PatrolArt=(()=>{
  const motif={
    egret:'M5 25Q9 18 14 19C22 21 10 4 23 6L30 9H23C16 9 28 24 16 25H5ZM13 25l-2 4m8-5-2 5M6 28h21',
    leaf:'M6 24C2 10 16 8 27 4Q30 26 9 25M4 28l17-17M14 18v-6m-4 10h7m1-7h5',
    worm:'M4 22Q11 27 18 22T29 21M5 18C12 20 8 6 15 7C24 8 15 19 23 17L27 14M7 11l2 2M12 6l2 5m6-3-4 2m2 5 4-1m0 5 2-4M5 26h23',
    ring:'M12 11a9 9 0 1 0 8 5M20 21A9 9 0 1 0 12 16M10 4 8 7M4 9 2 7M26 24l3 2m-8 0 1 3',
    letter:'M4 9h24v16H4ZM4 10l12 9 12-9M5 24l8-7m14 7-8-7M10 5h12',
    mountain:'M3 24 12 9l5 9 3-5 9 11ZM8 16l4 2 3-3M20 4v4m-2-2h4M6 28h20',
    wave:'M4 19q3 4 8 0t8 0 8 0M4 25q3 4 8 0t8 0 8 0M4 13h5a7 7 0 0 1 14 0h5M12 13h8',
    window:'M5 6h22v20H5ZM16 6v20M8 16h5m6 0h5M10 10v1m0 10v1m12-12v1m0 10v1',
    reel:'M16 4a12 12 0 1 0 12 12M16 9a7 7 0 1 0 7 7M16 14a2 2 0 1 0 2 2M16 9h8q4 0 4-5M7 8l4 3M6 22l4-3m9 4 2 4',
    nest:'M3 17h26q-4 10-13 10T3 17ZM8 17Q7 4 12 6q4 1 4 11M16 17q2-10 6-8 3 1 2 8M8 17l12 9m-6 0 11-9M5 21h21',
    flock:'M3 14q8-3 14 4 3-10 12-10M6 8q5-1 7 2 1-4 5-5M12 24q5-1 7 2 2-5 8-4',
    wing:'M5 25Q4 14 12 11L29 5Q25 12 20 14L13 16M23 13Q22 18 17 19L11 21M20 19Q16 26 5 25L3 28',
    ridge:'M3 19 13 6l6 7 3-4 7 10ZM9 11l5 3 3-3M5 23h22M12 27h8',
    butterfly:'M15 15C0-7 0 19 9 18 1 28 13 29 16 20 19 29 31 28 23 18 32 19 32-7 17 15M16 10v14m-3-18 3 4 3-4M7 12l3 3m15-3-3 3',
    ear:'M9 13C6 1 26 1 25 12 25 17 21 18 20 23Q18 31 12 26M14 14Q12 9 17 9C22 9 20 16 16 17Q13 18 16 21M4 11v6m4 0v4',
    bike:'M11 21a5 5 0 1 1-10 0 5 5 0 0 1 10 0M31 21a5 5 0 1 1-10 0 5 5 0 0 1 10 0M6 21l6-10 5 10H6Zm11 0 5-10H12l-1-3H8m18 13L21 6h4',
    ship:'M3 18l13-5 13 5-4 6q-4 3-9-1-5 4-9 1ZM8 16V9h16v7M12 9V5h8v4M16 13v7M4 28h24',
    wheel:'M16 4a12 12 0 1 0 .01 0M16 13a3 3 0 1 0 .01 0M4 15h9m6 0h9m-12 4v9M8 11q8-7 16 0'
  };
  // Deep jade, lake blue, amber and garnet with a shared warm brass edge.
  const enamel=[['#346c60','#103c36'],['#45758d','#173b53'],['#9e6339','#633322'],['#944f48','#53292d']];
  function pin(m,lit=true){
    const [hi,lo]=lit?enamel[m.group]:['#34493f','#263932'];
    const rim=lit?'#edc77b':'#72877b',ink=lit?'#ffedbf':'#93a49b';
    return '<svg viewBox="0 0 72 72" class="fieldPin" aria-hidden="true" fill="none">'+
      '<circle cx="36" cy="38" r="32" fill="#071e1c" opacity=".46"/>'+
      '<path d="M36 3 49 6 63 17 68 32 66 48 55 62 36 69 17 62 6 48 4 32 9 17 23 6Z" fill="'+lo+'" stroke="'+rim+'" stroke-width="2"/>'+
      '<circle cx="36" cy="36" r="28" stroke="'+rim+'" stroke-width=".9"/>'+
      '<path d="M12 40A24 24 0 1 1 59 29Q41 45 12 40Z" fill="'+hi+'"/>'+
      '<path d="M17 19Q31 4 51 16M21 56Q39 68 54 53" stroke="'+ink+'" stroke-opacity=".5"/>'+
      '<path d="M36 8l2 3-2 3-2-3zm0 50 2 3-2 3-2-3z" fill="'+rim+'"/>'+
      '<g transform="translate(15.2 15.2) scale(1.3)" stroke="'+ink+'" stroke-linecap="round" stroke-width="1.8" stroke-linejoin="round"><path d="'+motif[m.icon]+'"/></g></svg>';
  }
  return {pin};
})();
