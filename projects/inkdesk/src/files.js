function decodeText(data) {
  const bytes = new Uint8Array(data)
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes)
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('gb18030').decode(bytes)
  }
}

async function pdfText(data) {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist/build/pdf.mjs'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  // Some CJK PDFs depend on external character maps. Restrict requests to
  // Vite's local assets and only load the ones used by this PDF.
  const maps = import.meta.glob('/node_modules/pdfjs-dist/cmaps/*.bcmap', {
    eager: true,
    import: 'default',
    query: '?url&no-inline',
  })
  class LocalData {
    async fetch({ kind, filename }) {
      const url = maps['/node_modules/pdfjs-dist/cmaps/' + filename]
      if (kind !== 'cMapUrl' || !url) throw new Error('缺少 PDF 字体资源。')
      const res = await fetch(url)
      if (!res.ok) throw new Error('无法读取 PDF 字符映射。')
      return new Uint8Array(await res.arrayBuffer())
    }
  }
  const task = pdfjs.getDocument({
    data,
    BinaryDataFactory: LocalData,
    useWorkerFetch: false,
    useWasm: false,
  })
  try {
    const pdf = await task.promise
    const pages = []
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i)
      const { items } = await page.getTextContent()
      const lines = []
      let line = ''
      for (const item of items) {
        if (!('str' in item)) continue
        line += item.str
        if (item.hasEOL) {
          lines.push(line)
          line = ''
        }
      }
      lines.push(line)
      pages.push(lines.join('\n').trim())
      page.cleanup()
    }
    // Printed PDFs sometimes map Chinese text to Kangxi radical glyphs.
    // Normalize those glyphs without changing mathematical superscripts.
    return pages.join('\n\n').replace(/[\u2e80-\u2fdf\uf900-\ufaff]/gu, (c) => c.normalize('NFKC'))
  } catch (e) {
    if (e.name === 'PasswordException') throw new Error('PDF 已加密，请先解锁后再导入。')
    throw new Error('无法读取 PDF，请检查文件是否完整。', { cause: e })
  } finally {
    await task.destroy()
  }
}

export async function readFileText(file) {
  const ext = file.name.split('.').pop().toLowerCase()
  if (!['txt', 'md', 'markdown', 'docx', 'pdf'].includes(ext)) {
    throw new Error('请选择 TXT、Markdown、DOCX 或 PDF 文件。')
  }
  const data = await file.arrayBuffer()
  let text
  if (ext === 'docx') {
    const { default: mammoth } = await import('mammoth/mammoth.browser.js')
    try {
      text = (await mammoth.extractRawText({ arrayBuffer: data })).value
    } catch (e) {
      throw new Error('无法读取 Word 文档，请检查文件是否为未加密的 DOCX。', { cause: e })
    }
  } else if (ext === 'pdf') text = await pdfText(data)
  else text = decodeText(data)
  text = text.replace(/\r\n?/g, '\n').replace(/\0/g, '').trim()
  if (!text)
    throw new Error(
      ext === 'pdf' ? 'PDF 中没有可提取的文本，扫描件请先做文字识别。' : '文档中没有可提取的文字。',
    )
  return text
}

