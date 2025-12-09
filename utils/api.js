const axios = require('axios');
const fs = require('fs');
const config = require('../config');

// 调用Whisper API进行语音转文字
async function transcribeVideoWithWhisper(filePath) {
  try {
    const formData = new FormData();
    formData.append('file', fs.createReadStream(filePath));
    formData.append('model', config.whisper.model);
    formData.append('response_format', 'verbose_json');
    
    const response = await axios.post(config.whisper.apiUrl, formData, {
      headers: {
        'Authorization': `Bearer ${config.whisper.apiKey}`,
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

// 调用LLM API分析文本并识别需要切除的片段
async function analyzeTranscriptWithLLM(transcriptData) {
  try {
    // 构建详细的提示词，让大模型分析Whisper生成的带时间戳文本
    const prompt = `
      请分析以下带时间戳的视频转录文本，识别并标记需要删除的片段：
      1. 没有讲话的片段（讲话间隔超过2秒的部分）
      2. 包含无意义填充词的片段，如：${config.video.fillerWords.join('、')}等
      3. 重复啰嗦的句子或讲错话的片段
      
      转录文本：
      ${JSON.stringify(transcriptData.segments, null, 2)}
      
      请按照以下格式返回结果：
      {
        "segmentsToKeep": [
          {
            "start": 0.0, // 保留片段的开始时间（秒）
            "end": 10.5   // 保留片段的结束时间（秒）
          }
        ],
        "segmentsToRemove": [
          {
            "start": 10.5, // 删除片段的开始时间（秒）
            "end": 15.2,   // 删除片段的结束时间（秒）
            "reason": "包含填充词'呃'" // 删除原因
          }
        ]
      }
    `;
    
    const response = await axios.post(config.llm.apiUrl, {
      model: config.llm.model,
      messages: [
        { role: 'system', content: '你是一个专业的视频编辑助手，擅长分析语音转录文本并识别需要删除的无意义内容。' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.2
    }, {
      headers: {
        'Authorization': `Bearer ${config.llm.apiKey}`,
        'Content-Type': 'application/json'
      }
    });
    
    console.log('LLM analysis completed successfully');
    return response.data.choices[0].message.content;
  } catch (error) {
    console.error('Error analyzing transcript with LLM:', error);
    throw error;
  }
}

module.exports = {
  transcribeVideoWithWhisper,
  analyzeTranscriptWithLLM
};