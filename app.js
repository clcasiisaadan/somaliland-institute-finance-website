/**
 * SIBF Web Application Logic - Refactored
 * Handles state management, authentication, and UI updates.
 * Version: 2.0.0 (Refactor 2026)
 */

class Store {
    static prefix = 'sibf_';

    static get(key, fallback = null) {
        try {
            const data = localStorage.getItem(`${this.prefix}${key}`);
            return data ? JSON.parse(data) : fallback;
        } catch (e) {
            console.error(`Error reading from localStorage: ${key}`, e);
            return fallback;
        }
    }

    static set(key, value) {
        try {
            localStorage.setItem(`${this.prefix}${key}`, JSON.stringify(value));
        } catch (e) {
            console.error(`Error saving to localStorage: ${key}`, e);
        }
    }

    static remove(key) {
        localStorage.removeItem(`${this.prefix}${key}`);
    }
}

// Global Application State Manager
const AppState = {
    currentUser: Store.get('currentUser'),
    allData: Store.get('allData', []),

    save() {
        Store.set('currentUser', this.currentUser);
        Store.set('allData', this.allData);
    },

    updateUser(user) {
        this.currentUser = user;
        const index = this.allData.findIndex(u => u.id === user.id && u.type === 'user');
        if (index !== -1) {
            this.allData[index] = user;
        }
        this.save();
    },

    logout() {
        this.currentUser = null;
        Store.remove('currentUser');
        window.location.href = 'index.html';
    }
};

// DOM Content Loaded Execution
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

window.addEventListener('hashchange', () => {
    initApp();
});

function initApp() {
    console.log('SIBF App Initialized');

    // Check Landing Page Stats
    if (document.getElementById('landing-page') || document.getElementById('programs')) {
        updateLandingStats();
    }

    // Student Portal Routing (auth.html)
    if (document.getElementById('student-dashboard')) {
        const hash = window.location.hash;
        if (AppState.currentUser && AppState.currentUser.role === 'student') {
            showView('student-dashboard');
            updateStudentDashboard();
        } else if (hash === '#register') {
            showView('register-page');
        } else {
            showView('login-page');
        }
    }

    // Admin Portal Routing (dashboard.html)
    if (document.getElementById('admin-dashboard')) {
        const isAdmin = AppState.currentUser && ['admin', 'registrar', 'finance'].includes(AppState.currentUser.role);
        if (isAdmin) {
            showView('admin-dashboard');
            updateAdminDashboard();
        } else {
            showView('admin-login-page');
        }
    }
}

// ===== View Management =====
function showView(viewId) {
    const containers = ['login-page', 'register-page', 'student-dashboard', 'admin-login-page', 'admin-dashboard'];
    containers.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
    });

    const target = document.getElementById(viewId);
    if (target) {
        target.classList.remove('hidden');
    }
}

function switchTab(tabId, btn) {
    // Update nav styles
    const links = document.querySelectorAll('.nav-admin-link');
    links.forEach(l => {
        l.classList.remove('bg-[#334155]', 'text-white');
        l.classList.add('text-slate-400', 'hover:text-white', 'hover:bg-slate-700');
    });

    if (btn) {
        btn.classList.add('bg-[#334155]', 'text-white');
        btn.classList.remove('text-slate-400', 'hover:text-white', 'hover:bg-slate-700');
    }

    showToast(`Navigated to ${tabId.charAt(0).toUpperCase() + tabId.slice(1)}`, 'info');
}

// ===== Authentication =====
function handleLogin(event) {
    event.preventDefault();
    const btn = document.getElementById('login-btn');
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    toggleButtonLoading(btn, true, 'Signing in...');

    setTimeout(() => {
        const user = AppState.allData.find(d => d.type === 'user' && d.email === email && d.role === 'student');

        if (user && user.password === password) {
            AppState.currentUser = user;
            AppState.save();
            showToast('Welcome back!', 'success');
            showView('student-dashboard');
            updateStudentDashboard();
        } else {
            showToast('Invalid email or password', 'error');
        }

        toggleButtonLoading(btn, false, 'Authorize Access');
    }, 1000);
}

