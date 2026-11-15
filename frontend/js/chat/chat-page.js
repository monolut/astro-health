import {ChatApiService} from "./chat-api.js";
import {ChatStateManager} from "./chat-state.js";
import {ChatView} from "./chat-view.js";

const user = window.authService?.getCurrentUser();
const view = new ChatView();
view.renderShell(user);
const state = new ChatStateManager(new ChatApiService(), view, user);
view.bind({
    onSearch:() => state.renderSidebar(),
    onSelect:key => state.select(key),
    onSend:event => state.send(event),
    onOlder:() => state.loadOlder(),
    onRetry:() => state.loadInitialData()
});
view.showEmpty();
window.addEventListener("beforeunload", () => state.destroy(), {once:true});
state.init();
