(function (factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) {module.exports = api;return;}
  const data = document.getElementById('home-web-data');
  if (data) api.mount(JSON.parse(data.textContent), document, window);
})(function () {
  'use strict';

  function createNavigator(data) {
    const nodes = new Map(data.nodes.map(node => [node.id, node]));
    const parents = new Map(), seen = new Set();
    if (nodes.size !== data.nodes.length || !nodes.has(data.root)) throw new Error('Invalid homepage web data');
    function walk(id) {
      if (seen.has(id) || !nodes.has(id)) throw new Error('Invalid homepage hierarchy at ' + id);
      seen.add(id);
      for (const child of nodes.get(id).children) {parents.set(child,id);walk(child);}
    }
    walk(data.root);
    if (seen.size !== nodes.size) throw new Error('Unreachable homepage branch');
    const state = {groupId:data.root,selectedId:null};
    function open(id) {
      const node = nodes.get(id);
      if (!node) return false;
      if (node.children.length) {state.groupId=id;state.selectedId=null;}
      else {state.groupId=parents.get(id)||data.root;state.selectedId=id;}
      return true;
    }
    function back() {
      if (state.groupId===data.root) return null;
      const id=state.groupId;state.groupId=parents.get(id);state.selectedId=null;return id;
    }
    function clear() {const id=state.selectedId;state.selectedId=null;return id;}
    function path(id=state.groupId) {
      const result=[];
      while (id) {result.unshift(nodes.get(id));id=parents.get(id);}
      return result;
    }
    const visible = () => nodes.get(state.groupId).children.map(id=>nodes.get(id));
    return {nodes,parents,state,open,back,clear,path,visible};
  }

  function mount(data, doc, win) {
    const nav = createNavigator(data);
    const section=doc.getElementById('project-web'), list=doc.getElementById('projectList');
    const panel=doc.getElementById('projectPanel'), status=doc.getElementById('projectPreviewStatus');
    const crumbs=doc.getElementById('webBreadcrumbs'), back=doc.getElementById('webBack');
    const mapNodes=doc.getElementById('mapNodes'), threads=doc.getElementById('mapThreads');
    const centre=doc.getElementById('mapCentreLabel');
    const NS='http://www.w3.org/2000/svg';
    let buttons=new Map();
    const branchCount=node=>node.children.length+(node.children.length===1?' branch':' branches');
    const sorted=nodes=>[...nodes].sort((a,b)=>a.label.localeCompare(b.label,'en',{sensitivity:'base'}));
    function element(tag,className,text) {
      const e=doc.createElement(tag);if(className)e.className=className;if(text!==undefined)e.textContent=text;return e;
    }
    function svg(tag,attrs) {
      const e=doc.createElementNS(NS,tag);Object.entries(attrs).forEach(([key,value])=>e.setAttribute(key,String(value)));return e;
    }
    function lines(label,max=20) {
      const words=label.split(/\s+/), result=[];let line='';
      for(const word of words) {if(line&&(line+' '+word).length>max){result.push(line);line=word;}else line+=(line?' ':'')+word;}
      if(line)result.push(line);return result;
    }
    function svgLabel(label,x,y,className,max) {
      const text=svg('text',{x,y,'text-anchor':'middle',class:className||''});
      lines(label,max).forEach((line,index)=>{const span=svg('tspan',{x,dy:index?25:0});span.textContent=line;text.appendChild(span);});
      return text;
    }
    function syncUrl() {
      const url=new URL(win.location.href);
      if(nav.state.groupId===data.root)url.searchParams.delete('web');else url.searchParams.set('web',nav.state.groupId);
      if(nav.state.selectedId)url.searchParams.set('project',nav.state.selectedId);else url.searchParams.delete('project');
      win.history.replaceState(null,'',url);
    }
    function activate(id,source='list') {
      const node=nav.nodes.get(id);if(!node)return;
      if(nav.state.selectedId===id)nav.clear();else nav.open(id);
      render();syncUrl();
      if(node.children.length&&source==='list')buttons.values().next().value?.focus();
      else panel.querySelector('.is-current h3')?.focus();
    }
    function goBack(clearSelection=false) {
      const focusId=clearSelection&&nav.state.selectedId?nav.clear():nav.back();if(!focusId)return;render();syncUrl();buttons.get(focusId)?.focus();
    }
    function breadcrumbs() {
      crumbs.replaceChildren();
      const path=nav.path();
      path.forEach((node,index)=>{
        const item=element('li');
        if(index===path.length-1){const span=element('span','',node.id===data.root?'All categories':node.label);span.setAttribute('aria-current','location');item.appendChild(span);}
        else{const button=element('button','',node.id===data.root?'All categories':node.label);button.type='button';button.addEventListener('click',()=>{const previousBranch=path[index+1]?.id;nav.open(node.id);render();syncUrl();(buttons.get(previousBranch)||buttons.values().next().value)?.focus();});item.appendChild(button);}
        crumbs.appendChild(item);
      });
      back.hidden=nav.state.groupId===data.root&&!nav.state.selectedId;
      const parent=nav.nodes.get(nav.parents.get(nav.state.groupId));
      back.textContent=parent?'Back to '+(parent.id===data.root?'all categories':parent.label):'Back';
    }
    function drawMap(visible) {
      mapNodes.replaceChildren();threads.replaceChildren();
      centre.replaceChildren(svgLabel(nav.nodes.get(nav.state.groupId).label,450,410,'',19));
      visible.forEach((node,index)=>{
        const angle=-Math.PI/2+(index*2*Math.PI/visible.length),x=450+310*Math.cos(angle),y=350+245*Math.sin(angle);
        const line=svg('line',{x1:450,y1:350,x2:x,y2:y});line.dataset.from=nav.state.groupId;line.dataset.to=node.id;
        if(node.id===nav.state.selectedId){line.classList.add('active');line.style.setProperty('--thread',node.color);}threads.appendChild(line);
        const group=svg('g',{class:'project-node'+(nav.state.selectedId===node.id?' active':''),'data-id':node.id,style:'--node:'+node.color});
        group.append(svg('title',{}));group.lastChild.textContent=node.label+(node.children.length?' · '+branchCount(node):'');
        group.append(svg('circle',{class:'node-hit',cx:x,cy:y,r:30}),svg('circle',{class:'node-halo',cx:x,cy:y,r:23}),svg('circle',{class:'node-dot',cx:x,cy:y,r:node.children.length?13:9}));
        if(node.children.length)group.append(svg('circle',{class:'node-branch-ring',cx:x,cy:y,r:19}));
        group.appendChild(svgLabel(node.label+(node.prototype?' · P':''),x,y+36,'',23));
        group.addEventListener('click',()=>activate(node.id,'map'));mapNodes.appendChild(group);
      });
    }
    function preview(node,active) {
      const article=element('article','project-preview-card'+(active?' is-current':''));article.dataset.previewId=node.id;
      article.setAttribute('aria-hidden',String(!active));article.toggleAttribute('inert',!active);
      const color=element('span','panel-color');color.style.background=node.color;color.setAttribute('aria-hidden','true');
      const heading=element('h3','',node.id===data.root?'Begin with a category.':node.label);heading.tabIndex=-1;
      const description=element('p','panel-description',node.description);description.id='preview-description-'+node.id;heading.setAttribute('aria-describedby',description.id);
      article.append(color,element('p','panel-kind',node.kind),heading,description);
      if(node.prototype)article.appendChild(element('p','prototype','P · Prototype'));
      else if(node.comingSoon)article.appendChild(element('p','prototype','Coming soon'));
      if(node.href){const open=element('a','open-project','Open '+node.label);open.href=node.href;article.appendChild(open);}
      const related=data.related.filter(pair=>pair.includes(node.id)).map(pair=>nav.nodes.get(pair.find(id=>id!==node.id)));
      if(related.length){const box=element('div','project-connections');box.appendChild(element('p','','Related projects'));for(const neighbour of related){const button=element('button','',neighbour.label);button.type='button';button.addEventListener('click',()=>activate(neighbour.id,'connection'));box.appendChild(button);}article.appendChild(box);}
      const returnButton=element('button','project-return','Choose from the list');returnButton.type='button';returnButton.addEventListener('click',()=>{(buttons.get(node.id)||buttons.values().next().value)?.focus();});article.appendChild(returnButton);
      article.querySelectorAll('a,button').forEach(control=>control.tabIndex=active?0:-1);
      return article;
    }
    function render() {
      const visible=sorted(nav.visible()),current=nav.nodes.get(nav.state.groupId),activeId=nav.state.selectedId||nav.state.groupId;
      breadcrumbs();drawMap(visible);list.replaceChildren();buttons=new Map();
      list.setAttribute('aria-label',(current.id===data.root?'All categories':current.label)+' branches');
      visible.forEach(node=>{
        const item=element('li','project-list-item');item.dataset.id=node.id;item.style.setProperty('--node',node.color);
        const button=element('button',node.id===nav.state.selectedId?'active':'');button.type='button';button.id='project-button-'+node.id;
        button.setAttribute('aria-pressed',String(node.id===nav.state.selectedId));button.setAttribute('aria-controls',node.children.length?'projectMap projectList projectPanel':'projectPanel');
        const mark=element('span','project-mark');mark.setAttribute('aria-hidden','true');if(node.children.length)mark.classList.add('has-branches');
        const name=element('span');name.append(element('strong','',node.label+(node.prototype?' · P':'')),element('small','',node.kind+(node.children.length?' · '+branchCount(node):'')));
        button.append(mark,name);button.addEventListener('click',()=>activate(node.id));item.appendChild(button);list.appendChild(item);buttons.set(node.id,button);
      });
      panel.replaceChildren(...[current,...visible].map(node=>preview(node,node.id===activeId)));
      panel.dataset.selectedId=activeId;section.dataset.webGroup=nav.state.groupId;section.dataset.webReady='true';
      const selected=nav.nodes.get(activeId);
      status.textContent=selected.label+'. '+(selected.children.length?branchCount(selected)+'. ':selected.description);
    }
    back.addEventListener('click',()=>goBack());
    section.addEventListener('keydown',event=>{if(event.key==='Escape'&&(nav.state.groupId!==data.root||nav.state.selectedId)){event.preventDefault();goBack(true);}});
    const initial=new URL(win.location.href);
    const initialGroup=initial.searchParams.get('web'),initialProject=initial.searchParams.get('project');
    if(initialGroup&&nav.nodes.get(initialGroup)?.children.length)nav.open(initialGroup);
    if(initialProject&&nav.nodes.has(initialProject))nav.open(initialProject);
    render();
    return nav;
  }
  return {createNavigator,mount};
});