function handleAdminLogin(event) {
    event.preventDefault();
    const btn = document.getElementById('admin-login-btn');
    const identifier = document.getElementById('admin-login-email').value.trim();
    const password = document.getElementById('admin-login-password').value;
    const role = document.getElementById('admin-login-role').value;

    toggleButtonLoading(btn, true, 'Secure Login...');

    setTimeout(() => {
        // Support both hardcoded demo and registered admins
        const isDemo = (identifier.toLowerCase() === 'admin' && password === '123') ||
            (identifier === 'admin@sibf.edu' && password === 'admin123');

        const registeredAdmin = AppState.allData.find(d =>
            d.type === 'user' &&
            (d.email === identifier || d.username === identifier) &&
            d.role === role &&
            d.password === password
        );

        if (isDemo || registeredAdmin) {
            const adminUser = registeredAdmin || {
                email: 'admin@sibf.edu',
                username: 'admin',
                role,
                full_name: 'System Administrator',
                type: 'user'
            };

            AppState.currentUser = adminUser;
            AppState.save();

            showToast(`Logged in as ${role}`, 'success');

            const roleDisplay = document.getElementById('admin-role-display');
            if (roleDisplay) roleDisplay.textContent = role.charAt(0).toUpperCase() + role.slice(1);

            const nameDisplay = document.getElementById('admin-name-display');
            if (nameDisplay) nameDisplay.textContent = adminUser.username;

            showView('admin-dashboard');
            updateAdminDashboard();
        } else {
            showToast('Invalid credentials for this role', 'error');
        }

        toggleButtonLoading(btn, false, 'Login to Portal');
    }, 800);
}

// ===== Registration Flow =====
let currentStep = 1;

function nextStep() {
    if (!validateCurrentStep()) return;

    document.getElementById(`form-step-${currentStep}`).classList.add('hidden');
    currentStep++;
    document.getElementById(`form-step-${currentStep}`).classList.remove('hidden');
    updateProgressUI();
}

function prevStep() {
    if (currentStep > 1) {
        document.getElementById(`form-step-${currentStep}`).classList.add('hidden');
        currentStep--;
        document.getElementById(`form-step-${currentStep}`).classList.remove('hidden');
        updateProgressUI();
    }
}

function validateCurrentStep() {
    const step = document.getElementById(`form-step-${currentStep}`);
    if (!step) return true;

    const inputs = step.querySelectorAll('input[required], select[required], textarea[required]');
    let valid = true;

    inputs.forEach(input => {
        if (!input.value.trim()) {
            input.classList.add('border-red-500', 'ring-1', 'ring-red-200');
            valid = false;
        } else {
            input.classList.remove('border-red-500', 'ring-1', 'ring-red-200');
        }
    });

    if (currentStep === 1) {
        const pass = document.getElementById('reg-password').value;
        const confirm = document.getElementById('reg-confirm-password').value;
        if (pass !== confirm) {
            showToast('Passwords do not match', 'error');
            return false;
        }
        if (pass.length < 8) {
            showToast('Password must be at least 8 characters', 'error');
            return false;
        }
    }

    if (!valid) showToast('Please complete all required fields', 'error');
    return valid;
}

function updateProgressUI() {
    // Update step Indicators
    for (let i = 1; i <= 4; i++) {
        const stepEl = document.getElementById(`step-${i}`);
        if (stepEl) {
            stepEl.classList.remove('bg-emerald-500', 'text-white', 'bg-slate-200', 'text-slate-500', 'ring-4', 'ring-emerald-500/20');

            if (i < currentStep) {
                stepEl.classList.add('bg-emerald-500', 'text-white');
                stepEl.innerHTML = '✓';
            } else if (i === currentStep) {
                stepEl.classList.add('bg-emerald-500', 'text-white', 'ring-4', 'ring-emerald-500/20');
                stepEl.innerHTML = i;
            } else {
                stepEl.classList.add('bg-slate-200', 'text-slate-500');
                stepEl.innerHTML = i;
            }
        }
    }

    // Update Progress Bar
    const bar = document.getElementById('progress-bar');
    if (bar) bar.style.width = `${((currentStep - 1) / 3) * 100}%`;

    // Button Visibility
    const prevBtn = document.getElementById('prev-btn');
    const nextBtn = document.getElementById('next-btn');
    const submitBtn = document.getElementById('submit-btn');

    if (prevBtn) prevBtn.classList.toggle('hidden', currentStep === 1);
    if (nextBtn) nextBtn.classList.toggle('hidden', currentStep === 4);
    if (submitBtn) submitBtn.classList.toggle('hidden', currentStep !== 4);
}

