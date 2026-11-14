class AICompanion {
    constructor() {
        this.chatBox = document.getElementById("chatContainer");
        this.input = document.getElementById("chatInput");
        this.sendBtn = document.getElementById("sendChatBtn");
        this.isSending = false;
        this.bind();
        this.init();
    }

    bind() {
        this.sendBtn?.addEventListener("click", () => this.handleSend());
        this.input?.addEventListener("keydown", event => {
            if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); this.handleSend(); }
        });
        document.getElementById("refreshDailySummary")?.addEventListener("click", () => this.refreshDailySummary());
    }

    async init() {
        if (!window.apiService?.isApiMode) {
            this.setNotice("Conectează-te la backend și autentifică-te ca astronaut pentru asistentul medical local. Chatul demo este dezactivat pentru a evita răspunsurile medicale fictive.");
            this.setDisabled(true);
            return;
        }
        const currentUser = window.authService?.getCurrentUser();
        if (currentUser?.role !== "ASTRONAUT") {
            this.setNotice("Asistentul longitudinal este disponibil în contul astronautului. Medicii văd rezumatul echipajului în Medical Operations.");
            this.setDisabled(true);
            return;
        }
        this.sendBtn.dataset.maitriBound = "true";
        this.input.placeholder = "Descrie cum te simți sau întreabă despre istoricul tău…";
        await Promise.all([this.loadHistory(), this.loadIntelligence()]);
    }

    setDisabled(disabled) {
        if (this.input) this.input.disabled = disabled;
        if (this.sendBtn) this.sendBtn.disabled = disabled;
    }

    setNotice(text) {
        const notice = document.getElementById("aiStatus");
        if (notice) notice.textContent = text;
    }

    async loadHistory() {
        try {
            const messages = await window.apiService.getAIAssistantHistory();
            this.chatBox.replaceChildren();
            messages.forEach(message => this.renderMessage(message.speaker, message.content));
            if (!messages.length) this.setNotice("Asistent local conectat. Mesajele AI sunt separate de conversațiile cu medicul și istoricul este păstrat pentru acest astronaut.");
            this.chatBox.scrollTop = this.chatBox.scrollHeight;
        } catch (error) { this.setNotice(`Istoricul asistentului nu s-a încărcat: ${error.message}`); }
    }

    async loadIntelligence() {
        const trendsNode = document.getElementById("aiSymptomTrends");
        const summaryNode = document.getElementById("aiDailySummary");
        try {
            const [trends, summaries, instructions] = await Promise.all([
                window.apiService.getAITrends(), window.apiService.getAIDailySummaries(), window.apiService.getAICareInstructions()
            ]);
            if (trendsNode) {
                trendsNode.replaceChildren();
                if (!trends.length) trendsNode.textContent = "Nu există suficiente rapoarte simptomatice pentru un trend.";
                trends.forEach(trend => { const item = document.createElement("p"); item.textContent = `${trend.symptomKey} · ${trend.classification} · ${trend.reportsIn7Days} raport(e) în 7 zile`; trendsNode.appendChild(item); });
            }
            if (summaryNode) {
                summaryNode.replaceChildren();
                if (summaries[0]) { const head=document.createElement("strong");head.textContent=`${summaries[0].date} · ${summaries[0].observedStatus}`;const p=document.createElement("p");p.textContent=summaries[0].summary;summaryNode.append(head,p); }
                else summaryNode.textContent = "Sinteza zilnică va apărea după procesarea programată sau după actualizarea manuală.";
            }
            const instructionNode = document.getElementById("aiCareInstructions");
            if (instructionNode) {
                instructionNode.replaceChildren();
                if (!instructions.length) instructionNode.textContent = "Nu ai instrucțiuni înregistrate.";
                instructions.forEach(instruction => { const p=document.createElement("p");p.textContent=`${instruction.status} · ${instruction.instructionText}${instruction.frequencyText ? ` · ${instruction.frequencyText}` : ""}`;instructionNode.appendChild(p); });
            }
        } catch (error) {
            if (trendsNode) trendsNode.textContent = `Datele de monitorizare nu s-au încărcat: ${error.message}`;
        }
    }

    async refreshDailySummary() {
        const button = document.getElementById("refreshDailySummary");
        if (button) button.disabled = true;
        try {
            await window.apiService.generateAIDailySummary();
            await this.loadIntelligence();
            this.setNotice("Sinteza zilei a fost actualizată din înregistrările existente; datele lipsă nu sunt interpretate ca deteriorare.");
        } catch (error) { this.setNotice(`Sinteza nu s-a putut actualiza: ${error.message}`); }
        finally { if (button) button.disabled = false; }
    }

    async handleSend() {
        const content = this.input?.value.trim();
        if (!content || this.isSending) return;
        this.isSending = true;
        this.sendBtn.disabled = true;
        this.input.value = "";
        this.renderMessage("ASTRONAUT", content);
        try {
            const result = await window.apiService.sendAIAssistantMessage(content);
            this.renderMessage("ASSISTANT", result.assistantMessage.content);
            this.setNotice(result.trendNotice ? `Observație bazată pe rapoartele tale: ${result.trendNotice}. Aceasta nu este un diagnostic.` : "Răspuns generat local. Asistentul nu înlocuiește medicul și nu modifică instrucțiunile medicale.");
            await this.loadIntelligence();
        } catch (error) {
            this.renderMessage("ASSISTANT", `Mesajul nu a putut fi procesat: ${error.message}`);
        } finally {
            this.isSending = false;
            this.sendBtn.disabled = !this.input.value.trim();
            this.chatBox.scrollTop = this.chatBox.scrollHeight;
        }
    }

    renderMessage(speaker, content) {
        const item = document.createElement("div");
        item.className = `ai-message ${speaker === "ASTRONAUT" ? "user" : "system"}`;
        item.textContent = content;
        this.chatBox.appendChild(item);
    }
}

document.addEventListener("DOMContentLoaded", () => { window.aiCompanion = new AICompanion(); });
