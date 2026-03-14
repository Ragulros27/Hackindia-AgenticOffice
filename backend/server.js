require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const connectDB = require('./config/db');
const seed = require('./seed');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST', 'PUT', 'DELETE'] },
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Routes
const agentRoutes = require('./routes/agents');
const workflowRoutes = require('./routes/workflows');
const executionRoutes = require('./routes/executions');

app.use('/api/agents', agentRoutes);
app.use('/api/workflows', workflowRoutes);
app.use('/api/executions', executionRoutes(io));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Socket.IO connection handler
io.on('connection', (socket) => {
  console.log('🔌 Client connected:', socket.id);
  socket.on('disconnect', () => {
    console.log('🔌 Client disconnected:', socket.id);
  });
});

// Start server
const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();

  // Auto-seed on first run
  const Agent = require('./models/Agent');
  const count = await Agent.countDocuments();
  if (count === 0) {
    console.log('📦 No agents found, seeding database...');
    await seed();
  }

  server.listen(PORT, () => {
    console.log(`\n🚀 AgenticOffice Backend running on http://localhost:${PORT}`);
    console.log(`📡 Socket.IO ready for real-time updates`);
    console.log(`📋 API Endpoints:`);
    console.log(`   GET    /api/agents`);
    console.log(`   GET    /api/workflows`);
    console.log(`   POST   /api/executions/run`);
    console.log(`   GET    /api/executions`);
    console.log(`   POST   /api/executions/:id/approve`);
    console.log(`   GET    /api/executions/audit/all\n`);
  });
}

start().catch(err => {
  console.error('Failed to start:', err);
  process.exit(1);
});
