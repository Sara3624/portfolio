const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const nodemailer = require('nodemailer');
require('dotenv').config();

const app = express();

// Middleware
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/portfolio', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
}).then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('❌ MongoDB error:', err));

// ─── SCHEMAS ────────────────────────────────────────────────────────────────

const contactSchema = new mongoose.Schema({
  name:    { type: String, required: true, trim: true },
  email:   { type: String, required: true, lowercase: true, trim: true },
  subject: { type: String, required: true, trim: true },
  message: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
  read: { type: Boolean, default: false }
});

const projectSchema = new mongoose.Schema({
  title:       { type: String, required: true },
  description: { type: String, required: true },
  longDesc:    { type: String },
  tags:        [String],
  image:       { type: String },
  liveUrl:     { type: String },
  githubUrl:   { type: String },
  featured:    { type: Boolean, default: false },
  order:       { type: Number, default: 0 },
  createdAt:   { type: Date, default: Date.now }
});

const skillSchema = new mongoose.Schema({
  name:     { type: String, required: true },
  level:    { type: Number, min: 0, max: 100, default: 80 },
  category: { type: String, enum: ['frontend', 'backend', 'database', 'devops', 'other'], default: 'other' },
  icon:     { type: String }
});

const Contact = mongoose.model('Contact', contactSchema);
const Project = mongoose.model('Project', projectSchema);
const Skill   = mongoose.model('Skill', skillSchema);

// ─── ROUTES ─────────────────────────────────────────────────────────────────

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'ok', timestamp: new Date() }));

// Contact Form
app.post('/api/contact', async (req, res) => {
  try {
    const { name, email, subject, message } = req.body;
    if (!name || !email || !subject || !message)
      return res.status(400).json({ error: 'All fields are required' });

    const contact = new Contact({ name, email, subject, message });
    await contact.save();

    // Optional email notification
    if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
      });
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: process.env.EMAIL_USER,
        subject: `Portfolio Contact: ${subject}`,
        html: `<h3>New message from ${name} (${email})</h3><p>${message}</p>`
      });
    }

    res.status(201).json({ success: true, message: 'Message sent successfully!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error. Please try again.' });
  }
});

// Projects CRUD
app.get('/api/projects', async (req, res) => {
  try {
    const { featured } = req.query;
    const filter = featured === 'true' ? { featured: true } : {};
    const projects = await Project.find(filter).sort({ order: 1, createdAt: -1 });
    res.json(projects);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.get('/api/projects/:id', async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ error: 'Project not found' });
    res.json(project);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/projects', async (req, res) => {
  try {
    const project = new Project(req.body);
    await project.save();
    res.status(201).json(project);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// Skills
app.get('/api/skills', async (req, res) => {
  try {
    const skills = await Skill.find().sort({ category: 1, level: -1 });
    res.json(skills);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

app.post('/api/skills', async (req, res) => {
  try {
    const skill = new Skill(req.body);
    await skill.save();
    res.status(201).json(skill);
  } catch (err) { res.status(400).json({ error: err.message }); }
});

// Seed demo data
app.post('/api/seed', async (req, res) => {
  try {
    await Project.deleteMany({});
    await Skill.deleteMany({});

    await Project.insertMany([
      { title: 'E-Commerce Platform', description: 'Full-stack shopping app with payment integration', longDesc: 'Built with React, Node.js, MongoDB and Stripe payments. Features real-time inventory, admin dashboard, and order tracking.', tags: ['React', 'Node.js', 'MongoDB', 'Stripe'], featured: true, order: 1, liveUrl: '#', githubUrl: '#' },
      { title: 'Real-Time Chat App', description: 'WebSocket-powered messaging with rooms & auth', longDesc: 'Socket.io based chat with JWT auth, message persistence, typing indicators, and file sharing.', tags: ['Socket.io', 'Express', 'React', 'JWT'], featured: true, order: 2, liveUrl: '#', githubUrl: '#' },
      { title: 'Task Management SaaS', description: 'Drag-and-drop project boards with team collaboration', longDesc: 'Kanban boards, team workspaces, real-time updates, analytics dashboard, and Slack integration.', tags: ['React', 'Redux', 'Node.js', 'PostgreSQL'], featured: false, order: 3, liveUrl: '#', githubUrl: '#' },
      { title: 'AI Content Generator', description: 'GPT-powered blog & social media content tool', longDesc: 'OpenAI integration for generating SEO-optimized content with scheduling and multi-platform publishing.', tags: ['Python', 'React', 'OpenAI', 'MongoDB'], featured: false, order: 4, liveUrl: '#', githubUrl: '#' },
    ]);

    await Skill.insertMany([
      { name: 'React.js',    level: 92, category: 'frontend' },
      { name: 'TypeScript',  level: 85, category: 'frontend' },
      { name: 'CSS/Tailwind',level: 88, category: 'frontend' },
      { name: 'Node.js',     level: 90, category: 'backend'  },
      { name: 'Express.js',  level: 88, category: 'backend'  },
      { name: 'REST APIs',   level: 92, category: 'backend'  },
      { name: 'MongoDB',     level: 85, category: 'database' },
      { name: 'PostgreSQL',  level: 78, category: 'database' },
      { name: 'Redis',       level: 72, category: 'database' },
      { name: 'Docker',      level: 75, category: 'devops'   },
      { name: 'AWS',         level: 70, category: 'devops'   },
      { name: 'Git/CI-CD',   level: 88, category: 'devops'   },
    ]);

    res.json({ success: true, message: 'Database seeded with demo data!' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
