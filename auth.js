const roleButtons = document.querySelectorAll('.role-button');
const modeButtons = document.querySelectorAll('.mode-button');
const signupFields = document.querySelectorAll('.signup-field');
const authForm = document.querySelector('#auth-form');
const roleEyebrow = document.querySelector('#role-eyebrow');
const authTitle = document.querySelector('#auth-title');
const authSubtitle = document.querySelector('#auth-subtitle');
const authSubmit = document.querySelector('#auth-submit');
const formMessage = document.querySelector('#form-message');
const usernameInput = document.querySelector('#username');
const passwordInput = document.querySelector('#password');
const confirmPasswordInput = document.querySelector('#confirm-password');
const fullNameInput = document.querySelector('#full-name');

const demoAccounts = {
    examiner: { username: 'examiner', password: 'examiner123' },
    candidate: { username: 'candidate', password: 'candidate123' }
};

function getSavedAccounts() {
    try {
        return JSON.parse(localStorage.getItem('examGuardAccounts')) || {};
    } catch (error) {
        return {};
    }
}

const authParams = new URLSearchParams(window.location.search);
if (authParams.get('logout') === '1') {
    sessionStorage.removeItem('examGuardRole');
    if (authParams.get('return') === 'home') {
        window.location.replace('index.html');
    }
}

let selectedRole = new URLSearchParams(window.location.search).get('role') === 'candidate'
    ? 'candidate'
    : 'examiner';
let selectedMode = 'login';

function updateAuthView() {
    const isCandidate = selectedRole === 'candidate';
    const isSignup = selectedMode === 'signup';
    const roleName = isCandidate ? 'Candidate' : 'Examiner';

    roleButtons.forEach((button) => {
        const isActive = button.dataset.role === selectedRole;
        button.classList.toggle('active', isActive);
        button.setAttribute('aria-selected', isActive);
    });

    modeButtons.forEach((button) => {
        const isActive = button.dataset.mode === selectedMode;
        button.classList.toggle('active', isActive);
        button.setAttribute('aria-selected', isActive);
    });

    signupFields.forEach((field) => {
        const isCandidateOnlyField = field.id === 'full-name-field';
        field.hidden = !isSignup || (isCandidateOnlyField && !isCandidate);
        field.querySelector('input').required = isSignup && isCandidate && isCandidateOnlyField;
    });

    if (confirmPasswordInput) {
        confirmPasswordInput.required = isSignup;
    }

    roleEyebrow.textContent = `${roleName.toUpperCase()} PORTAL`;
    authTitle.textContent = isSignup ? `Create your ${roleName.toLowerCase()} account` : 'Welcome back';
    authSubtitle.textContent = isSignup
        ? `Set up your account to ${isCandidate ? 'join an exam securely' : 'manage exams and review monitoring reports'}.`
        : isCandidate
            ? 'Sign in to view your assigned exam and begin when you are ready.'
            : 'Sign in to manage exams and review monitoring reports.';
    authSubmit.textContent = isSignup ? `Create ${roleName} account` : `Sign in as ${roleName}`;
    formMessage.textContent = '';
}

roleButtons.forEach((button) => {
    button.addEventListener('click', () => {
        selectedRole = button.dataset.role;
        updateAuthView();
    });
});

modeButtons.forEach((button) => {
    button.addEventListener('click', () => {
        selectedMode = button.dataset.mode;
        updateAuthView();
    });
});

authForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const roleName = selectedRole === 'candidate' ? 'Candidate' : 'Examiner';

    if (selectedMode === 'login') {
        const account = demoAccounts[selectedRole];
        const savedAccount = getSavedAccounts()[usernameInput.value.trim()];
        const credentialsMatch = savedAccount
            ? savedAccount.role === selectedRole && savedAccount.password === passwordInput.value
            : usernameInput.value.trim() === account.username && passwordInput.value === account.password;

        if (!credentialsMatch) {
            formMessage.classList.remove('success');
            formMessage.textContent = `Use the ${roleName.toLowerCase()} demo credentials provided for this prototype.`;
            return;
        }
    } else {
        const username = usernameInput.value.trim();
        const fullName = fullNameInput.value.trim();
        const accounts = getSavedAccounts();

        if ((selectedRole === 'candidate' && !fullName) || username.length < 3) {
            formMessage.classList.remove('success');
            formMessage.textContent = 'Enter your full name and a username with at least 3 characters.';
            return;
        }

        if (passwordInput.value !== confirmPasswordInput.value) {
            formMessage.classList.remove('success');
            formMessage.textContent = 'Passwords do not match.';
            return;
        }

        if (accounts[username] || Object.values(demoAccounts).some((account) => account.username === username)) {
            formMessage.classList.remove('success');
            formMessage.textContent = 'That username is already in use.';
            return;
        }

        accounts[username] = {
            role: selectedRole,
            fullName,
            password: passwordInput.value
        };
        localStorage.setItem('examGuardAccounts', JSON.stringify(accounts));
    }

    formMessage.textContent = selectedMode === 'signup'
        ? `${roleName} account created. Redirecting you to your workspace...`
        : `Signed in as ${roleName}. Redirecting you to your workspace...`;
    formMessage.classList.add('success');
    sessionStorage.setItem('examGuardRole', selectedRole);
    authSubmit.disabled = true;
    authSubmit.textContent = 'Signing in...';

    window.setTimeout(() => {
        window.location.href = selectedRole === 'examiner' ? 'examiner.html' : 'candidate-entry.html';
    }, 650);
});

updateAuthView();