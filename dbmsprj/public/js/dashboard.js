let categoryChart, trendChart;
let currentEditId = null;

// Theme Management
const themeToggle = document.getElementById('themeToggle');
const currentTheme = localStorage.getItem('theme') || 'light';

if (currentTheme === 'dark') {
    document.documentElement.setAttribute('data-theme', 'dark');
    themeToggle.textContent = '☀️';
}

themeToggle.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    if (currentTheme === 'dark') {
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('theme', 'light');
        themeToggle.textContent = '🌙';
    } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('theme', 'dark');
        themeToggle.textContent = '☀️';
    }
});

// Check authentication on page load
document.addEventListener('DOMContentLoaded', async () => {
    try {
        const res = await fetch('/api/user');
        if (res.status === 401) {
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
            showToast('Expense added successfully!', 'success');
            document.getElementById('expenseForm').reset();
            await loadExpenses();
            await loadStats();
        }
    } catch (err) {
        showToast('Error adding expense', 'error');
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

// Display expenses with edit button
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
                    <span class="expense-title">${escapeHtml(exp.title)}</span>
                    <span class="expense-category">${exp.category}</span>
                </div>
                <div class="expense-date">${new Date(exp.date).toLocaleDateString()}</div>
                ${exp.description ? `<small>${escapeHtml(exp.description)}</small>` : ''}
            </div>
            <div>
                <span class="expense-amount">₹${exp.amount.toFixed(2)}</span>
                <button class="edit-btn" onclick="openEditModal('${exp._id}')">✏️ Edit</button>
                <button class="delete-btn" onclick="deleteExpense('${exp._id}')">Delete</button>
            </div>
        </div>
    `).join('');
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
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

function displayStats(stats) {
    document.getElementById('totalExpenses').textContent = `₹${stats.total.toFixed(2)}`;
    document.getElementById('totalCount').textContent = `${stats.count} transactions`;
    document.getElementById('avgExpense').textContent = `₹${stats.average.toFixed(2)}`;
    
    if (Object.keys(stats.categoryStats).length > 0) {
        const topCategory = Object.entries(stats.categoryStats)
            .reduce((a, b) => a[1] > b[1] ? a : b);
        document.getElementById('topCategory').textContent = `${topCategory[0]} (₹${topCategory[1].toFixed(2)})`;
    }
    
    const months = Object.keys(stats.monthlyStats).length;
    if (months > 0) {
        const total = Object.values(stats.monthlyStats).reduce((a, b) => a + b, 0);
        document.getElementById('monthlyAvg').textContent = `₹${(total / months).toFixed(2)}`;
    }
}

function updateCharts(stats) {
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
                legend: { position: 'bottom' }
            }
        }
    });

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
                legend: { display: false }
            }
        }
    });
}

// Open edit modal and load expense data
async function openEditModal(id) {
    try {
        const res = await fetch('/api/expenses');
        const expenses = await res.json();
        const expense = expenses.find(exp => exp._id === id);
        
        if (expense) {
            currentEditId = id;
            document.getElementById('editExpenseId').value = id;
            document.getElementById('editTitle').value = expense.title;
            document.getElementById('editAmount').value = expense.amount;
            document.getElementById('editCategory').value = expense.category;
            document.getElementById('editDate').value = expense.date.split('T')[0];
            document.getElementById('editDescription').value = expense.description || '';
            
            document.getElementById('editModal').classList.add('active');
        }
    } catch (err) {
        showToast('Error loading expense data', 'error');
    }
}

// Close edit modal
function closeEditModal() {
    document.getElementById('editModal').classList.remove('active');
    currentEditId = null;
}

// Update expense
document.getElementById('editExpenseForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const id = document.getElementById('editExpenseId').value;
    const expense = {
        title: document.getElementById('editTitle').value,
        amount: parseFloat(document.getElementById('editAmount').value),
        category: document.getElementById('editCategory').value,
        date: document.getElementById('editDate').value,
        description: document.getElementById('editDescription').value
    };
    
    try {
        const res = await fetch(`/api/expenses/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(expense)
        });
        
        const data = await res.json();
        
        if (data.success) {
            showToast('Expense updated successfully!', 'success');
            closeEditModal();
            await loadExpenses();
            await loadStats();
        } else {
            showToast('Error updating expense', 'error');
        }
    } catch (err) {
        showToast('Error updating expense', 'error');
    }
});

// Delete expense
async function deleteExpense(id) {
    if (!confirm('Are you sure you want to delete this expense?')) return;
    
    try {
        const res = await fetch(`/api/expenses/${id}`, {
            method: 'DELETE'
        });
        
        const data = await res.json();
        
        if (data.success) {
            showToast('Expense deleted successfully!', 'success');
            await loadExpenses();
            await loadStats();
        }
    } catch (err) {
        showToast('Error deleting expense', 'error');
    }
}

// Logout
async function logout() {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/login.html';
}

// Toast notification system
function showToast(message, type = 'success') {
    // Remove existing toast
    const existingToast = document.querySelector('.toast');
    if (existingToast) existingToast.remove();
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
        <div class="toast-content">
            <span>${message}</span>
        </div>
    `;
    
    // Add toast styles if not present
    if (!document.querySelector('#toast-styles')) {
        const style = document.createElement('style');
        style.id = 'toast-styles';
        style.textContent = `
            .toast {
                position: fixed;
                top: 20px;
                right: 20px;
                padding: 15px 25px;
                border-radius: 12px;
                color: white;
                font-weight: 600;
                z-index: 9999;
                animation: slideIn 0.3s ease;
                box-shadow: 0 5px 20px rgba(0,0,0,0.2);
            }
            .toast-success {
                background: linear-gradient(135deg, #84fab0 0%, #8fd3f4 100%);
                color: #1e4620;
            }
            .toast-error {
                background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
                color: #721c24;
            }
            @keyframes slideIn {
                from {
                    transform: translateX(100%);
                    opacity: 0;
                }
                to {
                    transform: translateX(0);
                    opacity: 1;
                }
            }
        `;
        document.head.appendChild(style);
    }
    
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'slideIn 0.3s reverse';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}