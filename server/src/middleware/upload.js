const multer = require('multer');
const cloudinary = require('../config/cloudinary');
const streamifier = require('streamifier');
const ApiError = require('../utils/ApiError');
const { ALLOWED_FILE_MIMES, MAX_FILE_SIZE } = require('../utils/constants');

// Multer memory storage (files stored in buffer, then uploaded to Cloudinary)
const storage = multer.memoryStorage();

// File filter - validate file types
const fileFilter = (req, file, cb) => {
  if (ALLOWED_FILE_MIMES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      ApiError.badRequest(
        `File type '${file.mimetype}' is not allowed. Accepted: PDF, JPEG, PNG, WebP, DOCX`
      ),
      false
    );
  }
};

// Multer upload instance
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
});

/**
 * Upload file buffer to Cloudinary
 * @param {Buffer} buffer - File buffer from multer
 * @param {Object} options - Cloudinary upload options
 * @returns {Promise<Object>} Cloudinary upload result
 */
const uploadToCloudinary = (buffer, options = {}) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: 'college-notes',
        resource_type: 'auto',
        ...options,
      },
      (error, result) => {
        if (error) {
          reject(ApiError.internal(`File upload failed: ${error.message}`));
        } else {
          resolve(result);
        }
      }
    );

    streamifier.createReadStream(buffer).pipe(uploadStream);
  });
};

/**
 * Delete file from Cloudinary
 * @param {string} publicId - Cloudinary public ID
 * @param {string} resourceType - Resource type (image, raw, video)
 */
const deleteFromCloudinary = async (publicId, resourceType = 'auto') => {
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
  } catch (error) {
    // Log but don't throw - deletion failure shouldn't break the flow
    console.error(`Failed to delete file from Cloudinary: ${error.message}`);
  }
};

/**
 * Determine file type from mimetype
 */
const getFileType = (mimetype) => {
  if (mimetype === 'application/pdf') return 'pdf';
  if (mimetype.startsWith('image/')) return 'image';
  if (mimetype.includes('wordprocessingml')) return 'docx';
  return 'pdf';
};

module.exports = {
  upload,
  uploadToCloudinary,
  deleteFromCloudinary,
  getFileType,
};
