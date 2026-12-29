"""Browser tests for room-presence-card (stubbed hass, headless Chromium).

Run: python tests/test_card.py   (needs `pip install playwright` and
`playwright install chromium`).
"""
import asyncio
import sys
from pathlib import Path

from playwright.async_api import async_playwright

JS = (Path(__file__).resolve().parent.parent / "lovelace-room-presence-card.js").read_text()

EVALUATE = """async()=>{
  const iso=(m)=>new Date(Date.now()-m*60000).toISOString();
  const S=(s,a={},lc=iso(5))=>({state:String(s),attributes:a,last_changed:lc});
  const base={
    'binary_sensor.k':S('on',{friendly_name:'Room Presence Kitchen',family_members:'bill, chris'},iso(30)),
    'binary_sensor.l':S('on',{friendly_name:'Room Presence Living Room',family_members:'unknown'}),
    'binary_sensor.b':S('off',{friendly_name:'Room Presence Basement',family_members:'empty'},iso(200)),
    'binary_sensor.g':S('on',{friendly_name:'Room Presence Garage',family_members:'jessica'}),
    'binary_sensor.n':S('on',{friendly_name:'Room Presence Nothing'}),
    'person.bill_mandra':S('home',{friendly_name:'Bill Mandra',entity_picture:'/p/bill.png'}),
    'person.chris':S('home',{friendly_name:'Chris Mandra',entity_picture:'/p/chris.png'}),
    'person.jess':S('home',{friendly_name:'Jessica Mandra'}),
    'sensor.room_bill':S('kitchen',{},iso(12)),
  };
  const reg={
    areas:{kitchen:{area_id:'kitchen',name:'Kitchen',picture:'/api/image/serve/k/512x512',floor_id:'main_floor'},
           living_room:{area_id:'living_room',name:'Living Room',picture:null,icon:'mdi:sofa',floor_id:'main_floor'},
           basement:{area_id:'basement',name:'Basement',picture:'/api/image/serve/b/512x512',floor_id:'basement'}},
    floors:{main_floor:{floor_id:'main_floor',name:'Main Floor',level:0},basement:{floor_id:'basement',name:'Basement',level:-1}},
    entities:{'binary_sensor.k':{area_id:'kitchen'},'binary_sensor.l':{device_id:'d1'},'binary_sensor.b':{area_id:'basement'}},
    devices:{d1:{area_id:'living_room'}}};
  const locale={language:'en'};
  // Registries keep their identity between state updates, as in Home Assistant.
  const hassBase=(st=base)=>({states:st,locale,...reg});
  const rooms=[{entity:'binary_sensor.k'},{entity:'binary_sensor.l'},{entity:'binary_sensor.b'},{entity:'binary_sensor.g'}];
  const mk=(cfg,h=hassBase())=>{const e=document.createElement('room-presence-card');document.body.appendChild(e);e.setConfig({rooms,...cfg});e.hass=h;return e};
  const q=(e,s)=>e.shadowRoot.querySelector(s);
  const qa=(e,s)=>[...e.shadowRoot.querySelectorAll(s)];
  const out={};

  let e=mk({});
  const it=qa(e,'.item');
  const d=(i)=>({cls:it[i].className,name:it[i].querySelector('.name').textContent,sub:it[i].querySelector('.sub').textContent,img:it[i].querySelector('.thumb img')?.getAttribute('src')||null,icon:it[i].querySelector('.thumb ha-icon')?.icon||null,members:[...it[i].querySelectorAll('.m')].map(m=>m.title)});
  out.kitchen=d(0); out.living=d(1); out.basement=d(2); out.garage=d(3);
  out.avatar_imgs=[...it[0].querySelectorAll('.m img')].map(i=>i.getAttribute('src'));
  out.layout_list=getComputedStyle(q(e,'.item')).display;
  out.layout_grid=getComputedStyle(q(mk({layout:'grid'}),'.item')).position;
  out.columns=getComputedStyle(q(mk({layout:'grid',columns:3}),'.list')).gridTemplateColumns.split(' ').length;
  out.members_name=qa(mk({members:{display:'name'}}),'.mnames').map(x=>x.textContent);
  out.members_icon=qa(mk({members:{display:'icon'}}),'.item')[0].querySelectorAll('.micons ha-icon').length;
  out.unknown_label=qa(mk({members:{display:'name',unknown_label:'Someone'}}),'.mnames')[1].textContent;
  out.only_occupied=qa(mk({only_occupied:true}),'.item').map(x=>x.dataset.entity);
  out.sort_occ=qa(mk({sort:'occupied_first'}),'.item').map(x=>x.dataset.entity);
  out.sort_name=qa(mk({sort:'name'}),'.name').map(x=>x.textContent);
  out.floor=[qa(mk({floor:'main_floor'}),'.item').length,qa(mk({floor:'Basement'}),'.item').length,qa(mk({floor:['main_floor','basement']}),'.item').length];
  out.image_none=qa(mk({image:'none'}),'.thumb img').length;
  out.room_overrides=(()=>{const x=mk({rooms:[{entity:'binary_sensor.k',name:'Cook',image:'/x.png'},{entity:'binary_sensor.l',icon:'mdi:tv',area:'Basement'}]});const i=qa(x,'.item');return [i[0].querySelector('.name').textContent,i[0].querySelector('img').getAttribute('src'),i[1].querySelector('.name').textContent,i[1].querySelector('.thumb img')?.getAttribute('src')]})();
  out.since_member=(()=>{const x=mk({since:'member',people:[{name:'bill',entity:'person.bill_mandra',room:'sensor.room_bill',label:'Bill M'}]});return q(x,'.sub').textContent.replace(/\\d+:\\d+\\s?[AP]M/g,'T')})();
  out.since_off=qa(mk({show_since:false}),'.sub').map(x=>x.textContent);
  out.empty_text=(()=>{const x=mk({only_occupied:true,rooms:[{entity:'binary_sensor.b'}]});return [q(x,'.empty-text').textContent,q(x,'.empty-text').hidden,x.style.display]})();
  out.empty_hidden=(()=>{const x=mk({only_occupied:true,empty_text:'',rooms:[{entity:'binary_sensor.b'}]});return x.style.display})();
  out.no_attr=(()=>{const i=qa(mk({rooms:[{entity:'binary_sensor.n'}]}),'.item')[0];return i.querySelectorAll('.m').length})();
  out.array_attr=(()=>{const st={...base,'binary_sensor.k':S('on',{family_members:['bill','chris']})};return qa(mk({},hassBase(st)),'.item')[0].querySelectorAll('.m').length})();
  out.colors=(()=>{const x=mk({colors:{occupied:'red',empty:'#123456'}});const cs=getComputedStyle(x);return [x.shadowRoot.querySelector('style').textContent.includes('--occ: var(--red-color)'),x.shadowRoot.querySelector('style').textContent.includes('--emp: #123456')]})();
  out.errors=['{"rooms":[]}','{"rooms":[{}]}','{"rooms":[{"entity":"a"}],"layout":"x"}','{"rooms":[{"entity":"a"}],"sort":"x"}','{"rooms":[{"entity":"a"}],"members":{"display":"x"}}'].map(j=>{try{document.createElement('room-presence-card').setConfig(JSON.parse(j));return 'no error'}catch(er){return 'error'}});

  // avatar + name
  e=mk({members:{display:'avatar_name'}});
  out.chips=[...qa(e,'.item')[0].querySelectorAll('.mchip')].map(c=>[c.querySelector('.mlabel').textContent,c.querySelector('.m img')?.getAttribute('src')]);
  out.chips_guest=qa(e,'.item')[1].querySelector('.mlabel').textContent;
  out.chips_class=qa(e,'.item')[0].classList.contains('chips');
  const gc=mk({layout:'grid',members:{display:'avatar_name'}}); out.chips_grid=getComputedStyle(qa(gc,'.item')[0].querySelector('.mlabel')).color;

  // fixed height (grid_options rows): the list scrolls inside the card
  const box=document.createElement('div'); box.style.cssText='height:240px;width:400px'; document.body.appendChild(box);
  const fx=document.createElement('room-presence-card'); box.appendChild(fx);
  fx.setConfig({rooms:[...rooms,...rooms.map(r=>({entity:r.entity,name:r.entity+'2'}))].map((r,i)=>({...r,entity:r.entity})),layout:'list'}); fx.hass=hassBase();
  const lst=q(fx,'.list'), hc=q(fx,'ha-card');
  out.fixed=[Math.round(fx.getBoundingClientRect().height),Math.round(hc.getBoundingClientRect().height),getComputedStyle(lst).overflowY,lst.scrollHeight>lst.clientHeight||qa(fx,'.item').length*50>240];
  const box2=document.createElement('div'); document.body.appendChild(box2);
  const au=document.createElement('room-presence-card'); box2.appendChild(au); au.setConfig({rooms}); au.hass=hassBase();
  out.auto=[au.getBoundingClientRect().height>150, lst.scrollTop===0];

  // height option: fixed height, list scrolls, at every width
  const mk0=mk;
  out.height=(()=>{
    const many=[];const mst={...base};for(let i=0;i<12;i++){many.push({entity:'binary_sensor.h'+i});mst['binary_sensor.h'+i]=S('on',{family_members:'empty'})}
    const mk=(cfg)=>mk0(cfg,hassBase(mst));
    const x=mk({rooms:many,height:200,title:'T'}); const l=q(x,'.list'),cs=getComputedStyle(l);
    const r={px:[Math.round(x.getBoundingClientRect().height),Math.round(q(x,'ha-card').getBoundingClientRect().height),cs.overflowY,cs.overscrollBehaviorY,l.scrollHeight>l.clientHeight]};
    r.title_top=Math.round(q(x,'.title').getBoundingClientRect().top-q(x,'ha-card').getBoundingClientRect().top);
    r.str=Math.round(mk({rooms:many,height:'200'}).getBoundingClientRect().height);
    r.vh=Math.round(mk({rooms:many,height:'25vh'}).getBoundingClientRect().height)===Math.round(innerHeight*0.25);
    r.calc=Math.round(mk({rooms:many,height:'calc(100px + 50px)'}).getBoundingClientRect().height);
    r.grid=(()=>{const g=mk({rooms:many,layout:'grid',height:200});const gl=q(g,'.list');return [Math.round(g.getBoundingClientRect().height),getComputedStyle(gl).overflowY,gl.scrollHeight>gl.clientHeight]})();
    r.unset=Math.round(mk({rooms:many}).getBoundingClientRect().height)>400;
    r.bad=[0,-5,'abc','12 parsecs',{}].map(v=>{try{document.createElement('room-presence-card').setConfig({rooms:[{entity:'a'}],height:v});return 'no error'}catch(er){return er.message.includes("'height'")?'error':er.message}});
    r.unset_ok=['',null,undefined].map(v=>{try{document.createElement('room-presence-card').setConfig({rooms:[{entity:'a'}],height:v});return 'ok'}catch(er){return 'error'}});
    return r})();

  // actions
  e=mk({}); const ev=[]; e.addEventListener('hass-more-info',x=>ev.push(x.detail.entityId));
  const r0=q(e,'.item'); r0.click(); r0.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); r0.dispatchEvent(new KeyboardEvent('keydown',{key:'a',bubbles:true}));
  out.more_info=ev;
  e=mk({tap_action:{action:'navigate',navigation_path:'/lovelace/rooms'},rooms:[{entity:'binary_sensor.k'},{entity:'binary_sensor.b',tap_action:{action:'more-info'}}]});
  const nav=[],mi=[]; window.addEventListener('location-changed',()=>nav.push(location.pathname)); e.addEventListener('hass-more-info',x=>mi.push(x.detail.entityId));
  const its=qa(e,'.item'); its[0].click(); its[1].click(); out.per_room=[nav,mi]; history.pushState(null,'','/');
  e=mk({tap_action:{action:'none'}}); const ev2=[]; e.addEventListener('hass-more-info',x=>ev2.push(1)); q(e,'.item').click(); out.none=[ev2.length,q(e,'.item').classList.contains('none')];
  const calls=[]; const h2=hassBase(); h2.callService=(...a)=>calls.push(a); e=mk({tap_action:{action:'perform-action',perform_action:'light.turn_off',target:{area_id:'kitchen'}}},h2); q(e,'.item').click(); out.call=calls;

  // updates
  e=mk({}); let n=0; const orig=e._update.bind(e); e._update=()=>{n++;orig()};
  const first=q(e,'.item');
  e.hass=hassBase({...base,'light.other':S('on')}); out.unrelated=n;
  e.hass=hassBase({...base,'binary_sensor.k':S('on',{family_members:'chris'},iso(1))}); out.related=n;
  out.in_place=q(e,'.item')===first; out.members_after=[...q(e,'.item').querySelectorAll('.m')].map(m=>m.title);
  e.hass=hassBase({...base,'binary_sensor.k':S('off',{family_members:'empty'},iso(1))});
  out.went_empty=[q(e,'.item').className.includes('empty'),q(e,'.item .sub').textContent.startsWith('Empty since')];
  const h3=hassBase({...base,'binary_sensor.k':S('off',{family_members:'empty'},iso(1))}); h3.areas={...h3.areas,kitchen:{...h3.areas.kitchen,name:'Galley'}}; e.hass=h3; out.area_rename=q(e,'.name').textContent;
  const g=mk({layout:'grid'}); out.size=[g.getCardSize(),mk({}).getCardSize(),mk({title:'T'}).getCardSize()];
  out.grid_opts=mk({}).getGridOptions();
  out.stub=customElements.get('room-presence-card').getStubConfig({states:{'binary_sensor.room_presence_den':{}}});
  // auto-discovery: People sensors of the integration, no rooms configured
  const ast={...base,
    'sensor.room_presence_kitchen_people':S('2',{people:['person.bill_mandra','person.chris'],occupancy_sensor:'binary_sensor.k'},iso(20)),
    'sensor.room_presence_den_people':S('0',{people:[],occupancy_sensor:null},iso(90)),
    'sensor.room_presence_hall_people':S('0',{people:[],occupancy_sensor:'binary_sensor.l'},iso(9)),
    'sensor.room_presence_gym_people':S('1',{people:['person.jess'],occupancy_sensor:null},iso(3)),
    'sensor.unrelated':S('3',{people:['person.chris']})};
  const areg={...reg,entities:{...reg.entities,
    'sensor.room_presence_kitchen_people':{platform:'unifi_room_presence',translation_key:'people',device_id:'dk'},
    'sensor.room_presence_den_people':{platform:'unifi_room_presence',translation_key:'people',device_id:'dd'},
    'sensor.room_presence_hall_people':{platform:'unifi_room_presence',translation_key:'people',device_id:'dh'},
    'sensor.room_presence_gym_people':{platform:'unifi_room_presence',translation_key:'people',device_id:'dg'},
    'sensor.unrelated':{platform:'template',translation_key:'people'}},
    devices:{d1:{area_id:'living_room'},dk:{area_id:'kitchen',name:'Kitchen'},dd:{area_id:'basement',name:'Den'},dh:{area_id:'living_room',name:'Hall'},dg:{name:'Gym'}}};
  const ah=()=>({states:ast,locale,...areg});
  e=mk({rooms:null},ah());
  out.auto_rooms=qa(e,'.item').map(i=>[i.dataset.entity,i.querySelector('.name').textContent,i.className.includes('occupied'),[...i.querySelectorAll('.m')].map(m=>m.title),i.querySelector('.sub').textContent.replace(/\\d+:\\d+\\s?[AP]M/g,'T').replace(/^(Empty since|since) (Mon|Tue|Wed|Thu|Fri|Sat|Sun) /,'$1 ')]);
  out.auto_pictures=[...qa(e,'.item')[3].querySelectorAll('.m img')].map(i=>i.getAttribute('src'));
  e=mk({rooms:null,only_occupied:true},ah()); out.auto_only=qa(e,'.item').map(i=>i.dataset.entity);
  e=mk({rooms:[{entity:'sensor.room_presence_kitchen_people',name:'Galley'}]},ah());
  out.explicit_people=[q(e,'.name').textContent,[...qa(e,'.m')].map(m=>m.title)];
  e=mk({rooms:null},ah()); const evp=[]; e.addEventListener('hass-more-info',x=>evp.push(x.detail.entityId)); q(e,'.item').click(); out.auto_tap=evp;
  e=mk({rooms:null},ah()); const ah2=ah(); ah2.states={...ast,'sensor.room_presence_den_people':S('1',{people:['person.chris'],occupancy_sensor:null},iso(1))}; e.hass=ah2;
  out.auto_update=[...qa(e,'.item')[0].querySelectorAll('.m')].map(m=>m.title);
  const gst={...ast,'device_tracker.g1':S('home',{friendly_name:'iPhone',icon:'mdi:apple'}),'device_tracker.g2':S('home',{friendly_name:'TV'}),'sensor.room_presence_gym_people':S('1',{people:['person.jess'],guests:['device_tracker.g1'],occupancy_sensor:null},iso(3)),'sensor.room_presence_den_people':S('0',{people:[],guests:['device_tracker.g1','device_tracker.g2'],occupancy_sensor:null},iso(2))};
  const gh=()=>({states:gst,locale,...areg});
  e=mk({rooms:null},gh()); out.guests_on=qa(e,'.item').slice(0,2).map(i=>[i.className.includes('occupied'),[...i.querySelectorAll('.m')].map(m=>m.title)]);
  e=mk({rooms:null,members:{display:'icon'}},gh()); out.guests_icon=qa(e,'.item').slice(0,2).map(i=>[...i.querySelectorAll('.micons ha-icon')].map(m=>[m.title,m.getAttribute('icon')]));
  e=mk({rooms:null,members:{display:'name',unknown_label:'Unknown'}},gh()); out.guests_name=qa(e,'.item').slice(0,2).map(i=>i.querySelector('.mnames').textContent);
  e=mk({rooms:null,members:{display:'name',guest_label:'Visitor'}},gh()); out.guest_label=q(e,'.mnames').textContent;
  e=mk({rooms:null,members:{display:'name',guest_label:'Visitor'}},gh()); out.guest_plural_derived=qa(e,'.item').slice(0,2).map(i=>i.querySelector('.mnames').textContent);
  e=mk({rooms:null,members:{display:'name',guest_label:'Visitor',guest_label_plural:'Company'}},gh()); out.guest_plural_set=qa(e,'.item').slice(0,2).map(i=>i.querySelector('.mnames').textContent);
  e=mk({rooms:null,display_guests:false},gh()); out.guests_off=qa(e,'.item').slice(0,2).map(i=>[i.className.includes('occupied'),[...i.querySelectorAll('.m')].map(m=>m.title)]);
  out.auto_none=(()=>{const x=mk({rooms:null},hassBase()); return [qa(x,'.item').length,q(x,'.empty-text').hidden]})();
  out.auto_stub=customElements.get('room-presence-card').getStubConfig({states:{},entities:areg.entities});
  out.registered=window.customCards.some(c=>c.type==='room-presence-card');
  out.preview=(window.customCards.find(c=>c.type==='room-presence-card')||{}).preview;
  {const form=customElements.get('room-presence-card').getConfigForm();
   const names=(sch)=>sch.flatMap(i=>i.schema?names(i.schema):[i.name]);
   out.ed_groups=form.schema.filter(i=>i.type==='expandable').map(i=>[i.name,i.title,i.flatten===true,names(i.schema)]);
   out.ed_floor=JSON.stringify(form.schema.find(i=>i.name==='behavior').schema.find(f=>f.name==='floor').selector);
   out.ed_help=[form.computeHelper({name:'height'})!==undefined,form.computeHelper({name:'floor'})!==undefined,form.computeHelper({name:'title'})===undefined];
   out.ed_top=form.schema.filter(i=>i.type!=='expandable').map(i=>i.name);}
  return out;
}"""

