const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3002;
const DATA_FILE = process.env.DATA_PATH || path.join(__dirname, 'data.json');

app.use(express.json());
app.use(express.static(__dirname));

// 데이터 로드
function loadData() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify({ links: [] }));
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

// 데이터 저장
function saveData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// 링크 생성
app.post('/links', (req, res) => {
  const { label, destination, project, utm_source, utm_medium, utm_campaign } = req.body;
  if (!label || !destination) {
    return res.status(400).json({ error: '라벨과 목적지 URL을 입력해주세요.' });
  }

  if (!/^https?:\/\//i.test(destination)) {
    return res.status(400).json({ error: 'URL은 https:// 또는 http://로 시작해야 합니다.' });
  }

  const data = loadData();
  const id = crypto.randomBytes(4).toString('hex');
  const link = {
    id,
    label,
    destination,
    project: project || '',
    utm_source: utm_source || '',
    utm_medium: utm_medium || '',
    utm_campaign: utm_campaign || '',
    clicks: 0,
    events: [],
    createdAt: new Date().toISOString().split('T')[0]
  };

  data.links.push(link);
  saveData(data);
  res.json(link);
});

// 링크 목록
app.get('/links', (req, res) => {
  const data = loadData();
  res.json(data.links);
});

// 링크 삭제
app.delete('/links/:id', (req, res) => {
  const data = loadData();
  data.links = data.links.filter(l => l.id !== req.params.id);
  saveData(data);
  res.json({ ok: true });
});

// 클릭 추적 + 리다이렉트
app.get('/r/:id', (req, res) => {
  const data = loadData();
  const link = data.links.find(l => l.id === req.params.id);

  if (!link) {
    return res.status(404).send('링크를 찾을 수 없습니다.');
  }

  // 클릭 이벤트 기록
  if (!link.events) link.events = [];
  link.events.push({ ts: new Date().toISOString() });
  link.clicks += 1;
  saveData(data);

  // UTM 파라미터 append
  try {
    const url = new URL(link.destination);
    if (link.utm_source)   url.searchParams.set('utm_source', link.utm_source);
    if (link.utm_medium)   url.searchParams.set('utm_medium', link.utm_medium);
    if (link.utm_campaign) url.searchParams.set('utm_campaign', link.utm_campaign);
    res.redirect(302, url.toString());
  } catch (e) {
    res.redirect(302, link.destination);
  }
});

// 대시보드
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`링크 트래커 실행 중: http://localhost:${PORT}`);
});
