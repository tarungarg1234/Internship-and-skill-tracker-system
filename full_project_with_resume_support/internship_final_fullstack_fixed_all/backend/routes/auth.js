// backend/routes/auth.js
const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

// list users (admin only)
const { authenticateJWT, authorizeRoles } = require('../middleware/auth');
router.get('/users', authenticateJWT, authorizeRoles('admin'), async (req, res) => {
  try {
    // include lastLogin and createdAt but hide password
    // Do not return admin accounts in this list for security/audit reasons
    const users = await User.find({ role: { $ne: 'admin' } }).select('-password');
    return res.json(users.map(u => ({
      _id: u._id,
      name: u.name,
      email: u.email,
      role: u.role,
      createdAt: u.createdAt,
      lastLogin: u.lastLogin || null
    })));
  } catch (err) {
    console.error('users list error', err);
    if (!res.headersSent) return res.status(500).json({ error: 'server' });
  }
});

// register (signup)
router.post('/register', async (req, res) => {
  try {
    const { name, email, role, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'name, email and password required' });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return res.status(400).json({ error: 'email already registered' });

    // create user (password hashing handled by pre-save hook)
    const user = await User.create({
      name,
      email: email.toLowerCase(),
      role: role || 'student',
      password
    });

    const payload = { userId: user._id.toString(), role: user.role, name: user.name, email: user.email };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    // send response and immediately return
    res.status(201).json({ token, user: payload });
    // return to ensure no further res.* executed in this request handler
    // (emails are sent asynchronously below)
    // Note: do NOT try to send another response after this point
    (async () => {
      try {
        if (!global.transporter) {
          console.warn('transporter not configured — skipping signup email');
          return;
        }
        const info = await global.transporter.sendMail({
          from: process.env.SIGNUP_FROM || process.env.SMTP_USER,
          to: user.email,
          subject: 'Welcome to MyApp!',
          text: `Hello ${user.name || ''},\n\nThank you for signing up.`
        });
        console.log('Signup email sent (non-fatal):', info && info.messageId ? info.messageId : info);
        if (typeof require('nodemailer').getTestMessageUrl === 'function') {
          console.log('Preview URL:', require('nodemailer').getTestMessageUrl(info));
        }
      } catch (mailErr) {
        console.error('Signup email error (non-fatal):', mailErr);
      }
    })();
    return;
  } catch (err) {
    console.error('register error', err);
    if (!res.headersSent) return res.status(500).json({ error: 'server error' });
    // if headers already sent, we only log the error (can't send another response)
  }
});

// login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'email and password required' });

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(404).json({ error: 'user not found' });

    const isMatch = await user.comparePassword(password);
    if (!isMatch) return res.status(401).json({ error: 'invalid credentials' });

    const payload = { userId: user._id.toString(), role: user.role, name: user.name, email: user.email };
    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

    res.json({ token, user: payload });
    // mark lastLogin timestamp (best-effort, don't block response)
    (async () => {
      try {
        user.lastLogin = new Date();
        await user.save();
      } catch (e) {
        console.warn('failed to update lastLogin', e);
      }
    })();

    // send login notification email (non-blocking)
    (async () => {
      try {
        if (!global.transporter) {
          console.warn('transporter not configured — skipping login email');
          return;
        }
        const info = await global.transporter.sendMail({
          from: process.env.LOGIN_FROM || process.env.SMTP_USER,
          to: user.email,
          subject: 'New Login to Your Account',
          text: `Hello ${user.name || ''},\n\nWe noticed a login to your account. If this wasn't you, please reset your password.`
        });
        console.log('Login email sent (non-fatal):', info && info.messageId ? info.messageId : info);
      } catch (mailErr) {
        console.error('Login email error (non-fatal):', mailErr);
      }
    })();
    return;
  } catch (err) {
    console.error('login error', err);
    if (!res.headersSent) return res.status(500).json({ error: 'server error' });
  }
});

module.exports = router;

// Delete user (admin only) - send email notification to removed user
router.delete('/users/:id', authenticateJWT, authorizeRoles('admin'), async (req, res) => {
  try {
    const userId = req.params.id;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: 'user not found' });

    // Prevent deleting admin accounts
    if (user.role === 'admin') return res.status(403).json({ error: 'cannot delete admin account' });

    // Prevent admin from deleting themselves
    if (req.user && String(req.user.userId) === String(userId)) return res.status(400).json({ error: 'cannot remove yourself' });

    // remove user
    await User.deleteOne({ _id: userId });

    // send removal email (best-effort)
    (async () => {
      try {
        if (!global.transporter) {
          console.warn('transporter not configured — skipping removal email');
          return;
        }
        const info = await global.transporter.sendMail({
          from: process.env.REMOVED_FROM || process.env.SMTP_USER,
          to: user.email,
          subject: 'Your account has been removed',
          text: `Hello ${user.name || ''},\n\nYour account on our platform has been removed by an administrator. If you think this is a mistake, please contact support.`
        });
        console.log('Removal email sent (non-fatal):', info && info.messageId ? info.messageId : info);
      } catch (mailErr) {
        console.error('Removal email error (non-fatal):', mailErr);
      }
    })();

    return res.json({ ok: true });
  } catch (err) {
    console.error('delete user error', err);
    return res.status(500).json({ error: 'server error' });
  }
});
