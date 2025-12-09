const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const config = require('./config');
const db = require('./utils/db');
const { uploadFile, downloadFile } = require('./utils/minio');
const { transcribeVideoWithWhisper, analyzeTranscriptWithLLM } = require('./utils/api');
const { editVideo, getVideoDuration, ensureDirectoriesExist } = require('./utils/video');

// 创建Express应用
const app = express();

// 配置中间件
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 配置multer用于文件上传
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    ensureDirectoriesExist();
    cb(null, config.video.tempDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = uuidv4();
    cb(null, `${uniqueSuffix}-${file.originalname}`);
  }
});

const upload = multer({ storage: storage });

// 初始化函数
async function initialize() {
  try {
    // 连接数据库
    await db.connect();
    
    // 确保临时目录和输出目录存在
    ensureDirectoriesExist();
    
    console.log('Application initialized successfully');
  } catch (error) {
    console.error('Error initializing application:', error);
    process.exit(1);
  }
}

// API路由

// 健康检查
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Video processing service is running' });
});

// 视频处理API
app.post('/api/video/process', upload.single('video'), async (req, res) => {
  try {
    // 创建任务ID
    const taskId = uuidv4();
    
    // 记录任务开始
    await db.run(
      'INSERT INTO video_tasks (id, status) VALUES (?, ?)',
      [taskId, 'processing']
    );
    
    // 获取上传的视频文件信息
    const videoFile = req.file;
    const inputPath = videoFile.path;
    const originalFileName = videoFile.originalname;
    
    // 上传原始视频到MinIO
    const originalObjectName = `original/${taskId}/${path.basename(inputPath)}`;
    const originalUploadResult = await uploadFile(inputPath, originalObjectName);
    
    // 记录原始视频文件信息到数据库
    await db.run(
      'INSERT INTO video_files (id, task_id, file_name, file_path, bucket_name, file_size, content_type, is_original) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [uuidv4(), taskId, originalFileName, originalUploadResult.objectName, originalUploadResult.bucketName, videoFile.size, videoFile.mimetype, true]
    );
    
    // 1. 使用Whisper进行语音转文字
    const transcriptData = await transcribeVideoWithWhisper(inputPath);
    
    // 记录转录结果到数据库
    await db.run(
      'INSERT INTO video_transcriptions (id, task_id, transcript, segments) VALUES (?, ?, ?, ?)',
      [uuidv4(), taskId, JSON.stringify(transcriptData.text), JSON.stringify(transcriptData.segments)]
    );
    
    // 2. 使用LLM分析转录文本
    const llmAnalysisResult = await analyzeTranscriptWithLLM(transcriptData);
    const analysis = JSON.parse(llmAnalysisResult);
    
    // 记录需要删除的片段到数据库
    for (const segment of analysis.segmentsToRemove) {
      await db.run(
        'INSERT INTO video_edits (id, task_id, segment_index, start_time, end_time, action, reason) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [uuidv4(), taskId, null, segment.start, segment.end, 'remove', segment.reason]
      );
    }
    
    // 3. 编辑视频
    const outputFileName = `processed-${path.basename(originalFileName)}`;
    const outputPath = path.join(config.video.outputDir, outputFileName);
    const processedVideoPath = await editVideo(inputPath, outputPath, analysis.segmentsToKeep);
    
    // 4. 上传处理后的视频到MinIO
    const processedObjectName = `processed/${taskId}/${outputFileName}`;
    const processedUploadResult = await uploadFile(processedVideoPath, processedObjectName);
    
    // 记录处理后的视频文件信息到数据库
    const processedFileId = uuidv4();
    await db.run(
      'INSERT INTO video_files (id, task_id, file_name, file_path, bucket_name, file_size, content_type, is_original) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [processedFileId, taskId, outputFileName, processedUploadResult.objectName, processedUploadResult.bucketName, fs.statSync(processedVideoPath).size, videoFile.mimetype, false]
    );
    
    // 更新任务状态为完成
    await db.run(
      'UPDATE video_tasks SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      ['completed', taskId]
    );
    
    // 记录处理结果
    await db.run(
      'INSERT INTO processing_results (id, task_id, result_video_id, processing_time, summary) VALUES (?, ?, ?, ?, ?)',
      [uuidv4(), taskId, processedFileId, Math.round(transcriptData.duration), JSON.stringify({ segmentsKept: analysis.segmentsToKeep.length, segmentsRemoved: analysis.segmentsToRemove.length })]
    );
    
    // 删除临时文件
    fs.unlinkSync(inputPath);
    fs.unlinkSync(processedVideoPath);
    
    // 返回处理结果
    res.json({
      success: true,
      taskId: taskId,
      originalVideoUrl: originalUploadResult.url,
      processedVideoUrl: processedUploadResult.url,
      analysis: analysis
    });
  } catch (error) {
    console.error('Error processing video:', error);
    
    // 更新任务状态为失败
    if (taskId) {
      await db.run(
        'UPDATE video_tasks SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
        ['failed', taskId]
      );
    }
    
    res.status(500).json({
      success: false,
      message: 'Error processing video',
      error: error.message
    });
  }
});

// 获取任务状态API
app.get('/api/video/task/:taskId', async (req, res) => {
  try {
    const taskId = req.params.taskId;
    
    // 获取任务信息
    const task = await db.get(
      'SELECT * FROM video_tasks WHERE id = ?',
      [taskId]
    );
    
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found' });
    }
    
    // 获取视频文件信息
    const videoFiles = await db.all(
      'SELECT * FROM video_files WHERE task_id = ?',
      [taskId]
    );
    
    // 获取转录信息
    const transcription = await db.get(
      'SELECT * FROM video_transcriptions WHERE task_id = ?',
      [taskId]
    );
    
    // 获取编辑信息
    const edits = await db.all(
      'SELECT * FROM video_edits WHERE task_id = ?',
      [taskId]
    );
    
    // 获取处理结果
    const result = await db.get(
      'SELECT * FROM processing_results WHERE task_id = ?',
      [taskId]
    );
    
    res.json({
      success: true,
      task: task,
      videoFiles: videoFiles,
      transcription: transcription,
      edits: edits,
      result: result
    });
  } catch (error) {
    console.error('Error getting task status:', error);
    res.status(500).json({ success: false, message: 'Error getting task status', error: error.message });
  }
});

// 启动服务器
async function startServer() {
  try {
    await initialize();
    
    const server = app.listen(config.server.port, config.server.host, () => {
      console.log(`Video processing service listening at http://${config.server.host}:${config.server.port}`);
    });
    
    // 优雅关闭
    process.on('SIGTERM', () => {
      console.log('SIGTERM received, shutting down...');
      server.close(() => {
        console.log('Server closed');
        db.close();
        process.exit(0);
      });
    });
    
    process.on('SIGINT', () => {
      console.log('SIGINT received, shutting down...');
      server.close(() => {
        console.log('Server closed');
        db.close();
        process.exit(0);
      });
    });
  } catch (error) {
    console.error('Error starting server:', error);
    process.exit(1);
  }
}

// 启动应用
startServer();