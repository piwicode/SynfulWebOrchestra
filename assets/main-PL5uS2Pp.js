import{S as O,M as R,m as A,a as N,P as a,W as D}from"./VirtualKeyboard-BSgmyOuo.js";const l=new O,T=new D(l),S=new R(l);window.__synfulEngine=l;window.__synfulMidiPlayer=S;const B=document.getElementById("topbar");A(B,l,T,S,{activePage:"classic"});const w=document.getElementById("synful-classic-panel");w.innerHTML=`
  <section id="cl-chan-grid" class="classic-chan-grid"></section>
  <section class="classic-logo-area">
    <div class="classic-logo-top">
      <button id="cl-all-notes-off" class="classic-mini-btn" style="padding:2px 8px">All Notes Off</button>
      <span class="classic-version">WASM SIMD128 · v2.7.2</span>
    </div>
    <img src="assets/synfulControlPanelLogo.png" alt="Synful Orchestra Logo" class="classic-logo-img" />
    <div class="classic-mode-row">
      <strong>Mode:</strong>
      <select id="cl-playing-mode"></select>
    </div>
  </section>

  <section id="cl-faders" class="classic-faders"></section>

  <section class="classic-lower-grid">
    <div class="classic-box">
      <div class="classic-box-title">Room Size</div>
      <div id="cl-room-knobs" class="knob-row"></div>
      <div class="classic-toggle-col">
        <label><input type="checkbox" id="cl-golden-ratio" /> Golden Ratio</label>
        <label><input type="checkbox" id="cl-constrain-ratio" /> Constrain Ratio</label>
      </div>
    </div>

    <div class="classic-box">
      <div class="classic-box-title">Listener · Player · Absorb</div>
      <div id="cl-loc-knobs" class="knob-row"></div>
      <div class="classic-loc-btns" id="cl-loc-modes">
        <button class="classic-mini-btn" data-loc="0">MIDI Pan</button>
        <button class="classic-mini-btn" data-loc="1">Direct</button>
        <button class="classic-mini-btn" data-loc="2">2 Walls</button>
        <button class="classic-mini-btn" data-loc="3">4 Walls</button>
      </div>
    </div>

    <div class="classic-box">
      <div class="classic-box-title">Section Controls</div>
      <div id="cl-sec-knobs-1" class="knob-row"></div>
      <div id="cl-sec-knobs-2" class="knob-row"></div>
    </div>
  </section>

  <section class="classic-toolbar">
    <label><input type="checkbox" id="cl-delay-expr" /> Delay for Expr</label>
    <label><input type="checkbox" id="cl-pitch-wheel" /> Synful Pitch</label>
    <div style="display:flex;gap:4px">
      <button id="cl-load-def" class="classic-mini-btn" style="padding:3px 8px">Load Default</button>
      <button id="cl-save-def" class="classic-mini-btn" style="padding:3px 8px">Save Default</button>
    </div>
  </section>

  <section id="cl-keyboard" class="classic-kbd-wrap"></section>
`;N(document.getElementById("cl-keyboard"),l,48,84);const H=document.getElementById("cl-chan-grid"),k=[],g=[],y=[];for(let e=0;e<16;e++){const i=document.createElement("div");i.className="chan-cell",i.dataset.chan=String(e),i.innerHTML=`
    <div class="chan-cell-top">
      <span class="chan-led"></span>
      <span>Ch ${e+1}</span>
    </div>
    <select class="chan-prog-select" aria-label="Channel ${e+1} Program"></select>
  `;const o=i.querySelector("select"),r=i.querySelector(".chan-led");i.addEventListener("click",d=>{d.target!==o&&l.setCurrentChannel(e)}),o.addEventListener("change",()=>{const d=Number(o.value);d>=0&&(l.setCurrentChannel(e),l.setChannelProgram(e,d,!0))}),H.appendChild(i),k.push(i),g.push(o),y.push(r)}const m=document.getElementById("cl-playing-mode");m.addEventListener("change",()=>{l.setChannelMode(l.state.currentChannel,Number(m.value))});const Y=document.getElementById("cl-faders"),C=[];function F(e,i=-1){const o=document.createElement("div");o.className="classic-fader-row",o.innerHTML=`
    <span class="classic-fader-label">${e}</span>
    <input type="range" class="classic-fader-slider" min="0" max="1" step="0.01" value="0.5" />
    <span class="classic-fader-val">0.00</span>
  `;const r={row:o,label:o.querySelector(".classic-fader-label"),input:o.querySelector("input"),val:o.querySelector(".classic-fader-val"),paramIx:i};return r.input.addEventListener("input",()=>{const d=Number(r.input.value);r.val.textContent=d.toFixed(2),r.paramIx>=0&&l.setParam(r.paramIx,d,l.state.currentChannel)}),Y.appendChild(o),r}const _=[{kind:"mapped",idx:0,label:"Mapped 1"},{kind:"fixed",idx:a.EXPRESSION,label:"Expression"},{kind:"mapped",idx:1,label:"Mapped 2"},{kind:"mapped",idx:5,label:"Mapped 6"},{kind:"mapped",idx:2,label:"Mapped 3"},{kind:"mapped",idx:6,label:"Mapped 7"},{kind:"mapped",idx:3,label:"Mapped 4"},{kind:"mapped",idx:7,label:"Mapped 8"},{kind:"mapped",idx:4,label:"Mapped 5"},{kind:"mapped",idx:8,label:"Mapped 9"},{kind:"fixed",idx:a.TUNE_ORCHESTRA,label:"Tune Orchestra"},{kind:"mapped",idx:9,label:"Mapped 10"}];for(const e of _)C.push(F(e.label,e.kind==="fixed"?e.idx:-1));const P=[];function x(e,i){const o=document.getElementById(e);for(const r of i){const d=document.createElement("div");d.className="knob-cell",d.innerHTML=`
      <span class="knob-lbl">${r.label}</span>
      <input type="range" class="knob-input" min="0" max="1" step="0.01" value="0.5" aria-label="${r.label}" />
      <span class="knob-num">0</span>
    `;const p=d.querySelector("input"),u=d.querySelector(".knob-num");p.addEventListener("input",()=>{const b=Number(p.value);u.textContent=b.toFixed(1),l.setParam(r.paramIx,b,l.state.currentChannel)}),o.appendChild(d),P.push({paramIx:r.paramIx,input:p,num:u})}}x("cl-room-knobs",[{label:"W",paramIx:a.ROOM_SIZE_W},{label:"L",paramIx:a.ROOM_SIZE_L},{label:"H",paramIx:a.ROOM_SIZE_H}]);x("cl-loc-knobs",[{label:"Lst X",paramIx:a.LISTENER_LOC_X},{label:"Lst Y",paramIx:a.LISTENER_LOC_Y},{label:"Ply X",paramIx:a.PLAYER_LOC_X},{label:"Ply Y",paramIx:a.PLAYER_LOC_Y},{label:"Absorb",paramIx:a.ABSORB}]);x("cl-sec-knobs-1",[{label:"Plyrs",paramIx:a.NUM_PLAYERS},{label:"X Spr",paramIx:a.X_SPREAD},{label:"Y Spr",paramIx:a.Y_SPREAD},{label:"Time",paramIx:a.TIME_SPREAD}]);x("cl-sec-knobs-2",[{label:"Detun",paramIx:a.DETUNE},{label:"Vel",paramIx:a.VEL_SPREAD},{label:"HT",paramIx:a.HT_SPREAD},{label:"Mod",paramIx:a.MOD_SPREAD}]);const E=document.getElementById("cl-golden-ratio"),f=document.getElementById("cl-constrain-ratio"),h=document.getElementById("cl-delay-expr"),I=document.getElementById("cl-pitch-wheel"),M=Array.from(document.querySelectorAll("#cl-loc-modes button"));E.addEventListener("change",()=>l.setParam(a.GOLDEN_RATIO,E.checked?1:0,-1,!0));f.addEventListener("change",()=>l.setParam(a.CONSTRAIN_RATIO,f.checked?1:0,-1,!0));h.addEventListener("change",()=>l.setParam(a.DELAY_FOR_EXPRESSION_ENABLED,h.checked?1:0,l.state.currentChannel,!0));I.addEventListener("change",()=>l.setParam(a.SYNFUL_PITCH_WHEEL_ENABLED,I.checked?1:0,l.state.currentChannel,!0));for(const e of M)e.addEventListener("click",()=>{l.setParam(a.LOCALIZATION_MODE,Number(e.dataset.loc),l.state.currentChannel,!0)});document.getElementById("cl-all-notes-off").addEventListener("click",()=>l.allNotesOff());document.getElementById("cl-load-def").addEventListener("click",()=>l.loadDefaultProgram());document.getElementById("cl-save-def").addEventListener("click",()=>l.saveDefaultProgram());let v=!1;function W(e){var d,p,u,b,L;if(!v&&e.programs.length>0){v=!0;const t='<option value="-1">—</option>'+e.programs.map(s=>`<option value="${s.index}">${s.name}</option>`).join("");for(const s of g)s.innerHTML=t}for(let t=0;t<16;t++){const s=e.channels[t];k[t].classList.toggle("selected",t===e.currentChannel),v&&s&&(g[t].value=String(s.programIx));const n=!!(e.midiLedMask&1<<t);y[t].classList.toggle("on",n)}const i=e.channels[e.currentChannel],o=i&&i.programIx>=0?e.programs[i.programIx]:void 0;if(o){const t=o.modes.map((s,n)=>`<option value="${n}">${s}</option>`).join("");m.innerHTML!==t&&(m.innerHTML=t),m.value=String(i.modeIx)}else m.innerHTML='<option value="0">—</option>';_.forEach((t,s)=>{const n=C[s];if(t.kind==="fixed"){const c=e.params[t.idx];c&&(n.row.classList.remove("disabled"),n.input.min=String(c.min),n.input.max=String(c.max),n.input.step=String((c.max-c.min)/200||.01),n.input.value=String(c.value),n.val.textContent=c.value.toFixed(2))}else{const c=e.guiFaders[t.idx];c&&c.mappedIx>=0&&c.name?(n.paramIx=c.mappedIx,n.row.classList.remove("disabled"),n.label.textContent=c.name,n.input.min=String(c.min),n.input.max=String(c.max),n.input.step=String((c.max-c.min)/200||.01),n.input.value=String(c.value),n.val.textContent=c.value.toFixed(2)):(n.paramIx=-1,n.row.classList.add("disabled"),n.label.textContent="—",n.val.textContent="")}});for(const t of P){const s=e.params[t.paramIx];s&&(t.input.min=String(s.min),t.input.max=String(s.max),t.input.step=String((s.max-s.min)/100||.1),t.input.value=String(s.value),t.num.textContent=s.value.toFixed(1))}const r=Math.round(((d=e.params[a.LOCALIZATION_MODE])==null?void 0:d.value)??0);for(const t of M)t.classList.toggle("active",Number(t.dataset.loc)===r);E.checked=(((p=e.params[a.GOLDEN_RATIO])==null?void 0:p.value)??0)>.5,f.checked=(((u=e.params[a.CONSTRAIN_RATIO])==null?void 0:u.value)??0)>.5,h.checked=(((b=e.params[a.DELAY_FOR_EXPRESSION_ENABLED])==null?void 0:b.value)??0)>.5,I.checked=(((L=e.params[a.SYNFUL_PITCH_WHEEL_ENABLED])==null?void 0:L.value)??0)>.5}l.subscribe(W);