function simulateUpload(element, docName) {
    if (!element) return;
    element.classList.add('uploaded', 'border-emerald-500', 'bg-emerald-50/50');

    const p = element.querySelector('p:last-child');
    if (p) {
        p.textContent = 'Uploaded ✓';
        p.classList.add('text-emerald-600', 'font-bold');
    }

    const iconDiv = element.querySelector('div');
    if (iconDiv) {
        iconDiv.classList.replace('bg-slate-100', 'bg-emerald-100');
        iconDiv.querySelector('svg').classList.replace('text-slate-400', 'text-emerald-500');
    }

    element.dataset.uploaded = "true";
    showToast(`${docName} recognized`, 'success');
}

async function handleRegistration(event) {
    event.preventDefault();
    if (!validateCurrentStep()) return;

    const btn = document.getElementById('submit-btn');
    toggleButtonLoading(btn, true, 'Submitting...');

    // Collect Form Data
    const newUser = {
        type: 'user',
        id: crypto.randomUUID(),
        email: document.getElementById('reg-email').value,
        password: document.getElementById('reg-password').value,
        full_name: document.getElementById('reg-fullname').value,
        role: 'student',
        phone: document.getElementById('reg-phone').value,
        dob: document.getElementById('reg-dob').value,
        gender: document.getElementById('reg-gender').value,
        nationality: document.getElementById('reg-nationality').value,
        address: document.getElementById('reg-address').value,
        program: document.getElementById('reg-program').value,
        intake: document.getElementById('reg-intake').value,
        gpa: document.getElementById('reg-gpa').value,
        status: 'pending',
        submission_date: new Date().toISOString()
    };

    setTimeout(() => {
        AppState.allData.push(newUser);
        AppState.currentUser = newUser;
        AppState.save();

        showToast('Application submitted successfully!', 'success');
        showView('student-dashboard');
        updateStudentDashboard();
        toggleButtonLoading(btn, false, 'Submit Application');
    }, 1500);
}

// ===== Dashboard Updates =====
function updateStudentDashboard() {
    const user = AppState.currentUser;
    if (!user) return;

    const setText = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    };

    setText('student-name', user.full_name);
    setText('student-program', user.program);
    setText('submission-date', new Date(user.submission_date).toLocaleDateString(undefined, {
        year: 'numeric', month: 'long', day: 'numeric'
    }));

    const statusBadge = document.getElementById('status-badge');
    if (statusBadge) {
        const statuses = {
            pending: { text: 'Pending Review', color: 'bg-amber-500' },
            approved: { text: 'Approved', color: 'bg-emerald-500' },
            rejected: { text: 'Rejected', color: 'bg-red-500' }
        };
        const config = statuses[user.status] || statuses.pending;
        statusBadge.textContent = config.text.toUpperCase();
        statusBadge.className = `px-4 py-2 rounded-full text-white font-bold text-xs shadow-lg transition-all ${config.color}`;
    }
}

