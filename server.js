const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const requestIp = require('request-ip');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));
app.use(requestIp.mw());

// Пути к файлам данных
const DATA_DIR = path.join(__dirname, 'data');
const RATINGS_FILE = path.join(DATA_DIR, 'ratings.json');
const BLOCKED_IPS_FILE = path.join(DATA_DIR, 'blocked_ips.json');
const ADMIN_IPS_FILE = path.join(DATA_DIR, 'admin_ips.json');
const CHAT_FILE = path.join(DATA_DIR, 'chat.json');

// Создаём папку data если её нет
if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR);
}

// Инициализация файлов
function initDataFile(filePath, defaultData) {
    if (!fs.existsSync(filePath)) {
        fs.writeFileSync(filePath, JSON.stringify(defaultData, null, 2));
    }
}

initDataFile(RATINGS_FILE, { ratings: [], comments: [], totalVotes: 0, average: 0 });
initDataFile(BLOCKED_IPS_FILE, []);
initDataFile(ADMIN_IPS_FILE, []);
initDataFile(CHAT_FILE, []);

// Функции чтения/записи
function readRatings() {
    return JSON.parse(fs.readFileSync(RATINGS_FILE, 'utf8'));
}
function writeRatings(data) {
    fs.writeFileSync(RATINGS_FILE, JSON.stringify(data, null, 2));
}
function readBlockedIPs() {
    return JSON.parse(fs.readFileSync(BLOCKED_IPS_FILE, 'utf8'));
}
function writeBlockedIPs(data) {
    fs.writeFileSync(BLOCKED_IPS_FILE, JSON.stringify(data, null, 2));
}
function readAdminIPs() {
    return JSON.parse(fs.readFileSync(ADMIN_IPS_FILE, 'utf8'));
}
function writeAdminIPs(data) {
    fs.writeFileSync(ADMIN_IPS_FILE, JSON.stringify(data, null, 2));
}
function readChat() {
    return JSON.parse(fs.readFileSync(CHAT_FILE, 'utf8'));
}
function writeChat(data) {
    fs.writeFileSync(CHAT_FILE, JSON.stringify(data, null, 2));
}

// ========== API РЕЙТИНГИ ==========
app.get('/api/ratings', (req, res) => {
    const data = readRatings();
    res.json({
        ratings: data.ratings,
        comments: data.comments,
        totalVotes: data.ratings.length,
        average: data.average
    });
});

app.post('/api/rate', (req, res) => {
    const { rating, comment } = req.body;
    const clientIp = req.clientIp;
    
    if (!rating || rating < 1 || rating > 5) {
        return res.status(400).json({ error: 'Неверная оценка' });
    }
    
    const blockedIPs = readBlockedIPs();
    if (blockedIPs.includes(clientIp)) {
        return res.status(403).json({ error: 'Ваш IP заблокирован' });
    }
    
    const data = readRatings();
    data.ratings.push(rating);
    data.comments.push({
        id: Date.now(),
        ip: clientIp,
        rating: rating,
        comment: comment || '',
        date: new Date().toISOString()
    });
    
    const sum = data.ratings.reduce((a, b) => a + b, 0);
    data.average = sum / data.ratings.length;
    
    writeRatings(data);
    res.json({ success: true, totalVotes: data.ratings.length, average: data.average });
});

app.get('/api/comments', (req, res) => {
    const data = readRatings();
    res.json(data.comments);
});

// ========== ЧАТ ==========
app.get('/api/chat', (req, res) => {
    const chat = readChat();
    res.json(chat);
});

app.post('/api/chat', (req, res) => {
    const { text, nickname } = req.body;
    const clientIp = req.clientIp;
    
    if (!text || text.trim() === '') {
        return res.status(400).json({ error: 'Пустое сообщение' });
    }
    
    const adminIPs = readAdminIPs();
    const chat = readChat();
    
    chat.push({
        id: Date.now(),
        ip: clientIp,
        nickname: nickname || 'Аноним',
        text: text.trim(),
        isAdmin: adminIPs.includes(clientIp),
        timestamp: new Date().toISOString()
    });
    
    // Оставляем только последние 200 сообщений
    while (chat.length > 200) chat.shift();
    
    writeChat(chat);
    res.json({ success: true });
});

