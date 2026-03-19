const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const session = require('express-session');
const bcrypt = require('bcrypt');
const Expense = require('./models/Expense');
const User = require('./models/User');
const app = express();

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Session configuration
app.use(session({
    secret: 'your-super-secret-key-change-this',
    resave: false,
    saveUninitialized: false,
    cookie: { 
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        httpOnly: true,
        secure: false // set to true in production with HTTPS
    }
}));

// MongoDB connection
mongoose.connect('mongodb://127.0.0.1:27017/expenseDB')
.then(() => console.log("MongoDB Connected ✅"))
.catch(err => console.log(err));

// Authentication middleware
const requireAuth = (req, res, next) => {
    if (req.session.userId) {
        next();
    } else {
        res.status(401).json({ error: "Unauthorized" });
    }
};

// Routes
app.get('/', (req, res) => {
    if (req.session.userId) {
        res.sendFile(path.join(__dirname, 'public', 'index.html'));
    } else {
        res.sendFile(path.join(__dirname, 'public', 'login.html'));
    }
});

// Register with password hashing
app.post('/api/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;
        
        // Check if user exists
        const existingUser = await User.findOne({ $or: [{ username }, { email }] });
        if (existingUser) {
            return res.status(400).json({ error: "Username or email already exists" });
        }
        
        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);
        
        const user = new User({
            username,
            email,
            password: hashedPassword
        });
        
        await user.save();
        res.json({ success: true, message: "Registration successful!" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Login with password verification
app.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        const user = await User.findOne({ username });
        
        if (user && await bcrypt.compare(password, user.password)) {
            req.session.userId = user._id;
            req.session.username = user.username;
            res.json({ 
                success: true, 
                user: { 
                    id: user._id, 
                    username: user.username,
                    email: user.email 
                } 
            });
        } else {
            res.status(401).json({ error: "Invalid credentials" });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Logout
app.post('/api/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

// Get current user
app.get('/api/user', requireAuth, (req, res) => {
    res.json({ 
        username: req.session.username,
        userId: req.session.userId 
    });
});

// Expense routes with user association
app.post('/api/expenses', requireAuth, async (req, res) => {
    try {
        const expense = new Expense({
            ...req.body,
            userId: req.session.userId,
            date: new Date(req.body.date)
        });
        await expense.save();
        res.json({ success: true, expense });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/expenses', requireAuth, async (req, res) => {
    try {
        const expenses = await Expense.find({ userId: req.session.userId })
            .sort({ date: -1 });
        res.json(expenses);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get expense statistics
app.get('/api/expenses/stats', requireAuth, async (req, res) => {
    try {
        const expenses = await Expense.find({ userId: req.session.userId });
        
        // Calculate statistics
        const total = expenses.reduce((sum, exp) => sum + exp.amount, 0);
        
        // Category breakdown
        const categoryStats = {};
        expenses.forEach(exp => {
            if (!categoryStats[exp.category]) {
                categoryStats[exp.category] = 0;
            }
            categoryStats[exp.category] += exp.amount;
        });
        
        // Monthly breakdown
        const monthlyStats = {};
        expenses.forEach(exp => {
            const month = exp.date.toLocaleString('default', { month: 'short', year: 'numeric' });
            if (!monthlyStats[month]) {
                monthlyStats[month] = 0;
            }
            monthlyStats[month] += exp.amount;
        });
        
        res.json({
            total,
            count: expenses.length,
            average: expenses.length ? total / expenses.length : 0,
            categoryStats,
            monthlyStats
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/api/expenses/:id', requireAuth, async (req, res) => {
    try {
        await Expense.findOneAndDelete({ 
            _id: req.params.id, 
            userId: req.session.userId 
        });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(3000, () => console.log("Server running on port 3000"));