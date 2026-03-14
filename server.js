const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3000;
const JWT_SECRET = 'your-super-secret-key-change-in-production';

app.use(express.json());
app.use(cors());
app.use(express.static('public'));

// SQLite DB
const db = new sqlite3.Database('users.db');

// Initialize DB
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT UNIQUE,
        password TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);
});

// Signup endpoint
app.post('/api/signup', (req, res) => {
    const { email, password } = req.body;
    
    if (!email || !password) {
        return res.status(400).json({ error: 'Email and password required' });
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    
    db.run('INSERT INTO users (email, password) VALUES (?, ?)', 
        [email, hashedPassword],
        function(err) {
            if (err) {
                return res.status(400).json({ error: 'Email already exists' });
            }
            res.json({ message: 'User created successfully' });
        }
    );
});

// Login endpoint
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    
    db.get('SELECT * FROM users WHERE email = ?', [email], (err, user) => {
        if (err || !user || !bcrypt.compareSync(password, user.password)) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }
        
        const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET);
        res.json({ token, user: { id: user.id, email: user.email } });
    });
});

// Protected route example
app.get('/api/profile', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({ error: 'No token provided' });
    }
    
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        res.json({ message: 'Profile accessed', user: decoded });
    } catch (err) {
        res.status(401).json({ error: 'Invalid token' });
    }
});
// User profile table (auto-created)
db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS user_profiles (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        name TEXT,
        age INTEGER,
        bio TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id)
    )`);
});

// Add profile info
app.post('/api/profile/add', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token' });
    
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const { name, age, bio } = req.body;
        
        db.run('INSERT INTO user_profiles (user_id, name, age, bio) VALUES (?, ?, ?, ?)',
            [decoded.userId, name, age, bio],
            function(err) {
                if (err) return res.status(400).json({ error: 'Failed to add profile' });
                res.json({ message: 'Profile added!', id: this.lastID });
            }
        );
    } catch (err) {
        res.status(401).json({ error: 'Invalid token' });
    }
});

// Get user profiles
app.get('/api/profile/list', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token' });
    
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        db.all('SELECT * FROM user_profiles WHERE user_id = ? ORDER BY created_at DESC', 
            [decoded.userId], 
            (err, rows) => {
                if (err) return res.status(500).json({ error: 'DB error' });
                res.json({ profiles: rows });
            }
        );
    } catch (err) {
        res.status(401).json({ error: 'Invalid token' });
    }
});

// Delete profile
app.delete('/api/profile/delete/:id', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token' });
    
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const { id } = req.params;
        
        db.run('DELETE FROM user_profiles WHERE id = ? AND user_id = ?', 
            [id, decoded.userId],
            function(err) {
                if (err || this.changes === 0) {
                    return res.status(400).json({ error: 'Failed to delete' });
                }
                res.json({ message: 'Profile deleted!' });
            }
        );
    } catch (err) {
        res.status(401).json({ error: 'Invalid token' });
    }
});
// User stats
app.get('/api/stats', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token' });
    
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        db.get(`SELECT 
            COUNT(*) as total_profiles,
            AVG(age) as avg_age,
            MAX(age) as max_age,
            MIN(age) as min_age 
            FROM user_profiles WHERE user_id = ?`, 
            [decoded.userId], 
            (err, stats) => {
                if (err) return res.status(500).json({ error: 'Stats error' });
                res.json(stats);
            }
        );
    } catch (err) {
        res.status(401).json({ error: 'Invalid token' });
    }
});

// Export CSV
app.get('/api/export', (req, res) => {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'No token' });
    
    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        db.all('SELECT * FROM user_profiles WHERE user_id = ?', [decoded.userId], (err, rows) => {
            if (err) return res.status(500).json({ error: 'Export error' });
            
            const csv = [
                ['ID', 'Name', 'Age', 'Bio', 'Created'],
                ...rows.map(row => [row.id, row.name, row.age, row.bio, row.created_at])
            ].map(row => row.join(',')).join('\n');
            
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', 'attachment; filename=profiles.csv');
            res.send(csv);
        });
    } catch (err) {
        res.status(401).json({ error: 'Invalid token' });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log('DB file: users.db');
});
