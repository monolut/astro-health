class AssessmentStorage {
    constructor() {
        this.storageKey = "astra_health_user_assessments";
    }

    // Safely retrieve assessments from localStorage for the current astronaut
    getAssessments(astronautId) {
        try {
            const data = localStorage.getItem(`${this.storageKey}_${astronautId}`);
            if (!data) return [];
            const parsed = JSON.parse(data);
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            console.error("[ASTRA Storage] Error reading from localStorage:", error);
            return [];
        }
    }

    // Save a new assessment with a unique ID and timestamp
    saveAssessment(astronautId, assessmentData) {
        try {
            const currentList = this.getAssessments(astronautId);

            // Fixed: .toString(36) applied properly before .substring()
            const uniqueId = `assess-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
            const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19) + " UTC";

            const payload = {
                id: uniqueId,
                astronautId: astronautId,
                createdAt: timestamp,
                ...assessmentData,
                syncedWithServer: false // Clear indicator of local storage
            };

            currentList.unshift(payload); // Newest first
            localStorage.setItem(`${this.storageKey}_${astronautId}`, JSON.stringify(currentList));

            return {success: true, data: payload};
        } catch (error) {
            console.error("[ASTRA Storage] Error writing to localStorage:", error);
            return {success: false, error: error.message};
        }
    }

    // Find an assessment by ID for review
    getAssessmentById(astronautId, assessmentId) {
        const list = this.getAssessments(astronautId);
        return list.find(item => item.id === assessmentId) || null;
    }
}

const assessmentStorage = new AssessmentStorage();