function updateAdminDashboard() {
    const students = AppState.allData.filter(d => d.type === 'user' && d.role === 'student');
    const pending = students.filter(s => s.status === 'pending');

    const setText = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    };

    setText('stat-total', students.length);
    setText('stat-pending', pending.length);

    const tableBody = document.getElementById('recent-applications-table');
    if (tableBody) {
        if (students.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="5" class="px-6 py-10 text-center text-slate-500 italic">No applications in the system</td></tr>';
            return;
        }

        tableBody.innerHTML = students.sort((a, b) => new Date(b.submission_date) - new Date(a.submission_date))
            .map(s => `
            <tr class="group hover:bg-slate-800/40 transition-all border-b border-slate-700/50">
                <td class="px-6 py-4">
                    <div class="flex items-center gap-3">
                        <div class="w-8 h-8 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-500 font-bold text-xs">
                            ${s.full_name.charAt(0)}
                        </div>
                        <div>
                            <div class="font-bold text-white">${s.full_name}</div>
                            <div class="text-[10px] text-slate-500 uppercase tracking-tighter">${s.email}</div>
                        </div>
                    </div>
                </td>
                <td class="px-6 py-4">
                    <span class="text-xs font-medium text-slate-300 bg-slate-700/50 px-2 py-1 rounded-md border border-slate-600/50">${s.program}</span>
                </td>
                <td class="px-6 py-4 text-slate-400 text-xs">${new Date(s.submission_date).toLocaleDateString()}</td>
                <td class="px-6 py-4">
                    <span class="px-2.5 py-1 rounded-md text-[9px] font-black uppercase tracking-wider border shadow-sm ${s.status === 'pending' ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' :
                    s.status === 'approved' ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' :
                        'bg-red-500/10 text-red-500 border-red-500/20'
                }">
                        ${s.status === 'pending' ? 'Pending Review' : s.status}
                    </span>
                </td>
                <td class="px-6 py-4">
                    <div class="flex items-center space-x-2">
                        <button onclick="reviewApplication('${s.id}')" class="p-2 text-sky-400 hover:bg-sky-400/10 rounded-lg transition-all" title="Review">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                        </button>
                        <button onclick="editApplication('${s.id}')" class="p-2 text-amber-400 hover:bg-amber-400/10 rounded-lg transition-all" title="Edit">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
                        </button>
                        <button onclick="deleteApplication('${s.id}')" class="p-2 text-red-400 hover:bg-red-400/10 rounded-lg transition-all" title="Delete">
                            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-4v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                        </button>
                    </div>
                </td>
            </tr>
        `).join('');
    }
}

function updateLandingStats() {
    const totalCount = AppState.allData.filter(x => x.type === 'user' && x.role === 'student').length + 1250;
    const el = document.getElementById('stat-total');
    if (el) el.textContent = totalCount.toLocaleString() + '+';
}

// ===== UI Utilities =====
function showToast(msg, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    const colors = {
        success: 'bg-emerald-600 border-emerald-500',
        error: 'bg-red-600 border-red-500',
        info: 'bg-sky-600 border-sky-500'
    };

    toast.className = `${colors[type] || colors.info} text-white px-6 py-3 rounded-2xl shadow-2xl border mb-3 flex items-center justify-between min-w-[300px] animate-slide-up transform transition-all`;
    toast.innerHTML = `
        <span class="font-medium">${msg}</span>
        <button onclick="this.parentElement.remove()" class="ml-4 opacity-70 hover:opacity-100 text-lg">×</button>
    `;

    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-10px)';
        setTimeout(() => toast.remove(), 500);
    }, 4000);
}

function toggleButtonLoading(btn, isLoading, originalText) {
    if (!btn) return;
    btn.disabled = isLoading;
    if (isLoading) {
        btn.innerHTML = `<span class="inline-block animate-spin mr-2">✸</span> ${originalText}`;
        btn.classList.add('opacity-80', 'cursor-not-allowed');
    } else {
        btn.innerHTML = originalText;
        btn.classList.remove('opacity-80', 'cursor-not-allowed');
    }
}

function toggleMobileMenu() {
    const nav = document.getElementById('mobile-nav');
    if (nav) nav.classList.toggle('hidden');
}