def check(name, got, want):
    ok = got == want
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else f"\n   got  {got!r}\n   want {want!r}"))
    return ok

SCROLL = """async(cfg)=>{
  const S=(s,a={})=>({state:s,attributes:a,last_changed:new Date().toISOString()});
  const rooms=Array.from({length:14},(_,i)=>({entity:'binary_sensor.r'+i}));
  const st={};rooms.forEach(r=>st[r.entity]=S('on',{family_members:'empty'}));
  const box=document.createElement('div');box.style.cssText='height:240px;width:400px';document.body.appendChild(box);
  const e=document.createElement('room-presence-card');box.appendChild(e);e.setConfig({rooms,...cfg});e.hass={states:st,locale:{language:'en'}};
  const list=e.shadowRoot.querySelector('.list');
  const r={overflow:getComputedStyle(list).overflowY,height:Math.round(e.getBoundingClientRect().height),scrolls:list.scrollHeight>list.clientHeight};
  box.remove();return r;
}"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        page = await b.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        await page.route("http://card.test/**", lambda r: r.fulfill(content_type="text/html", body="<html><body></body></html>"))
        await page.goto("http://card.test/")
        await page.add_script_tag(content=JS)
        o = await page.evaluate(EVALUATE)
        o["scroll"] = {}
        for width in (1000, 500):
            await page.set_viewport_size({"width": width, "height": 800})
            for mode in ("auto", "always", "never"):
                o["scroll"][f"{mode}@{width}"] = await page.evaluate(SCROLL, {"scroll": mode})
        o["height_phone"] = {}
        for width in (1000, 500):
            await page.set_viewport_size({"width": width, "height": 800})
            for mode in ("auto", "never", "always"):
                o["height_phone"][f"{mode}@{width}"] = await page.evaluate(SCROLL, {"scroll": mode, "height": 200})
        await page.set_viewport_size({"width": 700, "height": 800})
        o["scroll"]["bp@700"] = await page.evaluate(SCROLL, {"scroll": "auto", "scroll_breakpoint": 600})
        o["scroll"]["bp@700 high"] = await page.evaluate(SCROLL, {"scroll": "auto", "scroll_breakpoint": 900})
        await page.set_viewport_size({"width": 1000, "height": 800})
        o["bad_scroll"] = await page.evaluate("()=>{try{document.createElement('room-presence-card').setConfig({rooms:[{entity:'a'}],scroll:'x'});return 'no error'}catch(e){return 'error'}}")
        await b.close()

    results = []
    t = lambda *a: results.append(check(*a))
    k = o["kitchen"]
    t("kitchen row", [k["cls"], k["name"], k["img"], k["members"]], ["item occupied", "Kitchen", "/api/image/serve/k/512x512", ["Bill", "Chris"]])
    t("kitchen since", k["sub"].startswith("since "), True)
    t("avatar pictures", o["avatar_imgs"], ["/p/bill.png", "/p/chris.png"])
    l = o["living"]
    t("living room: device area, icon fallback, guest", [l["name"], l["img"], l["icon"], l["members"]], ["Living Room", None, "mdi:sofa", ["Guest"]])
    bsm = o["basement"]
    t("basement empty", [bsm["cls"], bsm["name"], bsm["members"], bsm["sub"].startswith("Empty since ")], ["item empty", "Basement", [], True])
    g = o["garage"]
    t("garage: no area, name from entity, person matched by first name", [g["name"], g["icon"], g["members"]], ["Garage", "mdi:door", ["Jessica"]])
    t("list layout", o["layout_list"], "grid")
    t("grid layout", o["layout_grid"], "relative")
    t("grid columns", o["columns"], 3)
    t("members as names", o["members_name"], ["Bill, Chris", "Guest", "Jessica"])
    t("members as icons", o["members_icon"], 2)
    t("unknown label", o["unknown_label"], "Someone")
    t("only_occupied", o["only_occupied"], ["binary_sensor.k", "binary_sensor.l", "binary_sensor.g"])
    t("sort occupied_first", o["sort_occ"], ["binary_sensor.k", "binary_sensor.l", "binary_sensor.g", "binary_sensor.b"])
    t("sort name", o["sort_name"], ["Basement", "Garage", "Kitchen", "Living Room"])
    t("floor filter (id, name, list)", o["floor"], [2, 1, 3])
    t("image none", o["image_none"], 0)
    t("room overrides", o["room_overrides"], ["Cook", "/x.png", "Basement", "/api/image/serve/b/512x512"])
    t("since per member", o["since_member"], "Bill M T · Chris T")
    t("since off", o["since_off"], ["", "", "Empty", ""])
    t("empty text", o["empty_text"], ["No rooms occupied", False, ""])
    t("empty text blank hides card", o["empty_hidden"], "none")
    t("no attribute: no members", o["no_attr"], 0)
    t("list attribute", o["array_attr"], 2)
    t("custom colors", o["colors"], [True, True])
    t("config errors", o["errors"], ["error"] * 5)
    t("avatar and name chips", o["chips"], [["Bill", "/p/bill.png"], ["Chris", "/p/chris.png"]])
    t("chips guest label", o["chips_guest"], "Guest")
    t("chips class", o["chips_class"], True)
    t("chips grid text is white over a picture", o["chips_grid"], "rgb(255, 255, 255)")
    t("fixed height honored, list scrolls", [o["fixed"][0], o["fixed"][1], o["fixed"][2], o["fixed"][3]], [240, 240, "auto", True])
    t("auto height grows with content", o["auto"][0], True)
    sc = o["scroll"]
    scrolling = lambda r: [r["overflow"], r["height"], r["scrolls"]] == ["auto", 240, True]
    growing = lambda r: r["overflow"] == "visible" and r["height"] > 240
    t("scroll auto: scrolls at tablet and desktop width", scrolling(sc["auto@1000"]), True)
    t("scroll auto: shows every room on a phone", growing(sc["auto@500"]), True)
    t("scroll always", [scrolling(sc["always@1000"]), scrolling(sc["always@500"])], [True, True])
    t("scroll never", [growing(sc["never@1000"]), growing(sc["never@500"])], [True, True])
    t("scroll breakpoint", [scrolling(sc["bp@700"]), growing(sc["bp@700 high"])], [True, True])
    t("bad scroll value", o["bad_scroll"], "error")
    h = o["height"]
    hp = o["height_phone"]
    t("height scrolls at every width whatever scroll says", all([r["overflow"], r["height"], r["scrolls"]] == ["auto", 200, True] for r in hp.values()), True)
    t("height: a number is pixels, the list scrolls inside", h["px"], [200, 200, "auto", "contain", True])
    t("height: the title stays in place", h["title_top"], 8)
    t("height: a numeric string is pixels", h["str"], 200)
    t("height: CSS lengths", [h["vh"], h["calc"]], [True, 150])
    t("height: grid layout scrolls too", h["grid"], [200, "auto", True])
    t("height: unset keeps the card as tall as its content", h["unset"], True)
    t("height: bad values are errors", h["bad"], ["error"] * 5)
    t("height: empty values mean unset", h["unset_ok"], ["ok"] * 3)
    t("more-info on room sensor", o["more_info"], ["binary_sensor.k", "binary_sensor.k"])
    t("per-room action override", o["per_room"], [["/lovelace/rooms"], ["binary_sensor.b"]])
    t("action none", o["none"], [0, True])
    t("perform-action", o["call"], [["light", "turn_off", {}, {"area_id": "kitchen"}]])
    t("unrelated ignored", o["unrelated"], 0)
    t("related redraws, in place", [o["related"], o["in_place"], o["members_after"]], [1, True, ["Chris"]])
    t("goes empty", o["went_empty"], [True, True])
    t("area rename redraws", o["area_rename"], "Galley")
    t("card sizes", o["size"], [4, 4, 5])
    t("grid options", o["grid_opts"], {"columns": 12, "min_columns": 4, "rows": 4, "min_rows": 2})
    t("stub", o["stub"], {"rooms": [{"entity": "binary_sensor.room_presence_den"}]})
    t("auto: every People sensor is a room, in order", [r[0] for r in o["auto_rooms"]], ["sensor.room_presence_den_people", "sensor.room_presence_gym_people", "sensor.room_presence_hall_people", "sensor.room_presence_kitchen_people"])
    ar = {r[0]: r for r in o["auto_rooms"]}
    t("auto: name from the room's area, device name without an area", [ar["sensor.room_presence_kitchen_people"][1], ar["sensor.room_presence_den_people"][1], ar["sensor.room_presence_hall_people"][1], ar["sensor.room_presence_gym_people"][1]], ["Kitchen", "Basement", "Living Room", "Gym"])
    t("auto: members are the person entities", [ar["sensor.room_presence_kitchen_people"][3], ar["sensor.room_presence_gym_people"][3]], [["Bill Mandra", "Chris Mandra"], ["Jessica Mandra"]])
    t("auto: occupancy sensor on and nobody placed is a guest", [ar["sensor.room_presence_hall_people"][2], ar["sensor.room_presence_hall_people"][3]], [True, ["Guest"]])
    t("auto: empty room", [ar["sensor.room_presence_den_people"][2], ar["sensor.room_presence_den_people"][3], ar["sensor.room_presence_den_people"][4]], [False, [], "Empty since T"])
    t("auto: since uses the occupancy sensor when there is one", ar["sensor.room_presence_hall_people"][4].startswith("since "), True)
    t("guest devices: Guest next to the people, and an occupied room with only a guest", o["guests_on"], [[True, ["Guests"]], [True, ["Jessica Mandra", "Guest"]]])
    t("icon display: one icon per guest device, from its entity", o["guests_icon"], [[["iPhone", "mdi:apple"], ["TV", "mdi:cellphone"]], [["Jessica Mandra", "mdi:account"], ["iPhone", "mdi:apple"]]])
    t("name display: Guests for more than one device, Guest for one", o["guests_name"], ["Guests", "Jessica Mandra, Guest"])
    t("guest_label is separate from unknown_label", o["guest_label"], "Visitors")
    t("guest_label_plural defaults to the singular plus s", o["guest_plural_derived"], ["Visitors", "Jessica Mandra, Visitor"])
    t("guest_label_plural can be set", o["guest_plural_set"], ["Company", "Jessica Mandra, Visitor"])
    t("display_guests false ignores them", o["guests_off"], [[False, []], [True, ["Jessica Mandra"]]])
    t("auto: person pictures", o["auto_pictures"], ["/p/bill.png", "/p/chris.png"])
    t("auto: only_occupied", o["auto_only"], ["sensor.room_presence_gym_people", "sensor.room_presence_hall_people", "sensor.room_presence_kitchen_people"])
    t("a People sensor can be listed as a room", o["explicit_people"], ["Galley", ["Bill Mandra", "Chris Mandra"]])
    t("auto: tap opens the People sensor", o["auto_tap"], ["sensor.room_presence_den_people"])
    t("auto: redraws on changes", o["auto_update"], ["Chris Mandra"])
    t("auto: no integration, nothing to show", o["auto_none"], [0, False])
    t("auto: stub config is empty when the integration is there", o["auto_stub"], {})
    t("registered", o["registered"], True)
    t("preview enabled", o["preview"], True)
    t("floor is a multiple floor selector", o["ed_floor"], '{"floor":{"multiple":true}}')
    t("floor and height have help text, other fields none", o["ed_help"], [True, True, True])
    t("editor top fields", o["ed_top"], ["title", "rooms", "people"])
    t("editor groups", o["ed_groups"], [
        ["behavior", "Behavior", True, ["only_occupied", "floor", "sort", "display_guests", "show_since", "since", "empty_text"]],
        ["appearance", "Appearance", True, ["layout", "columns", "height", "image", "scroll", "scroll_breakpoint"]],
        ["members", "Members", False, ["display", "attribute", "unknown_label", "guest_label", "guest_label_plural"]],
        ["colors", "Colors", False, ["occupied", "empty", "name", "secondary"]],
        ["interactions", "Interactions", True, ["tap_action", "hold_action", "double_tap_action"]],
    ])
    t("no page errors", errors, [])
    print("ALL PASS" if all(results) else "FAILURES")
    return 0 if all(results) else 1

sys.exit(asyncio.run(main()))
