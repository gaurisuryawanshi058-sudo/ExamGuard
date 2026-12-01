const candidateStartButton = document.getElementById("start-camera");
const candidateStatus = document.getElementById("candidate-status");
const candidateDuration = document.getElementById("candidate-duration");
const candidateExamStatus = document.getElementById("candidate-exam-status");
const candidateIdentity = document.getElementById("candidate-identity");

function getCandidateIdentity() {
    try {
        return JSON.parse(localStorage.getItem("examGuardCandidate")) || null;
    } catch (error) {
        return null;
    }
}

function renderCandidateDashboard() {
    const examState = window.ExamGuard.getState();
    const isReady = examState.status === "running" && examState.monitoring;
    const identity = getCandidateIdentity();

    if (!identity) {
        window.location.replace("candidate-entry.html");
        return;
    }

    candidateIdentity.textContent = `${identity.name} | ${identity.email} | Exam ID: ${identity.examId}`;

    candidateStartButton.disabled = !isReady || examState.cameraEnabled;
    candidateStartButton.textContent = !isReady
        ? "Waiting for Examiner"
        : examState.cameraEnabled
            ? "Camera Connected"
            : "Enter Examination";
    candidateExamStatus.textContent = !isReady
        ? examState.status === "ended"
            ? "Examination ended"
            : "Waiting for Examiner"
        : examState.cameraEnabled
            ? "Monitoring Active"
            : "Examination is live";
    candidateStatus.textContent = !isReady
        ? "The Examiner must start the examination before you can enter."
        : examState.cameraEnabled
            ? "Camera connected. Candidate monitoring is active."
            : "When you are ready, enter the examination to enable camera monitoring.";
    candidateDuration.textContent = `Exam duration: ${examState.durationMinutes} minutes`;
}

window.addEventListener("examguardstatechange", renderCandidateDashboard);
window.addEventListener("storage", renderCandidateDashboard);
window.setInterval(renderCandidateDashboard, 1000);
renderCandidateDashboard();