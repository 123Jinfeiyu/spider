const ffmpeg = require('fluent-ffmpeg');
const fs = require('fs');
const path = require('path');
const config = require('../config');

// 确保临时目录和输出目录存在
function ensureDirectoriesExist() {
  const directories = [config.video.tempDir, config.video.outputDir];
  directories.forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      console.log(`Directory '${dir}' created`);
    }
  });
}

// 根据分析结果编辑视频，切除不需要的片段
async function editVideo(inputPath, outputPath, segmentsToKeep) {
  try {
    ensureDirectoriesExist();
    
    // 如果只有一个片段需要保留，直接复制整个视频
    if (segmentsToKeep.length === 1 && segmentsToKeep[0].start === 0 && segmentsToKeep[0].end === Infinity) {
      return new Promise((resolve, reject) => {
        fs.copyFile(inputPath, outputPath, (err) => {
          if (err) {
            reject(err);
          } else {
            console.log('Video edited successfully (no changes needed)');
            resolve(outputPath);
          }
        });
      });
    }
    
    // 使用ffmpeg的concat过滤器来拼接需要保留的片段
    return new Promise((resolve, reject) => {
      let command = ffmpeg(inputPath);
      
      // 构建filter_complex参数
      let filterComplex = '';
      let mapArg = '';
      
      segmentsToKeep.forEach((segment, index) => {
        if (index > 0) {
          filterComplex += '; ';
          mapArg += ' ';
        }
        
        const [start, end] = [segment.start, segment.end];
        const duration = end - start;
        
        // 为每个片段创建一个输入
        command = command.input(inputPath);
        filterComplex += `[${index + 1}:v]trim=start=${start}:duration=${duration},setpts=PTS-STARTPTS[v${index + 1}]; [${index + 1}:a]atrim=start=${start}:duration=${duration},asetpts=PTS-STARTPTS[a${index + 1}]`;
        mapArg += `[v${index + 1}] [a${index + 1}]`;
      });
      
      // 添加concat过滤器
      filterComplex += '; ';
      filterComplex += mapArg + ' concat=n=' + segmentsToKeep.length + ':v=1:a=1 [v] [a]';
      
      command
        .complexFilter(filterComplex)
        .map('[v]')
        .map('[a]')
        .on('start', commandLine => {
          console.log('FFmpeg command:', commandLine);
        })
        .on('progress', progress => {
          console.log('Processing:', Math.round(progress.percent) + '% done');
        })
        .on('end', () => {
          console.log('Video edited successfully');
          resolve(outputPath);
        })
        .on('error', (err, stdout, stderr) => {
          console.error('Error editing video:', err);
          console.error('FFmpeg stdout:', stdout);
          console.error('FFmpeg stderr:', stderr);
          reject(err);
        })
        .save(outputPath);
    });
  } catch (error) {
    console.error('Error editing video:', error);
    throw error;
  }
}

// 获取视频时长
async function getVideoDuration(filePath) {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(filePath, (err, metadata) => {
      if (err) {
        reject(err);
      } else {
        resolve(metadata.format.duration);
      }
    });
  });
}

module.exports = {
  editVideo,
  getVideoDuration,
  ensureDirectoriesExist
};