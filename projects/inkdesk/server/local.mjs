import path from 'node:path'
let pending = false,
  cached,
  idle
export async function localChat(messages, dataDir) {
  if (pending) throw new Error('本机模型正在写作，请等待本次生成完成。')
  pending = true
  clearTimeout(idle)
  let context
  try {
    const { getLlama, LlamaChatSession } = await import('node-llama-cpp')
    if (!cached) {
      const llama = await getLlama({ build: 'never' })
      cached = await llama.loadModel({ modelPath: path.join(dataDir, 'weights', 'qwen.gguf') })
    }
    const systemPrompt = messages
      .filter((m) => m.role === 'system')
      .map((m) => m.content)
      .join('\n')
    const prompt =
      messages
        .filter((m) => m.role !== 'system')
        .map((m) => m.content)
        .join('\n') + '\n/no_think'
    const tokens = cached.tokenize(systemPrompt + prompt).length
    if (tokens > 10500)
      throw new Error('本机模型暂时处理不了这么长的材料，请减少勾选的论文、选取较短段落或切换长文本模型。')
    context = await cached.createContext({
      contextSize: Math.max(4096, tokens + 2048),
      batchSize: 512,
      sequences: 1,
    })
    const session = new LlamaChatSession({
      contextSequence: context.getSequence(),
      systemPrompt: systemPrompt || '你是中文学术写作助手。',
    })
    const answer = await session.prompt(prompt, {
      maxTokens: 1650,
      temperature: 0.38,
      topP: 0.88,
      repeatPenalty: { penalty: 1.09, lastTokens: 128 },
      signal: AbortSignal.timeout(180000),
    })
    return answer.replace(/^[\s\S]*?<\/think>/i, '').trim()
  } finally {
    if (context) await context.dispose()
    pending = false
    idle = setTimeout(() => {
      const model = cached
      cached = undefined
      model?.dispose()
    }, 120000)
    idle.unref()
  }
}
