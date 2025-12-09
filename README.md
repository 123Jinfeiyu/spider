# spider
这是一个AI应用可以语音转文字并过滤一些无效字段，讲错话的片段，比如说呃、那个、就是”等无意义填充词，以及重复啰嗦的句子，比如说有时候讲错之类的，最终输出一个完整的视频。
# 视频处理服务 (Video Processing Service)

## 项目概述

这是一个基于 Node.js 的视频处理服务，集成了 Whisper 语音转文字和大语言模型 (LLM) 分析功能，可以自动切除视频中的无意义片段，包括：

1. 没有讲话的片段
2. 包含无意义填充词的片段（如：呃、那个、就是等）
3. 重复啰嗦的句子或讲错话的片段

## 核心功能

- **视频上传**：支持上传视频文件到本地 MinIO 对象存储
- **语音转文字**：使用 Whisper 模型生成带时间戳的转录文本
- **文本分析**：使用大语言模型分析转录文本，识别需要删除的片段
- **视频编辑**：使用 FFmpeg 编辑视频，切除不需要的片段
- **结果输出**：返回处理后的视频下载链接和分析结果

## 技术栈

- **后端框架**：Express.js
- **对象存储**：MinIO
- **数据库**：SQLite3
- **视频处理**：FFmpeg
- **语音识别**：Whisper API
- **大语言模型**：通用 LLM API（可配置）

## 安装步骤

### 1. 安装依赖

```bash
npm install
```

### 2. 配置 MinIO

确保 MinIO 服务器正在运行：

```bash
cd spider
minio.exe server data --console-address :9001
```

默认配置：
- 地址：http://127.0.0.1:9000
- 控制台：http://127.0.0.1:9001
- 用户名：minioadmin
- 密码：minioadmin

### 3. 配置 API 密钥

编辑 `config.js` 文件，填入 Whisper 和 LLM API 的密钥：

```javascript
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
    bucketName: 'aaa' // 当前使用的bucket名称
  },
  
  // Whisper API配置
  whisper: {
    apiUrl: 'https://api.openai.com/v1/audio/transcriptions', // 示例URL，实际需要替换为购买的API接口
    apiKey: 'your-whisper-api-key', // 需要替换为实际的API密钥
    model: 'whisper-1'
  },
  
  // LLM API配置
  llm: {
    apiUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1', // 阿里云DashScope API
    apiKey: 'sk-12aa3ad61301458c80b839736224a856', // 需要替换为实际的API密钥
    model: 'qwen-plus' // 当前使用的模型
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
```

### 4. 初始化数据库

```bash
node db_init.js
```

### 5. 启动服务

```bash
node index.js
```

服务将在 `http://0.0.0.0:3000` 上运行。

## API 文档

### 健康检查

```
GET /health
```

响应示例：

```json
{
  "status": "ok",
  "message": "Video processing service is running"
}
```

### 视频处理

```
POST /api/video/process
```

参数：
- `video`: 视频文件（multipart/form-data）

响应示例：

```json
{
  "success": true,
  "taskId": "d4f5e6a7-b8c9-d0e1-f2a3-b4c5d6e7f8a9",
  "originalVideoUrl": "http://127.0.0.1:9000/videos/original/d4f5e6a7-b8c9-d0e1-f2a3-b4c5d6e7f8a9/video.mp4?X-Amz-Algorithm=AWS4-HMAC-SHA256&...",
  "processedVideoUrl": "http://127.0.0.1:9000/videos/processed/d4f5e6a7-b8c9-d0e1-f2a3-b4c5d6e7f8a9/processed-video.mp4?X-Amz-Algorithm=AWS4-HMAC-SHA256&...",
  "analysis": {
    "segmentsToKeep": [
      {
        "start": 0.0,
        "end": 10.5
      }
    ],
    "segmentsToRemove": [
      {
        "start": 10.5,
        "end": 15.2,
        "reason": "包含填充词'呃'"
      }
    ]
  }
}
```

### 上传示例（使用curl）：

Windows系统示例：
```bash
curl -X POST "http://localhost:3000/api/video/process" ^
     -F "video=@D:\path\to\your\video.mp4"
```