// ========== АДМИН ==========
app.post('/api/admin/check', (req, res) => {
    const { ip } = req.body;
    const adminIPs = readAdminIPs();
    res.json({ isAdmin: adminIPs.includes(ip) });
});

app.post('/api/admin/add', (req, res) => {
    const { targetIp, adminIp } = req.body;
    const adminIPs = readAdminIPs();
    
    if (!adminIPs.includes(adminIp)) {
        return res.status(403).json({ error: 'Нет прав' });
    }
    
    if (!adminIPs.includes(targetIp)) {
        adminIPs.push(targetIp);
        writeAdminIPs(adminIPs);
    }
    res.json({ success: true, adminIPs });
});

app.post('/api/admin/remove', (req, res) => {
    const { targetIp, adminIp } = req.body;
    const adminIPs = readAdminIPs();
    
    if (!adminIPs.includes(adminIp)) {
        return res.status(403).json({ error: 'Нет прав' });
    }
    
    const index = adminIPs.indexOf(targetIp);
    if (index !== -1) {
        adminIPs.splice(index, 1);
        writeAdminIPs(adminIPs);
    }
    res.json({ success: true, adminIPs });
});

app.post('/api/admin/block-ip', (req, res) => {
    const { targetIp, adminIp } = req.body;
    const adminIPs = readAdminIPs();
    
    if (!adminIPs.includes(adminIp)) {
        return res.status(403).json({ error: 'Нет прав' });
    }
    
    const blockedIPs = readBlockedIPs();
    if (!blockedIPs.includes(targetIp)) {
        blockedIPs.push(targetIp);
        writeBlockedIPs(blockedIPs);
    }
    res.json({ success: true, blockedIPs });
});

app.post('/api/admin/unblock-ip', (req, res) => {
    const { targetIp, adminIp } = req.body;
    const adminIPs = readAdminIPs();
    
    if (!adminIPs.includes(adminIp)) {
        return res.status(403).json({ error: 'Нет прав' });
    }
    
    const blockedIPs = readBlockedIPs();
    const index = blockedIPs.indexOf(targetIp);
    if (index !== -1) {
        blockedIPs.splice(index, 1);
        writeBlockedIPs(blockedIPs);
    }
    res.json({ success: true, blockedIPs });
});

app.post('/api/admin/delete-by-ip', (req, res) => {
    const { targetIp, adminIp } = req.body;
    const adminIPs = readAdminIPs();
    
    if (!adminIPs.includes(adminIp)) {
        return res.status(403).json({ error: 'Нет прав' });
    }
    
    const data = readRatings();
    const commentsToDelete = data.comments.filter(c => c.ip === targetIp);
    data.comments = data.comments.filter(c => c.ip !== targetIp);
    data.ratings = data.comments.map(c => c.rating);
    
    if (data.ratings.length === 0) {
        data.average = 0;
    } else {
        const sum = data.ratings.reduce((a, b) => a + b, 0);
        data.average = sum / data.ratings.length;
    }
    
    writeRatings(data);
    res.json({ success: true, deletedCount: commentsToDelete.length });
});

app.post('/api/admin/clear-all', (req, res) => {
    const { adminIp } = req.body;
    const adminIPs = readAdminIPs();
    
    if (!adminIPs.includes(adminIp)) {
        return res.status(403).json({ error: 'Нет прав' });
    }
    
    writeRatings({ ratings: [], comments: [], totalVotes: 0, average: 0 });
    writeChat([]);
    res.json({ success: true });
});

app.get('/api/admin/blocked-ips', (req, res) => {
    res.json({ blockedIPs: readBlockedIPs() });
});

app.get('/api/admin/admins', (req, res) => {
    res.json({ adminIPs: readAdminIPs() });
});

// Запуск
app.listen(PORT, () => {
    console.log(`🚀 Сервер запущен на http://localhost:${PORT}`);
    console.log(`📁 Данные хранятся в: ${DATA_DIR}`);
});