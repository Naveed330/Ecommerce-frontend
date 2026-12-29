const { sendEmail } = require('./emailService');

const memoryQueue = [];
let isProcessing = false;

function getRedisQueueKey() {
  return process.env.REDIS_EMAIL_QUEUE_KEY || 'email:jobs';
}

function shouldLogQueueEvents() {
  return process.env.EMAIL_QUEUE_LOG_EVENTS === 'true';
}

function logQueueEvent(message, payload = null) {
  if (!shouldLogQueueEvents()) return;
  if (payload) {
    console.log(`[email-queue] ${message}`, payload);
    return;
  }
  console.log(`[email-queue] ${message}`);
}

function canUseRedisQueue() {
  return process.env.EMAIL_QUEUE_PROVIDER === 'redis' && Boolean(process.env.REDIS_URL);
}

async function enqueueToRedis(job) {
  try {
    const { createClient } = require('redis');
    const client = createClient({ url: process.env.REDIS_URL });
    await client.connect();
    await client.rPush(getRedisQueueKey(), JSON.stringify(job));
    await client.quit();
    logQueueEvent('Enqueued job in Redis', { queue: getRedisQueueKey(), to: job.to, subject: job.subject });
    return true;
  } catch (error) {
    console.error('Redis email queue unavailable, falling back to in-memory queue:', error.message);
    return false;
  }
}

async function processMemoryQueue() {
  if (isProcessing) return;
  isProcessing = true;

  try {
    while (memoryQueue.length > 0) {
      const job = memoryQueue.shift();
      try {
        await sendEmail(job);
        logQueueEvent('Processed job from memory queue', { to: job.to, subject: job.subject });
      } catch (error) {
        console.error('Send email from memory queue failed:', error.message);
      }
    }
  } finally {
    isProcessing = false;
  }
}

async function enqueueEmail(job) {
  if (!job || !job.to || !job.subject || !job.html) {
    throw new Error('Invalid email job payload');
  }

  if (canUseRedisQueue()) {
    const sentToRedis = await enqueueToRedis(job);
    if (sentToRedis) {
      return { queued: true, provider: 'redis' };
    }
  }

  memoryQueue.push(job);
  logQueueEvent('Queued job in memory queue', { to: job.to, subject: job.subject });
  setImmediate(() => {
    processMemoryQueue().catch((error) => {
      console.error('Process memory email queue failed:', error.message);
    });
  });

  return { queued: true, provider: 'memory' };
}

async function processRedisEmailQueueOnce({ timeoutSeconds = 5 } = {}) {
  if (!process.env.REDIS_URL) {
    throw new Error('REDIS_URL is required to consume Redis email queue');
  }

  const { createClient } = require('redis');
  const client = createClient({ url: process.env.REDIS_URL });

  await client.connect();

  try {
    const result = await client.blPop(getRedisQueueKey(), timeoutSeconds);
    if (!result || !result.element) {
      return { processed: false, reason: 'empty' };
    }

    let job;
    try {
      job = JSON.parse(result.element);
    } catch (parseError) {
      console.error('Invalid email job JSON in Redis queue:', parseError.message);
      return { processed: false, reason: 'invalid_job' };
    }

    await sendEmail(job);
    logQueueEvent('Processed job from Redis queue', { queue: getRedisQueueKey(), to: job.to, subject: job.subject });
    return { processed: true, provider: 'redis' };
  } finally {
    await client.quit();
  }
}

module.exports = {
  enqueueEmail,
  processRedisEmailQueueOnce,
  getRedisQueueKey,
};
