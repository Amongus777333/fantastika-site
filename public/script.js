// ========== КОНФИГУРАЦИЯ ==========
const API_URL = window.location.origin;
const PRESENTATION_PASSWORD = 'UwUv1OnHL';
const ADMIN_ANSWERS = {
    q1: 'карта',
    q2: 'решимость',
    q3: 'I-ON'
};

// Глобальные переменные
let downloadBlocked = false;
let currentUserIp = '';
let isAdmin = false;
let showIpInComments = false;
let chatMessages = [];

// ========== ФУНКЦИИ API ==========
async function fetchRatings() {
    try {
        const response = await fetch(`${API_URL}/api/ratings`);
        const data = await response.json();
        updateRatingDisplay(data);
        return data;
    } catch (error) {
        console.error('Ошибка загрузки оценок:', error);
    }
}

async function submitRating(rating, comment) {
    try {
        const response = await fetch(`${API_URL}/api/rate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rating, comment })
        });
        const data = await response.json();
        if (data.error) {
            alert(data.error);
            return false;
        }
        fetchRatings();
        loadComments();
        return true;
    } catch (error) {
        console.error('Ошибка отправки:', error);
        return false;
    }
}

async function loadComments() {
    try {
        const response = await fetch(`${API_URL}/api/comments`);
        const comments = await response.json();
        displayComments(comments);
    } catch (error) {
        console.error('Ошибка загрузки комментариев:', error);
    }
}

function displayComments(comments) {
    const container = document.getElementById('commentsList');
    if (!container) return;
    
    if (comments.length === 0) {
        container.innerHTML = '<p class="loading-comments">Пока нет комментариев. Будьте первым!</p>';
        return;
    }
    
    container.innerHTML = comments.reverse().map(comment => `
        <div class="comment-item" data-ip="${comment.ip}">
            <div class="comment-header">
                <span class="comment-rating">⭐ ${comment.rating}/5</span>
                ${showIpInComments && isAdmin ? `<span class="comment-ip">📍 ${comment.ip}</span>` : ''}
                ${isAdmin ? `<button class="delete-comment-btn" onclick="deleteByIp('${comment.ip}')">🗑️ Удалить все с этого IP</button>` : ''}
            </div>
            <div class="comment-text">${escapeHtml(comment.comment) || '<em>Без комментария</em>'}</div>
            <div class="comment-date">${new Date(comment.date).toLocaleString('ru-RU')}</div>
        </div>
    `).join('');
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function updateRatingDisplay(data) {
    const avgSpan = document.getElementById('avg-rating');
    const votesSpan = document.getElementById('votes-count');
    const adminVotes = document.getElementById('adminVotesCount');
    const adminAvg = document.getElementById('adminAvgRating');
    
    if (avgSpan) avgSpan.textContent = data.average.toFixed(1);
    if (votesSpan) votesSpan.textContent = data.totalVotes;
    if (adminVotes) adminVotes.textContent = data.totalVotes;
    if (adminAvg) adminAvg.textContent = data.average.toFixed(1);
}

// ========== АДМИН ФУНКЦИИ ==========
async function checkAdminStatus() {
    try {
        const response = await fetch(`${API_URL}/api/admin/check`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ip: currentUserIp })
        });
        const data = await response.json();
        isAdmin = data.isAdmin;
        if (isAdmin) {
            document.getElementById('adminStatus').style.display = 'block';
            loadBlockedIPs();
        }
        return isAdmin;
    } catch (error) {
        console.error('Ошибка проверки админа:', error);
        return false;
    }
}

async function loadBlockedIPs() {
    try {
        const response = await fetch(`${API_URL}/api/admin/blocked-ips`);
        const data = await response.json();
        const container = document.getElementById('blockedIpsContainer');
        if (container) {
            container.innerHTML = data.blockedIPs.length ? data.blockedIPs.join(', ') : '—';
        }
    } catch (error) {
        console.error('Ошибка загрузки заблокированных IP:', error);
    }
}

async function blockIp(ip) {
    try {
        const response = await fetch(`${API_URL}/api/admin/block-ip`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ targetIp: ip, adminIp: currentUserIp })
        });
        const data = await response.json();
        if (data.success) {
            showAdminMessage(`✅ IP ${ip} заблокирован`, 'success');
            loadBlockedIPs();
        } else if (data.error) {
            showAdminMessage(data.error, 'error');
        }
    } catch (error) {
        console.error('Ошибка блокировки:', error);
    }
}

async function unblockIp(ip) {
    try {
        const response = await fetch(`${API_URL}/api/admin/unblock-ip`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ targetIp: ip, adminIp: currentUserIp })
        });
        const data = await response.json();
        if (data.success) {
            showAdminMessage(`✅ IP ${ip} разблокирован`, 'success');
            loadBlockedIPs();
        } else if (data.error) {
            showAdminMessage(data.error, 'error');
        }
    } catch (error) {
        console.error('Ошибка разблокировки:', error);
    }
}

async function addAdminIp(ip) {
    try {
        const response = await fetch(`${API_URL}/api/admin/add`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ targetIp: ip, adminIp: currentUserIp })
        });
        const data = await response.json();
        if (data.success) {
            showAdminMessage(`✅ IP ${ip} добавлен в админы`, 'success');
        } else if (data.error) {
            showAdminMessage(data.error, 'error');
        }
    } catch (error) {
        console.error('Ошибка добавления админа:', error);
    }
}

async function removeAdminIp(ip) {
    try {
        const response = await fetch(`${API_URL}/api/admin/remove`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ targetIp: ip, adminIp: currentUserIp })
        });
        const data = await response.json();
        if (data.success) {
            showAdminMessage(`✅ IP ${ip} удалён из админов`, 'success');
        } else if (data.error) {
            showAdminMessage(data.error, 'error');
        }
    } catch (error) {
        console.error('Ошибка удаления админа:', error);
    }
}

async function deleteByIp(ip) {
    if (confirm(`Удалить все сообщения с IP ${ip}?`)) {
        try {
            const response = await fetch(`${API_URL}/api/admin/delete-by-ip`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ targetIp: ip, adminIp: currentUserIp })
            });
            const data = await response.json();
            if (data.success) {
                showAdminMessage(`✅ Удалено ${data.deletedCount} сообщений`, 'success');
                fetchRatings();
                loadComments();
            } else if (data.error) {
                showAdminMessage(data.error, 'error');
            }
        } catch (error) {
            console.error('Ошибка удаления:', error);
        }
    }
}

async function clearAllData() {
    if (confirm('⚠️ ВНИМАНИЕ! Это удалит ВСЕ оценки и комментарии! Продолжить?')) {
        try {
            const response = await fetch(`${API_URL}/api/admin/clear-all`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ adminIp: currentUserIp })
            });
            const data = await response.json();
            if (data.success) {
                showAdminMessage('✅ Все данные очищены', 'success');
                fetchRatings();
                loadComments();
            } else if (data.error) {
                showAdminMessage(data.error, 'error');
            }
        } catch (error) {
            console.error('Ошибка очистки:', error);
        }
    }
}

function showAdminMessage(msg, type) {
    const msgDiv = document.getElementById('adminMessage');
    if (msgDiv) {
        msgDiv.textContent = msg;
        msgDiv.style.color = type === 'success' ? '#2dd4bf' : '#f87171';
        setTimeout(() => { msgDiv.textContent = ''; }, 3000);
    }
}

// ========== ЧАТ ==========
async function loadChatMessages() {
    try {
        const response = await fetch(`${API_URL}/api/chat`);
        const messages = await response.json();
        chatMessages = messages;
        displayChatMessages();
    } catch (error) {
        console.error('Ошибка загрузки чата:', error);
    }
}

function displayChatMessages() {
    const container = document.getElementById('chatMessages');
    if (!container) return;
    
    if (chatMessages.length === 0) {
        container.innerHTML = '<p class="loading-chat">Нет сообщений. Напишите первым!</p>';
        return;
    }
    
    container.innerHTML = chatMessages.map(msg => `
        <div class="chat-message ${msg.isAdmin ? 'admin' : ''}">
            <div class="chat-message-header">
                <span>${escapeHtml(msg.nickname)}</span>
                ${isAdmin ? `<span class="comment-ip">${msg.ip}</span>` : ''}
            </div>
            <div class="chat-message-text">${escapeHtml(msg.text)}</div>
            <div class="chat-message-time">${new Date(msg.timestamp).toLocaleTimeString()}</div>
        </div>
    `).join('');
    container.scrollTop = container.scrollHeight;
}

async function sendChatMessage() {
    const input = document.getElementById('chatInput');
    const text = input.value.trim();
    if (!text) return;
    
    try {
        const response = await fetch(`${API_URL}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, nickname: 'Аноним' })
        });
        if (response.ok) {
            input.value = '';
            loadChatMessages();
        }
    } catch (error) {
        console.error('Ошибка отправки:', error);
    }
}

