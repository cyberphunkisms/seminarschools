// Netlify's standard emails land at the site root. Route only Identity
// fragments, before the homepage loads. Never put the token in a query string.
;(() => {
  if (!['/', '/index.html'].includes(location.pathname) || !location.hash) return
  const params = new URLSearchParams(location.hash.slice(1))
  const keys = ['confirmation_token','recovery_token','invite_token','email_change_token','access_token']
  if (!keys.some(key => params.has(key))) return
  const original = location.hash
  history.replaceState(null, '', location.pathname)
  location.replace('/bb/play/account/' + original)
})()
