import React, { useState, useEffect, useRef } from 'react'
import {
  Sparkles,
  Bot,
  Radio,
  Settings,
  Cable,
  Unplug,
  MessageCircleMore,
  ArrowUp,
  Square,
  Download,
  Copy,
  Trash2,
  BookOpenText,
  WandSparkles,
  RefreshCw,
} from 'lucide-react'
import { Button, Panel, Field, Select, IconBtn } from './ui'
import { download, keyLabel, instruments } from './data'
import { draftLyrics } from './lyricDraft'

export async function stream(config, messages, onUpdate, signal) {
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...config, messages }),
    signal,
  })
  if (!res.ok) throw Error((await res.json().catch(() => ({}))).error || '请检查模型接口。')
  const reader = res.body.getReader(),
    decode = new TextDecoder()
  let text = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    text += decode.decode(value, { stream: true })
    onUpdate(text)
  }
  text += decode.decode()
  if (!text.trim()) throw Error('模型未返回文本。')
  return text
}
function context(s) {
  return (
    '《' +
    s.title +
    '》 · ' +
    s.scene +
    ' / ' +
    s.style +
    ' / ' +
    s.bpm +
    ' BPM / ' +
    keyLabel(s) +
    ' / ' +
    s.duration +
    ' 秒，乐器为' +
    s.tracks.map((t) => instruments[t.instrument][0]).join('、') +
    '。场景描述：' +
    s.prompt
  )
}
export function ModelSettings({ config, configure, status, go, notify }) {
  const presets = {
    custom: {
      provider: 'custom',
      baseURL: status.baseURL || 'https://api.openai.com/v1',
      model: status.model || 'gpt-4o-mini',
      apiKey: '',
    },
    bailian: { provider: 'bailian', model: 'qwen-plus' },
    ollama: { provider: 'ollama', baseURL: 'http://127.0.0.1:11434/v1', model: 'qwen3:8b' },
  }
  const [data, update] = useState(config || presets[status.bailian ? 'bailian' : 'custom'])
  const [busy, loading] = useState(false),
    [msg, setMsg] = useState('')
  const patch = (v) => {
    update({ ...data, ...v })
    setMsg('')
  }
  const check = async () => {
    loading(true)
    setMsg('')
    try {
      await stream(data, [{ role: 'user', content: '请只回复 OK' }], () => {})
      setMsg('测试成功，已收到模型回复。')
    } catch (e) {
      setMsg(e.message)
    } finally {
      loading(false)
    }
  }
  const keep = () => {
    if (!data.model?.trim() || (data.provider !== 'bailian' && !data.baseURL?.trim()))
      return notify('请填写接口地址和模型名称')
    if (
      data.provider === 'custom' &&
      !data.apiKey &&
      !status.ai &&
      !/^http:\/\/(127\.0\.0\.1|localhost)/.test(data.baseURL)
    )
      return notify('请填写 API Key')
    configure(data)
    notify('已应用模型配置')
    go('chat')
  }
  return (
    <div className="two">
      <Panel icon={Settings} title="接入大模型" className="form">
        <Field label="服务商">
          <Select
            value={data.provider}
            onChange={(v) => {
              update(presets[v])
              setMsg('')
            }}
            options={[
              ...(status.bailian ? [['bailian', '阿里云百炼 · 本机配置']] : []),
              ['custom', 'OpenAI 兼容接口'],
              ['ollama', 'Ollama 本机服务'],
            ]}
          />
        </Field>
        {data.provider !== 'bailian' ? (
          <>
            <Field label="API 地址（Base URL）">
              <input
                type="url"
                value={data.baseURL}
                onChange={(e) => patch({ baseURL: e.target.value, apiKey: '' })}
              />
            </Field>
            {data.provider === 'custom' && (
              <Field label="API Key">
                <input
                  type="password"
                  autoComplete="off"
                  placeholder={status.ai ? '留空使用同地址的服务端密钥' : '仅保存在当前页面内存中'}
                  value={data.apiKey || ''}
                  onChange={(e) => patch({ apiKey: e.target.value })}
                />
              </Field>
            )}
          </>
        ) : (
          <p className="note">已找到本机百炼配置。由本地服务读取密钥，无需再次粘贴。</p>
        )}
        <Field label="模型名称">
          <input value={data.model} onChange={(e) => patch({ model: e.target.value })} />
        </Field>
        <div className="actions">
          <Button icon={Cable} loading={busy} onClick={check}>
            测试连接
          </Button>
          <Button className="primary" onClick={keep}>
            应用并对话
          </Button>
        </div>
        {msg && (
          <p role="status" className="note">
            {msg}
          </p>
        )}
      </Panel>
      <Panel icon={MessageCircleMore} title="连接说明" className="form">
        <div className="intro">
          <Radio size={19} />
          {config ? '当前配置 · ' + config.model : '尚未选择模型'}
        </div>
        <p className="muted">
          支持 Chat Completions
          流式回复。对话时会将当前作品的名称、参数、场景描述和本页对话发送到你选择的模型。歌词创作只在点击
          AI 写词后发送主题和作品信息。
        </p>
        <p className="muted">
          测试连接会发送一条简短请求。云端模型可能产生调用费用。参考音频不上传，密钥不会写入作品或 Git
          历史。
        </p>
        <p className="muted">
          自定义密钥仅在当前页面有效。需要长期使用时，可在本机项目的 .env
          中配置。未连接时仍可本地生成配乐和歌词。
        </p>
        {config && (
          <Button
            icon={Unplug}
            onClick={() => {
              configure(null)
              notify('已停用当前模型')
            }}
          >
            停用当前模型
          </Button>
        )}
      </Panel>
    </div>
  )
}
export function Chat({ config, go, song, notify, edit, dialogs, setDialogs }) {
  const [input, set] = useState(''),
    [busy, loading] = useState(false),
    [err, error] = useState(''),
    end = useRef(null),
    request = useRef(null)
  useEffect(() => () => request.current?.abort(), [])
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' })
  }, [dialogs])
  const send = async () => {
    if (busy || !input.trim()) return
    if (!config) {
      go('settings')
      return
    }
    const task = [...dialogs.filter((m) => m.content), { role: 'user', content: input.trim() }].slice(-24)
    const show = (t) => setDialogs([...task, { role: 'assistant', content: t }])
    show('')
    loading(true)
    error('')
    set('')
    request.current = new AbortController()
    try {
      const answer = await stream(
        config,
        [
          {
            role: 'system',
            content:
              '你是声屿的中文作曲助手，为漫剧配乐提供具体的配器、节奏、和声、混音建议，也可写原创歌词。请直接、简洁地回答。不要声称已替用户操作或听过音频。只创作原创内容，不复现已有歌曲的词曲。当前作品为' +
              context(song),
          },
          ...task,
        ],
        show,
        request.current.signal,
      )
      show(answer)
    } catch (e) {
      if (e.name !== 'AbortError') {
        error(e.message)
        setDialogs(task.slice(0, -1))
        set(input)
      }
    } finally {
      loading(false)
    }
  }
  return (
    <Panel
      icon={Sparkles}
      className="chat"
      title={config ? config.model : 'AI 创作助手'}
      extra={
        <div className="actions">
          {dialogs.length > 0 && (
            <IconBtn
              icon={Trash2}
              label="清空对话"
              disabled={busy}
              onClick={() => {
                setDialogs([])
                error('')
              }}
            />
          )}
          <Button className="small" icon={Settings} onClick={() => go('settings')}>
            模型设置
          </Button>
        </div>
      }
    >
      <div className="messages">
        {!dialogs.length ? (
          <div className="empty">
            <Sparkles size={34} />
            <h2>一起为《{song.title}》找灵感</h2>
            <p>
              {config
                ? '我会结合当前场景和编曲参数给出建议。'
                : '先选择大模型，就可以实时讨论场景、配器和歌词。'}
            </p>
            {config ? (
              <div className="actions">
                {['怎样给对白留空间？', '副歌可以加什么乐器？', '写一段原创歌词'].map((t) => (
                  <Button key={t} onClick={() => set(t)}>
                    {t}
                  </Button>
                ))}
              </div>
            ) : (
              <Button className="primary" icon={Cable} onClick={() => go('settings')}>
                选择模型
              </Button>
            )}
          </div>
        ) : (
          dialogs.map((m, i) => (
            <div key={i} className={'bubble ' + m.role}>
              {m.content || (busy ? '正在思考…' : '已停止')}
              {m.role === 'assistant' && m.content && !busy && (
                <div className="actions">
                  <button
                    className="textBtn"
                    onClick={() => {
                      navigator.clipboard.writeText(m.content)
                      notify('已复制回复')
                    }}
                  >
                    复制
                  </button>
                  <button
                    className="textBtn"
                    onClick={() => {
                      if (!song.lyrics || confirm('确认替换当前歌词？')) {
                        edit({ lyrics: m.content })
                        go('lyrics')
                      }
                    }}
                  >
                    用作歌词
                  </button>
                </div>
              )}
            </div>
          ))
        )}
        {err && <p className="err">{err}</p>}
        <div ref={end} />
      </div>
      <div className="chatInput">
        <textarea
          rows="2"
          disabled={!config}
          placeholder={config ? '输入问题，按 Enter 发送，Shift + Enter 换行' : '选择模型后开始对话'}
          value={input}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (!e.nativeEvent.isComposing && e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              send()
            }
          }}
        />
        {busy ? (
          <IconBtn icon={Square} label="停止回复" onClick={() => request.current.abort()} />
        ) : (
          <IconBtn
            icon={ArrowUp}
            label="发送"
            className="primary"
            disabled={!config || !input.trim()}
            onClick={send}
          />
        )}
      </div>
      <small>
        当前作品 · {song.title}　{song.scene} / {song.style} / {song.bpm} BPM
      </small>
    </Panel>
  )
}

