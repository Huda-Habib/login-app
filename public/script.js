let currentToken = localStorage.getItem('token');
let currentUser = null;

if (currentToken) {
    showDashboard();
}

// Form switching
document.getElementById('showSignup').onclick = () => {
    document.getElementById('loginForm').classList.remove('active');
    document.getElementById('signupForm').classList.add('active');
};

document.getElementById('showLogin').onclick = () => {
    document.getElementById('signupForm').classList.remove('active');
    document.getElementById('loginForm').classList.add('active');
};

// Signup
document.getElementById('signupFormElement').onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById('signupEmail').value;
    const password = document.getElementById('signupPassword').value;
    
    try {
        const response = await fetch('/api/signup', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        
        const data = await response.json();
        showMessage('signupMessage', data.message || data.error, response.ok);
        
        if (response.ok) {
            setTimeout(() => {
                document.getElementById('showLogin').click();
            }, 1500);
        }
    } catch (err) {
        showMessage('signupMessage', 'Network error', false);
    }
};

// Login
document.getElementById('loginFormElement').onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    
    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            currentToken = data.token;
            currentUser = data.user;
            localStorage.setItem('token', currentToken);
            showDashboard();
        } else {
            showMessage('loginMessage', data.error, false);
        }
    } catch (err) {
        showMessage('loginMessage', 'Network error', false);
    }
};

// Dashboard functions
function showDashboard() {
    document.getElementById('loginForm').classList.remove('active');
    document.getElementById('signupForm').classList.remove('active');
    document.getElementById('dashboard').classList.remove('hidden');
    document.getElementById('userEmail').textContent = currentUser?.email || 'User';
}

document.getElementById('getProfile').onclick = async () => {
    try {
        const response = await fetch('/api/profile', {
            headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        const data = await response.json();
        document.getElementById('profileData').innerHTML = 
            `<strong>Profile Data:</strong><br>${JSON.stringify(data, null, 2)}`;
    } catch (err) {
        alert('Profile fetch failed');
    }
};

document.getElementById('logout').onclick = () => {
    localStorage.removeItem('token');
    currentToken = null;
    currentUser = null;
    document.getElementById('dashboard').classList.add('hidden');
    document.getElementById('loginForm').classList.add('active');
};
// Enhanced dashboard functions
async function loadProfiles() {
    try {
        const response = await fetch('/api/profile/list', {
            headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        const data = await response.json();
        displayProfiles(data.profiles || []);
    } catch (err) {
        console.error('Load profiles failed');
    }
}

function displayProfiles(profiles) {
    const container = document.getElementById('profilesList');
    if (profiles.length === 0) {
        container.innerHTML = '<p>No profiles yet. Add one above!</p>';
        return;
    }
    
    container.innerHTML = profiles.map(profile => `
        <div class="profile-card">
            <h4>${profile.name}</h4>
            <p>Age: ${profile.age}</p>
            <p>${profile.bio}</p>
            <small>Added: ${new Date(profile.created_at).toLocaleString()}</small>
            <button onclick="deleteProfile(${profile.id})" class="delete-btn">Delete</button>
        </div>
    `).join('');
}

document.getElementById('addProfileBtn').onclick = async () => {
    const name = document.getElementById('profileName').value;
    const age = document.getElementById('profileAge').value;
    const bio = document.getElementById('profileBio').value;
    
    if (!name || !age || !bio) {
        alert('Fill all fields!');
        return;
    }
    
    try {
        const response = await fetch('/api/profile/add', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${currentToken}`
            },
            body: JSON.stringify({ name, age, bio })
        });
        
        const data = await response.json();
        if (response.ok) {
            alert('Profile added!');
            document.getElementById('profileName').value = '';
            document.getElementById('profileAge').value = '';
            document.getElementById('profileBio').value = '';
            loadProfiles(); // Refresh list
        }
    } catch (err) {
        alert('Failed to add profile');
    }
};

window.deleteProfile = async (id) => {
    if (!confirm('Delete this profile?')) return;
    
    try {
        const response = await fetch(`/api/profile/delete/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        
        if (response.ok) {
            loadProfiles(); // Refresh list
        }
    } catch (err) {
        alert('Delete failed');
    }
};

// Update showDashboard function
function showDashboard() {
    document.getElementById('loginForm').classList.remove('active');
    document.getElementById('signupForm').classList.remove('active');
    document.getElementById('dashboard').classList.remove('hidden');
    document.getElementById('userEmail').textContent = currentUser?.email || 'User';
    loadProfiles(); // Load existing profiles
}
// Load stats
async function loadStats() {
    try {
        const response = await fetch('/api/stats', {
            headers: { 'Authorization': `Bearer ${currentToken}` }
        });
        const stats = await response.json();
        
        document.getElementById('totalProfiles').textContent = stats.total_profiles || 0;
        document.getElementById('avgAge').textContent = stats.avg_age ? Math.round(stats.avg_age) : '--';
        document.getElementById('maxAge').textContent = stats.max_age || '--';
    } catch (err) {
        console.error('Stats failed');
    }
}

// Enhanced showDashboard
function showDashboard() {
    document.getElementById('loginForm').classList.remove('active');
    document.getElementById('signupForm').classList.remove('active');
    document.getElementById('dashboard').classList.remove('hidden');
    document.getElementById('userEmail').textContent = currentUser?.email || 'User';
    loadProfiles();
    loadStats();  // NEW!
}

// Event listeners
document.getElementById('refreshStats').onclick = loadStats;
document.getElementById('exportBtn').onclick = async () => {
    const link = document.createElement('a');
    link.href = `/api/export`;
    link.setAttribute('download', 'profiles.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};


// Utility
function showMessage(elementId, message, isSuccess) {
    const el = document.getElementById(elementId);
    el.textContent = message;
    el.className = isSuccess ? 'success' : 'error';
}
