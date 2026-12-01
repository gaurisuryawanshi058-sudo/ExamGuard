const candidateEntryForm = document.getElementById('candidate-entry-form');
const candidateNameInput = document.getElementById('candidate-name');
const candidateEmailInput = document.getElementById('candidate-email');
const candidateExamIdInput = document.getElementById('candidate-exam-id');
const candidateEntryMessage = document.getElementById('candidate-entry-message');
const candidateEntrySubmit = candidateEntryForm.querySelector('button[type="submit"]');

candidateEntryForm.addEventListener('submit', (event) => {
    event.preventDefault();

    const candidateName = candidateNameInput.value.trim();
    const candidateEmail = candidateEmailInput.value.trim();
    const candidateExamId = candidateExamIdInput.value.trim().toUpperCase();
    const examCode = window.ExamGuard.getState().examCode;

    if (!candidateName || !candidateEmail || !candidateExamId) {
        candidateEntryMessage.classList.remove('success');
        candidateEntryMessage.textContent = 'Enter your name, email address, and exam ID.';
        return;
    }

    if (!examCode || candidateExamId !== examCode.trim().toUpperCase()) {
        candidateEntryMessage.classList.remove('success');
        candidateEntryMessage.textContent = 'That exam ID does not match the examination code. Check with your examiner.';
        return;
    }

    localStorage.setItem('examGuardCandidate', JSON.stringify({
        name: candidateName,
        email: candidateEmail,
        examId: candidateExamId,
        enteredAt: new Date().toISOString()
    }));
    sessionStorage.setItem('examGuardRole', 'candidate');

    candidateEntryMessage.classList.add('success');
    candidateEntryMessage.textContent = 'Entry saved. Opening your examination dashboard...';
    candidateEntrySubmit.disabled = true;
    candidateEntrySubmit.textContent = 'Opening examination...';

    window.setTimeout(() => {
        window.location.href = 'candidate.html';
    }, 450);
});