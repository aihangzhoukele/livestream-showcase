import { useState } from 'react'
import { Braces, Cloud, Eye, EyeOff, PlugZap, RotateCcw, ShieldCheck } from 'lucide-react'
import { useStudio, api, Modal } from './common'
import type { Settings } from './types'

type Preset = Omit<Settings, 'hasKey'>
const presets: Record<Settings['provider'], Preset> = {
  bailian: { provider: 'bailian', baseUrl: 'https://dashscope.aliyuncs.com', textModel: 'qwen3.6-plus', imageModel: 'wan2.7-image', videoModel: 'wan2.7-i2v' },
  openai: { provider: 'openai', baseUrl: 'https://api.openai.com/v1', textModel: 'gpt-5-mini', imageModel: 'gpt-image-2', videoModel: '' },
}

function endpoint({ provider, baseUrl }: Preset) {
  try {
    const url = new URL(baseUrl.trim()).href.replace(/\/+$/, '')
    return provider === 'bailian' ? url.replace(/\/(?:compatible-mode|api)\/v1$/, '') : url
  } catch { return '' }
}

export function ModelSettings({ close }: { close: () => void }) {
  const { settings, setSettings, run, notify } = useStudio()
  const [draft, setDraft] = useState<Preset>(settings)
  const [key, setKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [clear, setClear] = useState(false)
  const preset = presets[draft.provider]
  const bailian = draft.provider === 'bailian'
  const same = settings.provider === draft.provider && endpoint(settings) === endpoint(draft)
  const keptKey = same && settings.hasKey && !clear
  const canTest = Boolean(endpoint(draft) && draft.textModel.trim() && (keptKey || key.trim()))
  const resetSecret = () => { setKey(''); setShowKey(false); setClear(false) }
  const switchTo = (next: Preset) => { resetSecret(); setDraft(next) }

  function save(test: boolean) {
    if (!endpoint(draft)) { notify('请填写完整的 API 地址'); return }
    run(test ? '正在保存并测试语言模型' : '正在保存模型设置', async () => {
      const next = await api<Settings>('/api/settings', { ...draft, apiKey: key.trim(), clearKey: clear })
      setSettings(next)
      switchTo(next)
      if (test) {
        const result = await api('/api/test', {})
        notify(result.message)
      } else {
        close()
        notify('模型设置已保存')
      }
    })
  }

  return <Modal title="模型设置" close={close} width={570}>
    <form className="stack" onSubmit={e => { e.preventDefault(); save(false) }}>
      <div className="row" role="group" aria-label="服务商">
        {(['bailian', 'openai'] as const).map(provider => {
          const selected = draft.provider === provider
          const Icon = provider === 'bailian' ? Cloud : Braces
          return <button type="button" className="btn" key={provider} aria-pressed={selected}
            style={{ flex: 1, ...(selected ? { color: 'var(--accent)', borderColor: 'var(--accent)', background: '#9c7aff16' } : {}) }}
            onClick={() => { if (!selected) switchTo(provider === settings.provider ? settings : presets[provider]) }}>
            <Icon />{provider === 'bailian' ? '阿里云百炼' : 'OpenAI 兼容'}
          </button>
        })}
      </div>
      <div className="field">
        <div className="between">
          <label htmlFor="studio-url">API 地址</label>
          <button type="button" className="row hint" style={{ gap: 4 }} onClick={() => switchTo(preset)}>
            <RotateCcw size={13} />恢复预设
          </button>
        </div>
        <input id="studio-url" type="url" value={draft.baseUrl} placeholder={preset.baseUrl}
          autoComplete="off" spellCheck={false} required onChange={e => {
            resetSecret()
            setDraft({ ...draft, baseUrl: e.target.value })
          }} />
      </div>
      <div className="field">
        <div className="between">
          <label htmlFor="studio-key">API Key</label>
          {same && settings.hasKey && <button type="button" className={clear ? 'hint' : 'hint danger'}
            onClick={() => { setKey(''); setShowKey(false); setClear(!clear) }}>
            {clear ? '撤销移除' : '移除本机密钥'}
          </button>}
        </div>
        <div style={{ position: 'relative' }}>
          <input id="studio-key" autoComplete="new-password" type={showKey ? 'text' : 'password'}
            value={key} spellCheck={false} style={{ paddingRight: 40 }} disabled={clear}
            placeholder={clear ? '保存后将移除本机密钥' : keptKey ? '已保存，留空沿用当前密钥' : '粘贴服务商提供的 API Key'}
            onChange={e => setKey(e.target.value)} />
          <button type="button" className="icon" aria-label={showKey ? '隐藏密钥' : '显示密钥'}
            style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)' }}
            disabled={!key} onClick={() => setShowKey(!showKey)}>{showKey ? <EyeOff /> : <Eye />}</button>
        </div>
        {!same && settings.hasKey && <span className="hint" style={{ color: 'var(--accent)' }}>
          更换服务商或地址后，原密钥会被清除。请填写新密钥。
        </span>}
      </div>
      <label className="field">
        <span>语言模型 <span className="hint">　视频索引需要支持多图输入</span></span>
        <input value={draft.textModel} placeholder={preset.textModel} spellCheck={false}
          onChange={e => setDraft({ ...draft, textModel: e.target.value })} />
      </label>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(205px, 100%), 1fr))', gap: 12 }}>
        <label className="field">文生图模型
          <input value={draft.imageModel} placeholder={preset.imageModel} spellCheck={false}
            onChange={e => setDraft({ ...draft, imageModel: e.target.value })} />
        </label>
        <label className="field">图生视频模型
          <input value={draft.videoModel} placeholder={preset.videoModel || '兼容 /videos 时填写'} spellCheck={false}
            onChange={e => setDraft({ ...draft, videoModel: e.target.value })} />
        </label>
      </div>
      <div className="hint" style={{ lineHeight: 1.8 }}>
        {bailian ? '请在同一地域开通所需万相模型。默认生成 5 秒 720P 视频。' : '图生视频需要支持 /videos 的兼容服务，也可使用百炼万相。'}
        <div className="row" style={{ gap: 5 }}><ShieldCheck size={14} />密钥保存在本机配置文件中，不进入项目 Git 历史。</div>
      </div>
      <div className="between" style={{ borderTop: '1px solid var(--line)', paddingTop: 16, flexWrap: 'wrap' }}>
        <span className="hint">测试会调用一次语言模型，可能计费。</span>
        <div className="row" style={{ marginLeft: 'auto' }}>
          <button type="button" className="btn" disabled={!canTest} onClick={() => save(true)}><PlugZap />保存并测试</button>
          <button type="submit" className="btn primary">保存设置</button>
        </div>
      </div>
    </form>
  </Modal>
}
