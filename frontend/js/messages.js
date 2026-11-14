class CrewMessages {
    constructor() {
        this.user = window.authService?.getCurrentUser();
        this.role = this.user?.role;
        this.conversations = [];
        this.crewMembers = [];
        this.currentConversation = null;
        this.currentPage = 0;
        this.totalPages = 0;
        this.pollHandle = null;
        this.isSending = false;
        this.bind();
        this.init();
    }

    bind() {
        document.getElementById("loadOlderMessages")?.addEventListener("click", () => this.loadOlderMessages());
        document.getElementById("messageComposeForm")?.addEventListener("submit", event => this.sendMessage(event));
        const input = document.getElementById("messageInput");
        input?.addEventListener("input", () => this.updateComposer());
        input?.addEventListener("keydown", event => {
            if (event.key === "Enter" && !event.shiftKey && !event.isComposing) { event.preventDefault(); document.getElementById("messageComposeForm")?.requestSubmit(); }
        });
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
                if (this.crewMembers.some(person => String(person.id) === String(astronautId))) await this.openConversation(astronautId);
            }
        }
    }

    async loadCrewChoices() {
        const wrapper = document.getElementById("openConversationControls");
        if (wrapper) wrapper.hidden = false;
        try {
            this.crewMembers = await window.apiService.getCrewAstronauts();
            this.renderConversations();
            if (!this.crewMembers.length) this.setStatus("Nu există astronauți în echipajul asociat acestui medic.");
        } catch (error) {
            this.setStatus(`Rosterul autorizat nu s-a încărcat: ${error.message}`);
        }
    }

    async loadConversations(quiet = false) {
        if (!quiet) this.setStatus("Se încarcă conversațiile…");
        try {
            this.conversations = await window.apiService.getConversations();
            if (this.currentConversation) this.currentConversation = this.conversations.find(item => item.id === this.currentConversation.id) || this.currentConversation;
            this.renderConversations();
            if (!quiet) this.setStatus(this.conversations.length ? "Sincronizat cu backend-ul · actualizare la fiecare 5 secunde" : "Nu există conversații disponibile încă.");
        } catch (error) {
            if (!quiet) this.setStatus(`Conversațiile nu s-au putut încărca: ${error.message}`);
        }
    }

    renderConversations() {
        const container = document.getElementById("conversationList");
        if (!container) return;
        container.replaceChildren();
        if (!this.conversations.length && !(this.role === "DOCTOR" && this.crewMembers.length)) {
            container.textContent = this.role === "ASTRONAUT" ? "Conversația cu echipa medicală va apărea aici." : "Nu există membri în echipaj.";
            return;
        }
        const items = this.role === "DOCTOR"
            ? this.crewMembers.map(person => ({person, conversation: this.conversations.find(item => String(item.astronautId) === String(person.id))}))
            : this.conversations.map(conversation => ({conversation}));
        items.forEach(({person, conversation}) => {
            const button = document.createElement("button");
            button.type = "button";
            const selected = conversation && this.currentConversation?.id === conversation.id;
            button.className = `conversation-choice${selected ? " active" : ""}`;
            button.setAttribute("aria-current", selected ? "true" : "false");
            const heading = document.createElement("span");
            heading.className = "conversation-choice-title";
            heading.textContent = this.role === "DOCTOR" ? person.fullName : `Medic ${conversation.doctorId || "al echipajului"}`;
            const preview = document.createElement("span");
            preview.className = "conversation-choice-preview";
            preview.textContent = conversation?.latestMessagePreview || (this.role === "DOCTOR" ? (person.missionName || "Echipaj") : "Conversație nouă · gata de început");
            const footer = document.createElement("span");
            footer.className = "conversation-choice-footer";
            if (conversation?.latestMessageAt) {
                const time = document.createElement("time");
                time.textContent = new Date(conversation.latestMessageAt).toLocaleTimeString("ro-RO", {hour:"2-digit", minute:"2-digit"});
                footer.appendChild(time);
            }
            if (conversation?.unreadCount > 0) {
                const unread = document.createElement("span"); unread.className = "conversation-unread"; unread.textContent = String(conversation.unreadCount); footer.appendChild(unread);
            }
            button.append(heading, preview, footer);
            button.addEventListener("click", () => this.role === "DOCTOR" ? this.openConversation(person.id) : this.selectConversation(conversation));
            container.appendChild(button);
        });
    }

    async openConversation(id) {
        this.setStatus("Se deschide conversația…");
        try {
            const conversation = await window.apiService.openConversation(id);
            await this.loadConversations(true);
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
        this.updateComposer();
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
        if (!this.currentConversation || !content || this.isSending) return;
        this.isSending = true;
        const submit = event.currentTarget.querySelector("button[type='submit']");
        if (submit) submit.disabled = true;
        try {
            await window.apiService.sendMessage(this.currentConversation.id, content);
            input.value = "";
            this.updateComposer();
            await this.refreshMessages(false);
        } catch (error) {
            this.setStatus(`Mesajul nu a fost trimis: ${error.message}`);
        } finally {
            this.isSending = false;
            if (submit) submit.disabled = false;
            this.updateComposer();
        }
    }

    updateComposer() {
        const input = document.getElementById("messageInput");
        if (!input) return;
        input.style.height = "auto";
        input.style.height = `${Math.min(input.scrollHeight, 120)}px`;
        input.style.overflowY = input.scrollHeight > 120 ? "auto" : "hidden";
        const submit = document.querySelector("#messageComposeForm button[type='submit']");
        if (submit) submit.disabled = this.isSending || !input.value.trim();
    }

    setStatus(message) {
        const status = document.getElementById("messagesStatus");
        if (status) status.textContent = message;
    }
}

document.addEventListener("DOMContentLoaded", () => { window.crewMessages = new CrewMessages(); });
