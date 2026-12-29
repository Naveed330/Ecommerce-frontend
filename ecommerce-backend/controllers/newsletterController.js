const mongoose = require('mongoose');

const NewsletterSubscriber = require('../models/NewsletterSubscriber');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function subscribe(req, res) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ message: 'A valid email address is required' });
    }

    const source = String(req.body?.source || 'landing-page').trim().slice(0, 60);
    const existing = await NewsletterSubscriber.findOne({ email });
    if (existing?.status === 'SUBSCRIBED') {
      return res.status(200).json({ message: 'You are already subscribed' });
    }

    if (existing) {
      existing.status = 'SUBSCRIBED';
      existing.source = source;
      await existing.save();
    } else {
      await NewsletterSubscriber.create({ email, source });
    }

    return res.status(201).json({ message: 'Subscribed successfully' });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(200).json({ message: 'You are already subscribed' });
    }
    console.error('Newsletter subscribe error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function listSubscribers(req, res) {
  try {
    const page = Math.max(Number.parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 100);
    const filter = {};
    if (['SUBSCRIBED', 'UNSUBSCRIBED'].includes(req.query.status)) filter.status = req.query.status;
    const search = String(req.query.search || '').trim();
    if (search) {
      filter.email = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
    }

    const [subscribers, total] = await Promise.all([
      NewsletterSubscriber.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      NewsletterSubscriber.countDocuments(filter),
    ]);

    return res.status(200).json({
      count: subscribers.length,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      subscribers,
    });
  } catch (error) {
    console.error('List newsletter subscribers error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function deleteSubscriber(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid subscriber ID' });
    }
    const deleted = await NewsletterSubscriber.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Subscriber not found' });
    return res.status(200).json({ message: 'Subscriber deleted successfully' });
  } catch (error) {
    console.error('Delete newsletter subscriber error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = { subscribe, listSubscribers, deleteSubscriber };
