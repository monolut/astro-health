class AstroSpeechBubble {
    static markup() {
        return `<div class="astro-bubble" id="astro-bubble" role="status" aria-live="polite" hidden><button type="button" class="astro-bubble__close" aria-label="Close message">×</button><span class="astro-bubble__text"></span></div>`;
    }
    constructor(root, setState) {
        this.root = root;
        this.node = root.querySelector("#astro-bubble");
        this.setState = setState;
        this.timer = null;
        this.node.querySelector(".astro-bubble__close").addEventListener("click", () => this.hide());
    }
    show(message, {state = "talking", persistent = false, priority = "info"} = {}) {
        clearTimeout(this.timer);
        this.node.querySelector(".astro-bubble__text").textContent = message;
        this.node.dataset.priority = priority;
        this.node.hidden = false;
        this.setState(state);
        if (!persistent) this.timer = setTimeout(() => this.hide(), 6800);
    }
    hide() {
        const wasVisible = !this.node.hidden;
        clearTimeout(this.timer);
        this.node.hidden = true;
        this.setState("idle");
        if (wasVisible) window.dispatchEvent(new Event("astro:bubble-dismiss"));
    }
}
window.AstroSpeechBubble = AstroSpeechBubble;
