const PAPER_TAGS = new Set(['P', 'BR', 'EM', 'STRONG', 'OL', 'UL', 'LI'])

export function proofBody(source: string): DocumentFragment {
  const input = document.createElement('template')
  input.innerHTML = source

  function copy(parent: Node, output: Node): void {
    for (const node of parent.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) {
        output.appendChild(document.createTextNode(node.textContent ?? ''))
        continue
      }
      if (!(node instanceof Element)) continue
      if (PAPER_TAGS.has(node.tagName)) {
        const element = document.createElement(node.tagName.toLowerCase())
        copy(node, element)
        output.appendChild(element)
      } else {
        copy(node, output)
      }
    }
  }

  const safe = document.createDocumentFragment()
  copy(input.content, safe)
  return safe
}

export function proofHTML(source: string): string {
  const wrapper = document.createElement('div')
  wrapper.append(proofBody(source))
  return wrapper.innerHTML
}