function color(value, fallback) {
  if (/^#[0-9a-f]{6}$/i.test(value)) return value.slice(1).toUpperCase()
  if (/^#[0-9a-f]{3}$/i.test(value))
    return [...value.slice(1)]
      .map((c) => c + c)
      .join('')
      .toUpperCase()
  const rgb = value?.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  if (!rgb) return fallback
  return rgb
    .slice(1)
    .map((n) => Number(n).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
}

function fontName(name) {
  const font = name
    .split(',')[0]
    .trim()
    .replace(/^["']|["']$/g, '')
  return { 默认黑体: '黑体', 苹方: 'PingFang SC', '-apple-system': '黑体' }[font] || font
}

function inlineStyle(el, base) {
  const style = el.style
  const tag = el.localName
  const next = { ...base }
  if (tag === 'strong' || tag === 'b' || style.fontWeight === 'bold' || +style.fontWeight >= 600)
    next.bold = true
  if (style.fontWeight === 'normal' || style.fontWeight === '400') next.bold = false
  if (tag === 'em' || tag === 'i' || style.fontStyle === 'italic') next.italics = true
  if (tag === 'u' || style.textDecorationLine.includes('underline')) next.underline = { type: 'single' }
  if (['s', 'del', 'strike'].includes(tag) || style.textDecorationLine.includes('line-through'))
    next.strike = true
  if (tag === 'sub') next.subScript = true
  if (tag === 'sup') next.superScript = true
  if (tag === 'code') next.font = 'Consolas'
  if (style.fontFamily) next.font = fontName(style.fontFamily)
  if (style.color) next.color = color(style.color, base.color)
  if (tag === 'mark' || style.backgroundColor) {
    const fill = color(style.backgroundColor || el.dataset.color, 'FFF2A8')
    next.shading = { type: 'clear', color: 'auto', fill }
  }
  const size = parseFloat(style.fontSize)
  if (size > 0) {
    const unit = style.fontSize.replace(/[\d.]/g, '')
    next.size = Math.round(size * ({ px: 1.5, pt: 2, em: base.size, '%': base.size / 100 }[unit] || 1.5))
  }
  return next
}

export async function exportWord(doc) {
  const { Document, Paragraph, TextRun, ExternalHyperlink, Packer, HeadingLevel } = await import('docx')
  const title = doc.title?.trim() || '未命名文章'
  const content = document.createElement('template')
  content.innerHTML = doc.html || ''
  const blocks = []
  const lists = []
  const heading = { title: HeadingLevel.TITLE, h1: HeadingLevel.HEADING_1, h2: HeadingLevel.HEADING_2 }
  const alignments = { left: 'left', right: 'right', center: 'center', justify: 'both', both: 'both' }

  function runs(node, style) {
    if (node.nodeType === Node.TEXT_NODE) return [new TextRun({ ...style, text: node.nodeValue })]
    if (node.nodeType !== Node.ELEMENT_NODE || ['style', 'script', 'iframe'].includes(node.localName))
      return []
    if (node.localName === 'br') return [new TextRun({ ...style, break: 1 })]
    const next = inlineStyle(node, style)
    const children = Array.from(node.childNodes).flatMap((child) => runs(child, next))
    if (node.localName === 'a' && /^https?:\/\//i.test(node.getAttribute('href') || '')) {
      return [new ExternalHyperlink({ link: node.getAttribute('href'), children })]
    }
    return children
  }

  function paragraph(node, kind, list, quote = false) {
    const f = { font: '宋体', size: 16, line: 1.8, indent: 0, ...doc.format?.body, ...doc.format?.[kind] }
    // Word uses half-points for font sizes, twips for indents, and 240 units per single line.
    const base = {
      font: fontName(f.font),
      size: Math.round(f.size * 1.5),
      color: color(f.color, '222222'),
      bold: !!f.bold,
    }
    blocks.push(
      new Paragraph({
        heading: heading[kind],
        keepNext: kind !== 'body',
        alignment: alignments[node.style?.textAlign || f.align] || 'left',
        spacing: {
          before: kind === 'body' ? 0 : 120,
          after: kind === 'body' ? 0 : 120,
          line: Math.round(f.line * 240),
          lineRule: 'auto',
        },
        indent: list ? undefined : { firstLine: Math.round(f.indent * f.size * 15), left: quote ? 360 : 0 },
        ...list,
        children: runs(node, base),
      }),
    )
  }

  function walk(container, depth = 0, quote = false, marker) {
    for (const node of container.childNodes) {
      const tag = node.localName
      if (node.nodeType === Node.TEXT_NODE && !node.nodeValue.trim()) continue
      if (tag === 'blockquote' || tag === 'div') {
        walk(node, depth, quote || tag === 'blockquote', marker)
      } else if (tag === 'ol' || tag === 'ul') {
        const level = Math.min(8, depth)
        const reference = 'ordered-' + lists.length
        if (tag === 'ol') {
          lists.push({
            reference,
            levels: [
              {
                level,
                format: 'decimal',
                text: '%' + (level + 1) + '.',
                start: Math.max(1, Number(node.getAttribute('start')) || 1),
                alignment: 'left',
                style: { paragraph: { indent: { left: (level + 1) * 720, hanging: 360 } } },
              },
            ],
          })
        }
        for (const item of node.children) {
          walk(
            item,
            depth + 1,
            quote,
            tag === 'ul' ? { bullet: { level } } : { numbering: { level, reference } },
          )
        }
      } else if (node.nodeType === Node.ELEMENT_NODE || node.nodeType === Node.TEXT_NODE) {
        const kind = tag === 'h1' ? 'h1' : /^h[2-6]$/.test(tag) ? 'h2' : 'body'
        paragraph(node, kind, marker, quote)
      }
      marker = undefined
    }
  }

  paragraph(document.createTextNode(title), 'title')
  walk(content.content)
  const word = new Document({
    title,
    creator: '',
    numbering: { config: lists },
    sections: [{ children: blocks }],
  })
  const url = URL.createObjectURL(await Packer.toBlob(word))
  const link = document.createElement('a')
  link.href = url
  link.download = title.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').slice(0, 80) + '.docx'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
