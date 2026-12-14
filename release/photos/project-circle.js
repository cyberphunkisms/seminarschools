// The public home tree remains the owner of titles, destinations, open branches and history.
(() => {
  'use strict';
  const boot = () => {
    const section = document.querySelector('#project-web[data-web-ready="true"]');
    const explorer = section?.querySelector('#branch-explorer');
    const original = explorer?.querySelector('.branch-root');
    if (!original || explorer.querySelector('.project-strip')) return;
    const data = JSON.parse(document.getElementById('home-web-data').textContent);
    const nodes = new Map(data.nodes.map(n => [n.id, n]));
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const el = (tag, cls, text) => {
      const a = document.createElement(tag);
      if (cls) a.className = cls;
      if (text) a.textContent = text;
      return a;
    };
    const button = (cls, name) => {
      const a = el('button', cls);
      a.type = 'button';
      a.setAttribute('aria-label', name);
      return a;
    };
    const glyphs = {
      lessons: 'M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 0-4-2-9 0ZM12 6v14M6 9l3 1m6 0 3-1',
      grammar: 'M3 19 9 4l6 15M5 14h8M20 10v9m0-7a3.6 3.6 0 1 0 0 5',
      folder: 'M2 6V4h8l3 3h9v13H2ZM7 13h10m-5-5v10',
      bookworm: 'M3 6q5-2 9 1 4-3 9-1v14q-4-2-9 0-4-2-9 0ZM12 8v12M7 11v2m10-2v2M8 15q4 4 8 0',
      islands: 'M2 18q2-2 5 0t5 0 5 0 5 0M4 15l5-9 4 7 3-5 5 7M4 21h16M16 3h1',
      crown: 'M2 6l5 6 5-9 5 9 5-6-3 12H5ZM6 21h12M12 11v3',
      poly: 'M12 2Q22 2 22 12T12 22 2 12 12 2ZM3 9q5 8 10-1t8 2M4 16q5-9 10 0t7-4',
      compare: 'M10 5a7 7 0 1 0 0 14 7 7 0 1 0 0-14ZM15 5a7 7 0 1 0 0 14 7 7 0 1 0 0-14Z',
      library: 'M2 8l10-5 10 5ZM5 11v7m5-7v7m4-7v7m5-7v7M3 21h18',
      journal: 'M6 3h14v18H6ZM3 7h5m-5 5h5m-5 5h5M12 8h5m-5 4h4',
      feather: 'M3 21l14-14M6 18Q3 5 21 3q0 7-4 11l-4-1 1 3q-4 3-8 2Z',
      sprig: 'M12 21V10M12 15Q3 15 3 8q7 0 9 7ZM12 18q9 0 9-8-7 1-9 8ZM12 10q-6-4 0-8 6 4 0 8Z',
      shelf: 'M3 4h5v16H3Zm6 2h4v14H9Zm5 0 4-1 4 14-4 1ZM3 16h5',
      image: 'M3 4h18v16H3ZM3 17l6-6 4 4 3-3 5 5M16 7a1.5 1.5 0 1 0 .1 3A1.5 1.5 0 0 0 16 7',
      shine: 'M10 4q0 8 8 8-8 0-8 8 0-8-8-8 8 0 8-8ZM19 2v6m-3-3h6m-3 11v5m-2-2h4',
      tutor: 'M2 9l10-5 10 5-10 5ZM6 12v5q6 5 12 0v-5M22 9v8',
      agora: 'M3 4h18v11H9l-5 5v-5H3ZM7 8h10m-10 4h6',
      calendar: 'M3 5h18v16H3zM3 10h18M7 3v4m10-4v4M7 14h2m3 0h2m-7 3h2m3 0h2'
    };
    const groups = [
      ['teaching','#ffb09a',36,32,[[14.3,22,'teacher-resources','folder'],[28,10.5,'the-grammar-logic','grammar'],[43,7.7,'learning-modules','lessons']]],
      ['games','#f9c279',64,32,[[57,7.7,'archipelagos','islands'],[72,10.5,'bookworm-burrows','bookworm'],[85.7,22,'dominus-mundi','crown']]],
      ['research','#e1d978',73,50,[[90,36,'polycognate','compare'],[90.4,47.9,'polymorphousmythology','poly'],[90,62.0,'polymyth-commons','library']]],
      ['books','#9bdcb1',64,68,[[85,76.6,'devils-diary','journal'],[72,85.3,'carrying-over-the-burdens-of-trace','feather'],[57,90,'florilegium','sprig']]],
      ['tools','#9acdfb',36,68,[[43,90,'book-collector','shelf'],[28.5,85.3,'rune-photo-gallery','image'],[14,75.2,'ultimate-safe-cleaner','shine']]],
      ['programmes','#d7b6ff',27,50,[[10,62.3,'polymythcal','calendar'],[9.6,49.1,'the-agora','agora'],[10,36,'leizu-academy','tutor']]]
    ];
    const available = n => n && n.href?.startsWith('/') && !n.href.startsWith('//') &&
      !n.comingSoon && !n.access && !n.prototype;
    if (groups.some(([id]) => !nodes.has('section-'+id))) return;
    const strip = el('div','project-strip');
    const tree = el('div','project-linear');
    tree.id = 'project-linear';
    const circle = el('div','project-orbit');
    circle.id = 'project-orbit';
    circle.setAttribute('role','region');
    circle.setAttribute('aria-label','Featured projects in a circle');
    const sky = el('div','petal-sky');
    const grid = el('div','petal-groups');
    const mobileLinks = el('div','petal-links');
    mobileLinks.setAttribute('aria-live','polite');
    const next = button('petal-next','Show more projects in a circle');
    next.setAttribute('aria-controls',circle.id);
    next.title = 'Click or swipe left to open the project circle';
    next.append(el('span','', '← More projects'));
    const back = button('petal-back','Return to the linear project tree');
    back.setAttribute('aria-controls',tree.id);
    back.title = 'Click or swipe right to return to the project tree';

    const scene=el('div','petal-scene');
    const canvas=el('canvas','petal-vines');
    canvas.setAttribute('aria-hidden','true');
    const context=canvas.getContext('2d');
    if(!context)return;
    back.append(el('span','', 'Project tree →'));
    function position(a,x,y){
      a.style.setProperty('--px',x+'%');
      a.style.setProperty('--py',y+'%');
    }
    const path = (d,cls='')=>'<path class="'+cls+'" d="'+d+'"/>';
    const items = [];
    const linkFor = (node,icon,cls) => {
      const a = el('a',cls);
      a.href = node.href;
      a.title = node.description || node.label;
      a.innerHTML='<span class="petal-icon"><svg viewBox="0 0 24 24" aria-hidden="true">'+path(glyphs[icon])+'</svg></span>';
      const name=el('span','petal-name',node.label);
      if(node.id==='polymorphousmythology' && node.label==='Polymorphousmythology'){
        name.replaceChildren('Polymorphous',el('wbr'),'mythology');
      }
      a.append(name);
      return a;
    };
    function activate(index){
      const {category,group,links,shade}=items[index];
      for(const item of items)item.control.setAttribute('aria-pressed',String(item.group===group));
      mobileLinks.style.setProperty('--tint',shade);
      const heading=el('a','petal-all',category.label);
      heading.href=category.href;
      mobileLinks.replaceChildren(heading,...links.map(({node,icon})=>linkFor(node,icon,'petal-choice')));
      sky.dataset.sector=String(index);
    }
    for(const [i,[id,shade,x,y,places]] of groups.entries()){
      const category=nodes.get('section-'+id);
      const group=el('div','petal-family');
      group.style.setProperty('--tint',shade);
      const hub=el('a','petal-hub',category.label);
      hub.href=category.href;
      const control=button('petal-section',category.label);
      control.textContent=category.label;
      control.addEventListener('click',()=>activate(i));
      position(hub,x,y);
      position(control,x,y);
      group.append(hub,control);
      const links=[];
      const bud=original.parentElement.querySelector('[data-stem="'+category.id+'"]');
      if(!bud)return;
      items.push({category,control,group,links,shade,bud,hub});
      for (const [ax,ay,key,icon] of places){
        const node=nodes.get(key);
        if(!available(node)||node.section!==id)continue;
        const project=linkFor(node,icon,'petal-project');
        links.push({node,icon,project,mark:project.querySelector('.petal-icon')});
        position(project,ax,ay);
        project.dataset.projectId=node.id;
        group.append(project);
      }
      grid.append(group);
    }
    if(items.some(item=>!item.links.length))return;

    sky.append(canvas,back,grid);
    scene.append(sky,mobileLinks);
    const backdrop=el('div','petal-background');
    backdrop.setAttribute('aria-hidden','true');
    circle.append(backdrop,scene);
    activate(0);
    // Keep the original branch elements, navigation state, listeners and drawing canvas alive.
    original.append(next);
    tree.append(...explorer.childNodes);
    strip.append(tree,circle);
    explorer.append(strip);
    explorer.classList.add('has-circle');
    const panes=[tree,circle];
    const hint=section.querySelector('.branch-heading p');
    const initial=hint.textContent;
    const heading=section.querySelector('#web-title');
    const treeTitle=heading.textContent;
    function cubic([a, b, c, d], t) {
      const rest = 1 - t;
      return {
        x: rest ** 3 * a.x + 3 * rest ** 2 * t * b.x + 3 * rest * t ** 2 * c.x + t ** 3 * d.x,
        y: rest ** 3 * a.y + 3 * rest ** 2 * t * b.y + 3 * rest * t ** 2 * c.y + t ** 3 * d.y,
      };
    }
    function leaf(curve, position, size, side, color) {
      const here = cubic(curve, position);
      const next = cubic(curve, position + .025);
      context.save();
      context.translate(here.x, here.y);
      context.rotate(Math.atan2(next.y - here.y, next.x - here.x) + side * .45);
      context.scale(1, side);
      context.beginPath();
      context.moveTo(0, 0);
      context.quadraticCurveTo(size * .2, -size * .78, size, -size * .42);
      context.quadraticCurveTo(size * .75, size * .18, 0, 0);
      context.fillStyle = color;
      context.fill();
      context.strokeStyle = color;
      context.lineWidth = .65;
      context.stroke();
      context.restore();
    }
    function flower(bloom, radius, brush=context) {
      brush.save();
      brush.translate(bloom.x, bloom.y);
      brush.lineWidth = .8;
      for (const [orbit, tilt] of [[1.28, -.5], [1.64, .55], [1.98, -.4]]) {
        brush.beginPath();
        brush.ellipse(0, 0, radius * orbit, radius * orbit * .45, tilt, 0, 2 * Math.PI);
        brush.strokeStyle = orbit < 1.4 ? '#edc78c6a' : '#d9d6aa36';
        brush.stroke();
      }
      const petals = ['#f6cd9b', '#e9aa9f', '#c8d69b', '#eac686', '#a5cfb7', '#c2b7e2', '#f1bfac'];
      for (const [index, color] of petals.entries()) {
        brush.save();
        brush.rotate(index * 2 * Math.PI / petals.length + .11);
        brush.beginPath();
        brush.moveTo(0, 0);
        brush.bezierCurveTo(radius * .63, -radius * .16, radius * .49, -radius * .82, 0, -radius);
        brush.bezierCurveTo(-radius * .43, -radius * .8, -radius * .47, -radius * .35, 0, 0);
        const blush = brush.createLinearGradient(0, 0, 0, -radius);
        blush.addColorStop(0, color + '0c');
        blush.addColorStop(1, color + '9a');
        brush.fillStyle = blush;
        brush.strokeStyle = color + 'cb';
        brush.fill();
        brush.stroke();
        brush.restore();
      }
      brush.shadowColor = '#ffe3ae';
      brush.shadowBlur = 14;
      brush.fillStyle = '#ffe3ae';
      brush.beginPath();
      brush.arc(0, 0, radius * .12, 0, 2 * Math.PI);
      brush.fill();
      brush.restore();
    }


    const bloom=original.querySelector('.branch-root-bloom');
    const oldStems=tree.querySelector('.branch-stems');
    // Rasterize the small buds just once. The centre flower remains vector drawn.
    const budImage=el('canvas');
    budImage.width=budImage.height=72;
    const budBrush=budImage.getContext('2d');
    budBrush.scale(2,2);
    flower({x:18,y:18},7,budBrush);
    const contrast=matchMedia('(forced-colors:active)');
    const clamp=n=>Math.max(0,Math.min(1,n));
    const phase=(p,a,b)=>{const u=clamp((p-a)/(b-a));return u*u*(3-2*u)};
    const mix=(a,b,t)=>a+(b-a)*t;
    const between=(a,b,t)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)});
    const small=()=>getComputedStyle(items[0].control).display!=='none';
    let active=0, progress=0, goal=0, frame=0, geometry=null;
    let drag=null, wheelTimer=0, ignoreClickUntil=0, wheelEnd=0;
    const hintFor=()=>small()?'Choose a branch for three projects. Tap the flower to return.':
      'Choose a project to visit its page. Click the flower to return.';
    const hintText=el('span','',initial);
    const hintCircle=el('span','',hintFor());
    hintText.style.gridArea=hintCircle.style.gridArea='1/1';
    hint.style.display='grid';
    hint.replaceChildren(hintText,hintCircle);
    const caption=(open)=>{
      heading.textContent=open?'Project circle':treeTitle;
      hintCircle.textContent=hintFor();
      hintCircle.style.visibility=open?'visible':'hidden';
      hintText.style.visibility=open?'hidden':'visible';
    };
    function clearOffsets(){
      for(const item of items){
        for(const target of [item.hub,item.control,...item.links.map(link=>link.project)]){
          target.style.removeProperty('translate');
          target.style.removeProperty('scale');
          target.style.removeProperty('opacity');
        }
      }
    }
    function rememberBranch(){
      const node=nodes.get(section.dataset.webGroup);
      const i=items.findIndex(it=>it.category.id===node?.id||it.category.id==='section-'+node?.section);
      if(i>=0&&i!==Number(sky.dataset.sector))activate(i);
    }
    function measure(){
      clearOffsets();
      const rect=sky.getBoundingClientRect();
      const w=rect.width,h=rect.height;
      if(!w||!h)return false;
      sky.style.setProperty('--max-node-r',(h*.0304)+'px');
      const startRect=bloom.getBoundingClientRect();
      const mini=small(),compact=startRect.width<45;
      const centre=element=>{
        const r=element.getBoundingClientRect();
        return {x:r.left+r.width/2-rect.left,y:r.top+r.height/2-rect.top};
      };
      const origin=centre(bloom),target={x:w/2,y:h/2};
      const radius=mini?Math.min(35,w*.082,h*.114):Math.min(44,w*.048,h*.073);
      back.style.setProperty('--flower-size',(radius*2.42)+'px');
      const branches=items.map(item=>{
        const label=mini?item.control:item.hub;
        const from=centre(item.bud),to=centre(label);
        const leaves=mini?[]:item.links.map(link=>({...link,to:centre(link.mark)}));
        return {...item,from,to,label,leaves};
      });
      // The drawing can reach below the circle when a branch has many children.
      const height=Math.ceil(Math.max(h,...branches.map(b=>Math.min(b.from.y+24,h+950))));
      const dpr=Math.min(devicePixelRatio||1,2,3072/Math.max(height,w));
      const widthPixels=Math.ceil(w*dpr),heightPixels=Math.ceil(height*dpr);
      if(canvas.width!==widthPixels||canvas.height!==heightPixels){
        canvas.width=widthPixels;
        canvas.height=heightPixels;
      }
      canvas.style.height=height+'px';
      context.setTransform(dpr,0,0,dpr,0,0);
      geometry={w,h,height,mini,compact,origin,target,radius,branches};
      return true;
    }
    function curvePath(points,color,width,alpha){
      const [a,b,c,d]=points;
      context.beginPath();
      context.moveTo(a.x,a.y);
      context.bezierCurveTo(b.x,b.y,c.x,c.y,d.x,d.y);
      context.lineWidth=width;
      context.strokeStyle=contrast.matches?'CanvasText':color;
      context.globalAlpha=alpha;
      context.stroke();
    }
    // Subdivide a cubic so the growing tip and its linked symbol always coincide.
    function grow(curve,t){
      const [a,b,c,d]=curve,u=between(a,b,t),v=between(b,c,t),z=between(c,d,t);
      const left=between(u,v,t),right=between(v,z,t);
      return [a,u,left,between(left,right,t)];
    }
    function move(node,at,end,scale,alpha,project=false){
      const x=(at.x-end.x).toFixed(2),y=(at.y-end.y).toFixed(2);
      node.style.translate='calc(-50% + '+x+'px) calc('+(project?'-1 * var(--radius)':'-50%')+' + '+y+'px)';
      node.style.scale=scale.toFixed(3);
      node.style.opacity=alpha.toFixed(3);
    }
    function paint(p){
      progress=p;
      const {w,h,height,mini,compact,origin,target,radius,branches}=geometry;
      const travel=phase(p,.012,.795),spread=phase(p,.035,.79);
      const root=between(origin,target,travel);
      root.y-=Math.sin(travel*Math.PI)*Math.min(36,h*.06);
      const r=mix(compact?11:28,radius,travel)+2.2*Math.sin(phase(p,.35,1)*Math.PI);
      const reveal=phase(p,.42,.95);
      const handoff=phase(p,0,.105);
      oldStems.style.opacity=1-handoff;
      canvas.style.opacity=handoff;
      tree.style.opacity=1-phase(p,.018,.32);
      backdrop.style.opacity=phase(p,.08,.66);
      back.style.opacity=phase(p,.68,.99);
      back.style.scale=mix(.82,1,reveal);
      mobileLinks.style.opacity=phase(p,.57,.96);
      mobileLinks.style.translate='0 '+(14*(1-reveal))+'px';
      context.clearRect(0,0,w,height);
      context.lineCap='round';
      if(reveal>0&&!contrast.matches){
        context.save();
        context.globalAlpha=reveal;
        const haze=context.createRadialGradient(root.x,root.y,r*.25,root.x,root.y,r*2.35);
        haze.addColorStop(0,'#f8d58230');haze.addColorStop(1,'#f6e89e00');
        context.fillStyle=haze;
        context.fillRect(root.x-r*2.4,root.y-r*2.4,r*4.8,r*4.8);
        for(const outer of (mini?[false]:[false,true])){
          context.beginPath();
          context.ellipse(w/2,h/2,w*(outer?.405:mini?.328:.23)*(.88+.12*reveal),
            h*(outer?.412:mini?.324:.21)*(.88+.12*reveal),0,0,2*Math.PI);
          context.setLineDash(outer?[1,5]:[]);
          context.strokeStyle=outer?'#f3de9b65':'#d8d7a737';context.lineWidth=1;context.stroke();
        }
        context.restore();
      }
      for(const [i,b] of branches.entries()){
        b.bud.style.opacity=1-handoff;
        const {from,to,shade,label,leaves}=b;
        const f=phase(p,.025+.010*i,.69+.012*i),curl=Math.sin(f*Math.PI);
        const tip=between(from,to,f);
        // Splay the lower and upper stems apart while they fan out.
        if(compact){
          tip.x+=curl*w*[.025,.09,.12,.075,.065,.017][i];
          tip.y+=curl*h*[-.087,-.033,.01,.022,.088,-.052][i];
        }else{
          tip.x+=curl*(i<3?1:-1)*Math.min(w*.057,58)*[.15,.92,1,.08,.44,1][i];
          tip.y+=curl*(i<2?-1:1)*Math.min(26,h*.047);
        }
        const dx=tip.x-root.x,dy=tip.y-root.y;
        const bend=.115*spread+.12*curl;
        const ca={x:root.x+dx*mix(compact?.02:.55,.38,spread)-dy*bend,
                  y:root.y+dy*mix(compact?.72:.09,.34,spread)+dx*bend};
        const cb={x:tip.x-dx*mix(compact?.8:.35,.24,spread)-dy*bend*.26,
                  y:tip.y-dy*.28*spread+dx*bend*.26};
        const stem=[root,ca,cb,tip];
        curvePath(stem,shade,1.35,compact?.31+.44*f:.72);
        if(!contrast.matches){
          context.globalAlpha=(compact?.27*f:.35)*(1-.64*f);
          leaf(stem,.57,mix(compact?3:20,mini?6:11,f),-1,shade);
          if(!compact)leaf(stem,.73,mix(16,8,f),1,shade);
          const shine=1-phase(p,.16,.48);
          if(shine>0){
            context.globalAlpha=shine;
            context.fillStyle='#142020';context.strokeStyle=shade;
            context.beginPath();context.arc(tip.x,tip.y,10.5*(1-.34*f),0,2*Math.PI);
            context.fill();context.stroke();
            context.globalAlpha=.74*shine;context.drawImage(budImage,tip.x-18,tip.y-18,36,36);
          }
        }
        const delay=compact&&i>=4?.117:0;
        const show=phase(p,.16+.012*i+delay,.45+.012*i+delay);
        move(label,tip,to,.39+.61*phase(p,.15,.68),show);
        for(const [k,link] of leaves.entries()){
          const end=link.to;
          const t=phase(p,.395+.035*k+.007*i,.908+.027*k+.007*i);
          if(t<=0){link.project.style.opacity=0;continue}
          const a=between(tip,end,.4),b2=between(tip,end,.76);
          const sway=(k-1)*.17;
          a.x-=(end.y-tip.y)*sway;a.y+=(end.x-tip.x)*sway;
          b2.x-=(end.y-tip.y)*sway*.62;b2.y+=(end.x-tip.x)*sway*.62;
          const twig=grow([tip,a,b2,end],t);
          curvePath(twig,shade,1,.49*phase(t,0,.4));
          const lift=phase(t,.10,.93);
          move(link.project,twig[3],end,.24+.76*lift,phase(t,.13,.66),true);
        }
      }
      context.save();context.globalAlpha=1;
      context.translate(root.x,root.y);context.rotate(Math.PI*2/7*travel);
      if(!contrast.matches)flower({x:0,y:0},r);
      context.restore();
    }

    // Every input controls the same continuous position from 0 (tree) to 1 (circle).
    let scrubFrame=0,requestedPosition=0;
    function interrupt(){
      cancelAnimationFrame(scrubFrame);scrubFrame=0;
      cancelAnimationFrame(frame);frame=0;
      clearTimeout(wheelTimer);wheelTimer=0;
    }
    function prepare(){
      interrupt();
      if(strip.classList.contains('morphing'))return true;
      if(!active)rememberBranch();
      if(!measure())return false;
      strip.classList.add('morphing');
      paint(progress);
      return true;
    }
    function finish(index,focus=false){
      interrupt();
      active=goal=progress=index;
      if(index)paint(1);
      else {
        oldStems.style.removeProperty('opacity');
        for(const item of items)item.bud.style.removeProperty('opacity');
        tree.style.removeProperty('opacity');
        context.clearRect(0,0,canvas.width,canvas.height);
      }
      strip.classList.toggle('opened',Boolean(index));
      strip.classList.remove('morphing');
      panes.forEach((pane,i)=>{pane.inert=i!==index});
      caption(index);
      if(focus)(index?back:next).focus({preventScroll:true});
    }
    function settle(index,focus=false,direct=false,velocity=0){
      if(!strip.classList.contains('morphing')&&active===index)return;
      if(!prepare())return;
      goal=index;
      const start=progress,distance=Math.abs(index-start);
      if(reduced.matches||direct||distance<.002){finish(index,focus);return}
      // Blend a moving release into the same path without restarting at click speed.
      const duration=(index?870:770)*Math.sqrt(distance);
      const v0=velocity?Math.min(1.8,Math.max(0,velocity*duration/(index-start))):.89;
      let began;
      function tick(now){
        began??=now;
        const u=clamp((now-began)/duration);
        if(u===1){finish(index,focus);return}
        // Individual stems already ease at both ends. Keep the middle close to real time.
        const t=u+u*(1-u)*((v0-1)*(1-u)+.18*u);
        paint(mix(start,index,t));
        frame=requestAnimationFrame(tick);
      }
      frame=requestAnimationFrame(tick);
    }
    next.addEventListener('click',()=>settle(1,true));
    back.addEventListener('click',()=>settle(0,true));
    strip.addEventListener('keydown',event=>{
      if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||drag?.held)return;
      const key=event.key;
      if(key==='ArrowLeft'||key==='ArrowRight'||(key==='Escape'&&(goal||active||progress))){
        event.stopPropagation();event.preventDefault();
        settle(key==='ArrowLeft'?1:0,true);
      }
    });
    strip.addEventListener('dragstart',e=>e.preventDefault());
    strip.addEventListener('click',e=>{
      if(e.detail>0&&performance.now()<ignoreClickUntil){
        e.preventDefault();e.stopImmediatePropagation();
      }
    },true);
    const travelWidth=()=>Math.min(420,Math.max(132,strip.clientWidth*.59));
    function scrub(value){
      if(reduced.matches)return;
      requestedPosition=value;
      // A trackpad or stylus can report many positions between two refreshes.
      if(!scrubFrame)scrubFrame=requestAnimationFrame(()=>{
        scrubFrame=0;
        if(progress!==requestedPosition)paint(requestedPosition);
      });
    }
    strip.addEventListener('pointerdown',e=>{
      if(!e.isPrimary||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
      ignoreClickUntil=0;
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,time:e.timeStamp,
        speed:0,held:false,focus:strip.contains(document.activeElement)};
    });
    window.addEventListener('pointermove',e=>{
      const d=drag;
      if(!d||e.pointerId!==d.id)return;
      if(!d.held){
        const dx=Math.abs(e.clientX-d.x),dy=Math.abs(e.clientY-d.y);
        if(dx<7&&dy<7)return;
        if(dx<dy*1.22){drag=null;return}
        if(!prepare()){drag=null;return}
        d.held=true;d.value=progress;d.width=travelWidth();
        if(strip.hasPointerCapture(e.pointerId)===false){
          try{strip.setPointerCapture(e.pointerId)}catch{}
        }
      }
      if(e.cancelable)e.preventDefault();
      const step=d.last-e.clientX,elapsed=Math.max(1,e.timeStamp-d.time);
      const speed=step/elapsed;
      d.speed=elapsed>105?0:Math.sign(speed)!==Math.sign(d.speed)?speed:.6*d.speed+.4*speed;
      d.value=clamp(d.value+step/d.width);
      d.last=e.clientX;d.time=e.timeStamp;
      scrub(d.value);
    },{passive:false});
    function release(e){
      const d=drag;
      if(!d||(e.pointerId!=null&&e.pointerId!==d.id))return;
      drag=null;
      if(!d.held)return;
      ignoreClickUntil=performance.now()+460;
      if(strip.hasPointerCapture(d.id))strip.releasePointerCapture(d.id);
      const cancelled=e.type!=='pointerup';
      const quick=e.timeStamp-d.time<90&&Math.abs(d.speed)>.36&&Math.abs(d.x-e.clientX)>14;
      const end=cancelled?active:Number(quick?d.speed>0:d.value>=.5);
      const velocity=!cancelled&&e.timeStamp-d.time<70?d.speed/d.width:0;
      settle(end,d.focus||strip.contains(document.activeElement),false,velocity);
    }
    for(const type of ['pointerup','pointercancel','blur'])window.addEventListener(type,release);
    strip.addEventListener('lostpointercapture',e=>{if(e.target===strip)release(e)});
    strip.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey||drag?.held)return;
      const horizontal=e.deltaX||(e.shiftKey?e.deltaY:0);
      if(!horizontal||(!e.shiftKey&&Math.abs(horizontal)<=Math.abs(e.deltaY)))return;
      e.preventDefault();
      const now=performance.now();
      if(!wheelTimer&&now<wheelEnd&&Math.sign(horizontal)===(goal?1:-1))return;
      const units=e.deltaMode===1?16:e.deltaMode===2?strip.clientWidth:1;
      if(!wheelTimer){
        if(!frame&&((!active&&horizontal<0)||(active&&horizontal>0)))return;
        if(!prepare())return;
        stripWheel=progress;
      }
      clearTimeout(wheelTimer);
      stripWheel=clamp(stripWheel+horizontal*units/travelWidth());
      scrub(stripWheel);
      wheelTimer=setTimeout(()=>{
        wheelEnd=performance.now()+220;
        const end=Number(stripWheel>= (active?.76:.24));
        settle(end,strip.contains(document.activeElement));
      },85);
    },{passive:false});
    let stripWheel=0;
    function redraw(){
      if(hintCircle.textContent!==hintFor())hintCircle.textContent=hintFor();
      if(!active&&!strip.classList.contains('morphing'))return;
      if(measure())paint(progress);
    }
    const resizer=new ResizeObserver(redraw);
    resizer.observe(sky);resizer.observe(tree);
    document.fonts?.ready.then(redraw);
    contrast.addEventListener('change',redraw);
    reduced.addEventListener('change',()=>{if(frame)finish(goal,strip.contains(document.activeElement))});
    window.addEventListener('popstate',()=>{
      drag=null;
      if(active||progress||frame||wheelTimer)settle(0,strip.contains(document.activeElement),true);
    });
    finish(0);
  };

  if(document.readyState==='complete')boot();
  else document.addEventListener('DOMContentLoaded',boot,{once:true});
})();
