require('dotenv').config();

const { processRedisEmailQueueOnce, getRedisQueueKey } = require('../services/emailQueueService');

async function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function runWorker() {
  if (!process.env.REDIS_URL) {
    console.error('REDIS_URL is required to run email queue worker');
    process.exit(1);
  }

  if (process.env.EMAIL_QUEUE_PROVIDER !== 'redis') {
    console.warn('EMAIL_QUEUE_PROVIDER is not set to redis. Worker will still attempt to consume Redis queue jobs.');
  }

  const queueKey = getRedisQueueKey();
  console.log(`Email queue worker started. Listening on Redis queue: ${queueKey}`);

  while (true) {
    try {
      const result = await processRedisEmailQueueOnce({ timeoutSeconds: 10 });
      if (result.processed) {
        console.log('Processed one email job from Redis queue');
      }
    } catch (error) {
      console.error('Email queue worker iteration failed:', error.message);
      await sleep(2000);
    }
  }
}

runWorker().catch((error) => {
  console.error('Email queue worker fatal error:', error);
  process.exit(1);
});
