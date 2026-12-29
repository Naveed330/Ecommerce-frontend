const path = require('path');
const { randomUUID } = require('crypto');
const {
  DeleteObjectCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  S3Client,
} = require('@aws-sdk/client-s3');

function getStorageConfig() {
  const config = {
    endpoint: process.env.MINIO_ENDPOINT,
    accessKeyId: process.env.MINIO_ACCESS_KEY,
    secretAccessKey: process.env.MINIO_SECRET_KEY,
    publicUrl: process.env.MINIO_PUBLIC_URL,
    bucket: process.env.MINIO_BUCKET,
  };
  const missing = Object.entries(config).filter(([, value]) => !value).map(([key]) => key);

  if (missing.length) {
    throw new Error(`Missing MinIO configuration: ${missing.join(', ')}`);
  }

  return config;
}

let publicReadPolicyPromise;

async function ensurePublicReadPolicy() {
  if (process.env.MINIO_PUBLIC_READ !== 'true') return;
  if (publicReadPolicyPromise) return publicReadPolicyPromise;

  const config = getStorageConfig();
  const policy = {
    Version: '2012-10-17',
    Statement: [{
      Effect: 'Allow',
      Principal: '*',
      Action: ['s3:GetObject'],
      Resource: [`arn:aws:s3:::${config.bucket}/*`],
    }],
  };

  publicReadPolicyPromise = getS3Client().send(new PutBucketPolicyCommand({
    Bucket: config.bucket,
    Policy: JSON.stringify(policy),
  })).catch((error) => {
    publicReadPolicyPromise = undefined;
    throw new Error(`Could not configure public MinIO reads: ${error.message}`);
  });

  return publicReadPolicyPromise;
}

function getS3Client() {
  const config = getStorageConfig();
  return new S3Client({
    region: process.env.MINIO_REGION || 'us-east-1',
    endpoint: config.endpoint,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    forcePathStyle: true,
  });
}

function buildPublicUrl(publicUrl, bucket, key) {
  return `${publicUrl.replace(/\/$/, '')}/${bucket}/${key.split('/').map(encodeURIComponent).join('/')}`;
}

async function uploadFile(file, folder = 'uploads') {
  if (!file) return null;

  const config = getStorageConfig();
  await ensurePublicReadPolicy();
  const extension = path.extname(file.originalname || '').toLowerCase();
  const key = `${folder.replace(/^\/+|\/+$/g, '')}/${randomUUID()}${extension}`;

  await getS3Client().send(new PutObjectCommand({
    Bucket: config.bucket,
    Key: key,
    Body: file.buffer,
    ContentType: file.mimetype || 'application/octet-stream',
    ContentLength: file.size,
  }));

  return {
    key,
    url: buildPublicUrl(config.publicUrl, config.bucket, key),
    contentType: file.mimetype || 'application/octet-stream',
    size: file.size,
    originalName: file.originalname,
  };
}

async function deleteFile(key) {
  if (!key) return;
  const config = getStorageConfig();
  await getS3Client().send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key }));
}

module.exports = { uploadFile, deleteFile, ensurePublicReadPolicy };