// 配置文件
module.exports = {
  // 服务器配置
  server: {
    port: 3000,
    host: '0.0.0.0'
  },
  
  // MinIO配置
  minio: {
    endPoint: '127.0.0.1',
    port: 9000,
    useSSL: false,
    accessKey: 'minioadmin',
    secretKey: 'minioadmin',
    bucketName: 'aaa'
  },
  
  // Whisper API配置
  whisper: {
    apiUrl: 'https://api.openai.com/v1/audio/transcriptions', // 示例URL，实际需要替换为购买的API接口
    apiKey: 'your-whisper-api-key', // 需要替换为实际的API密钥
    model: 'whisper-1'
  },
  
  // LLM API配置
  llm: {
    apiUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', // 示例URL，实际需要替换为购买的API接口
    apiKey: 'sk-12aa3ad61301458c80b839736224a856', // 需要替换为实际的API密钥
    model: 'qwen-plus' // 示例模型，实际需要替换为购买的模型
  },
  
  // 数据库配置
  database: {
    path: './video_processing.db'
  },
  
  // 视频处理配置
  video: {
    tempDir: './temp',
    outputDir: './output',
    // 无意义填充词列表
    fillerWords: ['呃', '那个', '就是', '嗯', '啊', '哦', '哎', '这个']
  }
};