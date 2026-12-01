const defaultExamState = {
    status: "draft",
    durationMinutes: 60,
    examCode: "",
    monitoring: false,
    cameraEnabled: false,
    startedAt: null,
    endedAt: null
};

window.ExamGuard = {
    getState() {
        try {
            return {
                ...defaultExamState,
                ...(JSON.parse(localStorage.getItem("examGuardState")) || {})
            };
        } catch (error) {
            return { ...defaultExamState };
        }
    },

    saveState(changes) {
        const nextState = { ...this.getState(), ...changes };
        localStorage.setItem("examGuardState", JSON.stringify(nextState));
        window.dispatchEvent(new CustomEvent("examguardstatechange", { detail: nextState }));
        return nextState;
    },

    resetState() {
        localStorage.setItem("examGuardState", JSON.stringify(defaultExamState));
        localStorage.removeItem("examGuardAlerts");
        localStorage.removeItem("examDuration");
        localStorage.removeItem("examGuardDurationMinutes");
        window.dispatchEvent(new CustomEvent("examguardstatechange", { detail: defaultExamState }));
    }
};