class CrewMessages {
    constructor() {
        this.user = window.authService?.getCurrentUser();
        this.role = this.user?.role;
        this.conversations = [];
        this.currentConversation = null;
        this.currentPage = 0;
        this.totalPages = 0;
        this.pollHandle = null;
        this.bind();
        this.init();
    }

    bind() {
        document.getElementById("openConversationBtn")?.addEventListener("click", () => this.openSelectedConversation());
        document.getElementById("loadOlderMessages")?.addEventListener("click", () => this.loadOlderMessages());
        document.getElementById("messageComposeForm")?.addEventListener("submit", event => this.sendMessage(event));
        window.addEventListener("beforeunload", () => clearInterval(this.pollHandle));
    }

    async init() {
        if (!window.apiService?.isApiMode) {
            this.setStatus("Chat-ul necesită autentificare la backend; nu este simulat în modul demo.");
            return;
        }
        if (!["ASTRONAUT", "DOCTOR"].includes(this.role)) {
            this.setStatus("Autentifică-te cu un cont de astronaut sau medic pentru a folosi mesajele.");
            return;
        }
        if (this.role === "DOCTOR") await this.loadCrewChoices();
        await this.loadConversations();
        if (this.role === "DOCTOR") {
            const astronautId = new URLSearchParams(window.location.search).get("astronautId");
            if (astronautId) {
                const conversation = this.conversations.find(item => String(item.astronautId) === String(astronautId));
                if (conversation) await this.selectConversation(conversation);
                else {
                    const select = document.getElementById("chatAstronautSelect");
                    if (select && [...select.options].some(option => String(option.value) === String(astronautId))) {
                        select.value = astronautId;
                        await this.openSelectedConversation();
                    }
                }
            }
        }
    }

    async loadCrewChoices() {
        const wrapper = document.getElementById("openConversationControls");
        const select = document.getElementById("chatAstronautSelect");
        if (wrapper) wrapper.hidden = false;
        try {
            const crew = await window.apiService.getCrewAstronauts();
            if (select) select.innerHTML = crew.map(person => `<option value="${escapeHtml(person.id)}">${escapeHtml(person.fullName)} · ${escapeHtml(person.missionName || "Crew")}</option>`).join("");
            if (!crew.length) this.setStatus("Nu există astronauți în echipajul asociat acestui medic.");
        } catch (error) {
            this.setStatus(`Rosterul autorizat nu s-a încărcat: ${error.message}`);
        }
    }

    async loadConversations() {
        this.setStatus("Se încarcă conversațiile backend…");
        try {
            this.conversations = await window.apiService.getConversations();
            this.renderConversations();
            this.setStatus(this.conversations.length ? "Conversațiile sunt sincronizate cu backend-ul." : "Nu există conversații încă.");
        } catch (error) {
            this.setStatus(`Conversațiile nu s-au putut încărca: ${error.message}`);
        }
    }

