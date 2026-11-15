const initials = value => String(value ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join("").toUpperCase() || "A";

export class ChatView {
    constructor() {
        this.list = document.getElementById("conversationList");
        this.thread = document.getElementById("threadContent");
        this.search = document.getElementById("conversationSearch");
        this.composer = document.getElementById("messageComposeForm");
        this.input = document.getElementById("messageInput");
        this.sendButton = document.getElementById("sendButton");
        this.query = "";
    }

    renderShell(user) {
        const doctor = user?.role === "DOCTOR";
        document.getElementById("railDescription").textContent = doctor ? "Your assigned astronauts and channels" : "Your assigned mission doctor";
        document.getElementById("conversationSectionTitle").textContent = doctor ? "ASTRONAUTS" : "CONVERSATIONS";
    }

    bind({onSearch, onSelect, onSend, onOlder, onRetry}) {
        this.search.addEventListener("input", () => { this.query = this.search.value.trim().toLocaleLowerCase(); onSearch(this.query); });
        this.list.addEventListener("click", event => {
            const item = event.target.closest("[data-conversation-key]");
            if (item) onSelect(item.dataset.conversationKey);
            if (event.target.closest("[data-list-retry]")) onRetry();
        });
        document.getElementById("messageComposeForm").addEventListener("submit", onSend);
        document.getElementById("messageInput").addEventListener("input", () => this.updateComposer(false));
        document.getElementById("messageInput").addEventListener("keydown", event => {
            if (event.key === "Enter" && !event.shiftKey && !event.isComposing) { event.preventDefault(); this.composer.requestSubmit(); }
        });
        document.getElementById("loadOlderMessages").addEventListener("click", onOlder);
        document.addEventListener("keydown", event => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); this.search.focus(); }
        });
    }

    renderConversations(items, {role, selectedKey, loading = false} = {}) {
        const scrollTop = this.list.scrollTop;
        this.list.setAttribute("aria-busy", String(loading));
        const visible = items.filter(item => !this.query || `${item.name} ${item.role} ${item.preview}`.toLocaleLowerCase().includes(this.query));
        document.getElementById("conversationCount").textContent = String(visible.length).padStart(2, "0");
        if (loading) {
            this.list.replaceChildren(...Array.from({length: 5}, (_, index) => {
                const row = document.createElement("div");
                row.className = "conversation-item";
                row.style.opacity = String(.75 - index * .08);
                row.innerHTML = '<span class="skeleton-line" style="width:38px;height:38px;flex:0 0 38px;border-radius:50%"></span><span style="display:grid;gap:8px;flex:1"><span class="skeleton-line wide"></span><span class="skeleton-line short"></span></span>';
                return row;
            }));
            return;
        }
        this.list.replaceChildren();
        if (!visible.length) {
            const message = document.createElement("div"); message.className = "list-empty";
            message.textContent = this.query ? "No conversations match that search." : role === "DOCTOR" ? "No astronauts are assigned to your mission crew." : "No doctor conversation is available for this account yet.";
            this.list.append(message); this.list.scrollTop = scrollTop; return;
        }
        visible.forEach(item => {
            const button = document.createElement("button"); button.type = "button"; button.className = "conversation-item"; button.dataset.conversationKey = item.key;
            button.setAttribute("role", "option"); button.setAttribute("aria-selected", String(item.key === selectedKey));
            const avatar = document.createElement("span"); avatar.className = "conversation-avatar"; avatar.textContent = initials(item.name); avatar.setAttribute("aria-hidden", "true");
            const copy = document.createElement("span"); copy.className = "conversation-copy";
            const top = document.createElement("span"); top.className = "conversation-name-row";
            const name = document.createElement("span"); name.className = "conversation-name"; name.textContent = item.name; name.title = item.name;
            top.append(name);
            if (item.timestamp) { const time = document.createElement("time"); time.className = "conversation-time"; time.dateTime = item.timestamp; time.textContent = this.shortTime(item.timestamp); top.append(time); }
            const bottom = document.createElement("span"); bottom.className = "conversation-meta-row";
            const preview = document.createElement("span"); preview.className = "conversation-preview"; preview.textContent = item.preview || item.mission || "Secure mission channel"; preview.title = preview.textContent;
            const roleLabel = document.createElement("span"); roleLabel.className = "conversation-role"; roleLabel.textContent = item.role;
            bottom.append(preview);
            if (item.unread > 0) { const unread = document.createElement("span"); unread.className = "unread-count"; unread.textContent = String(item.unread); unread.setAttribute("aria-label", `${item.unread} unread messages`); bottom.append(unread); }
            copy.append(top, roleLabel, bottom); button.append(avatar, copy); this.list.append(button);
        });
        this.list.scrollTop = scrollTop;
    }

    setRailStatus(text, alert = false) { const node = document.getElementById("messagesStatus"); node.textContent = text; node.toggleAttribute("data-error", alert); }
    showListError(message) {
        this.list.setAttribute("aria-busy", "false");
        const state = document.createElement("div"); state.className = "list-empty";
        const text = document.createElement("div"); text.textContent = message;
        const retry = document.createElement("button"); retry.type = "button"; retry.className = "list-retry"; retry.dataset.listRetry = "true"; retry.textContent = "Retry loading";
        state.append(text, retry); this.list.replaceChildren(state);
    }

    showEmpty() {
        document.getElementById("threadHeader").hidden = true;
        document.getElementById("chatNotice").hidden = true;
        document.getElementById("loadOlderMessages").hidden = true;
        this.composer.hidden = true;
        this.thread.setAttribute("aria-busy", "false");
        this.thread.replaceChildren();
        const empty = document.createElement("section"); empty.className = "empty-state";
        empty.innerHTML = '<div class="orbit-illustration" aria-hidden="true"><span class="orbit orbit-one"></span><span class="orbit orbit-two"></span><span class="orbit-core">✳</span><span class="orbit-star star-one">·</span><span class="orbit-star star-two">·</span></div><div class="empty-kicker">ASTROHEALTH · MISSION NETWORK</div><h2>Care travels<br><em>with the crew.</em></h2><p>Choose a conversation to open a secure medical channel between the astronaut and their mission doctor.</p><div class="empty-assurance"><span>⌑</span> PRIVATE MEDICAL COMMUNICATION</div>';
        this.thread.append(empty);
    }

    showThreadLoading(contact) {
        this.renderHeader(contact);
        document.getElementById("chatNotice").hidden = true;
        document.getElementById("loadOlderMessages").hidden = true;
        this.composer.hidden = true;
        this.thread.setAttribute("aria-busy", "true");
        const state = document.createElement("div"); state.className = "state-panel";
        state.innerHTML = '<span class="state-symbol">✳</span><span class="skeleton-line wide" style="margin-top:18px"></span><span class="skeleton-line short"></span>';
        this.thread.replaceChildren(state);
    }

    renderHeader(conversation) {
        const header = document.getElementById("threadHeader"); header.hidden = false;
        const name = conversation.displayName || conversation.astronautName || conversation.doctorEmail || "Mission doctor";
        document.getElementById("contactAvatar").textContent = initials(name);
        document.getElementById("conversationTitle").textContent = name;
        document.getElementById("conversationSubhead").textContent = `${conversation.roleLabel || "MISSION CONTACT"}${conversation.missionName ? ` · ${conversation.missionName}` : " · Secure medical channel"}`;
        if (conversation.notice) { const notice = document.getElementById("chatNotice"); notice.textContent = conversation.notice; notice.hidden = false; }
    }

    showMessages(conversation, messages, {polling = false, sending = false} = {}) {
        const oldTop = this.thread.scrollTop, oldHeight = this.thread.scrollHeight, nearBottom = oldHeight - oldTop - this.thread.clientHeight < 56;
        this.renderHeader(conversation);
        this.thread.setAttribute("aria-busy", "false"); this.thread.replaceChildren();
        if (!messages.length) { const empty = document.createElement("p"); empty.className = "history-empty"; empty.textContent = "This channel is open. Send the first message when you’re ready."; this.thread.append(empty); }
        let lastDate = "", lastRole = "";
        messages.forEach(message => {
            const date = new Date(message.createdAt); const dateKey = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
            if (dateKey !== lastDate) {
                const divider = document.createElement("div"); divider.className = "date-divider";
                divider.textContent = date.toLocaleDateString(undefined, {weekday: "long", month: "long", day: "numeric", year: "numeric"}); this.thread.append(divider); lastDate = dateKey; lastRole = "";
            }
            const own = message.senderRole === conversation.viewerRole;
            const row = document.createElement("article"); row.className = `message-row${own ? " own" : ""}${lastRole === message.senderRole ? " grouped" : ""}`; row.dataset.messageId = String(message.id);
            if (!own && lastRole !== message.senderRole) { const author = document.createElement("div"); author.className = "message-author"; author.textContent = conversation.displayName; row.append(author); }
            const bubble = document.createElement("div"); bubble.className = "message-bubble"; bubble.textContent = message.content;
            const meta = document.createElement("div"); meta.className = "message-meta";
            const time = document.createElement("time"); time.dateTime = message.createdAt; time.textContent = date.toLocaleTimeString(undefined, {hour: "2-digit", minute: "2-digit"}); meta.append(time);
            if (own) { const receipt = document.createElement("span"); receipt.className = "read-state"; receipt.textContent = message.readAt ? "Read" : "Sent"; meta.append(receipt); }
            row.append(bubble, meta); this.thread.append(row); lastRole = message.senderRole;
        });
        this.composer.hidden = false;
        this.updateComposer(sending);
        this.thread.scrollTop = polling && !nearBottom ? oldTop : this.thread.scrollHeight;
    }

    showThreadError(message, onRetry) {
        this.thread.setAttribute("aria-busy", "false"); this.thread.replaceChildren(); this.composer.hidden = true;
        const panel = document.createElement("section"); panel.className = "state-panel error";
        const symbol = document.createElement("span"); symbol.className = "state-symbol"; symbol.textContent = "!";
        const title = document.createElement("h3"); title.textContent = "Could not open this channel";
        const detail = document.createElement("p"); detail.textContent = message;
        const retry = document.createElement("button"); retry.className = "list-retry"; retry.type = "button"; retry.textContent = "Retry"; retry.addEventListener("click", onRetry, {once: true});
        panel.append(symbol, title, detail, retry); this.thread.append(panel);
    }

    showTransientError(message) { const box = document.getElementById("sendError"); box.textContent = message; box.hidden = false; }
    clearTransientError() { const box = document.getElementById("sendError"); box.textContent = ""; box.hidden = true; }
    setOlderAvailable(available) { document.getElementById("loadOlderMessages").hidden = !available; }
    updateComposer(sending) {
        const value = this.input.value;
        this.input.style.height = "auto"; this.input.style.height = `${Math.min(this.input.scrollHeight, 140)}px`;
        this.input.style.overflowY = this.input.scrollHeight > 140 ? "auto" : "hidden";
        this.sendButton.disabled = Boolean(sending) || !value.trim();
        this.sendButton.setAttribute("aria-busy", String(Boolean(sending)));
    }

    shortTime(value) {
        const date = new Date(value); const today = new Date();
        return date.toDateString() === today.toDateString() ? date.toLocaleTimeString(undefined, {hour: "2-digit", minute: "2-digit"}) : date.toLocaleDateString(undefined, {month: "short", day: "numeric"});
    }
}