export function Lyrics({ config, song, edit, go, notify }) {
  const [busy, loading] = useState(false),
    [partial, show] = useState(''),
    abort = useRef(null)
  const [backup, remember] = useState(null)
  useEffect(() => () => abort.current?.abort(), [])
  const set = (text) => {
    remember(song.lyrics)
    edit({ lyrics: text })
  }
  const ai = async () => {
    if (!config) {
      go('settings')
      return
    }
    loading(true)
    show('')
    abort.current = new AbortController()
    try {
      const t = await stream(
        config,
        [
          {
            role: 'system',
            content:
              '你是中文词作者。仅创作全新的歌词，禁止重现已有作品。输出纯文本，按 [主歌]、[副歌] 分段，不要解释。',
          },
          {
            role: 'user',
            content: context(song) + '。请按歌曲时长写词。主题：' + (song.theme || song.title),
          },
        ],
        show,
        abort.current.signal,
      )
      set(t)
    } catch (e) {
      if (e.name !== 'AbortError') notify(e.message)
    } finally {
      loading(false)
    }
  }
  return (
    <div className="gridStudio">
      <Panel title="写词灵感" icon={WandSparkles} className="form">
        <Field label="歌曲主题">
          <textarea
            rows="4"
            value={song.theme}
            maxLength="400"
            disabled={busy}
            onChange={(e) => edit({ theme: e.target.value })}
            placeholder="如：错过的末班车、写给未来的信…"
          />
        </Field>
        <Button
          className="primary large"
          disabled={busy}
          onClick={() => set(draftLyrics(song))}
          icon={Sparkles}
        >
          生成歌词
        </Button>
        <Button loading={busy} onClick={ai} icon={Bot}>
          {config ? 'AI 写词 · ' + config.model : '连接模型，使用 AI 写词'}
        </Button>
        <p className="note">
          本地草稿依据场景和主题组合原创词句。AI 写词可根据完整剧情定制。歌词可单独导出，不会自动演唱。
        </p>
      </Panel>
      <Panel
        title="歌词编辑"
        icon={BookOpenText}
        className="form"
        extra={
          <div className="actions">
            {backup !== null && (
              <IconBtn label="恢复上一稿" icon={RefreshCw} disabled={busy} onClick={() => set(backup)} />
            )}
            <IconBtn
              icon={Copy}
              label="复制歌词"
              disabled={!song.lyrics || busy}
              onClick={() => {
                navigator.clipboard.writeText(song.lyrics)
                notify('已复制歌词')
              }}
            />
            <IconBtn
              icon={Download}
              label="导出歌词"
              disabled={!song.lyrics || busy}
              onClick={() =>
                download(
                  new Blob([song.lyrics], { type: 'text/plain;charset=utf-8' }),
                  song.title + '.txt',
                )
              }
            />
          </div>
        }
      >
        <textarea
          className="lyrics"
          rows="12"
          value={busy ? partial : song.lyrics}
          readOnly={busy}
          onChange={(e) => edit({ lyrics: e.target.value })}
          placeholder={busy ? '正在写词…' : '在此输入歌词，或在左侧生成第一稿…'}
        />
        {busy ? (
          <Button onClick={() => abort.current.abort()}>停止生成</Button>
        ) : (
          <small>{song.lyrics.length} 字</small>
        )}
      </Panel>
    </div>
  )
}