    renderConversations() {
        const container = document.getElementById("conversationList");
        if (!container) return;
        container.innerHTML = "";
        if (!this.conversations.length) {
            container.textContent = this.role === "ASTRONAUT"
                ? "Nu există conversații active. API-ul nu oferă o listă de medici pentru inițierea unui chat din contul astronautului."
                : "Alege un astronaut din roster și deschide o conversație.";
            return;
        }
        this.conversations.forEach(conversation => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = `conversation-choice${this.currentConversation?.id === conversation.id ? " active" : ""}`;
            button.textContent = `${this.role === "DOCTOR" ? conversation.astronautName : `Doctor ${conversation.doctorId}`} · conversație #${conversation.id}`;
            button.addEventListener("click", () => this.selectConversation(conversation));
            container.appendChild(button);
        });
    }

    async openSelectedConversation() {
        const id = document.getElementById("chatAstronautSelect")?.value;
        if (!id) { this.setStatus("Alege un astronaut din roster."); return; }
        this.setStatus("Se deschide conversația…");
        try {
            const conversation = await window.apiService.openConversation(id);
            await this.loadConversations();
            await this.selectConversation(conversation);
        } catch (error) {
            this.setStatus(`Conversația nu s-a putut deschide: ${error.message}`);
        }
    }

    async selectConversation(conversation) {
        this.currentConversation = conversation;
        this.currentPage = 0;
        this.renderConversations();
        document.getElementById("conversationTitle").textContent = this.role === "DOCTOR"
            ? `Conversație cu ${conversation.astronautName}`
            : `Conversație cu medicul echipajului · #${conversation.id}`;
        const notice = document.getElementById("chatNotice");
        if (notice) { notice.textContent = conversation.notice || "Acest chat nu este un canal de urgență. Pentru urgențe, folosește procedurile misiunii."; notice.hidden = false; }
        document.getElementById("messageComposeForm").hidden = false;
        await this.refreshMessages(false);
        clearInterval(this.pollHandle);
        this.pollHandle = setInterval(() => this.refreshMessages(true), 3000);
    }

    async refreshMessages(polling) {
        if (!this.currentConversation) return;
        try {
            const firstPage = await window.apiService.getMessages(this.currentConversation.id, 0, 50);
            this.totalPages = Number(firstPage?.totalPages || 0);
            this.currentPage = Math.max(0, this.totalPages - 1);
            const latestPage = this.currentPage === 0 ? firstPage : await window.apiService.getMessages(this.currentConversation.id, this.currentPage, 50);
            this.renderMessages(latestPage?.messages || [], false);
            document.getElementById("loadOlderMessages").hidden = this.currentPage === 0;
            await window.apiService.markConversationRead(this.currentConversation.id);
            if (!polling) this.setStatus("Chatul este sincronizat prin actualizare periodică.");
        } catch (error) {
            if (!polling) this.setStatus(`Mesajele nu s-au putut încărca: ${error.message}`);
        }
    }

    renderMessages(messages, prepend) {
        const container = document.getElementById("messageList");
        if (!container) return;
        const oldHeight = container.scrollHeight;
        const oldTop = container.scrollTop;
        const peer = this.role === "DOCTOR"
            ? (this.currentConversation?.astronautName || `Astronaut ${this.currentConversation?.astronautId || ""}`)
            : `Doctor ${this.currentConversation?.doctorId || ""}`;
        const nodes = messages.map(message => {
            const bubble = document.createElement("article");
            bubble.className = `message-bubble${message.senderRole === this.role ? " own" : ""}`;
            const sender = message.senderRole === this.role ? `Eu · ${this.role}` : `${peer} · ${message.senderRole}`;
            const recipient = message.senderRole === this.role ? peer : "Eu";
            bubble.innerHTML = `<div>${escapeHtml(message.content)}</div><div class="message-meta"><span>De la: ${escapeHtml(sender)}<br>Către: ${escapeHtml(recipient)}</span><time>${escapeHtml(new Date(message.createdAt).toLocaleString("ro-RO"))}</time><span>${message.readAt ? "Citit" : "Trimis"}</span></div>`;
            return bubble;
        });
        if (prepend) {
            nodes.reverse().forEach(node => container.prepend(node));
            container.scrollTop = container.scrollHeight - oldHeight + oldTop;
        } else {
            container.replaceChildren(...nodes);
            container.scrollTop = container.scrollHeight;
        }
        if (!messages.length) container.textContent = "Niciun mesaj încă. Poți începe conversația.";
    }

    async loadOlderMessages() {
        if (!this.currentConversation || this.currentPage <= 0) return;
        this.currentPage -= 1;
        try {
            const page = await window.apiService.getMessages(this.currentConversation.id, this.currentPage, 50);
            this.renderMessages(page?.messages || [], true);
            document.getElementById("loadOlderMessages").hidden = this.currentPage === 0;
        } catch (error) {
            this.setStatus(`Istoricul anterior nu s-a încărcat: ${error.message}`);
        }
    }

    async sendMessage(event) {
        event.preventDefault();
        const input = document.getElementById("messageInput");
        const content = input?.value.trim();
        if (!this.currentConversation || !content) return;
        const submit = event.currentTarget.querySelector("button[type='submit']");
        if (submit) submit.disabled = true;
        try {
            await window.apiService.sendMessage(this.currentConversation.id, content);
            input.value = "";
            await this.refreshMessages(false);
        } catch (error) {
            this.setStatus(`Mesajul nu a fost trimis: ${error.message}`);
        } finally {
            if (submit) submit.disabled = false;
        }
    }

    setStatus(message) {
        const status = document.getElementById("messagesStatus");
        if (status) status.textContent = message;
    }
}

document.addEventListener("DOMContentLoaded", () => { window.crewMessages = new CrewMessages(); });
