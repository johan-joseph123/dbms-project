const form = document.getElementById('expenseForm');
const list = document.getElementById('expenseList');

// Add logout button to the page
const header = document.querySelector('h2');
const logoutBtn = document.createElement('button');
logoutBtn.textContent = 'Logout';
logoutBtn.style.marginLeft = '20px';
logoutBtn.onclick = logout;
header.appendChild(logoutBtn);

// Add expense
form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const expense = {
        title: title.value,
        amount: amount.value,
        category: category.value,
        date: date.value
    };

    const res = await fetch('/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(expense)
    });

    if (res.status === 401) {
        alert('Please login first');
        window.location.href = '/login.html';
        return;
    }

    form.reset();
    loadExpenses();
});

// Load expenses
async function loadExpenses() {
    const res = await fetch('/expenses');
    
    if (res.status === 401) {
        alert('Please login first');
        window.location.href = '/login.html';
        return;
    }
    
    const data = await res.json();

    list.innerHTML = '';

    data.forEach(exp => {
        const li = document.createElement('li');

        li.innerHTML = `
            ${exp.title} - ₹${exp.amount} (${exp.category})
            <button onclick="deleteExpense('${exp._id}')">Delete</button>
        `;

        list.appendChild(li);
    });
}

// Delete expense
async function deleteExpense(id) {
    const res = await fetch(`/delete/${id}`, {
        method: 'DELETE'
    });
    
    if (res.status === 401) {
        alert('Please login first');
        window.location.href = '/login.html';
        return;
    }

    loadExpenses();
}

// Logout function
async function logout() {
    await fetch('/logout', { method: 'POST' });
    window.location.href = '/login.html';
}

// Load data when page opens
loadExpenses();