import{S as T,M as N,m as k,W as D,a as F,P as i}from"./VirtualKeyboard-BSgmyOuo.js";const o=new T,Y=new D(o),_=new N(o);window.__synfulEngine=o;window.__synfulMidiPlayer=_;k(document.getElementById("topbar"),o,Y,_,{activePage:"modern"});const $=["cello","clarinet","violin","viola","bass","flute","oboe","enghorn","bassoon","horn","hornb","trumpet","trombone"],H=document.getElementById("synful-modern-app");H.innerHTML=`
  <aside class="mod-card">
    <div class="mod-card-header">
      <h2 class="mod-card-title">16-Channel Rack</h2>
      <button id="mod-panic" class="tb-btn">Panic</button>
    </div>
    <div id="mod-chan-list" class="mod-chan-list"></div>
  </aside>

  <section class="mod-center">
    <div class="mod-card">
      <div class="mod-card-header">
        <h2 class="mod-card-title" id="mod-active-title">Channel 1 · Expression & Articulation</h2>
        <select id="mod-mode-select" class="mod-select" style="width:180px"></select>
      </div>
      <div id="mod-fader-grid" class="mod-fader-grid"></div>
    </div>

    <div class="mod-card">
      <div class="mod-card-header">
        <h2 class="mod-card-title">Acoustic Stage & Room</h2>
        <div id="mod-loc-seg" class="mod-seg" style="width:260px">
          <button data-loc="0">MIDI Pan</button>
          <button data-loc="1">Direct</button>
          <button data-loc="2">2 Walls</button>
          <button data-loc="3">4 Walls</button>
        </div>
      </div>
      <div class="mod-stage-wrap">
        <svg id="mod-stage-svg" class="mod-stage-svg" viewBox="0 0 240 180" aria-label="2D Acoustic Stage">
          <rect x="12" y="12" width="216" height="156" rx="6" fill="none" stroke="#3c4b64" stroke-dasharray="4 4" />
          <text x="120" y="26" fill="#6b7e9c" font-size="9" text-anchor="middle">BACK OF STAGE</text>
          <text x="120" y="162" fill="#6b7e9c" font-size="9" text-anchor="middle">AUDIENCE / LISTENER</text>
          <circle id="stage-listener" cx="120" cy="135" r="8" fill="#4b89ec" stroke="#fff" stroke-width="1.5" />
          <text id="stage-listener-lbl" x="120" y="150" fill="#9bc2ff" font-size="8" text-anchor="middle">Listener</text>
          <circle id="stage-player" cx="120" cy="65" r="9" fill="#e4b85b" stroke="#fff" stroke-width="1.5" />
          <text id="stage-player-lbl" x="120" y="52" fill="#f7d996" font-size="8" text-anchor="middle">Player</text>
        </svg>
        <div id="mod-room-sliders" class="mod-fader-grid"></div>
      </div>
    </div>
  </section>

  <aside class="mod-card">
    <div class="mod-card-header">
      <h2 class="mod-card-title">Ensemble & Section</h2>
    </div>
    <div id="mod-section-sliders" style="display:flex;flex-direction:column;gap:8px"></div>
    <div class="mod-card-header" style="margin-top:8px">
      <h2 class="mod-card-title">Instrument Cache (.isr)</h2>
    </div>
    <div id="mod-instr-chips" class="mod-instr-chips"></div>
  </aside>

  <section id="mod-keyboard" class="mod-kbd-dock"></section>
`;F(document.getElementById("mod-keyboard"),o,48,84);const X=document.getElementById("mod-chan-list"),A=[],f=[],P=[];for(let t=0;t<16;t++){const a=document.createElement("div");a.className="mod-chan-row",a.innerHTML=`
    <span class="mod-led"></span>
    <span class="mod-chan-num">CH ${t+1}</span>
    <select class="mod-select" aria-label="Channel ${t+1} Program"></select>
  `;const d=a.querySelector("select"),r=a.querySelector(".mod-led");a.addEventListener("click",s=>{s.target!==d&&o.setCurrentChannel(t)}),d.addEventListener("change",()=>{const s=Number(d.value);s>=0&&(o.setCurrentChannel(t),o.setChannelProgram(t,s,!0))}),X.appendChild(a),A.push(a),f.push(d),P.push(r)}const p=document.getElementById("mod-mode-select");p.addEventListener("change",()=>{o.setChannelMode(o.state.currentChannel,Number(p.value))});document.getElementById("mod-panic").addEventListener("click",()=>o.allNotesOff());function c(t,a,d,r){const s=document.createElement("div");s.className="mod-slider-item",s.innerHTML=`
    <div class="mod-slider-head">
      <span class="sl-lbl">${a}</span>
      <span class="sl-val">0.00</span>
    </div>
    <input type="range" min="0" max="1" step="0.01" value="0.5" aria-label="${a}" />
  `;const l={item:s,label:s.querySelector(".sl-lbl"),val:s.querySelector(".sl-val"),input:s.querySelector("input"),paramIx:d,mappedSlot:r};return l.input.addEventListener("input",()=>{const m=Number(l.input.value);l.val.textContent=m.toFixed(2),l.paramIx>=0&&o.setParam(l.paramIx,m,o.state.currentChannel)}),t.appendChild(s),l}const x=document.getElementById("mod-fader-grid"),E=[c(x,"Expression",i.EXPRESSION),c(x,"Tune Orchestra",i.TUNE_ORCHESTRA),...Array.from({length:10},(t,a)=>c(x,`Param ${a+1}`,-1,a))],g=document.getElementById("mod-room-sliders");E.push(c(g,"Room Width",i.ROOM_SIZE_W),c(g,"Room Length",i.ROOM_SIZE_L),c(g,"Room Height",i.ROOM_SIZE_H),c(g,"Absorption",i.ABSORB));const u=document.getElementById("mod-section-sliders");E.push(c(u,"Players",i.NUM_PLAYERS),c(u,"X Spread",i.X_SPREAD),c(u,"Y Spread",i.Y_SPREAD),c(u,"Time Spread",i.TIME_SPREAD),c(u,"Detune",i.DETUNE),c(u,"Vel Spread",i.VEL_SPREAD));const R=document.getElementById("mod-stage-svg"),S=document.getElementById("stage-player"),L=document.getElementById("stage-player-lbl"),I=document.getElementById("stage-listener"),C=document.getElementById("stage-listener-lbl");let b=!1;const M=t=>{const a=R.getBoundingClientRect(),d=Math.max(0,Math.min(1,(t.clientX-a.left)/a.width)),r=Math.max(0,Math.min(1,(t.clientY-a.top)/a.height)),s=o.state.params[i.PLAYER_LOC_X],l=o.state.params[i.PLAYER_LOC_Y];if(s&&l){const m=s.min+d*(s.max-s.min),h=l.min+(1-r)*(l.max-l.min);o.setParam(i.PLAYER_LOC_X,m,o.state.currentChannel,!0),o.setParam(i.PLAYER_LOC_Y,h,o.state.currentChannel,!0)}};R.addEventListener("pointerdown",t=>{b=!0,M(t)});window.addEventListener("pointermove",t=>{b&&M(t)});window.addEventListener("pointerup",()=>{b=!1});const w=Array.from(document.querySelectorAll("#mod-loc-seg button"));for(const t of w)t.addEventListener("click",()=>{o.setParam(i.LOCALIZATION_MODE,Number(t.dataset.loc),o.state.currentChannel,!0)});const q=document.getElementById("mod-instr-chips"),O=new Map;for(const t of $){const a=document.createElement("button");a.className="mod-chip",a.textContent=t,a.addEventListener("click",async()=>{o.state.audioStarted||await o.start(),await o.ensureInstrument(t)}),q.appendChild(a),O.set(t,a)}const U=document.getElementById("mod-active-title");let v=!1;function W(t){var y;if(!v&&t.programs.length>0){v=!0;const e='<option value="-1">—</option>'+t.programs.map(n=>`<option value="${n.index}">${n.name}</option>`).join("");for(const n of f)n.innerHTML=e}for(let e=0;e<16;e++){const n=t.channels[e];A[e].classList.toggle("selected",e===t.currentChannel),v&&n&&(f[e].value=String(n.programIx)),P[e].classList.toggle("on",!!(t.midiLedMask&1<<e))}const a=t.channels[t.currentChannel],d=a&&a.programIx>=0?t.programs[a.programIx]:void 0;if(U.textContent=`Channel ${t.currentChannel+1}${d?` · ${d.name}`:""}`,d){const e=d.modes.map((n,B)=>`<option value="${B}">${n}</option>`).join("");p.innerHTML!==e&&(p.innerHTML=e),p.value=String(a.modeIx)}for(const e of E)if(e.mappedSlot!==void 0){const n=t.guiFaders[e.mappedSlot];n&&n.mappedIx>=0&&n.name?(e.paramIx=n.mappedIx,e.item.classList.remove("disabled"),e.label.textContent=n.name,e.input.min=String(n.min),e.input.max=String(n.max),e.input.step=String((n.max-n.min)/200||.01),e.input.value=String(n.value),e.val.textContent=n.value.toFixed(2)):(e.paramIx=-1,e.item.classList.add("disabled"),e.label.textContent="—",e.val.textContent="")}else{const n=t.params[e.paramIx];n&&(e.input.min=String(n.min),e.input.max=String(n.max),e.input.step=String((n.max-n.min)/100||.01),e.input.value=String(n.value),e.val.textContent=n.value.toFixed(2))}const r=t.params[i.PLAYER_LOC_X],s=t.params[i.PLAYER_LOC_Y];if(r&&s&&r.max>r.min&&s.max>s.min){const e=20+(r.value-r.min)/(r.max-r.min)*200,n=160-(s.value-s.min)/(s.max-s.min)*135;S.setAttribute("cx",e.toFixed(1)),S.setAttribute("cy",n.toFixed(1)),L.setAttribute("x",e.toFixed(1)),L.setAttribute("y",(n-13).toFixed(1))}const l=t.params[i.LISTENER_LOC_X],m=t.params[i.LISTENER_LOC_Y];if(l&&m&&l.max>l.min&&m.max>m.min){const e=20+(l.value-l.min)/(l.max-l.min)*200,n=160-(m.value-m.min)/(m.max-m.min)*135;I.setAttribute("cx",e.toFixed(1)),I.setAttribute("cy",n.toFixed(1)),C.setAttribute("x",e.toFixed(1)),C.setAttribute("y",(n+16).toFixed(1))}const h=Math.round(((y=t.params[i.LOCALIZATION_MODE])==null?void 0:y.value)??0);for(const e of w)e.classList.toggle("active",Number(e.dataset.loc)===h);for(const[e,n]of O.entries())n.classList.toggle("loaded",t.loadedInstrs.has(e))}o.subscribe(W);
