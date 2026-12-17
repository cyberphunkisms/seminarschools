(() => {
  'use strict'
  const box = document.getElementById('book-query')
  const count = document.getElementById('book-count')
  const rows = Array.from(document.querySelectorAll('#book-pages li'), row => ({
    row, text: row.querySelector('div').innerText.toLowerCase()
  }))
  function filter() {
    const query = box.value.toLowerCase().trim()
    const number = query.match(/^(?:p(?:age)?\.?\s*)?(\d+)$/)
    const words = query.split(/\s+/)
    let matches = 0
    for (const {row, text} of rows) {
      const visible = number ? Number(row.dataset.page) === Number(number[1]) : words.every(word => text.includes(word))
      row.hidden = !visible
      if (visible) ++matches
    }
    count.textContent = matches ? matches + (matches === 1 ? ' page' : ' pages') : 'No matching page. Try a topic or a number from 1 to 40.'
  }
  document.getElementById('clear-search').addEventListener('click', () => {
    box.value = ''
    filter()
    box.focus()
  })
  box.addEventListener('input', filter)
  document.getElementById('book-tools').hidden = false
  window.addEventListener('pageshow', filter)
  filter()
})()
