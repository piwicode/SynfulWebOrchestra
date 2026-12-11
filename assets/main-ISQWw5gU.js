import{S as Z,M as j,m as z,a as J,P as t,W as Q}from"./VirtualKeyboard-B_FIwjm3.js";const g=-135,$=135,I=18,L=18,H=13;function C(e,l=H){const d=(e-90)*Math.PI/180;return{x:I+l*Math.cos(d),y:L+l*Math.sin(d)}}function A(e,l,d=H){const c=C(e,d),i=C(l,d),s=l-e>180?1:0;return`M ${c.x.toFixed(2)} ${c.y.toFixed(2)} A ${d} ${d} 0 ${s} 1 ${i.x.toFixed(2)} ${i.y.toFixed(2)}`}function ee(e,l,d){let c=0,i=1,s=.5,h=!1;const u=document.createElement("div");u.className="rotary-knob",u.title=l,u.innerHTML=`
    <svg class="rk-svg" viewBox="0 0 36 36" width="32" height="32" role="slider" tabindex="0" aria-label="${e}">
      <path class="rk-track" d="${A(g,$)}" />
      <path class="rk-arc" d="${A(g,g+1)}" />
      <circle class="rk-body" cx="${I}" cy="${L}" r="10.2" />
      <line class="rk-pointer" x1="${I}" y1="${L}" x2="${I}" y2="${L-8.5}" />
    </svg>
    <span class="rk-val">0.0</span>
    <span class="rk-lbl">${e}</span>
  `;const b=u.querySelector(".rk-svg"),f=u.querySelector(".rk-arc"),k=u.querySelector(".rk-pointer"),S=u.querySelector(".rk-val"),a=()=>{const m=i-c||1,x=Math.max(0,Math.min(1,(s-c)/m)),v=g+x*($-g),B=C(v,8.8);k.setAttribute("x2",B.x.toFixed(2)),k.setAttribute("y2",B.y.toFixed(2)),f.setAttribute("d",A(g,Math.max(g+.5,v))),S.textContent=Math.abs(i-c)>=20?s.toFixed(1):s.toFixed(2),b.setAttribute("aria-valuemin",String(c)),b.setAttribute("aria-valuemax",String(i)),b.setAttribute("aria-valuenow",s.toFixed(2))};let r=!1,o=0,p=0;return b.addEventListener("pointerdown",m=>{h||(m.preventDefault(),r=!0,o=m.clientY,p=s,b.setPointerCapture(m.pointerId))}),b.addEventListener("pointermove",m=>{if(!r||h)return;const x=o-m.clientY,v=Math.max(c,Math.min(i,p+x/110*(i-c)));v!==s&&(s=v,a(),d(s))}),b.addEventListener("pointerup",m=>{if(r){r=!1;try{b.releasePointerCapture(m.pointerId)}catch{}}}),b.addEventListener("wheel",m=>{if(h)return;m.preventDefault();const x=(i-c)*.025,v=Math.max(c,Math.min(i,s+(m.deltaY<0?x:-x)));v!==s&&(s=v,a(),d(s))},{passive:!1}),a(),{el:u,setRange(m,x){c=m,i=x,a()},setValue(m){r||(s=m,a())},setDisabled(m){h=m,u.classList.toggle("disabled",m)}}}const n=new Z,te=new Q(n),Y=new j(n);window.__synfulEngine=n;window.__synfulMidiPlayer=Y;const ae=document.getElementById("topbar");z(ae,n,te,Y,{activePage:"classic"});const le=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];function ce(e){const l=Math.floor(e/12)-1;return`${le[e%12]}${l}`}const ne=Array.from({length:85},(e,l)=>l).map(e=>`<option value="${e}">KS: ${ce(e)}</option>`).join(""),se=document.getElementById("synful-classic-panel");se.innerHTML=`
  <section id="cl-chan-grid" class="classic-chan-grid"></section>

  <section class="classic-logo-area">
    <div class="classic-logo-top">
      <button id="cl-all-notes-off" class="classic-mini-btn" style="padding:2px 8px">All Notes Off</button>
      <label style="font-size:9px;display:inline-flex;align-items:center;gap:3px;cursor:pointer">
        <input type="checkbox" id="cl-block-pc" style="accent-color:#d2a600;margin:0" /> Block PC
      </label>
      <button id="cl-help-btn" class="classic-mini-btn" style="padding:2px 7px">Help</button>
    </div>
    <img src="assets/synfulControlPanelLogo.png" alt="Synful Orchestra Logo" class="classic-logo-img" />
    <div class="classic-logo-mid">
      <span class="classic-version">v2.7.2 · WASM SIMD128</span>
      <label style="font-size:9px;display:inline-flex;align-items:center;gap:3px;cursor:pointer">
        <input type="checkbox" id="cl-tooltips" checked style="accent-color:#d2a600;margin:0" /> Tips
      </label>
    </div>
    <div class="classic-mode-row">
      <span>Mode:</span>
      <select id="cl-playing-mode" aria-label="Playing Mode"></select>
    </div>
  </section>

  <section id="cl-faders" class="classic-faders"></section>

  <section class="classic-lower-grid">
    <div class="classic-box room-box">
      <div class="classic-box-title">Room Size</div>
      <div id="cl-room-knobs" class="knob-row"></div>
      <div class="classic-toggle-col">
        <label><input type="checkbox" id="cl-golden-ratio" /> Golden Ratio</label>
        <label><input type="checkbox" id="cl-constrain-ratio" /> Constrain Ratio</label>
      </div>
    </div>

    <div class="classic-box listener-box">
      <div class="classic-box-title">Listener Loc</div>
      <div id="cl-listener-knobs" class="knob-row"></div>
    </div>

    <div class="classic-box player-box">
      <div class="classic-box-title">Player Loc</div>
      <div id="cl-player-knobs" class="knob-row"></div>
    </div>

    <div class="classic-box absorb-box">
      <div class="classic-box-title">Absorb</div>
      <div id="cl-absorb-knobs" class="knob-row"></div>
    </div>

    <div class="classic-box loc-bar-box">
      <div class="classic-loc-btns" id="cl-loc-modes">
        <button class="classic-mini-btn" data-loc="0">MIDI Pan</button>
        <button class="classic-mini-btn" data-loc="1">Direct</button>
        <button class="classic-mini-btn" data-loc="2">2 Walls</button>
        <button class="classic-mini-btn" data-loc="3">4 Walls</button>
      </div>
    </div>

    <div class="classic-box section-box">
      <div class="classic-box-title">Section Controls</div>
      <div id="cl-sec-knobs-1" class="knob-row"></div>
      <div id="cl-sec-knobs-2" class="knob-row"></div>
    </div>
  </section>

  <section class="classic-toolbar">
    <div class="classic-tb-grp">
      <label title="Apply keyswitch start to all channels"><input type="checkbox" id="cl-ks-all" />All</label>
      <select id="cl-ks-start" class="classic-tb-select" aria-label="Keyswitch Start">${ne}</select>
    </div>
    <div class="classic-tb-grp">
      <label title="Apply Delay for Expression to all channels"><input type="checkbox" id="cl-delay-all" />All</label>
      <label><input type="checkbox" id="cl-delay-expr" />Delay Expr</label>
    </div>
    <label><input type="checkbox" id="cl-pitch-wheel" />Synful Pitch</label>
    <label><input type="checkbox" id="cl-midi-cc-all" />CC All</label>
    <div class="classic-tb-grp">
      <button id="cl-load-def" class="classic-mini-btn">Load Default</button>
      <button id="cl-save-def" class="classic-mini-btn">Save Default</button>
    </div>
  </section>

  <section id="cl-keyboard" class="classic-kbd-wrap"></section>
`;J(document.getElementById("cl-keyboard"),n,48,84);const ie=document.getElementById("cl-chan-grid"),W=[],M=[],X=[],q=[];for(let e=0;e<16;e++){const l=document.createElement("div");l.className="chan-cell",l.dataset.chan=String(e),l.innerHTML=`
    <div class="chan-cell-top">
      <span class="chan-num">${e+1}</span>
      <select class="chan-prog-select" aria-label="Channel ${e+1} Program"></select>
    </div>
    <div class="chan-cell-bot">
      <span class="chan-mode-sub"></span>
      <span class="chan-led"></span>
    </div>
  `;const d=l.querySelector("select"),c=l.querySelector(".chan-mode-sub"),i=l.querySelector(".chan-led");l.addEventListener("click",s=>{s.target!==d&&n.setCurrentChannel(e)}),d.addEventListener("change",()=>{const s=Number(d.value);s>=0&&(n.setCurrentChannel(e),n.setChannelProgram(e,s,!0))}),ie.appendChild(l),W.push(l),M.push(d),X.push(c),q.push(i)}const E=document.getElementById("cl-playing-mode");E.addEventListener("change",()=>{n.setChannelMode(n.state.currentChannel,Number(E.value))});const oe=document.getElementById("cl-faders"),K=[];function re(e,l,d=-1){const c=document.createElement("div");c.className="classic-fader-row",c.innerHTML=`
    <span class="classic-fader-val">0.00</span>
    <input type="range" class="classic-fader-slider" min="0" max="1" step="0.01" value="0.5" aria-label="${e}" />
    <span class="classic-fader-cc">${l}</span>
    <span class="classic-fader-label">${e}</span>
  `;const i={row:c,val:c.querySelector(".classic-fader-val"),input:c.querySelector("input"),ccBadge:c.querySelector(".classic-fader-cc"),label:c.querySelector(".classic-fader-label"),paramIx:d};return i.input.addEventListener("input",()=>{const s=Number(i.input.value);i.val.textContent=s.toFixed(2),i.paramIx>=0&&n.setParam(i.paramIx,s,n.state.currentChannel)}),oe.appendChild(c),i}const G=[{kind:"mapped",idx:0,label:"Mapped 1",cc:"OFF"},{kind:"fixed",idx:t.EXPRESSION,label:"Expression",cc:"CC11"},{kind:"mapped",idx:1,label:"Mapped 2",cc:"OFF"},{kind:"mapped",idx:5,label:"Mapped 6",cc:"OFF"},{kind:"mapped",idx:2,label:"Mapped 3",cc:"OFF"},{kind:"mapped",idx:6,label:"Mapped 7",cc:"OFF"},{kind:"mapped",idx:3,label:"Mapped 4",cc:"OFF"},{kind:"mapped",idx:7,label:"Mapped 8",cc:"OFF"},{kind:"mapped",idx:4,label:"Mapped 5",cc:"OFF"},{kind:"mapped",idx:8,label:"Mapped 9",cc:"OFF"},{kind:"fixed",idx:t.TUNE_ORCHESTRA,label:"Tune Orchestra",cc:"440"},{kind:"mapped",idx:9,label:"Mapped 10",cc:"OFF"}];for(const e of G)K.push(re(e.label,e.cc,e.kind==="fixed"?e.idx:-1));const V=[];function y(e,l){const d=document.getElementById(e);for(const c of l){const i=ee(c.label,c.tip,s=>{n.setParam(c.paramIx,s,n.state.currentChannel)});d.appendChild(i.el),V.push({paramIx:c.paramIx,knob:i})}}y("cl-room-knobs",[{label:"W",tip:"Room Width (meters)",paramIx:t.ROOM_SIZE_W},{label:"L",tip:"Room Length (meters)",paramIx:t.ROOM_SIZE_L},{label:"H",tip:"Room Height (meters)",paramIx:t.ROOM_SIZE_H}]);y("cl-listener-knobs",[{label:"X",tip:"Listener X Position",paramIx:t.LISTENER_LOC_X},{label:"Y",tip:"Listener Y Position",paramIx:t.LISTENER_LOC_Y}]);y("cl-player-knobs",[{label:"X",tip:"Player X Position",paramIx:t.PLAYER_LOC_X},{label:"Y",tip:"Player Y Position",paramIx:t.PLAYER_LOC_Y}]);y("cl-absorb-knobs",[{label:"dB",tip:"Room Wall Absorption",paramIx:t.ABSORB}]);y("cl-sec-knobs-1",[{label:"Plyrs",tip:"Number of Section Players",paramIx:t.NUM_PLAYERS},{label:"X Spr",tip:"Section X Spread",paramIx:t.X_SPREAD},{label:"Y Spr",tip:"Section Y Spread",paramIx:t.Y_SPREAD},{label:"Time",tip:"Section Timing Spread",paramIx:t.TIME_SPREAD}]);y("cl-sec-knobs-2",[{label:"Detun",tip:"Section Detune",paramIx:t.DETUNE},{label:"Vel",tip:"Section Velocity Spread",paramIx:t.VEL_SPREAD},{label:"HT",tip:"Section Harmonics Tilt Spread",paramIx:t.HT_SPREAD},{label:"Mod",tip:"Section Modulation Spread",paramIx:t.MOD_SPREAD}]);const P=document.getElementById("cl-golden-ratio"),O=document.getElementById("cl-constrain-ratio"),R=document.getElementById("cl-delay-expr"),N=document.getElementById("cl-delay-all"),F=document.getElementById("cl-ks-all"),T=document.getElementById("cl-ks-start"),D=document.getElementById("cl-pitch-wheel"),w=document.getElementById("cl-midi-cc-all"),U=Array.from(document.querySelectorAll("#cl-loc-modes button"));P.addEventListener("change",()=>n.setParam(t.GOLDEN_RATIO,P.checked?1:0,-1,!0));O.addEventListener("change",()=>n.setParam(t.CONSTRAIN_RATIO,O.checked?1:0,-1,!0));R.addEventListener("change",()=>n.setParam(t.DELAY_FOR_EXPRESSION_ENABLED,R.checked?1:0,n.state.currentChannel,!0));N.addEventListener("change",()=>n.setParam(t.DELAY_FOR_EXPRESSION_ALL_CHANS,N.checked?1:0,-1,!0));F.addEventListener("change",()=>n.setParam(t.KEYSWITCH_START_ALL_CHANS,F.checked?1:0,-1,!0));T.addEventListener("change",()=>n.setKeyswitchStart(Number(T.value)));D.addEventListener("change",()=>n.setParam(t.SYNFUL_PITCH_WHEEL_ENABLED,D.checked?1:0,n.state.currentChannel,!0));w.addEventListener("change",()=>n.setParam(t.MIDI_CC_ALL_CHANS,w.checked?1:0,-1,!0));for(const e of U)e.addEventListener("click",()=>{n.setParam(t.LOCALIZATION_MODE,Number(e.dataset.loc),n.state.currentChannel,!0)});document.getElementById("cl-all-notes-off").addEventListener("click",()=>n.allNotesOff());document.getElementById("cl-load-def").addEventListener("click",()=>n.loadDefaultProgram());document.getElementById("cl-save-def").addEventListener("click",()=>n.saveDefaultProgram());document.getElementById("cl-help-btn").addEventListener("click",()=>{window.open("https://github.com/piwicode/SynfulWebOrchestra#readme","_blank","noopener")});let _=!1;function de(e){var i,s,h,u,b,f,k,S;if(!_&&e.programs.length>0){_=!0;const a='<option value="-1">—</option>'+e.programs.map(r=>`<option value="${r.index}">${r.name}</option>`).join("");for(const r of M)r.innerHTML=a}for(let a=0;a<16;a++){const r=e.channels[a];if(W[a].classList.toggle("selected",a===e.currentChannel),_&&r){M[a].value=String(r.programIx);const o=r.programIx>=0?e.programs[r.programIx]:void 0;X[a].textContent=o?o.modes[r.modeIx]??"":""}q[a].classList.toggle("on",!!(e.midiLedMask&1<<a))}const l=e.channels[e.currentChannel],d=l&&l.programIx>=0?e.programs[l.programIx]:void 0;if(d){const a=d.modes.map((r,o)=>`<option value="${o}">${r}</option>`).join("");E.innerHTML!==a&&(E.innerHTML=a),E.value=String(l.modeIx)}else E.innerHTML='<option value="0">—</option>';G.forEach((a,r)=>{const o=K[r];if(a.kind==="fixed"){const p=e.params[a.idx];p&&(o.row.classList.remove("disabled"),o.input.min=String(p.min),o.input.max=String(p.max),o.input.step=String((p.max-p.min)/200||.01),o.input.value=String(p.value),o.val.textContent=p.value.toFixed(2))}else{const p=e.guiFaders[a.idx];p&&p.mappedIx>=0&&p.name?(o.paramIx=p.mappedIx,o.row.classList.remove("disabled"),o.label.textContent=p.name,o.input.min=String(p.min),o.input.max=String(p.max),o.input.step=String((p.max-p.min)/200||.01),o.input.value=String(p.value),o.val.textContent=p.value.toFixed(2)):(o.paramIx=-1,o.row.classList.add("disabled"),o.label.textContent="",o.val.textContent="—")}});for(const a of V){const r=e.params[a.paramIx];r&&(a.knob.setRange(r.min,r.max),a.knob.setValue(r.value))}const c=Math.round(((i=e.params[t.LOCALIZATION_MODE])==null?void 0:i.value)??0);for(const a of U)a.classList.toggle("active",Number(a.dataset.loc)===c);P.checked=(((s=e.params[t.GOLDEN_RATIO])==null?void 0:s.value)??0)>.5,O.checked=(((h=e.params[t.CONSTRAIN_RATIO])==null?void 0:h.value)??0)>.5,R.checked=(((u=e.params[t.DELAY_FOR_EXPRESSION_ENABLED])==null?void 0:u.value)??0)>.5,N.checked=(((b=e.params[t.DELAY_FOR_EXPRESSION_ALL_CHANS])==null?void 0:b.value)??0)>.5,F.checked=(((f=e.params[t.KEYSWITCH_START_ALL_CHANS])==null?void 0:f.value)??0)>.5,D.checked=(((k=e.params[t.SYNFUL_PITCH_WHEEL_ENABLED])==null?void 0:k.value)??0)>.5,w.checked=(((S=e.params[t.MIDI_CC_ALL_CHANS])==null?void 0:S.value)??0)>.5,e.keyswitchStart>=0&&e.keyswitchStart<=84&&(T.value=String(e.keyswitchStart))}n.subscribe(de);
