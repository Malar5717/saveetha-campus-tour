/* Local development companion. Kept outside the production bundle. */
(() => {
  if (location.protocol !== 'file:') return;
  const photos = {
    classroom:[['vlog-research/sec-youtube/frames/QW2qcydUQK4_81.jpg','Classroom fittings and seating','QW2qcydUQK4',81]],
    lab:[['vlog-research/sec-youtube/frames/QW2qcydUQK4_65.jpg','Computer desks and displays','QW2qcydUQK4',65],['vlog-research/sec-youtube/frames/QW2qcydUQK4_69.jpg','Lab layout','QW2qcydUQK4',69]],
    upperGallery:[['VOb93X4tP20_0120_grey-wing-court.jpg','Open gallery and garden court'],['VOb93X4tP20_0148_court-arbor-corridor.jpg','Court-facing passage']],
    block: [
      ['round2/files/curved-college/R01-front-close-palms.jpg','Curved glazing, columns and palms'],
      ['round2/files/curved-college/R04-drone-roof-pond-wide.jpg','Roof outline, courtyards and pond'],
      ['8UjUCtYwEAo_0622_curved-glass-front.jpg','Orange end wall and entry drive']],
    entrance: [['YumWrTOYGYM_0160_lobby-entrance.jpg','Steps, handrails and glass doors'],['VOb93X4tP20_0220_entrance-porch.jpg','Centres of Excellence board and portico']],
    lobby: [['YumWrTOYGYM_0200_lobby-inside.jpg','Lobby finishes, seating and banner'],['YumWrTOYGYM_0160_lobby-entrance.jpg','Entrance glazing and threshold']],
    rearCourt: [['VOb93X4tP20_0120_grey-wing-court.jpg','Grey galleries and brick-pattern railings · court not confirmed']],
    greyCourt: [['VOb93X4tP20_0148_court-arbor-corridor.jpg','Planted beds and hallway']],
    orangeCourt: [['VOb93X4tP20_0170_orange-court.jpg','Orange walls and palms'],['curved-review/VOb93X4tP20-161.jpg','Circular red planting beds']],
    wing: [['YumWrTOYGYM_0862_inner-court-wings.jpg','Rectangular wing and open floors'],['round2/files/curved-college/R04-drone-roof-pond-wide.jpg','Roof and wing arrangement']],
    secGate: [['curved-review/college-gate.jpg','Confirmed entrance · pillars, grille and booth','VOb93X4tP20',3],['VOb93X4tP20_0008_side-gate-lodge.jpg','Gate leaves and boundary wall']],
    canteenPath: [['curved-review/bench-path.jpg','Confirmed seating · stone slabs, drains and mesh','YumWrTOYGYM',981],['8UjUCtYwEAo_0603_back-lane.jpg','Possible reverse view · location uncertain']],
    drive: [['YumWrTOYGYM_1012_palm-avenue.jpg','Road, planting strips and painted kerbs'],['round2/files/curved-college/R10-palm-lawn-buses-from-height.jpg','Bus parking beyond the palms']],
    secFood: [['8UjUCtYwEAo_0611_tensile-canteen.jpg','Flared supports and counter location'],['YumWrTOYGYM_0850_canopy-canteen-2.jpg','Bench frames, canopy and awning']],
    cafe: [['vlog-research/food/14-gsat-z21-sec-canopy-food-court.png','Canopy area · aerial context only']],
    treeCanteen: [
      ['curved-review/T80ZLxabADs_0421.jpg','Tree Canteen · outdoor seating, captioned Canteen No. 2'],
      ['vlog-research/sec-youtube/frames/hPaSeeZORoc_336.jpg','Drone view · white wing, blue shed and pond beyond the shops','hPaSeeZORoc',336],
      ['vlog-research/sec-youtube/frames/QW2qcydUQK4_149.jpg','2021 · stall row facing the trees','QW2qcydUQK4',149],
      ['vlog-research/sec-youtube/frames/QW2qcydUQK4_153.jpg','2021 · octagonal seats and raised tree surrounds','QW2qcydUQK4',153],
      ['vlog-research/sec-youtube/frames/QpLCxJm3eoY_153.jpg','2023 · paved aisle alongside the white building','QpLCxJm3eoY',153]],
    both: [['round2/files/plans/R42-campus-block-plan.jpg','Campus plan · historical labels'],['hostels/map.jpg','Building footprints and access roads']],
    ring: [['K9otwKHeWf8_0328_lattice-front-clear.jpg','Lattice, arches and ground floor'],['round2/files/lattice/R30-porch-from-road.jpg','Entrance porch from the road']],
    court: [['round2/files/lattice/R40-inner-courtyard-ground.jpg','Inner elevations and ground level'],['ALlQaSZVbis_0360_inner-court.jpg','Open corridors and tree cover']],
    theatre: [['XRIlvtFEFvU_0059_courtyard-amphitheatre-from-above.jpg','Stepped seating from above'],['uBcGzXiMpPg_0455_courtyard-steps.jpg','Courtyard steps']],
    ahs: [['DQ4UAilinXo_0002_domed-tower-drone.jpg','Tower silhouette and crown'],['8UjUCtYwEAo_0183_domed-tower-evening.jpg','Exterior bands and profile']],
    clock: [['e1nArwEHSxE_0012_clock-roundabout-top.jpg','Clock face and island'],['uBcGzXiMpPg_0118_clock-mound.jpg','Planted slope']],
    yard: [['vlog-research/food/01-GAvrNGYNruo-pump-243-249s.png','Bus yard and pump area']],
    gallery: [['ahs/gallery.png','Seating area · location study']],
    grounds: [['round2/files/route/R17-shaded-seating-court.jpg','Shaded seating and paths']],
    solai: [['vlog-research/food/02-w63wcDKlYMs-solai-hall-overview.png','Dining hall interior'],['vlog-research/food/03-w63wcDKlYMs-solai-hall-entrance.png','Entrance detail']],
    roadFood: [['vlog-research/food/15-pano-CIHM0ogKEICAgID43eXP9AE-h180-stall-canopies.png','Roadside stall canopies']],
    drumFood: [['vlog-research/food/19-GuJjNfHMM9E-drum-booth-court.png','Booths and seating']],
    hostelFood: [['vlog-research/food/12-gsat-z21-creamy-spoon-annam.png','Nearby outlets · aerial context only']]
  };
  photos.block.unshift(
    ['online/files/curved-glass/001-front-drive-full-2560px.jpg','Curved ledge depth and column spacing'],
    ['online/files/curved-glass/003-front-right-overcast.jpg','Curtain folds and glazing in diffuse light'],
    ['vlog-research/sec-youtube/frames/m5lypgKI3s0_1.jpg','Curved front, rectangular wings and rooftop solar panels','m5lypgKI3s0',1],
    ['vlog-research/sec-reels/fb_cover_glassblock.jpg','College cover photo · curtains, round columns and orange end wall']);
  photos.drive.push(['ALlQaSZVbis_0165_curved-block-palms.jpg','Royal palm trunks and clipped planting at the forecourt','ALlQaSZVbis',165]);
  photos.drive.push(['VOb93X4tP20_0316_palm-road-buses.jpg','Smooth drive, planted verges and yellow buses','VOb93X4tP20',316]);
  photos.upperGallery.push(['vlog-research/sec-youtube/frames/QW2qcydUQK4_61.jpg','Staggered railing bars, grey fascia and planted court','QW2qcydUQK4',61]);
  photos.wing.unshift(
    ['vlog-research/sec-youtube/frames/-4wFy9ub8e8_20.jpg','Opposite angle · open courts and pond','-4wFy9ub8e8',20]);
  photos.secFood.unshift(
    ['vlog-research/sec-reels/ytshort_tM0Qz-lH1PI_2.png','GG sign on the shop side of the flared canopy','tM0Qz-lH1PI',2],
    ['curved-review/m5lypgKI3s0_0026.jpg','GG Restaurant lettering · exact bay unverified'],
    ['curved-review/T80ZLxabADs_0428.jpg','Long aisle between seating and shopfronts'],
    ['curved-review/T80ZLxabADs_0425.jpg','Hanging lamps, roof ribs and sloping supports'],
    ['curved-review/T80ZLxabADs_0429.jpg','Orange-framed serving counter and pale lower wall'],
    ['vlog-research/sec-reels/ytshort_tM0Qz-lH1PI_22.png','Close view of the canopy collar','tM0Qz-lH1PI',22]);
  photos.ring.unshift(
    ['vlog-research/sec-reels/ytshort_WOQvsuwKY-Q_5.5.png','University · lattice ring and wedge-shaped courts','WOQvsuwKY-Q',5],
    ['vlog-research/sec-reels/ytshort_sct9P6O5aE4_0.6.png','Parking across from the lattice building','sct9P6O5aE4',0],
    ['vlog-research/sec-reels/ytshort_g0XV41RMTI0_10.7.png','Directional sign near the lattice building','g0XV41RMTI0',10]);
  photos.clock.unshift(
    ['vlog-research/sec-youtube/frames/Pw1lbtJyT_A_6.jpg','White dial with red and blue markings','Pw1lbtJyT_A',6]);
  photos.greyCourt.unshift(
    ['vlog-research/sec-youtube/frames/QpLCxJm3eoY_105.jpg','Stone relief, red beds and blue-grey gallery fronts','QpLCxJm3eoY',105],
    ['vlog-research/sec-youtube/frames/QW2qcydUQK4_61.jpg','Tapered planter and staggered gallery rails','QW2qcydUQK4',61]);
  photos.orangeCourt.push(['curved-review/VOb93X4tP20-167.jpg','Orange elevation and upper windows']);
  photos.block.push(
    ['vlog-research/sec-youtube/frames/zkhXEyX5X74_4.jpg','Frontage and colour band','zkhXEyX5X74',4],
    ['round2/files/curved-college/R03-three-quarter-canopy.jpg','Canopy depth and corner profile']);
  photos.entrance.push(...[
    ['R44-entrance-glass-porch.jpg','Porch glazing'],
    ['R45-entrance-curved-front.jpg','Entrance lettering and steps'],
    ['R46-ground-floor-columns.jpg','Stone column finish']
  ].map(([file,label])=>['round2/files/curved-college/'+file,label]));
  // Local extractions from the 15 December 2026 ground-level walk.
  const fieldViews = {
    block: [['approach','Glazing, board and planted edge']],
    entrance: [['front42','Steps and handrails']],
    lobby: [['desk','Reception from the doors'],['left','Left display and passage'],
      ['right','Admission sign and display'],['pan3.5','Banners and ceiling'],['pan10','Trophy shelves']],
    greyCourt: [['greyCourt','Planter and red beds']],
    orangeCourt: [['orangeCourt','Garden border and gallery']],
    canteenPath: [['canteenPath','Bench supports and path']],
    secFood: [['shop-row','GG Restaurant, Sankar Catering and the glazed bay towards Cassandra'],
      ['roof2.6','Sankar Catering, tilted supports and trusses'],
      ['roof1.7','Collar and canopy seams'],['stallFrame','Cassandra counter and table frames'],
      ['roof0.4','Grille beside Cassandra'],['secFood','Counter and tables']],
    treeCanteen: [['treeCanteen','Tree seating and ground finish']],
  };
  for (const [key, views] of Object.entries(fieldViews)) {
    photos[key].unshift(...views.map(([file, label]) => [
      'sec-field/manual-review/' + file + '.jpg', label + ' (15 Dec 2026)',
    ]));
  }
  const notes = {
    block:'The ledge profile and curtain folds follow the front photographs. Curvature, dimensions and window spacing are estimates.',
    wing:'The aerial shows open courts and roof panels. The rear elevation is only partly documented.',
    ring:'The lattice and entrance are photographed. Older footage shows different signs.',
    drive:'The palm rows and painted kerbs are visible. Road lengths and individual tree positions are approximate.',
    secFood:'Facing the row, GG Restaurant is left of Sankar Catering. A glazed bay separates Sankar from Cassandra near the gate. Widths remain approximate.',
    ahs:'The tower profile is visible. Its footprint and placement are approximate.',
    yard:'The footage shows the pump area in 2023. Its current use is unknown.',
    gallery:'The location and seating layout are approximate.',
    both:'The aerial and plan help locate buildings. The plan includes historical labels.',
    classroom:'The classroom location and furniture arrangement are estimates.',
    lab:'The computer lab location and layout are estimates.',
    upperGallery:'The footage shows the gallery overlooking the garden. The route between floors is unverified.',
    entrance:'The steps and side ramp are visible in the entrance footage. Their dimensions are estimated.',
    secGate:'Entrance confirmed by you. The distance and opening angle are estimates.',
    canteenPath:'Bench design confirmed by you. The number and spacing are estimates.',
    cafe:'You identified Engineering Cafe as No. 2 on the map. The aerial establishes only the general area. The storefront and sign are illustrative.',
    treeCanteen:'The red seats around trees identify Tree Canteen. The 2021 GPS stamp conflicts with the pond-side aerial. Exact location unverified.',
    lobby:'Reception faces the entrance. Trophy displays flank the hall and the linked seats follow the glass. Distances and routes to classrooms, the lab and upstairs remain unverified.',
    orangeCourt:'Which roof opening corresponds to this court remains uncertain.',
    greyCourt:'Court 2, confirmed by you. Which roof opening corresponds to it remains uncertain.',
    rearCourt:'Court 5, confirmed by you from one flooded ground view. Paving, planters and the red band follow that view. Heights and spacing are estimates.',
    hostelFood:'Individual shop positions are unverified.',
    solai:'The location of this hall is unverified.'
  };
  const host=document.createElement('div');
  host.id='reference-tools';
  const ui=host.attachShadow({mode:'open'});
  ui.innerHTML=`
    <style>
      :host{font:14px/1.4 system-ui;color:#172e2a}
      button,select{cursor:pointer;font:inherit;color:inherit;border:0;border-radius:8px;padding:9px 12px;background:#eff3ef}
      #toggle,aside{position:fixed;z-index:5;box-shadow:0 5px 24px #132f3830}
      #toggle{top:max(142px,calc(env(safe-area-inset-top) + 128px));left:3vw;display:flex;align-items:center;gap:8px;background:#183f39;color:white;font-weight:600}
      #toggle[aria-expanded=true]{background:#286555}
      aside{background:#fcfbf6;right:82px;top:24px;width:min(385px,calc(100vw - 106px));max-height:calc(100dvh - 48px);border-radius:15px;overflow:auto;overscroll-behavior:contain}
      header{position:sticky;top:0;background:#fcfbf6;padding:14px 16px 10px;border-bottom:1px solid #dfe4dd}
      div{display:flex;align-items:center;justify-content:space-between}
      strong{letter-spacing:.08em;font-size:11px;color:#45685a}
      select{width:100%;margin-top:8px;font-weight:600}
      figure,p{margin:14px 16px}img{width:100%;max-height:42vh;object-fit:contain;display:block;background:#e8ece7;border-radius:8px}
      figcaption{margin-top:6px;font-weight:550}a{color:#226255;font-size:13px}
      [hidden]{display:none!important}
      #pick{background:#18483d;color:#fff;font-weight:600}
      #actions{margin-top:9px;gap:8px}#count{font-size:12px;color:#45685a}
      details{margin:0 16px 12px}summary{cursor:pointer;font-weight:600;color:#195548;padding:8px 0}
      details button{width:49%;padding:0;background:none;cursor:zoom-in}details img{margin:4px 0}
      #target{position:fixed;inset:0;z-index:10;cursor:crosshair;touch-action:none}
      #target button{position:absolute;top:14px;left:50%;transform:translateX(-50%);white-space:nowrap;background:#163d35;color:white}
      #mark{position:fixed;pointer-events:none;transform:translate(-50%,-50%);width:15px;height:15px;border-radius:50%;border:3px solid white;background:#176b58;box-shadow:0 0 0 2px #13352b,0 2px 9px #0006;z-index:4}
      #status{margin:8px 0 0;font-size:12px;color:#52675f}
      figure button{padding:0;width:100%;cursor:zoom-in}footer{margin:16px;display:grid;gap:6px}
      dialog{background:#10241f;border:none;border-radius:14px;color:white;padding:12px;max-width:92vw;max-height:92dvh}
      dialog::backdrop{background:#071614bb}dialog img{max-width:85vw;max-height:72dvh;width:auto;margin:auto}
      dialog div{gap:16px;margin-top:10px}dialog a{color:#c6efdd}
      @media(max-width:700px){#toggle{left:16px;font-size:12px}aside{right:12px;width:calc(100vw - 24px);top:auto;bottom:10px;max-height:65dvh}}
    </style>
    <button id="toggle" aria-expanded="false" aria-controls="photos" title="Reference photos (R)"><svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="2" y="3" width="16" height="14" rx="2"/><circle cx="7" cy="8" r="1.5"/><path d="m3 15 4-4 3 3 4-6 4 6"/></svg>Reference photos</button>
    <aside hidden id="photos" aria-label="Development references"><header><div><strong>REFERENCE PHOTOS · LOCAL</strong><button id="close">Close</button></div><select aria-label="Reference location"></select>
    <div id="actions"><button id="pick">Pick a spot in 3D</button><span id="count"></span></div>
    <p id="status" role="status"></p></header><section></section></aside>
    <div id="target" hidden><button>Tap a spot in the tour · Cancel ×</button></div><span id="mark" hidden></span>
    <dialog aria-label="Full reference photo"><img alt=""><div><span></span><a target="_blank" rel="noopener">Original ↗</a><button>Close</button></div></dialog>`;
  const toggle=ui.querySelector('#toggle'), panel=ui.querySelector('aside'), menu=ui.querySelector('select'), content=ui.querySelector('section');
  const titles={both:'Campus overview',ring:'SIMATS Engineering',block:'Saveetha Engineering College',treeCanteen:'Tree Canteen'};
  for(const item of document.querySelectorAll('#places option')) if(item.value) titles[item.value]=item.textContent;
  for(const key of Object.keys(photos)) menu.add(new Option(titles[key]||key,key));
  const target=ui.querySelector('#target'), dialog=ui.querySelector('dialog');
  const mark=ui.querySelector('#mark');
  function enlarge(img){
    const full=dialog.querySelector('img');full.src=img.src;full.alt=img.alt;
    dialog.querySelector('span').textContent=img.alt;
    dialog.querySelector('a').href=img.src;
    dialog.showModal();
  }
  dialog.querySelector('button').onclick=()=>dialog.close();
  function show(key, message='Following your tour destination') {
    mark.hidden=true;
    menu.value=key;
    ui.querySelector('#status').textContent=message;
    ui.querySelector('#count').textContent=photos[key].length+' reference'+(photos[key].length===1?'':'s');
    content.replaceChildren();
    const footer=document.createElement('footer');
    const comparison=document.createElement('a');
    comparison.href='local-references/sec-pass/comparison.html#'+key;
    comparison.target='_blank';comparison.rel='noopener';
    comparison.textContent='Compare this area before and after ↗';
    const review=document.createElement('a');
    review.href='local-references/curved-review/dec14-review.html';
    review.target='_blank';review.rel='noopener';review.textContent='Compare buildings and canteens ↗';
    if(key==='cafe'){
      const map=document.createElement('a');
      map.href='local-references/engineering-key.html';
      map.target='_blank';map.rel='noopener';map.textContent='Open the numbered map · No. 2 ↗';
      footer.append(map);
    }
    footer.append(review);
    const archive=document.createElement('a');
    archive.href='local-references/archive.html';
    archive.target='_blank';archive.rel='noopener';archive.textContent='Search all local references ↗';
    footer.append(archive);
    if(notes[key]) {const p=document.createElement('p');p.textContent=notes[key];content.append(p);}
    if(['secGate','drive','block','entrance','wing','lobby','classroom','lab','greyCourt','upperGallery','orangeCourt','canteenPath','secFood','cafe','treeCanteen'].includes(key)){
      const details=document.createElement('details'),row=document.createElement('div');
      const summary=document.createElement('summary');summary.textContent='Compare model revisions';
      details.append(summary,row,comparison);
      details.ontoggle=()=>{
        if(!details.open || row.childElementCount)return;
        for(const version of ['Before','After']){
          const button=document.createElement('button'),img=new Image();
          img.alt=titles[key]+' · '+version;
          img.src='local-references/sec-pass/'+version.toLowerCase()+'/'+key+'.jpg';
          button.append(version,img);button.onclick=()=>enlarge(img);row.append(button);
        }
      };
      content.append(details);
    }
    for(const [file,label,id,time] of photos[key]||[]) {
      const fig=document.createElement('figure'),link=document.createElement('button'),img=new Image(),caption=document.createElement('figcaption');
      img.alt=label;img.loading='lazy';img.src='local-references/'+(file.includes('/')?'':'vlog-research/college/')+file;
      link.onclick=()=>enlarge(img);
      img.onerror=()=>{link.textContent='Image unavailable in this local copy';link.disabled=true;};
      link.append(img);caption.textContent=label;fig.append(link,caption);
      const match=file.match(/(?:^|\/)([\w-]{11})[_-](\d{3,4})/);
      if(id||match){
        const t=time??Number(match[2]),source=document.createElement('a');
        source.href='https://www.youtube.com/watch?v='+(id||match[1])+'&t='+t+'s';
        source.target='_blank';source.rel='noopener noreferrer';source.textContent='Video · '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0');fig.append(source);
      }
      content.append(fig);
    }
    content.append(footer);
    panel.scrollTop=0;
  }
  function current(){
    const {view,mode,currentRoom}=document.body.dataset;
    return mode==='walk'&&currentRoom?(photos[currentRoom]?currentRoom:'lobby'):photos[view]?view:'block';
  }
  // Match the actual surface under the pointer. Merged meshes can span many
  // sites, so use bounded areas and leave gaps where no photograph is mapped.
  function area(hit){
    if(!hit)return null;
    if(current()==='solai')return 'solai';
    const {local:{u,v},point:{x,y,z},names,room}=hit;
    if(names.includes('Tree Canteen'))return 'treeCanteen';
    if(names.includes('college-entry'))return 'entrance';
    if(names.some(n=>n.startsWith('lab-')))return 'lab';
    if(names.includes('college-interior') && y<4.3)return photos[room]?room:'lobby';
    if(u>=-62 && u<=-39 && Math.abs(v)<16 && y<25)
      return u<-58.7 && y>3.9 && y<8.5?'upperGallery':'rearCourt';
    if(u>=-32 && u<=2 && v>11 && v<29 && y<25)return 'greyCourt';
    if(u>10 && u<25 && Math.abs(v)<17 && y<25)return 'orangeCourt';
    if(v<-40 && v>-46 && u>-28 && u<39 && y<4)return 'canteenPath';
    if(u>58 && u<73 && Math.abs(v)<9 && y<4.2)return 'entrance';
    if(u>40 && Math.hypot(u-44,v)<26)return 'block';
    if(u>=-71 && u<=41 && Math.abs(v)<41)return 'wing';
    const targets=window.__campus.referenceTargets;
    let best=null, distance=Infinity;
    for(const [key,radius] of Object.entries({theatre:15,clock:15,secGate:22,ahs:29,
      gallery:13,yard:23,grounds:20,treeCanteen:24,secFood:32,cafe:13,
      hostelFood:23,roadFood:22,drumFood:22,drive:55})){
      const [cx,,cz]=targets[key], d=Math.hypot(x-cx,z-cz);
      if(d<radius && d<distance){best=key;distance=d;}
    }
    if(best)return best;
    const r=Math.hypot(x,z);
    if(r<40)return 'court';
    if(r<88)return 'ring';
    return null;
  }
  function picking(value){
    target.hidden=!value;panel.hidden=value;toggle.hidden=value;
    if(value){document.exitPointerLock?.();target.querySelector('button').focus();}
    else ui.querySelector('#pick').focus({preventScroll:true});
  }
  ui.querySelector('#pick').onclick=()=>picking(true);
  target.onclick=e=>{
    picking(false);
    if(e.target!==target)return;
    const key=area(window.__campus?.inspectPoint?.(e.clientX,e.clientY));
    if(key) {
      show(key,'Picked area · Approximate match');
      mark.style.left=e.clientX+'px';mark.style.top=e.clientY+'px';mark.hidden=false;
      mark.getAnimations().forEach(a=>a.cancel());
      mark.animate([{opacity:1},{opacity:1,offset:.6},{opacity:0}],{duration:1400,fill:'forwards'});
    }
    else {
      content.replaceChildren();menu.selectedIndex=-1;
      ui.querySelector('#count').textContent='No match';
      ui.querySelector('#status').textContent='No photo mapped here. Pick another spot or choose a location.';
    }
  };
  function open(value){
    mark.hidden=true;
    panel.hidden=!value;toggle.setAttribute('aria-expanded',String(value));
    if(value){document.exitPointerLock?.();show(current());}
    else toggle.focus({preventScroll:true});
  }
  toggle.onclick=()=>open(panel.hidden);
  ui.querySelector('#close').onclick=()=>open(false);
  menu.onchange=()=>show(menu.value,'Selected from the location list');
  let last=current();
  new MutationObserver(()=>{
    const key=current();
    if(key!==last && !panel.hidden && !dialog.open)show(key);
    last=key;
  }).observe(document.body,{attributes:true,attributeFilter:['data-view','data-current-room','data-mode']});
  ui.addEventListener('keydown',e=>{
    if(dialog.open || (e.target===menu && e.key!=='Escape') || e.code==='Space')e.stopPropagation();
  });
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
    if(!target.hidden){if(e.key==='Escape')picking(false);return;}
    if(e.code==='KeyR' && e.target.tagName!=='SELECT')open(panel.hidden);
    if(e.key==='Escape'&&!panel.hidden)open(false);
  });
  document.body.append(host);
})();
