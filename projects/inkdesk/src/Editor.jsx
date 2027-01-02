import { useEffect, useRef, useState, useLayoutEffect } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { TextStyleKit } from '@tiptap/extension-text-style'
import { TextAlign } from '@tiptap/extension-text-align'
import { Highlight } from '@tiptap/extension-highlight'
import { Placeholder } from '@tiptap/extension-placeholder'
import {
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Highlighter,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  Quote,
  RemoveFormatting,
  ChevronDown,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Check,
  CalendarDays,
  FileText,
  Ellipsis,
  BookmarkPlus,
  PenLine,
  PanelRightClose,
  Feather,
  ScanText,
  TextCursorInput,
  Sparkles,
  ChevronRight,
  ArrowUp,
  Waypoints,
  Settings2,
  TextQuote,
  PanelRightOpen,
  Lightbulb,
  ScrollText,
} from 'lucide-react'
import { Icon, Menu } from './ui'
import { fonts, family, fmtVars, displayDate, wordCount } from './core'

function Toolbar({ ed, doc, addQuote }) {
  const type = ed.isActive('heading', { level: 1 })
    ? 'h1'
    : ed.isActive('heading', { level: 2 })
      ? 'h2'
      : 'body'
  const format = doc.format[type],
    attr = ed.getAttributes('textStyle')
  const run = () => ed.chain().focus()
  const icon = (label, IconName, action, active, cls = '') => (
    <Icon
      icon={IconName}
      label={label}
      className={cls}
      onMouseDown={(e) => e.preventDefault()}
      onClick={action}
      selected={active && ed.isActive(active)}
    />
  )
  const shades = [
    '#1f2433',
    '#595e6f',
    '#979dad',
    '#d73d52',
    '#eb7644',
    '#be9135',
    '#288563',
    '#1478bd',
    '#5558de',
    '#8f57c9',
    '#c34e9b',
    '#b49173',
  ]
  const align = [
    [AlignLeft, 'left', '左对齐'],
    [AlignCenter, 'center', '居中'],
    [AlignRight, 'right', '右对齐'],
    [AlignJustify, 'justify', '两端对齐'],
  ]
  const Align = (align.find(([, key]) => ed.isActive({ textAlign: key })) || align[0])[0]
  const picker = (label, content, title, cls = '') => (
    <Menu label={label} title={title} buttonClass={'tool ' + cls} align="left">
      {content}
    </Menu>
  )
  return (
    <div className="toolbar">
      {icon('撤销', Undo2, () => run().undo().run())}
      {icon('重做', Redo2, () => run().redo().run())}
      <i />
      {picker(
        { h1: '一级标题', h2: '二级标题', body: '正文' }[type],
        ['正文', '一级标题', '二级标题'].map((label, i) => (
          <button
            key={i}
            onClick={() => (i ? run().setHeading({ level: i }).run() : run().setParagraph().run())}
          >
            {label}
          </button>
        )),
        '段落样式',
      )}
      {picker(
        <span className="font-label">
          {fonts.find((f) => family(f) === attr.fontFamily || f === attr.fontFamily) ||
            attr.fontFamily?.split(',')[0] ||
            format.font}
        </span>,
        fonts.map((f) => (
          <button
            key={f}
            onClick={() => run().setFontFamily(family(f)).run()}
            style={{ fontFamily: family(f) }}
          >
            {f}
          </button>
        )),
        '字体',
      )}
      {picker(
        (attr.fontSize || format.size + 'px').replace('px', ''),
        [12, 14, 15, 16, 18, 20, 22, 24, 26, 28, 30, 32, 36, 40, 44, 48].map((v) => (
          <button
            key={v}
            onClick={() =>
              run()
                .setFontSize(v + 'px')
                .run()
            }
          >
            {v} px
          </button>
        )),
        '字号（像素）',
      )}
      <i />
      {icon('加粗', Bold, () => run().toggleBold().run(), 'bold')}
      {icon('斜体', Italic, () => run().toggleItalic().run(), 'italic')}
      {icon('下划线', Underline, () => run().toggleUnderline().run(), 'underline')}
      {icon('删除线', Strikethrough, () => run().toggleStrike().run(), 'strike', 'tool-extra')}
      <Menu
        label={
          <span className="paint" style={{ borderColor: attr.color || format.color }}>
            A
          </span>
        }
        title="文字颜色"
        buttonClass="tool"
        arrow={false}
        align="center"
      >
        <div className="color-palette">
          {shades.map((color) => (
            <button
              key={color}
              title={color}
              style={{ background: color }}
              onClick={() => run().setColor(color).run()}
            />
          ))}
        </div>
        <button onClick={() => run().unsetColor().run()}>使用模板色</button>
      </Menu>
      {icon(
        '文字高亮',
        Highlighter,
        () => run().toggleHighlight({ color: '#fff0a7' }).run(),
        'highlight',
        'tool-extra',
      )}
      <i />
      <Menu label={<Align size={17} />} title="段落对齐" buttonClass="tool" align="center">
        {align.map(([I, key, label]) => (
          <button key={key} onClick={() => run().setTextAlign(key).run()}>
            <I size={16} />
            {label}
          </button>
        ))}
      </Menu>
      {icon('项目符号', List, () => run().toggleBulletList().run(), 'bulletList', 'tool-list')}
      {icon('编号列表', ListOrdered, () => run().toggleOrderedList().run(), 'orderedList', 'tool-extra')}
      {icon('引用段落', Quote, () => run().toggleBlockquote().run(), 'blockquote', 'tool-list')}
      <Menu label={<Ellipsis size={18} />} title="更多排版" buttonClass="tool" arrow={false}>
        <button onClick={addQuote}>
          <BookmarkPlus size={16} />
          选文存入金句库
        </button>
        <button onClick={() => run().toggleHighlight({ color: '#fff0a7' }).run()}>
          <Highlighter size={16} />
          文字高亮
        </button>
        <button onClick={() => run().toggleStrike().run()}>
          <Strikethrough size={16} />
          删除线
        </button>
        <button onClick={() => run().toggleBulletList().run()}>
          <List size={16} />
          项目符号
        </button>
        <button onClick={() => run().toggleOrderedList().run()}>
          <ListOrdered size={16} />
          编号列表
        </button>
        <button onClick={() => run().toggleBlockquote().run()}>
          <Quote size={16} />
          段落引用
        </button>
        <button onClick={() => run().unsetAllMarks().clearNodes().run()}>
          <RemoveFormatting size={16} />
          清除格式
        </button>
      </Menu>
    </div>
  )
}

