const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs').promises;
const path = require('path');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;
const csv = require('csv-parser');
const { createReadStream } = require('fs');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests from this IP'
});
app.use(limiter);

const DATA_DIR = path.join(__dirname, 'data');
const RESPONSES_FILE = path.join(DATA_DIR, 'responses.csv');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');

const initializeDataFiles = async () => {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    
    try {
      await fs.access(RESPONSES_FILE);
    } catch {
      const csvWriter = createCsvWriter({
        path: RESPONSES_FILE,
        header: [
          { id: 'id', title: 'ID' },
          { id: 'sessionId', title: 'Session ID' },
          { id: 'timestamp', title: 'Timestamp' },
          { id: 'status', title: 'Status' },
          { id: 'companyName', title: 'Company Name' },
          { id: 'industry', title: 'Industry' },
          { id: 'stage', title: 'Stage' },
          { id: 'foundedYear', title: 'Founded Year' },
          { id: 'employeeCount', title: 'Employee Count' },
          { id: 'location', title: 'Location' },
          { id: 'website', title: 'Website' },
          { id: 'contactName', title: 'Contact Name' },
          { id: 'contactEmail', title: 'Contact Email' },
          { id: 'contactPhone', title: 'Contact Phone' },
          { id: 'contactRole', title: 'Contact Role' },
          { id: 'fundingStage', title: 'Funding Stage' },
          { id: 'fundingAmount', title: 'Funding Amount' },
          { id: 'investors', title: 'Investors' },
          { id: 'revenueStage', title: 'Revenue Stage' },
          { id: 'monthlyRevenue', title: 'Monthly Revenue' },
          { id: 'businessModel', title: 'Business Model' },
          { id: 'targetMarket', title: 'Target Market' },
          { id: 'competitiveAdvantage', title: 'Competitive Advantage' },
          { id: 'challenges', title: 'Current Challenges' },
          { id: 'goals', title: 'Goals' },
          { id: 'timeline', title: 'Timeline' },
          { id: 'additionalInfo', title: 'Additional Information' }
        ]
      });
      await csvWriter.writeRecords([]);
    }
    
    try {
      await fs.access(SESSIONS_FILE);
    } catch {
      await fs.writeFile(SESSIONS_FILE, JSON.stringify({}));
    }
  } catch (error) {
    console.error('Error initializing data files:', error);
  }
};

const loadSessions = async () => {
  try {
    const data = await fs.readFile(SESSIONS_FILE, 'utf8');
    return JSON.parse(data);
  } catch {
    return {};
  }
};

const saveSessions = async (sessions) => {
  await fs.writeFile(SESSIONS_FILE, JSON.stringify(sessions, null, 2));
};

app.post('/api/session/start', async (req, res) => {
  try {
    const sessionId = uuidv4();
    const sessions = await loadSessions();
    
    sessions[sessionId] = {
      id: sessionId,
      createdAt: new Date().toISOString(),
      lastUpdated: new Date().toISOString(),
      status: 'in_progress',
      data: {},
      completedSections: []
    };
    
    await saveSessions(sessions);
    res.json({ sessionId, status: 'created' });
  } catch (error) {
    console.error('Error creating session:', error);
    res.status(500).json({ error: 'Failed to create session' });
  }
});

app.get('/api/session/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const sessions = await loadSessions();
    const session = sessions[sessionId];
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    
    res.json(session);
  } catch (error) {
    console.error('Error retrieving session:', error);
    res.status(500).json({ error: 'Failed to retrieve session' });
  }
});

app.put('/api/session/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { data, completedSections, status } = req.body;
    const sessions = await loadSessions();
    
    if (!sessions[sessionId]) {
      return res.status(404).json({ error: 'Session not found' });
    }
    
    sessions[sessionId] = {
      ...sessions[sessionId],
      data: { ...sessions[sessionId].data, ...data },
      completedSections: completedSections || sessions[sessionId].completedSections,
      status: status || sessions[sessionId].status,
      lastUpdated: new Date().toISOString()
    };
    
    await saveSessions(sessions);
    res.json({ status: 'updated' });
  } catch (error) {
    console.error('Error updating session:', error);
    res.status(500).json({ error: 'Failed to update session' });
  }
});

app.post('/api/submission/complete', async (req, res) => {
  try {
    const { sessionId } = req.body;
    const sessions = await loadSessions();
    const session = sessions[sessionId];
    
    if (!session) {
      return res.status(404).json({ error: 'Session not found' });
    }
    
    const submissionId = uuidv4();
    const submission = {
      id: submissionId,
      sessionId,
      timestamp: new Date().toISOString(),
      status: 'completed',
      ...session.data
    };
    
    const csvWriter = createCsvWriter({
      path: RESPONSES_FILE,
      header: [
        { id: 'id', title: 'ID' },
        { id: 'sessionId', title: 'Session ID' },
        { id: 'timestamp', title: 'Timestamp' },
        { id: 'status', title: 'Status' },
        { id: 'companyName', title: 'Company Name' },
        { id: 'industry', title: 'Industry' },
        { id: 'stage', title: 'Stage' },
        { id: 'foundedYear', title: 'Founded Year' },
        { id: 'employeeCount', title: 'Employee Count' },
        { id: 'location', title: 'Location' },
        { id: 'website', title: 'Website' },
        { id: 'contactName', title: 'Contact Name' },
        { id: 'contactEmail', title: 'Contact Email' },
        { id: 'contactPhone', title: 'Contact Phone' },
        { id: 'contactRole', title: 'Contact Role' },
        { id: 'fundingStage', title: 'Funding Stage' },
        { id: 'fundingAmount', title: 'Funding Amount' },
        { id: 'investors', title: 'Investors' },
        { id: 'revenueStage', title: 'Revenue Stage' },
        { id: 'monthlyRevenue', title: 'Monthly Revenue' },
        { id: 'businessModel', title: 'Business Model' },
        { id: 'targetMarket', title: 'Target Market' },
        { id: 'competitiveAdvantage', title: 'Competitive Advantage' },
        { id: 'challenges', title: 'Current Challenges' },
        { id: 'goals', title: 'Goals' },
        { id: 'timeline', title: 'Timeline' },
        { id: 'additionalInfo', title: 'Additional Information' }
      ],
      append: true
    });
    
    await csvWriter.writeRecords([submission]);
    
    sessions[sessionId].status = 'completed';
    await saveSessions(sessions);
    
    res.json({ submissionId, status: 'completed' });
  } catch (error) {
    console.error('Error completing submission:', error);
    res.status(500).json({ error: 'Failed to complete submission' });
  }
});

app.get('/api/submissions', async (req, res) => {
  try {
    const submissions = [];
    createReadStream(RESPONSES_FILE)
      .pipe(csv())
      .on('data', (data) => submissions.push(data))
      .on('end', () => {
        res.json(submissions);
      });
  } catch (error) {
    console.error('Error retrieving submissions:', error);
    res.status(500).json({ error: 'Failed to retrieve submissions' });
  }
});

app.listen(PORT, async () => {
  await initializeDataFiles();
  console.log(`Server running on port ${PORT}`);
});