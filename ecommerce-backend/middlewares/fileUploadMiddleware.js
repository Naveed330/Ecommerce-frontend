const multer = require('multer');

const maxFileSize = Number(process.env.MAX_UPLOAD_SIZE_BYTES || 52428800);

module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxFileSize },
});