function toggleSidebar() {
    const sidebar = document.getElementById('app-sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    if (sidebar) sidebar.classList.toggle('-translate-x-full');
    if (overlay) overlay.classList.toggle('hidden');
}

// ===== Admin Actions =====
function reviewApplication(id) {
    const student = AppState.allData.find(s => s.id === id);
    if (!student) return;

    const modal = document.getElementById('review-modal');
    const content = document.getElementById('modal-content');
    if (!modal || !content) return;

    content.innerHTML = `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div class="space-y-4">
                <div>
                    <h4 class="text-[10px] font-black uppercase text-slate-500 tracking-widest">Personal Identification</h4>
                    <p class="text-white font-bold text-xl">${student.full_name}</p>
                    <p class="text-sky-400 text-sm italic">${student.email}</p>
                </div>
                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <p class="text-[9px] text-slate-500 font-bold uppercase">Phone</p>
                        <p class="text-slate-200 text-sm">${student.phone}</p>
                    </div>
                </div>
            </div>
            <div class="bg-slate-700/30 p-4 rounded-xl space-y-3">
                <h4 class="text-[10px] font-black uppercase text-amber-500 tracking-widest">Academic Target</h4>
                <div>
                    <p class="text-[9px] text-slate-500 font-bold uppercase">Program</p>
                    <p class="text-emerald-400 font-bold">${student.program}</p>
                </div>
                <div>
                    <p class="text-[9px] text-slate-500 font-bold uppercase">Intake Period</p>
                    <p class="text-slate-200">${student.intake}</p>
                </div>
            </div>
        </div>
    `;
    modal.dataset.currentId = id;
    modal.classList.remove('hidden');
}

function updateApplicationStatus(status) {
    const modal = document.getElementById('review-modal');
    if (!modal) return;
    const id = modal.dataset.currentId;

    const index = AppState.allData.findIndex(s => s.id === id);
    if (index > -1) {
        AppState.allData[index].status = status;
        AppState.save();
        showToast(`Application ${status.toUpperCase()} successfully`, 'success');
        updateAdminDashboard();
        closeModal();
    }
}

function deleteApplication(id) {
    if (confirm('Permanently delete this application?')) {
        AppState.allData = AppState.allData.filter(d => d.id !== id);
        AppState.save();
        showToast('Application deleted', 'success');
        updateAdminDashboard();
    }
}

function editApplication(id) {
    const student = AppState.allData.find(s => s.id === id);
    if (!student) return;

    const newName = prompt('Enter New Full Name:', student.full_name);
    if (newName === null) return;

    const newProgram = prompt('Enter New Program:', student.program);
    if (newProgram === null) return;

    student.full_name = newName;
    student.program = newProgram;
    AppState.save();

    showToast('Record updated', 'success');
    updateAdminDashboard();
}

function closeModal() {
    const modal = document.getElementById('review-modal');
    if (modal) modal.classList.add('hidden');
}

function toggleProgramList(id, btn) {
    const el = document.getElementById(id);
    if (!el) return;

    const isHidden = el.classList.toggle('hidden');
    const svg = btn.querySelector('svg');
    if (svg) svg.style.transform = isHidden ? 'rotate(0deg)' : 'rotate(180deg)';

    btn.innerHTML = isHidden ?
        `See All Programs <svg class="w-3 h-3 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>` :
        `Show Less <svg class="w-3 h-3 transition-transform" style="transform: rotate(180deg)" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M19 9l-7 7-7-7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

// Global Exports
window.showView = showView;
window.switchTab = switchTab;
window.handleLogin = handleLogin;
window.handleAdminLogin = handleAdminLogin;
window.handleRegistration = handleRegistration;
window.nextStep = nextStep;
window.prevStep = prevStep;
window.simulateUpload = simulateUpload;
window.logout = () => AppState.logout();
window.reviewApplication = reviewApplication;
window.closeModal = closeModal;
window.updateApplicationStatus = updateApplicationStatus;
window.deleteApplication = deleteApplication;
window.editApplication = editApplication;
window.toggleMobileMenu = toggleMobileMenu;
window.toggleSidebar = toggleSidebar;
window.toggleProgramList = toggleProgramList;
