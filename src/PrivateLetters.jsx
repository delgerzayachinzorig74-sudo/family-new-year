import { useState, useEffect, useCallback } from 'react'
import { supabase } from './supabase'
import './PrivateLetters.css'

function formatDate(value) {
  if (!value) return ''

  return new Date(value).toLocaleString('mn-MN', {
    timeZone: 'Asia/Ulaanbaatar',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

export default function PrivateLetters({ userId, onClose }) {
  const [members, setMembers] = useState([])
  const [letters, setLetters] = useState([])
  const [recipientId, setRecipientId] = useState('')
  const [message, setMessage] = useState('')
  const [isAnonymous, setIsAnonymous] = useState(false)
  const [tab, setTab] = useState('inbox')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Гэр бүлийн гишүүд болон захидлуудыг унших
  const loadLetters = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const { data: profiles, error: profileError } =
        await supabase
          .from('profiles')
          .select('id, full_name')
          .order('full_name')

      if (profileError) throw profileError

      // Илгээгчийн мэдээллийг хамгаалсан функц
      const { data, error: letterError } =
        await supabase.rpc('get_my_private_letters')

      if (letterError) throw letterError

      setMembers(profiles || [])
      setLetters(data || [])

    } catch (err) {
      console.error('Private letters error:', err)
      setError('Захидлуудыг уншихад алдаа гарлаа.')
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    loadLetters()
  }, [loadLetters])

  function getName(id) {
    return members.find(member => member.id === id)?.full_name
      || 'Гэр бүлийн гишүүн'
  }

  // Нууц захидал илгээх
  async function handleSend(e) {
    e.preventDefault()

    const text = message.trim()

    if (!recipientId || !text || busy) return

    if (text.length > 2000) {
      setError('Захидал 2000 тэмдэгтээс хэтрэхгүй байна.')
      return
    }

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const { error } = await supabase
        .from('private_letters')
        .insert({
          sender_id: userId,
          recipient_id: recipientId,
          message: text,
          is_anonymous: isAnonymous
        })

      if (error) throw error

      setSuccess(
        isAnonymous
          ? 'Нэргүй захидал амжилттай илгээгдлээ! ♡'
          : 'Нууц захидал амжилттай илгээгдлээ! ♡'
      )

      setMessage('')
      setRecipientId('')
      setIsAnonymous(false)
      setTab('sent')

      await loadLetters()

    } catch (err) {
      console.error('Send letter error:', err)
      setError('Захидал илгээхэд алдаа гарлаа.')
    } finally {
      setBusy(false)
    }
  }

  // Өөрийн илгээсэн захидлыг устгах
  async function handleDelete(letterId) {
    if (busy || loading) return

    const confirmed = window.confirm(
      'Энэ захидлыг устгавал хүлээн авагчид мөн харагдахгүй болно. Устгах уу?'
    )

    if (!confirmed) return

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const { data, error } = await supabase
        .from('private_letters')
        .delete()
        .eq('id', letterId)
        .eq('sender_id', userId)
        .select('id')

      if (error) throw error
      if (!data?.length) throw new Error('Letter not deleted')

      setSuccess('Захидал устгагдлаа.')
      await loadLetters()

    } catch (err) {
      console.error('Delete letter error:', err)
      setError('Захидлыг устгаж чадсангүй.')
    } finally {
      setBusy(false)
    }
  }

  const inbox = letters.filter(
    letter => letter.recipient_id === userId
  )

  const sent = letters.filter(
    letter => letter.sender_id === userId
  )

  const visibleLetters = tab === 'inbox' ? inbox : sent

  const recipients = members.filter(
    member => member.id !== userId
  )

  return (
    <div className="private-letters">

      <p className="letter-intro">
        Зөвхөн хайртай хүндээ зориулсан нандин үгс.
      </p>

      <div className="letter-privacy">
        🔒 Захидлыг зөвхөн илгээгч болон
        хүлээн авагч гэр бүлийн гишүүн харах эрхтэй.
        Хүсвэл нэрээ нууцлан илгээх боломжтой.
      </div>

      <form className="letter-form" onSubmit={handleSend}>

        <label htmlFor="letter-recipient">
          Хэнд зориулж бичих вэ?
        </label>

        <select
          id="letter-recipient"
          value={recipientId}
          onChange={e => setRecipientId(e.target.value)}
          disabled={busy || loading}
          required
        >
          <option value="">Гэр бүлийн гишүүн сонгох</option>

          {recipients.map(member => (
            <option key={member.id} value={member.id}>
              {member.full_name}
            </option>
          ))}
        </select>

        <label htmlFor="letter-message">
          Чиний сэтгэлийн үг
        </label>

        <textarea
          id="letter-message"
          placeholder="Хайртай чамдаа..."
          value={message}
          onChange={e => setMessage(e.target.value)}
          maxLength={2000}
          rows={6}
          disabled={busy}
          required
        />

        <div className="letter-character-count">
          {message.length} / 2000
        </div>

        {/* Нэр нууцлах сонголт */}
        <div className={`letter-anonymous-option ${
          isAnonymous ? 'selected' : ''
        }`}>

          <label className="letter-anonymous-label">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={e => setIsAnonymous(e.target.checked)}
              disabled={busy || loading}
            />

            <span>🎭 Нэрээ нууцалж илгээх</span>
          </label>

          <p>
            {isAnonymous
              ? 'Хүлээн авагчид таны нэр харагдахгүй.'
              : 'Хүлээн авагч таны нэрийг харах болно.'}
          </p>

        </div>

        <button
          type="submit"
          className="letter-send"
          disabled={
            busy || loading || !recipientId || !message.trim()
          }
        >
          {busy
            ? 'Түр хүлээнэ үү...'
            : isAnonymous
              ? 'Нэргүй захидал илгээх ♡'
              : 'Нууц захидал илгээх ♡'}
        </button>

      </form>

      {error && (
        <p className="login-error" role="alert">
          {error}
        </p>
      )}

      {success && (
        <p className="success-message" role="status">
          {success}
        </p>
      )}

      <div className="letter-heading">
        <h3>Миний захидлууд</h3>

        <button
          type="button"
          className="letter-refresh"
          onClick={loadLetters}
          disabled={loading || busy}
          aria-label="Захидлуудыг шинэчлэх"
        >
          ↻
        </button>
      </div>

      <div className="letter-tabs">

        <button
          type="button"
          className={tab === 'inbox' ? 'active' : ''}
          onClick={() => setTab('inbox')}
        >
          Ирсэн ({inbox.length})
        </button>

        <button
          type="button"
          className={tab === 'sent' ? 'active' : ''}
          onClick={() => setTab('sent')}
        >
          Илгээсэн ({sent.length})
        </button>

      </div>

      {loading ? (
        <p className="letter-empty">
          Захидлуудыг уншиж байна...
        </p>
      ) : visibleLetters.length === 0 ? (
        <div className="letter-empty">
          <span>💌</span>

          <h3>
            {tab === 'inbox'
              ? 'Одоогоор ирсэн захидал байхгүй'
              : 'Одоогоор илгээсэн захидал байхгүй'}
          </h3>

          <p>Нандин үгс энд хадгалагдана.</p>
        </div>
      ) : (
        <div className="letter-list">

          {visibleLetters.map(letter => {
            const anonymousInbox =
              tab === 'inbox' && letter.is_anonymous

            const name = anonymousInbox
              ? 'Нууц илгээгч'
              : getName(
                  tab === 'inbox'
                    ? letter.sender_id
                    : letter.recipient_id
                )

            return (
              <article className="letter-card" key={letter.id}>

                <div className="letter-card-header">

                  <div className="letter-avatar">
                    {anonymousInbox
                      ? '?'
                      : name.charAt(0).toUpperCase()}
                  </div>

                  <div className="letter-author">
                    <strong>
                      {tab === 'inbox' ? 'Хэнээс: ' : 'Хэнд: '}
                      {name}
                    </strong>

                    <span>
                      {formatDate(letter.created_at)}
                    </span>
                  </div>

                  {letter.sender_id === userId && (
                    <button
                      type="button"
                      className="letter-delete"
                      onClick={() => handleDelete(letter.id)}
                      disabled={busy}
                    >
                      Устгах
                    </button>
                  )}

                </div>

                <p className="letter-content">
                  {letter.message}
                </p>

                <div className="letter-seal">
                  {letter.is_anonymous
                    ? tab === 'sent'
                      ? '🎭 Нэрээ нууцлан илгээсэн'
                      : '🎭 Нэргүй нууц захидал'
                    : '🔒 Нууц захидал'}
                </div>

              </article>
            )
          })}

        </div>
      )}

      <button
        type="button"
        className="letter-close"
        onClick={onClose}
      >
        Хаах
      </button>

    </div>
  )
}