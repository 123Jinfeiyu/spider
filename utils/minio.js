const Minio = require('minio');
const fs = require('fs');
const path = require('path');
const config = require('../config');

// 创建MinIO客户端
const minioClient = new Minio.Client({
  endPoint: config.minio.endPoint,
  port: config.minio.port,
  useSSL: config.minio.useSSL,
  accessKey: config.minio.accessKey,
  secretKey: config.minio.secretKey
});

// 检查存储桶是否存在，如果不存在则创建
async function ensureBucketExists() {
  try {
    const exists = await minioClient.bucketExists(config.minio.bucketName);
    if (!exists) {
      await minioClient.makeBucket(config.minio.bucketName, 'us-east-1');
      console.log(`Bucket '${config.minio.bucketName}' created successfully`);
    }
  } catch (error) {
    console.error('Error ensuring bucket exists:', error);
    throw error;
  }
}

// 上传文件到MinIO
async function uploadFile(filePath, objectName) {
  try {
    await ensureBucketExists();
    
    const metaData = {
      'Content-Type': getContentType(objectName)
    };
    
    await minioClient.fPutObject(config.minio.bucketName, objectName, filePath, metaData);
    console.log(`File '${filePath}' uploaded successfully as '${objectName}'`);
    
    // 生成预签名URL
    const url = await minioClient.presignedGetObject(config.minio.bucketName, objectName, 3600 * 24 * 7); // 7天有效期
    
    return {
      bucketName: config.minio.bucketName,
      objectName: objectName,
      url: url
    };
  } catch (error) {
    console.error('Error uploading file to MinIO:', error);
    throw error;
  }
}

// 从MinIO下载文件
async function downloadFile(objectName, filePath) {
  try {
    await minioClient.fGetObject(config.minio.bucketName, objectName, filePath);
    console.log(`File '${objectName}' downloaded successfully to '${filePath}'`);
    return filePath;
  } catch (error) {
    console.error('Error downloading file from MinIO:', error);
    throw error;
  }
}

// 获取文件内容类型
function getContentType(filename) {
  const ext = path.extname(filename).toLowerCase();
  switch (ext) {
    case '.mp4':
      return 'video/mp4';
    case '.avi':
      return 'video/x-msvideo';
    case '.mov':
      return 'video/quicktime';
    case '.wmv':
      return 'video/x-ms-wmv';
    case '.flv':
      return 'video/x-flv';
    case '.webm':
      return 'video/webm';
    default:
      return 'application/octet-stream';
  }
}

// 删除MinIO中的文件
async function deleteFile(objectName) {
  try {
    await minioClient.removeObject(config.minio.bucketName, objectName);
    console.log(`File '${objectName}' deleted successfully from MinIO`);
  } catch (error) {
    console.error('Error deleting file from MinIO:', error);
    throw error;
  }
}

module.exports = {
  minioClient,
  ensureBucketExists,
  uploadFile,
  downloadFile,
  deleteFile,
  getContentType
};