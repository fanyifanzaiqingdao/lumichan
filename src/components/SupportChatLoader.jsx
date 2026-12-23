import { useEffect, useState } from 'react'
import { MessageCircle } from 'lucide-react'
import { useLocation } from '../i18n/router.jsx'
import { t } from '../i18n/runtime.js'
import './SupportChat.css'

// Keep the launcher immediate; download conversation code only on first use.
export default function SupportChatLoader() {
  const { pathname } = useLocation()
  const [Chat, setChat] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  async function open() {
    if (loading) return
    setLoading(true); setError(false)
    try {
      const module = await import('./SupportChat.jsx')
      setChat(() => module.default)
    } catch { setError(true) } finally { setLoading(false) }
  }
  useEffect(() => {
    if (new URLSearchParams(location.search).get('chat') === '1') open()
  }, [])
  if (Chat) return <Chat initiallyOpen />
  if (!(pathname === '/' || pathname.startsWith('/traveler'))) return null
  return <div className="lc-chat">
    {error && <p role="alert">{t('Please try again.')}</p>}
    <button className="lc-chat-launcher" aria-label={t('Chat with Lumichan')} aria-busy={loading} disabled={loading} onClick={open}>
      <MessageCircle size={24} /><span>{t(loading ? 'Loading…' : 'Ask Lumichan')}</span>
    </button>
  </div>
}
