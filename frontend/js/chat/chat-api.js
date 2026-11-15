export class ChatApiService {
    constructor(api = window.apiService) {
        if (!api) throw new Error("The AstroHealth API client is unavailable.");
        this.api = api;
    }

    get enabled() { return Boolean(this.api.isApiMode); }
    listConversations() { return this.api.getConversations(); }
    listCrew() { return this.api.getCrewAstronauts(); }
    openForAstronaut(astronautId) { return this.api.openConversation(astronautId); }
    getMessages(conversationId, page = 0, size = 50) { return this.api.getMessages(conversationId, page, size); }
    sendMessage(conversationId, content) { return this.api.sendMessage(conversationId, content); }
    markRead(conversationId) { return this.api.markConversationRead(conversationId); }
}
