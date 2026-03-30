let categoryChart, trendChart;
// Check authentication on page load
document.addEventListener('DOMContentLoaded', async () => {
    try {
        const res = await fetch('/api/user');
        if (res.status === 401) {
            // Not logged in, redirect to login
            window.location.href = '/login.html';
            return;
        }
        const data = await res.json();
        document.getElementById('welcomeUser').textContent = `Welcome, ${data.username}! 👋`;
        await loadExpenses();
        await loadStats();
    } catch (err) {
        window.location.href = '/login.html';
    }
});

// Rest of your dashboard.js code...
// Load user and data on page load
document.addEventListener('DOMContentLoaded', async () => {
    await loadUser();
    await loadExpenses();
    await loadStats();
});

// Load current user
async function loadUser() {
    try {
        const res = await fetch('/api/user');
        const data = await res.json();
        document.getElementById('welcomeUser').textContent = `Welcome, ${data.username}! 👋`;
    } catch (err) {
        window.location.href = '/login.html';
    }
}

// Add expense form
document.getElementById('expenseForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const expense = {
        title: document.getElementById('title').value,
        amount: parseFloat(document.getElementById('amount').value),
        category: document.getElementById('category').value,
        date: document.getElementById('date').value,
        description: document.getElementById('description').value
    };

    try {
        const res = await fetch('/api/expenses', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(expense)
        });

        const data = await res.json();

        if (data.success) {
            showAlert('Expense added successfully!', 'success');
            document.getElementById('expenseForm').reset();
            await loadExpenses();
            await loadStats();
        }
    } catch (err) {
        showAlert('Error adding expense', 'error');
    }
});

// Load expenses
async function loadExpenses() {
    try {
        const res = await fetch('/api/expenses');
        const expenses = await res.json();
        displayExpenses(expenses);
    } catch (err) {
        console.error('Error loading expenses:', err);
    }
}

// Load statistics
async function loadStats() {
    try {
        const res = await fetch('/api/expenses/stats');
        const stats = await res.json();
        displayStats(stats);
        updateCharts(stats);
    } catch (err) {
        console.error('Error loading stats:', err);
    }
}

// Display expenses
function displayExpenses(expenses) {
    const list = document.getElementById('expenseList');
    
    if (expenses.length === 0) {
        list.innerHTML = '<p style="text-align: center; color: #999;">No expenses yet. Add your first expense!</p>';
        return;
    }

    list.innerHTML = expenses.map(exp => `
        <div class="expense-item">
            <div class="expense-info">
                <div>
                    <span class="expense-title">${exp.title}</span>
                    <span class="expense-category">${exp.category}</span>
                </div>
                <div class="expense-date">${new Date(exp.date).toLocaleDateString()}</div>
                ${exp.description ? `<small>${exp.description}</small>` : ''}
            </div>
            <div>
                <span class="expense-amount">₹${exp.amount.toFixed(2)}</span>
                <button class="delete-btn" onclick="deleteExpense('${exp._id}')">Delete</button>
            </div>
        </div>
    `).join('');
}

// Display statistics
function displayStats(stats) {
    document.getElementById('totalExpenses').textContent = `₹${stats.total.toFixed(2)}`;
    document.getElementById('totalCount').textContent = `${stats.count} transactions`;
    document.getElementById('avgExpense').textContent = `₹${stats.average.toFixed(2)}`;
    
    // Find highest category
    if (Object.keys(stats.categoryStats).length > 0) {
        const topCategory = Object.entries(stats.categoryStats)
            .reduce((a, b) => a[1] > b[1] ? a : b);
        document.getElementById('topCategory').textContent = `${topCategory[0]} (₹${topCategory[1].toFixed(2)})`;
    }
    
    // Calculate monthly average
    const months = Object.keys(stats.monthlyStats).length;
    if (months > 0) {
        const total = Object.values(stats.monthlyStats).reduce((a, b) => a + b, 0);
        document.getElementById('monthlyAvg').textContent = `₹${(total / months).toFixed(2)}`;
    }
}

// Update charts
function updateCharts(stats) {
    // Category Chart
    const categories = Object.keys(stats.categoryStats);
    const amounts = Object.values(stats.categoryStats);
    
    if (categoryChart) categoryChart.destroy();
    
    const ctx1 = document.getElementById('categoryChart').getContext('2d');
    categoryChart = new Chart(ctx1, {
        type: 'doughnut',
        data: {
            labels: categories,
            datasets: [{
                data: amounts,
                backgroundColor: [
                    '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0',
                    '#9966FF', '#FF9F40', '#FF6384', '#C9CBCF'
                ]
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: {
                    position: 'bottom'
                }
            }
        }
    });

    // Trend Chart
    const months = Object.keys(stats.monthlyStats);
    const monthlyAmounts = Object.values(stats.monthlyStats);
    
    if (trendChart) trendChart.destroy();
    
    const ctx2 = document.getElementById('trendChart').getContext('2d');
    trendChart = new Chart(ctx2, {
        type: 'line',
        data: {
            labels: months,
            datasets: [{
                label: 'Monthly Expenses',
                data: monthlyAmounts,
                borderColor: '#667eea',
                backgroundColor: 'rgba(102, 126, 234, 0.1)',
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: {
                    display: false
                }
            }
        }
    });
}

// Delete expense
async function deleteExpense(id) {
    if (!confirm('Are you sure you want to delete this expense?')) return;
    
    try {
        const res = await fetch(`/api/expenses/${id}`, {
            method: 'DELETE'
        });
        
        const data = await res.json();
        
        if (data.success) {
            showAlert('Expense deleted successfully!', 'success');
            await loadExpenses();
            await loadStats();
        }
    } catch (err) {
        showAlert('Error deleting expense', 'error');
    }
}

// Logout
async function logout() {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/login.html';
}

// Show alert message
function showAlert(message, type) {
    const alert = document.getElementById('alert');
    alert.textContent = message;
    alert.className = `alert alert-${type}`;
    alert.style.display = 'block';
    
    setTimeout(() => {
        alert.style.display = 'none';
    }, 3000);
}