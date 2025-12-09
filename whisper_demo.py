# Whisper 本地语音识别演示脚本

import whisper

# 加载模型（可选：tiny/base/small/medium/large）
print("正在加载Whisper模型...")
model = whisper.load_model("base")

# 语音识别（请将"audio.mp3"替换为实际的音频文件路径）
print("正在进行语音识别...")
try:
    result = model.transcribe("audio.mp3", language="zh", task="translate")
    print("\n识别结果：")
    print(result["text"])
    
    # 输出带时间戳的识别结果
    print("\n带时间戳的识别结果：")
    for segment in result["segments"]:
        start = segment["start"]
        end = segment["end"]
        text = segment["text"]
        print(f"[{start:.2f}s - {end:.2f}s]: {text}")
except FileNotFoundError:
    print("错误：找不到音频文件 'audio.mp3'。请确保音频文件存在于当前目录，或修改脚本中的文件路径。")
except Exception as e:
    print(f"识别过程中发生错误：{e}")
