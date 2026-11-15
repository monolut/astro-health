export class ChatStateManager {
    constructor(api, view, user) {
        this.api = api;
        this.view = view;
        this.user = user;
        this.role = user?.role;
        this.conversations = [];
        this.crew = [];
        this.current = null;
        this.selectedAstronautId = null;
        this.activeKey = null;
        this.selectionVersion = 0;
        this.page = 0;
        this.totalPages = 0;
        this.olderMessages = [];
        this.latestMessages = [];
        this.sending = false;
        this.polling = false;
        this.timer = null;
    }

    async init() {
        if (!this.api.enabled) {
            this.view.setRailStatus("Switch to backend sign-in to use secure messaging.", true);
            this.view.showListError("Chat is available only for authenticated doctor and astronaut accounts.");
            return;
        }
        if (!["DOCTOR", "ASTRONAUT"].includes(this.role)) {
            this.view.setRailStatus("This account does not have a doctor or astronaut chat role.", true);
            this.view.showListError("Sign in with an authorized doctor or astronaut account.");
            return;
        }
        await this.loadInitialData();
        const astronautId = new URLSearchParams(location.search).get("astronautId");
        if (this.role === "DOCTOR" && astronautId && this.crew.some(person => String(person.id) === String(astronautId))) {
            await this.select(String(astronautId));
        }
        this.timer = window.setInterval(() => this.refresh(), 5000);
    }

    async loadInitialData() {
        this.view.setRailStatus("Loading your authorized mission contacts…");
        this.view.renderConversations([], {role:this.role, loading:true});
        try {
            const conversations = this.role === "DOCTOR"
                ? await Promise.all([this.api.listConversations(), this.api.listCrew()])
                : [await this.api.listConversations(), []];
            this.conversations = conversations[0] || [];
            this.crew = conversations[1] || [];
            this.renderSidebar();
            this.view.setRailStatus(this.role === "DOCTOR" ? "Assigned crew · secure channels" : "Authorized mission doctor · secure channel");
        } catch (error) {
            this.view.setRailStatus(error.message, true);
            this.view.showListError(error.message);
        }
    }

    conversationItems() {
        if (this.role === "DOCTOR") return this.crew.map(person => {
            const conversation = this.conversations.find(item => String(item.astronautId) === String(person.id));
            return {key:String(person.id), person, conversation, name:person.fullName || "Astronaut", role:"ASTRONAUT", mission:person.missionName || "Mission crew", preview:conversation?.latestMessagePreview || (conversation ? "No messages yet · secure channel" : "Open secure medical channel"), timestamp:conversation?.latestMessageAt, unread:conversation?.unreadCount || 0};
        });
        return this.conversations.map(conversation => ({key:String(conversation.id), conversation, name:conversation.doctorEmail || "Mission doctor", role:"MISSION DOCTOR", preview:conversation.latestMessagePreview || "No messages yet · secure channel", timestamp:conversation.latestMessageAt, unread:conversation.unreadCount || 0}));
    }

    renderSidebar() {
        this.view.renderConversations(this.conversationItems(), {role:this.role, selectedKey:this.activeKey || ""});
    }

    async select(key) {
        const person = this.role === "DOCTOR" ? this.crew.find(item => String(item.id) === String(key)) : null;
        const existing = this.role === "DOCTOR"
            ? this.conversations.find(item => String(item.astronautId) === String(key))
            : this.conversations.find(item => String(item.id) === String(key));
        if (this.role === "DOCTOR" && !person) return;
        if (this.role === "ASTRONAUT" && !existing) return;
        const version = ++this.selectionVersion;
        this.activeKey = String(key);
        this.selectedAstronautId = person ? String(person.id) : null;
        this.current = null;
        this.page = 0; this.totalPages = 0; this.olderMessages = []; this.latestMessages = [];
        this.renderSidebar();
        this.view.input.value = "";
        const contact = person
            ? {displayName:person.fullName, roleLabel:"ASTRONAUT", missionName:person.missionName}
            : this.contactFrom(existing);
        this.view.showThreadLoading(contact);
        this.view.clearTransientError();
        try {
            const conversation = person ? await this.api.openForAstronaut(person.id) : existing;
            if (version !== this.selectionVersion) return;
            this.current = this.contactFrom(conversation);
            if (person) this.conversations = [...this.conversations.filter(item => String(item.id) !== String(conversation.id)), conversation];
            this.renderSidebar();
            await this.loadMessages(version, false);
        } catch (error) {
            if (version !== this.selectionVersion) return;
            this.view.setRailStatus(error.message, true);
            this.view.showThreadError(error.message, () => this.select(key));
        }
    }

    contactFrom(conversation) {
        const astronaut = this.role === "DOCTOR";
        return {...conversation,
            viewerRole:this.role,
            displayName:astronaut ? (conversation.astronautName || "Astronaut") : (conversation.doctorEmail || "Mission doctor"),
            roleLabel:astronaut ? "ASTRONAUT" : "MISSION DOCTOR"
        };
    }

    async loadMessages(version = this.selectionVersion, polling = false) {
        const conversation = this.current;
        if (!conversation) return;
        try {
            const first = await this.api.getMessages(conversation.id, 0, 50);
            if (version !== this.selectionVersion || String(this.current?.id) !== String(conversation.id)) return;
            this.totalPages = Number(first?.totalPages || 0);
            this.page = Math.max(0, this.totalPages - 1);
            const last = this.page === 0 ? first : await this.api.getMessages(conversation.id, this.page, 50);
            if (version !== this.selectionVersion || String(this.current?.id) !== String(conversation.id)) return;
            this.latestMessages = last?.messages || [];
            const latestMessage = this.latestMessages.at(-1);
            if (latestMessage) this.conversations = this.conversations.map(item => String(item.id) === String(conversation.id)
                ? {...item, latestMessagePreview:latestMessage.content, latestMessageAt:latestMessage.createdAt}
                : item);
            this.view.showMessages(conversation, this.mergedMessages(), {polling, sending:this.sending});
            if (polling) this.view.clearTransientError();
            this.view.setOlderAvailable(this.page > 0);
            try {
                await this.api.markRead(conversation.id);
                if (version !== this.selectionVersion) return;
                this.conversations = this.conversations.map(item => String(item.id) === String(conversation.id) ? {...item, unreadCount:0} : item);
                this.renderSidebar();
            } catch (error) {
                this.view.setRailStatus(`Messages loaded; read status could not update: ${error.message}`, true);
            }
            if (!polling) this.view.setRailStatus("Secure channel synchronized · updates automatically");
        } catch (error) {
            if (version !== this.selectionVersion) return;
            if (polling) this.view.showTransientError(`Connection interrupted: ${error.message}. Retrying automatically.`);
            else {
                this.view.setRailStatus(error.message, true);
                this.view.showThreadError(error.message, () => this.loadMessages(version, false));
            }
        }
    }

    mergedMessages() {
        const byId = new Map([...this.olderMessages, ...this.latestMessages].map(message => [String(message.id), message]));
        return [...byId.values()].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt) || Number(a.id) - Number(b.id));
    }

    async loadOlder() {
        const conversation = this.current, version = this.selectionVersion, requestedPage = this.page - 1;
        if (!conversation || requestedPage < 0) return;
        const button = document.getElementById("loadOlderMessages"); button.disabled = true;
        try {
            const result = await this.api.getMessages(conversation.id, requestedPage, 50);
            if (version !== this.selectionVersion || String(this.current?.id) !== String(conversation.id) || requestedPage !== this.page - 1) return;
            this.page = requestedPage; this.olderMessages = [...(result?.messages || []), ...this.olderMessages];
            this.view.showMessages(conversation, this.mergedMessages(), {sending:this.sending}); this.view.setOlderAvailable(this.page > 0);
        } catch (error) { this.view.showTransientError(`Earlier messages could not load: ${error.message}`); }
        finally { button.disabled = false; }
    }

    async send(event) {
        event.preventDefault();
        const content = this.view.input.value.trim(), conversation = this.current, version = this.selectionVersion;
        if (!content || !conversation || this.sending) return;
        this.sending = true; this.view.clearTransientError(); this.view.updateComposer(true);
        try {
            const accepted = await this.api.sendMessage(conversation.id, content);
            if (version !== this.selectionVersion || String(this.current?.id) !== String(conversation.id)) return;
            this.view.input.value = "";
            if (accepted?.id) this.latestMessages = [...this.latestMessages.filter(message => String(message.id) !== String(accepted.id)), accepted];
            this.view.showMessages(conversation, this.mergedMessages(), {sending:true});
            await this.loadMessages(version, false);
        } catch (error) {
            if (version === this.selectionVersion) this.view.showTransientError(`Message was not sent: ${error.message}`);
        } finally { this.sending = false; this.view.updateComposer(false); }
    }

    async refresh() {
        if (this.polling || !this.api.enabled || this.sending) return;
        this.polling = true;
        try {
            this.conversations = await this.api.listConversations();
            this.renderSidebar();
            if (!this.current) return;
            const refreshed = this.conversations.find(item => String(item.id) === String(this.current.id));
            if (!refreshed) {
                this.current = null; this.selectedAstronautId = null; this.olderMessages = []; this.latestMessages = [];
                this.activeKey = null;
                this.view.showEmpty(); this.view.setRailStatus("This channel is no longer available to your account.", true); this.renderSidebar(); return;
            }
            if (refreshed) this.current = this.contactFrom(refreshed);
            await this.loadMessages(this.selectionVersion, true);
            this.view.setRailStatus("Secure channel synchronized · updates automatically");
        } catch (error) { this.view.setRailStatus(`Could not refresh messages: ${error.message}`, true); }
        finally { this.polling = false; }
    }

    destroy() { window.clearInterval(this.timer); }
}