const quick = [
  ['polish', '文字润色', PenLine, '#6753e8', '#efecff', '使表述更准确流畅，保留原意。'],
  ['continue', '智能续写', Feather, '#3280e3', '#e8f2ff', '承接已有论述，续写一至两段。'],
  [
    'ask',
    '内容扩写',
    TextCursorInput,
    '#169d91',
    '#e1f7f2',
    '围绕给定文字，补充具体的解释、论据和过渡。只返回扩写后的内容。',
  ],
  [
    'ask',
    '精简文字',
    ScanText,
    '#d18932',
    '#fff2e1',
    '在保留论点、引用和重要信息的前提下将文字压缩至原文约 65%。只返回精简后的内容。',
  ],
  ['quotes', '提炼金句', TextQuote, '#d5659b', '#ffebf4', ''],
  ['outline', '生成大纲', ScrollText, '#616de4', '#ebeeff', '结合现有的文章主题与材料，给出投稿大纲。'],
]
export function Assistant({
  s,
  doc,
  update,
  active,
  runAI,
  models,
  selectModel,
  modelSettings,
  go,
  close,
  selection,
  addQuote,
}) {
  const [input, setInput] = useState('')
  function send() {
    if (!input.trim()) return
    runAI('ask', { instruction: input })
  }
  const voice = s.voices.find((v) => v.id === doc.voice)
  return (
    <aside className="assistant">
      <div className="ai-banner">
        <div className="ai-title">
          <Sparkles size={21} strokeWidth={1.7} fill="currentColor" />
          AI 写作助手
        </div>
        <Icon icon={PanelRightClose} label="收起写作助手" onClick={close} />
      </div>
      <div className="assistant-inner">
        <div className="section-title">快捷操作</div>
        <div className="quick">
          {quick.map(([task, label, I, col, bg, ins]) => (
            <button key={label} onClick={() => runAI(task, { instruction: ins, display: label })}>
              <span style={{ background: bg, color: col }}>
                <I size={17} />
              </span>
              {label}
            </button>
          ))}
        </div>
        <div className="section-title style-heading">
          写作文风
          <button onClick={() => go('voice')}>
            管理
            <ChevronRight size={13} />
          </button>
        </div>
        <Menu
          className="voice-menu"
          label={
            <>
              <Waypoints size={17} />
              <span>{voice?.name || '不指定文风'}</span>
            </>
          }
          title="选择写作文风"
          buttonClass="voice-btn"
        >
          {[{ id: '', name: '不指定文风' }, ...s.voices].map((v) => (
            <button key={v.id} onClick={() => update({ voice: v.id })}>
              {v.name}
              {doc.voice === v.id && <Check size={15} />}
            </button>
          ))}
        </Menu>
        <div className="ai-spacer" />
        {selection.text ? (
          <div className="selection">
            <span>已选 {wordCount(selection.text)} 字</span>
            <button onClick={addQuote}>
              <BookmarkPlus size={14} />
              收藏金句
            </button>
          </div>
        ) : (
          <div className="hint">
            <Lightbulb size={15} />
            选中正文片段，可单独润色或收藏
          </div>
        )}
        <div className="prompt">
          <textarea
            placeholder="告诉我你的写作需求…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
          />
          <div className="prompt-bottom">
            <Menu
              className="pick-model"
              buttonClass="model-btn"
              label={
                <>
                  <span className="model-orb" />
                  <span>{active?.model || '选择模型'}</span>
                </>
              }
              title="切换 AI 模型"
            >
              {models.profiles.map((m) => (
                <button key={m.id} onClick={() => selectModel(m.id)}>
                  {m.name}
                  {m.id === active?.id ? <Check size={14} /> : null}
                </button>
              ))}
              <button onClick={modelSettings}>
                <Settings2 size={15} />
                模型设置
              </button>
            </Menu>
            <Icon label="发送要求" icon={ArrowUp} className="send" onClick={send} disabled={!input.trim()} />
          </div>
        </div>
      </div>
    </aside>
  )
}
export default function Editor({
  doc,
  update,
  editorRef,
  active,
  models,
  selectModel,
  modelSettings,
  go,
  runAI,
  s,
  addQuote,
  focus,
  setFocus,
  showAI,
  setAI,
  openStyles,
}) {
  const [zoom, setZoom] = useState(100)
  const [selection, setSelection] = useState({ text: '' })

  const title = useRef()
  const ed = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2] }, link: { openOnClick: false }, codeBlock: false }),
      TextStyleKit,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Highlight.configure({ multicolor: true }),
      Placeholder.configure({ placeholder: '从这里开始写作，或让 AI 助手帮你构思…' }),
    ],
    content: doc.html,
    onUpdate: ({ editor }) => update({ html: editor.getHTML() }),
    onTransaction: ({ editor }) => {
      const { from, to } = editor.state.selection
      setSelection({ text: editor.state.doc.textBetween(from, to, '\n') })
    },
    editorProps: { attributes: { 'aria-label': '文章正文', spellcheck: 'false' } },
  })
  useEffect(() => {
    editorRef.current = ed
    return () => {
      editorRef.current = null
    }
  }, [ed])
  useLayoutEffect(() => {
    const el = title.current
    if (!el) return
    const resize = () => {
      el.style.height = '1px'
      el.style.height = el.scrollHeight + 'px'
    }
    resize()
    const observer = new ResizeObserver(() => {
      if (el.offsetWidth && Math.abs(el.offsetHeight - el.scrollHeight) > 1) resize()
    })
    observer.observe(el)
    window.addEventListener('resize', resize)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', resize)
    }
  }, [doc.title, doc.format, zoom, showAI, focus, ed])
  if (!ed) return null
  return (
    <div className={'desk ' + (focus ? 'focused' : '') + (!showAI ? ' ai-closed' : '')}>
      <div className="manuscript">
        <Toolbar ed={ed} doc={doc} addQuote={addQuote} />
        <div className="sheet-scroll">
          <article className="sheet formatted" style={{ ...fmtVars(doc.format), zoom: zoom / 100 }}>
            <textarea
              rows={1}
              ref={title}
              className="article-title"
              aria-label="文章标题"
              placeholder="未命名文章"
              value={doc.title}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  ed.commands.focus('start')
                }
              }}
              onChange={(e) => update({ title: e.target.value.replace(/[\r\n]/g, '') })}
            />
            <div className="paper-info">
              <button title="选择格式模板" onClick={openStyles}>
                <FileText size={14} />
                {doc.format.name}
                <ChevronDown size={13} />
              </button>
              <i />
              <span>
                <CalendarDays size={14} />
                {displayDate(doc.createdAt).replace(/\//g, '.')}
              </span>
              {doc.example && <span className="example-tag">示例稿</span>}
            </div>
            <EditorContent editor={ed} />
          </article>
        </div>
        <div className="editor-status">
          <span>{wordCount(ed.getText()).toLocaleString()} 字</span>
          <i />
          <span>{ed.state.doc.childCount} 个段落</span>
          {selection.text && (
            <button className="selected-text" onClick={addQuote}>
              <BookmarkPlus size={14} />
              存入金句库
            </button>
          )}
          <div className="flex1" />
          <Icon icon={Minus} label="缩小" disabled={zoom <= 70} onClick={() => setZoom(zoom - 10)} />
          <button title="恢复 100%" onClick={() => setZoom(100)}>
            {zoom}%
          </button>
          <Icon icon={Plus} label="放大" disabled={zoom >= 160} onClick={() => setZoom(zoom + 10)} />
          <i />
          <Icon
            icon={focus ? Minimize2 : Maximize2}
            label={focus ? '退出专注写作' : '专注写作'}
            onClick={() => setFocus(!focus)}
          />
          {!focus && !showAI && (
            <Icon icon={PanelRightOpen} label="打开写作助手" onClick={() => setAI(true)} />
          )}
        </div>
      </div>
      {!focus && showAI && (
        <Assistant
          {...{ s, doc, update, active, models, selectModel, modelSettings, go, runAI, addQuote, selection }}
          close={() => setAI(false)}
        />
      )}
    </div>
  )
}