Linux/macOS系统示例：
```bash
curl -X POST "http://localhost:3000/api/video/process" \
     -F "video=@/path/to/your/video.mp4"
```

说明：
- `@D:\path\to\your\video.mp4` 是您本地视频文件的完整路径
- Windows系统使用反斜杠 `\` 作为路径分隔符
- Linux/macOS系统使用正斜杠 `/` 作为路径分隔符
- 请将示例路径替换为您实际视频文件的路径

### 获取任务状态

```
GET /api/video/task/:taskId
```

响应示例：

```json
{
  "success": true,
  "task": {
    "id": "d4f5e6a7-b8c9-d0e1-f2a3-b4c5d6e7f8a9",
    "status": "completed",
    "created_at": "2024-01-01T00:00:00.000Z",
    "updated_at": "2024-01-01T00:01:00.000Z"
  },
  "videoFiles": [...],
  "transcription": {...},
  "edits": [...],
  "result": {...}
}
```

## 数据存储

### 数据库表结构

- **video_tasks**：存储视频处理任务信息
- **video_files**：存储视频文件信息
- **video_transcriptions**：存储语音转文字结果
- **video_edits**：存储视频编辑片段信息
- **processing_results**：存储处理结果摘要

### 对象存储

视频文件存储在 MinIO 对象存储中，分为两个目录：
- `original/`：原始视频文件
- `processed/`：处理后的视频文件

当前使用的 bucket 名称为：`aaa`

## 配置说明

配置文件 `config.js` 包含以下主要配置项：

- **server**：服务器配置（端口、主机）
- **minio**：MinIO 对象存储配置
- **whisper**：Whisper API 配置
- **llm**：大语言模型 API 配置
- **database**：数据库配置
- **video**：视频处理配置（临时目录、输出目录、填充词列表）

## 注意事项

1. 确保 FFmpeg 已安装并添加到系统 PATH 中
2. 默认配置使用 Whisper API 接口，需要购买相应服务
3. 视频处理可能需要较长时间，取决于视频长度和服务器性能
4. 建议在服务器上使用 Nginx 或其他反向代理进行负载均衡

## 本地Whisper模型使用说明

### 安装步骤

#### Windows系统

1. **安装Python 3.8+**
   - 从[Python官网](https://www.python.org/downloads/)下载并安装Python 3.8或更高版本
   - 确保在安装过程中勾选"Add Python to PATH"

2. **安装Whisper和依赖**
   ```bash
   # 安装Whisper和FFmpeg依赖
   pip install openai-whisper ffmpeg-python
   
   # 安装FFmpeg
   # 从https://ffmpeg.org/download.html下载Windows版本
   # 解压后将bin目录添加到系统PATH
   ```

#### Linux系统

1. **安装Python 3.8+和依赖**
   ```bash
   # Ubuntu/Debian系统
   sudo apt update
   sudo apt install python3 python3-pip python3-venv ffmpeg
   
   # CentOS/RHEL系统
   sudo yum install python3 python3-pip python3-venv ffmpeg
   
   # Arch Linux系统
   sudo pacman -S python python-pip python-virtualenv ffmpeg
   ```

2. **创建虚拟环境（推荐）**
   ```bash
   # 创建虚拟环境
   python3 -m venv whisper_env
   
   # 激活虚拟环境
   source whisper_env/bin/activate
   
   # 升级pip
   pip install --upgrade pip
   ```

3. **安装Whisper和依赖**
   ```bash
   # 安装Whisper和FFmpeg依赖
   pip install openai-whisper ffmpeg-python
   ```

#### macOS系统

1. **安装Python 3.8+**
   ```bash
   # 使用Homebrew安装Python
   brew install python
   ```

2. **安装Whisper和依赖**
   ```bash
   # 安装Whisper和FFmpeg依赖
   pip3 install openai-whisper ffmpeg-python
   
   # 安装FFmpeg
   brew install ffmpeg
   ```

3. **使用本地Whisper模型**

   运行提供的演示脚本：
   
   - **Windows系统**：
     ```bash
     python whisper_demo.py
     ```
     
   - **Linux系统**：
     ```bash
     python3 whisper_demo.py
     ```
     
   - **macOS系统**：
     ```bash
     python3 whisper_demo.py
     ```

   或者创建自己的Python脚本：
   ```python
   import whisper
   
   # 加载模型（可选：tiny/base/small/medium/large）
   model = whisper.load_model("base")
   
   # 语音识别
   result = model.transcribe("audio.mp3", language="zh", task="translate")
   print(result["text"])
   ```

### 模型选择

- **tiny**: 最快但准确率最低
- **base**: 平衡速度和准确率
- **small**: 较高准确率
- **medium**: 高准确率
- **large**: 最高准确率但速度最慢

### 注意事项

#### 通用注意事项
1. 首次使用会自动下载模型文件（约100MB-1.5GB）
2. 确保音频文件格式支持（MP3、WAV、M4A等）
3. 较长的音频文件可能需要更多内存和时间
4. 可以通过添加`device="cuda"`参数使用GPU加速（需要安装CUDA）

#### Linux系统注意事项

1. **GPU加速配置**
   ```bash
   # 安装CUDA Toolkit（根据Linux发行版选择安装方式）
   # Ubuntu/Debian系统
   sudo apt install nvidia-cuda-toolkit
   
   # 验证CUDA安装
   nvcc --version
   nvidia-smi
   
   # 安装cuDNN（可选，用于进一步加速）
   # 请参考NVIDIA官方文档：https://docs.nvidia.com/deeplearning/cudnn/install-guide/index.html
   ```

2. **系统依赖安装**
   ```bash
   # 安装额外的系统依赖
   sudo apt install libportaudio2 libportaudiocpp0 portaudio19-dev
   ```

3. **使用GPU加速的代码示例**
   ```python
   import whisper
   
   # 加载模型并使用GPU加速
   model = whisper.load_model("base", device="cuda")
   
   # 语音识别
   result = model.transcribe("audio.mp3", language="zh", task="translate")
   print(result["text"])
   ```

4. **关闭虚拟环境**
   ```bash
   # 完成使用后关闭虚拟环境
   deactivate
   ```

5. **后台运行**
   ```bash
   # 在后台运行Whisper脚本
   nohup python3 whisper_demo.py > whisper_output.log 2>&1 &
   
   # 查看运行状态
   ps aux | grep whisper_demo.py
   
   # 查看输出日志
   tail -f whisper_output.log
   ```

## 故障排除

### MinIO 无法启动

确保端口 9000 和 9001 未被占用：

```bash
netstat -ano | findstr :9000
netstat -ano | findstr :9001
```

### API 调用失败

检查 API 密钥是否正确配置，确保网络连接正常。

### 视频编辑失败

确保 FFmpeg 已正确安装，且视频文件格式受支持。

## 常见问题与解决方案

### Whisper 接口调用问题

**问题描述：**
在项目开发过程中，遇到了 Whisper API 接口调用的一系列问题，包括：
- API 密钥配置复杂，需要购买服务
- 网络连接不稳定导致调用失败
- API 调用频率限制和成本问题
- 依赖第三方服务的稳定性问题

**解决方案：**

#### 方案一：使用第三方语音转换文字服务

可以替换为其他稳定的第三方语音识别服务，如百度语音识别、阿里云语音识别等。

**配置示例（以百度语音识别为例）：**

1. 安装百度语音识别 SDK
   ```bash
   npm install baidu-aip-sdk
   ```

2. 修改 `config.js` 文件
   ```javascript
   // 在 config.js 中添加百度语音识别配置
   module.exports = {
     // ... 其他配置
     whisper: {
       // 使用本地 Python 服务替代 API
       apiUrl: 'http://localhost:5000/api/transcribe',
       apiKey: '', // 不再需要 API 密钥
       model: 'local'
     },
     // ... 其他配置
   };
   ```

#### 方案二：本地 Python 封装接口（推荐）

使用本地 Whisper 模型封装一个 HTTP 接口，替代第三方 API 调用。

**实现步骤：**

1. 创建 Python Flask 应用（`whisper_server.py`）
   ```python
   from flask import Flask, request, jsonify
   import whisper
   import os
   
   app = Flask(__name__)
   
   # 加载 Whisper 模型
   model = whisper.load_model("base")
   
   @app.route('/api/transcribe', methods=['POST'])
   def transcribe_audio():
       if 'file' not in request.files:
           return jsonify({'error': 'No file provided'}), 400
       
       file = request.files['file']
       temp_path = f"temp_{file.filename}"
       file.save(temp_path)
       
       try:
           # 使用本地 Whisper 模型进行语音识别
           result = model.transcribe(temp_path, language="zh")
           
           # 返回识别结果（与 Whisper API 格式兼容）
           return jsonify({
               'text': result['text'],
               'segments': result['segments'],
               'language': result['language']
           })
       except Exception as e:
           return jsonify({'error': str(e)}), 500
       finally:
           # 清理临时文件
           if os.path.exists(temp_path):
               os.remove(temp_path)
   
   if __name__ == '__main__':
       app.run(host='0.0.0.0', port=5000, debug=True)
   ```

2. 安装 Flask 和 Whisper 依赖
   ```bash
   pip install flask openai-whisper ffmpeg-python
   ```

3. 启动 Python 服务
   ```bash
   python whisper_server.py
   ```

4. 修改项目中的 API 调用逻辑
   - 更新 `config.js` 中的 Whisper API URL 指向本地服务
   - 确保 `utils/api.js` 中的调用逻辑与本地服务格式兼容

**修改后的 API 调用逻辑（`utils/api.js`）：**
```javascript
const axios = require('axios');
const fs = require('fs');
const config = require('../config');

