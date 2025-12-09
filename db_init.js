const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// 创建数据库连接
const dbPath = path.join(__dirname, 'video_processing.db');
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error connecting to database:', err);
  } else {
    console.log('Connected to SQLite database');
  }
});

// 创建视频任务表
db.run(`
  CREATE TABLE IF NOT EXISTS video_tasks (
    id TEXT PRIMARY KEY,
    status TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`, (err) => {
  if (err) {
    console.error('Error creating video_tasks table:', err);
  } else {
    console.log('Created video_tasks table');
  }
});

// 创建视频文件表
db.run(`
  CREATE TABLE IF NOT EXISTS video_files (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    bucket_name TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    content_type TEXT NOT NULL,
    is_original BOOLEAN NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES video_tasks(id)
  )
`, (err) => {
  if (err) {
    console.error('Error creating video_files table:', err);
  } else {
    console.log('Created video_files table');
  }
});

// 创建视频转录表
db.run(`
  CREATE TABLE IF NOT EXISTS video_transcriptions (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    transcript TEXT NOT NULL,
    segments TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES video_tasks(id)
  )
`, (err) => {
  if (err) {
    console.error('Error creating video_transcriptions table:', err);
  } else {
    console.log('Created video_transcriptions table');
  }
});

// 创建视频编辑表
db.run(`
  CREATE TABLE IF NOT EXISTS video_edits (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    segment_index INTEGER NOT NULL,
    start_time REAL NOT NULL,
    end_time REAL NOT NULL,
    action TEXT NOT NULL,
    reason TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES video_tasks(id)
  )
`, (err) => {
  if (err) {
    console.error('Error creating video_edits table:', err);
  } else {
    console.log('Created video_edits table');
  }
});

// 创建处理结果表
db.run(`
  CREATE TABLE IF NOT EXISTS processing_results (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    result_video_id TEXT NOT NULL,
    processing_time INTEGER NOT NULL,
    summary TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES video_tasks(id),
    FOREIGN KEY (result_video_id) REFERENCES video_files(id)
  )
`, (err) => {
  if (err) {
    console.error('Error creating processing_results table:', err);
  } else {
    console.log('Created processing_results table');
  }
});

// 关闭数据库连接
db.close((err) => {
  if (err) {
    console.error('Error closing database:', err);
  } else {
    console.log('Database connection closed');
  }
});