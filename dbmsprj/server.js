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
        secure: false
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
        // If API request
        if (req.xhr || req.path.startsWith('/api/')) {
            res.status(401).json({ error: "Unauthorized" });
        } else {
            // If page request, redirect to login
            res.redirect('/login.html');
        }
    }
};

// PUBLIC ROUTES (no authentication needed)
app.get('/', (req, res) => {
    if (req.session.userId) {
        // If already logged in, go to dashboard
        res.sendFile(path.join(__dirname, 'public', 'index.html'));
    } else {
        // If not logged in, go to login
        res.sendFile(path.join(__dirname, 'public', 'login.html'));
    }
});

// Serve login.html directly
app.get('/login.html', (req, res) => {
    if (req.session.userId) {
        // If already logged in, redirect to dashboard
        res.redirect('/');
    } else {
        res.sendFile(path.join(__dirname, 'public', 'login.html'));
    }
});

// Serve register.html directly
app.get('/register.html', (req, res) => {
    if (req.session.userId) {
        // If already logged in, redirect to dashboard
        res.redirect('/');
    } else {
        res.sendFile(path.join(__dirname, 'public', 'register.html'));
    }
});

// PROTECTED ROUTES (require authentication)
app.get('/index.html', requireAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// API Routes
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

app.post('/api/logout', (req, res) => {
    req.session.destroy();
    res.json({ success: true });
});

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

app.get('/api/expenses/stats', requireAuth, async (req, res) => {
    try {
        const expenses = await Expense.find({ userId: req.session.userId });
        
        const total = expenses.reduce((sum, exp) => sum + exp.amount, 0);
        
        const categoryStats = {};
        expenses.forEach(exp => {
            if (!categoryStats[exp.category]) {
                categoryStats[exp.category] = 0;
            }
            categoryStats[exp.category] += exp.amount;
        });
        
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
//Update expense
// Update expense
app.put('/api/expenses/:id', requireAuth, async (req, res) => {
    try {
        const { title, amount, category, date, description } = req.body;
        
        const updatedExpense = await Expense.findOneAndUpdate(
            { _id: req.params.id, userId: req.session.userId },
            {
                title,
                amount,
                category,
                date: new Date(date),
                description,
                updatedAt: new Date()
            },
            { new: true } // Return updated document
        );
        
        if (!updatedExpense) {
            return res.status(404).json({ error: "Expense not found" });
        }
        
        res.json({ success: true, expense: updatedExpense });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.listen(3000, () => console.log("Server running on port 3000"));