// 调用本地 Whisper 服务进行语音转文字
async function transcribeVideoWithWhisper(filePath) {
  try {
    const formData = new FormData();
    formData.append('file', fs.createReadStream(filePath));
    
    const response = await axios.post(config.whisper.apiUrl, formData, {
      headers: {
        ...formData.getHeaders()
      }
    });
    
    console.log('Whisper transcription completed successfully');
    return response.data;
  } catch (error) {
    console.error('Error transcribing video with Whisper:', error);
    throw error;
  }
}
```

**优势：**
- 无需依赖第三方 API，降低成本
- 避免网络连接问题和调用限制
- 提高处理速度（本地模型响应更快）
- 保护数据隐私（音频文件无需上传到外部服务器）

## 许可证

MIT License

## GitHub大文件限制解决方案

在项目开发过程中，我们遇到了GitHub 100MB文件大小限制的问题。以下是解决过程的记录：

### 问题描述
GitHub 直接拒绝推送，因为仓库里出现了 >100 MB 的单个文件（`minio.exe` 107.88 MB）。
Git 本身不限大小，但 GitHub 硬性限制 100 MB。

### 解决方案选择
我们选择了 **方案 B：从历史中彻底删除该文件**，因为 `minio.exe` 只是本地工具，不需要随仓库分发。

### 解决步骤

1. **查看文件在历史中的位置**
   ```bash
   git log --all --full-history -- **/minio.exe
   ```

2. **从所有历史提交中剔除该文件**
   ```bash
   # 安装 git-filter-repo（一次性）
   pip install git-filter-repo
   
   # 在仓库根目录执行
   git filter-repo --path minio.exe --invert-paths --force
   ```

3. **将该文件添加到 .gitignore 中，防止再次提交**
   ```bash
   echo "minio.exe" >> .gitignore
   git add .gitignore
   git commit -m "Add minio.exe to .gitignore"
   ```

4. **强制推送更新到 GitHub**
   ```bash
   git push --force-with-lease origin master
   ```

### 注意事项
- `git filter-repo` 会重写所有 commit hash，协作伙伴需要重新克隆仓库
- 如果确实需要保留大文件，可以考虑使用 Git LFS（Large File Storage）

### 最终结果
成功解决了 GitHub 100MB 文件大小限制问题，项目可以正常推送到 GitHub 仓库。