// ========== ИНИЦИАЛИЗАЦИЯ ==========
async function init() {
    await fetchRatings();
    await loadComments();
    
    // Получаем IP пользователя
    try {
        const ipRes = await fetch('https://api.ipify.org?format=json');
        const ipData = await ipRes.json();
        currentUserIp = ipData.ip;
        await checkAdminStatus();
    } catch (e) {
        console.error('Ошибка получения IP:', e);
    }
    
    // Чат
    loadChatMessages();
    setInterval(loadChatMessages, 5000);
    
    // Обработчики
    document.getElementById('submitRatingBtn')?.addEventListener('click', async () => {
        const rating = document.querySelector('.star.active')?.dataset.value;
        if (!rating) {
            alert('Выберите оценку!');
            return;
        }
        const comment = document.getElementById('commentInput')?.value;
        await submitRating(parseInt(rating), comment);
        document.getElementById('commentInput').value = '';
    });
    
    document.getElementById('toggleIpDisplayBtn')?.addEventListener('click', () => {
        showIpInComments = !showIpInComments;
        loadComments();
    });
    
    document.getElementById('blockIpBtn')?.addEventListener('click', () => {
        const ip = document.getElementById('blockIpInput').value.trim();
        if (ip) blockIp(ip);
    });
    
    document.getElementById('unblockIpBtn')?.addEventListener('click', () => {
        const ip = document.getElementById('unblockIpInput').value.trim();
        if (ip) unblockIp(ip);
    });
    
    document.getElementById('addAdminIpBtn')?.addEventListener('click', () => {
        const ip = document.getElementById('addAdminIpInput').value.trim();
        if (ip) addAdminIp(ip);
    });
    
    document.getElementById('removeAdminIpBtn')?.addEventListener('click', () => {
        const ip = document.getElementById('removeAdminIpInput').value.trim();
        if (ip) removeAdminIp(ip);
    });
    
    document.getElementById('deleteByIpBtn')?.addEventListener('click', () => {
        const ip = prompt('Введите IP для удаления всех сообщений:');
        if (ip) deleteByIp(ip);
    });
    
    document.getElementById('clearAllBtn')?.addEventListener('click', clearAllData);
    document.getElementById('sendChatBtn')?.addEventListener('click', sendChatMessage);
    document.getElementById('chatInput')?.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendChatMessage();
    });
    document.getElementById('openChatBtn')?.addEventListener('click', () => {
        document.getElementById('chatPanel').classList.toggle('active');
    });
    document.getElementById('closeChatBtn')?.addEventListener('click', () => {
        document.getElementById('chatPanel').classList.remove('active');
    });
}

// Звёздный рейтинг
const stars = document.querySelectorAll('.star');
stars.forEach(star => {
    star.addEventListener('click', function() {
        const val = this.dataset.value;
        stars.forEach(s => {
            if (s.dataset.value <= val) {
                s.classList.add('active');
                s.textContent = '★';
            } else {
                s.classList.remove('active');
                s.textContent = '☆';
            }
        });
    });
});

// Запуск
init();

// ========== ОСТАЛЬНЫЙ КОД (презентация, игры, тема) ==========
// ... (сохраняем предыдущую логику)