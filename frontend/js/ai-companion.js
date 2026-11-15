class AICompanion {
    constructor() {
        this.root = document.getElementById("aiCommandCenter");
        this.chatBox = document.getElementById("chatContainer");
        this.input = document.getElementById("chatInput");
        this.sendBtn = document.getElementById("sendChatBtn");
        this.isSending = false;
        this.hasTransferredDraft = false;
        try {
            const draft = sessionStorage.getItem("astro_ai_draft");
            if (draft && this.input) { this.input.value = draft; this.hasTransferredDraft = true; sessionStorage.removeItem("astro_ai_draft"); }
        } catch (_) { /* Draft transfer is optional; server history remains shared. */ }
        this.shouldOpenConversation = window.location.hash === "#astro-chat" || this.hasTransferredDraft;
        this.bind();
        this.updateSendButton();
        this.mountRobot();
        const restoreChatLocation = () => {
            if (window.location.hash === "#astro-chat") this.scrollToConversation(true);
        };
        window.addEventListener("hashchange", restoreChatLocation);
        window.addEventListener("popstate", restoreChatLocation);
        window.addEventListener("pageshow", event => { if (event.persisted) restoreChatLocation(); });
        this.init();
    }

    bind() {
        this.sendBtn?.addEventListener("click", () => this.handleSend());
        this.input?.addEventListener("input", () => { this.input.style.height = "auto"; this.input.style.height = `${Math.min(this.input.scrollHeight, 110)}px`; this.updateSendButton(); });
        this.input?.addEventListener("keydown", event => {
            if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); this.handleSend(); }
        });
        document.getElementById("askAstro")?.addEventListener("click", () => this.scrollToConversation(true));
        document.getElementById("refreshDailySummary")?.addEventListener("click", () => this.refreshDailySummary());
    }

    mountRobot() {
        const mount = document.getElementById("astroRobotMount");
        if (mount && window.AstroCharacter) mount.innerHTML = window.AstroCharacter.markup();
    }

    scrollToConversation(focusInput = false) {
        requestAnimationFrame(() => requestAnimationFrame(() => {
            const section = document.getElementById("astro-chat");
            if (!section) return;
            const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
            section.scrollIntoView({behavior: reducedMotion ? "auto" : "smooth", block: "start"});
            const desktopPointer = window.matchMedia?.("(pointer: fine) and (min-width: 701px)").matches;
            if (focusInput && desktopPointer && !this.input?.disabled) this.input.focus({preventScroll: true});
        }));
    }

    async init() {
        if (this.shouldOpenConversation) this.scrollToConversation(true);
        const user = window.authService?.getCurrentUser();
        if (!window.apiService?.isApiMode || user?.role !== "ASTRONAUT") {
            this.setAvailability(!window.apiService?.isApiMode
                ? "Conectează-te în modul API pentru a încărca înregistrările reale și a folosi ASTRO."
                : "Acest context personal este disponibil în contul unui astronaut.");
            this.setDisabled(true);
            this.setEmptyData("Înregistrările personale nu sunt disponibile.");
            return;
        }
        const name = user.firstName || user.name || user.fullName || user.email?.split("@")[0];
        this.updateSendButton();
        if (name) document.getElementById("heroGreeting").textContent = `BUN VENIT, ${String(name).toLocaleUpperCase("ro-RO")}`;
        this.setAvailability("Sesiune de astronaut confirmată · verificăm serviciul AI");
        await Promise.allSettled([this.loadHistory(), this.loadIntelligence(), this.loadOverview()]);
    }

    setDisabled(disabled) { if (this.input) this.input.disabled = disabled; this.updateSendButton(); }
    updateSendButton() { if (this.sendBtn) this.sendBtn.disabled = !this.input?.value.trim() || this.isSending || this.input?.disabled; }
    setAvailability(text) { const node = document.getElementById("runtimeStatus"); if (node) node.textContent = text; }
    setEmptyData(text) {
        ["latestMeasurements", "aiSymptomTrends", "aiCareInstructions", "metricComparisons", "symptomTimeline", "aiDailySummary", "recentActivity"].forEach(id => this.setText(id, text));
        ["symptomCount", "exerciseCount", "instructionCount", "trendCount"].forEach(id => this.setText(id, "—"));
    }
    setText(id, text) { const node = document.getElementById(id); if (node) node.textContent = text; }
    setRobotState(state, message) {
        const robot = document.getElementById("astroHeroRobot");
        if (robot) robot.dataset.state = state;
        const label = document.getElementById("astroStateLabel");
        const labels = {idle:"GATA DE DIALOG", listening:"ASCULT", thinking:"ANALIZEZ ÎNTREBAREA", talking:"RĂSPUND", happy:"DATE ACTUALIZATE", concerned:"TE ROG SĂ OBSERVI"};
        if (label) label.textContent = labels[state] || labels.idle;
        if (message) this.setText("heroSpeech", message);
    }

    async loadHistory() {
        try {
            const messages = await window.apiService.getAIAssistantHistory();
            this.chatBox.replaceChildren();
            messages.forEach(message => this.renderMessage(message.speaker, message.content, message.createdAt));
            if (messages.length) {
                const latestAssistant = [...messages].reverse().find(message => message.speaker === "ASSISTANT");
                if (latestAssistant?.modelVersion) this.setText("runtimeModel", `Ultimul răspuns: ${latestAssistant.modelVersion}`);
                else if (latestAssistant) this.setText("runtimeModel", "Modelul local nu a confirmat ultimul răspuns");
                this.setText("runtimeStatus", "Istoricul AI este disponibil · runtime-ul se verifică la următoarea întrebare");
            } else {
                this.renderWelcome();
                this.setText("runtimeStatus", "Istoricul este disponibil · runtime-ul se verifică la următoarea întrebare");
            }
            this.scrollChat();
        } catch (error) {
            this.chatBox.replaceChildren(); this.renderWelcome();
            this.setText("runtimeStatus", "Nu s-a putut încărca istoricul AI");
            this.setText("runtimeModel", error.message || "Verifică conexiunea cu backend-ul");
        }
    }

    renderWelcome() {
        const node = document.createElement("div"); node.className = "astro-message assistant-message";
        const tag = document.createElement("span"); tag.className = "message-author"; tag.textContent = "ASTRO · HEALTH ASSISTANT";
        const text = document.createElement("p"); text.textContent = "Întreabă-mă despre simptomele, măsurătorile sau recomandările medicului înregistrate. Te ajut să înțelegi datele fără să pun diagnostice.";
        node.append(tag, text); this.chatBox.appendChild(node);
    }

    async loadOverview() {
        const to = new Date(), from = new Date(to.getTime() - 30 * 86400000);
        const fromIso = from.toISOString(), toIso = to.toISOString();
        const fromDate = fromIso.slice(0, 10), toDate = toIso.slice(0, 10);
        const [checkins, quickUpdates, exercises, alerts] = await Promise.allSettled([
            window.apiService.getRecentCheckIns({from:fromDate,to:toDate}), window.apiService.getQuickUpdates({from:fromIso,to:toIso}), window.apiService.getExerciseSessions({from:fromIso,to:toIso}), window.apiService.getAstronautAlerts()
        ]);
        const checkinList = this.unwrap(checkins.value).filter(this.isRealRecord);
        const updates = this.unwrap(quickUpdates.value).filter(this.isRealRecord);
        const exerciseList = this.unwrap(exercises.value).filter(this.isRealRecord);
        const alertList = this.unwrap(alerts.value).filter(this.isRealRecord).filter(item=>this.time(item.createdAt || item.raisedAt)>=from.getTime());
        const checkinMeasurements = checkinList.flatMap(item=>Array.isArray(item.metrics)?item.metrics:[]).filter(this.isRealRecord);
        const measurements = [...updates,...checkinMeasurements].sort((a,b)=>this.time(b.measuredAt || b.createdAt)-this.time(a.measuredAt || a.createdAt)).slice(0,3);
        this.renderMeasurements(measurements, updates.length + checkinMeasurements.length);
        const activity = [];
        checkinList.slice(0,3).forEach(item=>activity.push({date:item.submittedAt || item.date, title:"Verificare de sănătate completată", detail:item.reportedSymptoms || item.observations || item.symptomSeverity || "Înregistrare de check-in", kind:"CHECK-IN"}));
        updates.slice(0,4).forEach(item=>activity.push({date:item.measuredAt || item.createdAt, title:`Măsurătoare · ${this.humanize(item.metricType)}`, detail:`${item.value ?? "—"} ${item.unit || ""}`.trim(), kind:"MEASUREMENT"}));
        exerciseList.slice(0,4).forEach(item=>activity.push({date:item.startedAt || item.createdAt, title:item.name || this.humanize(item.exerciseType), detail:`${item.durationMinutes ?? "—"} min · sesiune`, kind:"EXERCISE"}));
        alertList.slice(0,3).forEach(item=>activity.push({date:item.createdAt || item.raisedAt, title:item.title || item.message || "Alertă medicală", detail:item.status || "Notificare din sistem", kind:"ALERT"}));
        this.renderActivity(activity.sort((a,b)=>this.time(b.date)-this.time(a.date)).slice(0,7));
        this.setText("dataUpdated", `VERIFICAT ${new Intl.DateTimeFormat("ro-RO",{hour:"2-digit",minute:"2-digit"}).format(new Date())}`);
        this.setText("measurementFoot", updates.length + checkinMeasurements.length ? `${updates.length + checkinMeasurements.length} înregistrări · ultimele 30 de zile` : "Nu există măsurători în perioada selectată");
        if (checkins.status === "rejected" && quickUpdates.status === "rejected") this.setText("measurementFoot", "Nu s-au putut încărca înregistrările de monitorizare");
        // Exercises are range limited; symptom count is set by the longitudinal API load.
        if (exercises.status === "fulfilled") this.setText("exerciseCount", String(exerciseList.length));
        else this.setText("exerciseFoot", "Nu s-a putut încărca jurnalul de exerciții");
        if (alerts.status === "rejected") activity.length && this.setText("dataUpdated", "Unele surse sunt temporar indisponibile");
    }

    unwrap(value) { return Array.isArray(value) ? value : Array.isArray(value?.content) ? value.content : Array.isArray(value?.items) ? value.items : []; }
    isRealRecord(item) { return !String(item?.source || "").toUpperCase().includes("SIMULATED") && !String(item?.source || "").toUpperCase().includes("DEMO"); }
    time(value) { const parsed = value ? new Date(value).getTime() : 0; return Number.isFinite(parsed) ? parsed : 0; }
    humanize(value) {
        const key = String(value || "înregistrare").toUpperCase();
        const labels = {STABLE:"stabilă", IMPROVING:"în ameliorare", WORSENING:"în agravare", RECURRING:"recurent", INSUFFICIENT_DATA:"date insuficiente", ACTIVE:"activă", OVERDUE:"întârziată", PENDING_CONFIRMATION:"în așteptarea confirmării", REQUIRES_CLARIFICATION:"necesită clarificare", COMPLETED:"finalizată", CANCELLED:"anulată", HEART_RATE:"ritm cardiac", BLOOD_PRESSURE:"tensiune arterială", BLOOD_OXYGEN:"saturație de oxigen", OXYGEN_SATURATION:"saturație de oxigen", BODY_TEMPERATURE:"temperatură corporală", HEADACHE:"durere de cap", FATIGUE:"oboseală", NAUSEA:"greață"};
        return labels[key] || String(value || "înregistrare").toLocaleLowerCase("ro-RO").replaceAll("_", " ");
    }

    renderMeasurements(records, total) {
        const node = document.getElementById("latestMeasurements"); node.replaceChildren();
        if (!records.length) { node.textContent = "Nu au fost găsite măsurători în ultimele 30 de zile."; return; }
        records.forEach(record => {
            const row = document.createElement("div"); row.className = "measurement-row";
            const name = document.createElement("span"); name.textContent = this.humanize(record.metricType);
            const value = document.createElement("strong"); value.textContent = `${record.value ?? "—"} ${record.unit || ""}`.trim();
            row.append(name,value); node.appendChild(row);
        });
        if (total > records.length) { const count=document.createElement("small"); count.textContent=`Încă ${total-records.length} înregistrări`; node.appendChild(count); }
    }

    async loadIntelligence() {
        const [symptomResult, trendResult, summaryResult, instructionResult] = await Promise.allSettled([
            window.apiService.getAISymptoms(), window.apiService.getAITrends(), window.apiService.getAIDailySummaries(), window.apiService.getAICareInstructions()
        ]);
        const symptoms = symptomResult.status === "fulfilled" ? this.unwrap(symptomResult.value).filter(this.isRealRecord) : [];
        const trends = trendResult.status === "fulfilled" ? this.unwrap(trendResult.value) : [];
        const summaries = summaryResult.status === "fulfilled" ? this.unwrap(summaryResult.value) : [];
        const instructions = instructionResult.status === "fulfilled" ? this.unwrap(instructionResult.value) : [];
        const activeInstructions = instructions.filter(item=>["ACTIVE","OVERDUE","REQUIRES_CLARIFICATION","PENDING_CONFIRMATION"].includes(item.status));
        const now = Date.now(); const recentSymptoms = symptoms.filter(item=>now-this.time(item.reportedAt)<=30*86400000);
        this.setText("symptomCount", String(recentSymptoms.length)); this.setText("symptomFoot", "În ultimele 30 de zile · după data raportării");
        this.setText("instructionCount", String(instructions.filter(item=>["ACTIVE","OVERDUE"].includes(item.status)).length));
        this.setText("trendCount", String(trends.length));
        this.renderTrends(trends, symptoms); this.renderInstructions(activeInstructions); this.renderTimeline(symptoms); this.renderDailySummary(summaries[0]);
        this.renderComparisonsUnavailable();
        if (symptomResult.status === "rejected") {
            this.setText("symptomCount", "—"); this.setText("symptomFoot", "Istoricul simptomelor nu este disponibil");
            this.setText("symptomTimeline", "Istoricul simptomelor nu a putut fi încărcat.");
        }
        if (trendResult.status === "rejected") { this.setText("trendCount", "—"); this.setText("aiSymptomTrends", "Tendințele simptomelor nu au putut fi încărcate."); }
        if (instructionResult.status === "rejected") { this.setText("instructionCount", "—"); this.setText("aiCareInstructions", "Recomandările nu au putut fi încărcate."); }
        if (summaryResult.status === "rejected") this.setText("aiDailySummary", "Sinteza zilei nu a putut fi încărcată.");
    }

    renderTrends(trends, symptoms) {
        const node = document.getElementById("aiSymptomTrends"); node.replaceChildren();
        if (!trends.length) { node.textContent = symptoms.length ? "Sistemul nu a identificat încă o tendință recurentă." : "Nu există simptome înregistrate pentru analiză."; return; }
        trends.slice(0,4).forEach(trend=>{
            const item=document.createElement("div"); item.className="context-item";
            const title=document.createElement("strong"); title.textContent=this.humanize(trend.symptomKey);
            const desc=document.createElement("span"); desc.textContent=`${this.humanize(trend.classification)} · ${trend.reportsIn7Days} în 7 zile`;
            item.append(title,desc); node.appendChild(item);
        });
    }

    renderTimeline(symptoms) {
        const node=document.getElementById("symptomTimeline"); node.replaceChildren();
        if (!symptoms.length) { node.textContent="Istoricul simptomelor este gol. ASTRO nu deduce tipare fără observații înregistrate."; return; }
        const groups=new Map(); symptoms.forEach(item=>{const key=item.symptomKey || item.description || "Simptom"; if(!groups.has(key))groups.set(key,[]);groups.get(key).push(item);});
        [...groups.entries()].sort((a,b)=>Math.max(...b[1].map(x=>this.time(x.reportedAt)))-Math.max(...a[1].map(x=>this.time(x.reportedAt)))).slice(0,5).forEach(([key,items])=>{
            const sorted=items.sort((a,b)=>this.time(a.reportedAt)-this.time(b.reportedAt)); const row=document.createElement("article"); row.className="timeline-row";
            const rail=document.createElement("span"); rail.className="timeline-rail"; const content=document.createElement("div"); content.className="timeline-content";
            const heading=document.createElement("div"); heading.className="timeline-title"; const name=document.createElement("strong"); name.textContent=this.humanize(key); const count=document.createElement("span"); count.textContent=`${items.length} ${items.length===1?"raportare":"raportări"}`; heading.append(name,count);
            const dates=document.createElement("p"); dates.textContent=`Prima: ${this.date(sorted[0].reportedAt)} · Cea mai recentă: ${this.date(sorted.at(-1).reportedAt)}`;
            const severity=items.filter(x=>Number.isFinite(x.severity)); if(severity.length){const values=document.createElement("div"); values.className="severity-track"; severity.slice(-8).forEach((x,i)=>{const dot=document.createElement("i");dot.title=`${this.date(x.reportedAt)} · ${x.severity}/10`;dot.style.setProperty("--severity",String(Math.max(1,Math.min(10,x.severity))));values.appendChild(dot);}); content.appendChild(heading);content.append(dates,values);}else{content.append(heading,dates);}
            row.append(rail,content);node.appendChild(row);
        });
    }
    date(value) { return value ? new Intl.DateTimeFormat("ro-RO",{day:"numeric",month:"short",year:"numeric"}).format(new Date(value)) : "dată nespecificată"; }

    renderInstructions(items) {
        const node=document.getElementById("aiCareInstructions"); node.replaceChildren();
        if (!items.length) { node.textContent="Nu există recomandări active."; return; }
        items.slice(0,3).forEach(instruction=>{
            const item=document.createElement("div"); item.className="context-item instruction-item";
            const title=document.createElement("strong");title.textContent=instruction.instruction || "Recomandarea medicului";
            const meta=document.createElement("span");meta.textContent=`${this.humanize(instruction.status)}${instruction.frequency?` · ${instruction.frequency}`:""} · ${this.date(instruction.createdAt)}`;
            item.append(title,meta);
            const source=document.createElement("a");source.href="messages.html";source.textContent=instruction.sourceMessageId?"Mesajul original al medicului ↗":"Deschide mesajele ↗";item.appendChild(source);node.appendChild(item);
        });
    }
    renderComparisonsUnavailable() { this.setText("metricComparisons", "API-ul astronautului nu oferă un reper personal (baseline), așadar pagina nu calculează comparații sau tendințe de măsurare."); }

    renderDailySummary(summary) {
        const node=document.getElementById("aiDailySummary"); node.replaceChildren();
        if(!summary){const empty=document.createElement("p");empty.textContent="Nu există încă o sinteză salvată.";node.appendChild(empty);return;}
        const status=document.createElement("span");status.className="summary-status";status.textContent=`${this.date(summary.date)} · ${this.humanize(summary.observedStatus)}`;
        const text=document.createElement("p");text.textContent=summary.summary;
        node.append(status,text);
        if(summary.evidenceJson){try{const data=JSON.parse(summary.evidenceJson);const refs=[...(data.checkInIds||[]).map(id=>`check-in #${id}`),...(data.metricIds||[]).map(id=>`măsurătoare #${id}`),...(data.exerciseSessionIds||[]).map(id=>`sesiune #${id}`),...(data.symptomIds||[]).map(id=>`simptom #${id}`)]; if(refs.length){const evidence=document.createElement("small");evidence.textContent=`Înregistrări incluse în sinteză: ${refs.join(" · ")}`;node.appendChild(evidence);}}catch(_){}}
    }

    renderActivity(items) {
        const node=document.getElementById("recentActivity");node.replaceChildren();
        if(!items.length){node.textContent="Nu există evenimente recente disponibile. Absența datelor nu indică o schimbare a stării de sănătate.";return;}
        items.forEach(item=>{const row=document.createElement("div");row.className="activity-row";const type=document.createElement("span");type.className=`activity-type activity-${item.kind.toLowerCase()}`;type.textContent=item.kind;const title=document.createElement("strong");title.textContent=item.title;const detail=document.createElement("span");detail.textContent=item.detail;const date=document.createElement("time");date.textContent=this.date(item.date);row.append(type,title,detail,date);node.appendChild(row);});
    }

    async refreshDailySummary() {
        const button=document.getElementById("refreshDailySummary");button.disabled=true;button.classList.add("is-loading");this.setRobotState("thinking","Actualizez sinteza pe baza înregistrărilor disponibile.");
        try{await window.apiService.generateAIDailySummary();await this.loadIntelligence();this.setRobotState("happy","Sinteza a fost creată din datele înregistrate.");}
        catch(error){this.setRobotState("concerned","Nu s-a putut actualiza sinteza.");this.setAvailability(`Sinteza nu a fost actualizată: ${error.message}`);}
        finally{button.disabled=false;button.classList.remove("is-loading");setTimeout(()=>this.setRobotState("idle"),2500);}
    }

    async handleSend() {
        const content=this.input?.value.trim();if(!content||this.isSending)return;
        this.isSending=true;this.updateSendButton();this.input.value="";this.input.style.height="auto";
        this.renderMessage("ASTRONAUT",content,new Date().toISOString());this.setRobotState("listening","Am primit întrebarea. Mă conectez la serviciul AI.");this.setRobotState("thinking");
        const pending=this.renderPending();
        try{
            const result=await window.apiService.sendAIAssistantMessage(content);pending.remove();
            this.renderMessage("ASSISTANT",result.assistantMessage.content,result.assistantMessage.createdAt);
            if(result.assistantMessage.modelVersion)this.setText("runtimeModel",`Modelă: ${result.assistantMessage.modelVersion}`);
            this.setAvailability(!result.assistantMessage.modelVersion?"Backendul a răspuns, dar inferența modelului local nu a fost disponibilă":"Răspuns primit de la serviciul AI");
            this.setRobotState(result.trendNotice || !result.assistantMessage.modelVersion?"concerned":"talking",result.trendNotice?"Răspunsul include o observație bazată pe simptomele raportate. Discută schimbările care te îngrijorează cu medicul.":!result.assistantMessage.modelVersion?"Modelul local nu a fost disponibil pentru această solicitare.":"Răspunsul este gata. Poți adresa o întrebare suplimentară.");
            this.scrollChat();await this.loadIntelligence();
        }catch(error){pending.remove();this.renderError(`Nu s-a putut obține răspunsul: ${error.message}`);this.setAvailability("Cererea AI s-a încheiat cu o eroare");this.setRobotState("concerned","Nu m-am putut conecta acum. Încearcă din nou mai târziu.");}
        finally{this.isSending=false;this.updateSendButton();setTimeout(()=>{if(!this.isSending)this.setRobotState("idle");},3500);}
    }
    renderMessage(speaker,content,createdAt) {
        const assistant=speaker!=="ASTRONAUT";const item=document.createElement("article");item.className=`astro-message ${assistant?"assistant-message":"user-message"}`;
        const meta=document.createElement("div");meta.className="message-meta";const author=document.createElement("span");author.className="message-author";author.textContent=assistant?"ASTRO · MEDICAL ASSISTANT":"YOU";const time=document.createElement("time");time.textContent=createdAt?new Intl.DateTimeFormat("en-US",{hour:"2-digit",minute:"2-digit"}).format(new Date(createdAt)):"";meta.append(author,time);const text=document.createElement("p");text.textContent=content;item.append(meta,text);this.chatBox.appendChild(item);return item;
    }
    renderPending(){const item=document.createElement("div");item.className="pending-message";item.innerHTML='<span class="thinking-dots"><i></i><i></i><i></i></span><span>ASTRO is preparing a response…</span>';this.chatBox.appendChild(item);this.scrollChat();return item;}
    renderError(message){const item=document.createElement("div");item.className="chat-error";item.textContent=message;this.chatBox.appendChild(item);}
    scrollChat(){this.chatBox.scrollTop=this.chatBox.scrollHeight;}
}

document.addEventListener("DOMContentLoaded",()=>{window.aiCompanion=new AICompanion();});
