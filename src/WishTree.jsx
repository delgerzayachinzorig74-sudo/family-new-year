import { useState, useEffect, useCallback } from 'react'
import { supabase } from './supabase'
import './WishTree.css'

const colors = [
  '#d85b65',
  '#eacb88',
  '#91c9d5',
  '#c6a0dc',
  '#f0a67c',
  '#e8e2d5'
]

const positions = [
  [160, 78],
  [135, 110],
  [184, 116],
  [114, 151],
  [160, 148],
  [207, 155],
  [91, 195],
  [136, 191],
  [184, 194],
  [231, 199],
  [66, 241],
  [113, 237],
  [160, 240],
  [207, 238],
  [254, 241]
]

export default function WishTree({ userId, onClose }) {
  const [wishes, setWishes] = useState([])
  const [message, setMessage] = useState('')
  const [selectedWish, setSelectedWish] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [page, setPage] = useState(0)

  const loadWishes = useCallback(async () => {
    setLoading(true)

    try {
      const { data, error } = await supabase
        .from('wishes')
        .select('id, user_id, message, created_at')
        .order('created_at', { ascending: true })

      if (error) throw error

      const { data: profiles, error: profileError } =
        await supabase
          .from('profiles')
          .select('id, full_name')

      if (profileError) throw profileError

      const names = Object.fromEntries(
        (profiles || []).map(p => [p.id, p.full_name])
      )

      const items = (data || []).map(wish => ({
        ...wish,
        author: names[wish.user_id] || 'Гэр бүлийн гишүүн'
      }))

      setWishes(items)

      setPage(current =>
        Math.min(
          current,
          Math.max(0, Math.ceil(items.length / 15) - 1)
        )
      )

    } catch (err) {
      console.error(err)
      setError('Хүслийг уншихад алдаа гарлаа.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadWishes()
  }, [loadWishes, userId])

  async function addWish(e) {
    e.preventDefault()

    const text = message.trim()

    if (!text || busy || loading) return

    if (text.length > 500) {
      setError('Хүсэл 500 тэмдэгтээс хэтрэхгүй байна.')
      return
    }

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const { error } = await supabase
        .from('wishes')
        .insert({
          user_id: userId,
          message: text
        })

      if (error) throw error

      setMessage('')
      setSuccess('Таны хүсэл гацуурт нэмэгдлээ! ✨')

      await loadWishes()

    } catch (err) {
      console.error(err)
      setError('Хүсэл нэмэхэд алдаа гарлаа.')
    } finally {
      setBusy(false)
    }
  }

  async function deleteWish(wish) {
    if (wish.user_id !== userId || busy) return

    if (!window.confirm('Энэ хүслийг устгах уу?')) return

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const { error } = await supabase
        .from('wishes')
        .delete()
        .eq('id', wish.id)
        .eq('user_id', userId)

      if (error) throw error

      setSelectedWish(null)
      setSuccess('Хүсэл устгагдлаа.')

      await loadWishes()

    } catch (err) {
      console.error(err)
      setError('Хүсэл устгахад алдаа гарлаа.')
    } finally {
      setBusy(false)
    }
  }

  const visibleWishes = wishes.slice(
    page * 15,
    (page + 1) * 15
  )

  const totalPages = Math.max(
    1,
    Math.ceil(wishes.length / 15)
  )

  function formatDate(value) {
    if (!value) return ''

    return new Date(value).toLocaleDateString('mn-MN', {
      timeZone: 'Asia/Ulaanbaatar'
    })
  }

  return (
    <div className="wish-tree-section">

      <div className="wish-intro">
        <span>✦ ❄ ✦</span>

        <h3>2027 оны хүслийн гацуур</h3>

        <p>
          Ирэх оны хүсэл мөрөөдлөөрөө
          гэр бүлийнхээ гацуурыг чимэглэцгээе.
        </p>
      </div>

      <div className="wish-tree-stage">

        <svg
          className="wish-tree-svg"
          viewBox="0 0 320 310"
          aria-label="Хүслийн гацуур"
        >
          <defs>
            <linearGradient
              id="wishTreeGradient"
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor="#438b62" />
              <stop offset="100%" stopColor="#174a34" />
            </linearGradient>

            <radialGradient id="wishStarGlow">
              <stop offset="0%" stopColor="#fff3b0" />
              <stop offset="100%" stopColor="#eacb88" stopOpacity="0" />
            </radialGradient>
          </defs>

          {Array.from({ length: 40 }, (_, i) => (
            <circle
              key={i}
              cx={(i * 71.3) % 320}
              cy={(i * 47.7) % 310}
              r={i % 3 === 0 ? 1.7 : 0.8}
              fill="#fff8df"
              opacity="0.45"
            />
          ))}

          <circle
            cx="160"
            cy="29"
            r="32"
            fill="url(#wishStarGlow)"
          />

          <rect
            x="146"
            y="254"
            width="28"
            height="37"
            rx="4"
            fill="#8c6245"
          />

          <path
            d="M160 35
               L89 137
               L115 137
               L65 200
               L96 200
               L35 259
               L285 259
               L224 200
               L255 200
               L205 137
               L231 137 Z"
            fill="url(#wishTreeGradient)"
            stroke="#559b71"
            strokeWidth="1.5"
          />

          <path
            className="wish-star"
            d="M160 8
               L166 21
               L181 23
               L170 34
               L173 49
               L160 42
               L147 49
               L150 34
               L139 23
               L154 21 Z"
            fill="#f6d58a"
          />

          <path
            d="M119 101 Q156 132 199 114
               M95 161 Q155 194 225 169
               M67 223 Q155 264 254 228"
            fill="none"
            stroke="#eacb88"
            strokeWidth="2"
            strokeDasharray="2 6"
            strokeLinecap="round"
          />

          {visibleWishes.map((wish, i) => {
            const [x, y] = positions[i]

            return (
              <g
                key={wish.id}
                className="wish-ornament"
                role="button"
                tabIndex={0}
                aria-label={`${wish.author}-ийн хүсэл`}
                onClick={() => setSelectedWish(wish)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setSelectedWish(wish)
                  }
                }}
              >
                <rect
                  x={x - 3}
                  y={y - 14}
                  width="6"
                  height="6"
                  rx="1"
                  fill="#eacb88"
                />

                <circle
                  cx={x}
                  cy={y}
                  r="11"
                  fill={colors[i % colors.length]}
                  stroke="#ffffff"
                  strokeOpacity="0.3"
                />

                <circle
                  cx={x - 3}
                  cy={y - 4}
                  r="3"
                  fill="#ffffff"
                  opacity="0.5"
                />
              </g>
            )
          })}

        </svg>

        <div className="wish-tree-count">
          ✨ {wishes.length} нандин хүсэл
        </div>

        {totalPages > 1 && (
          <div className="wish-pagination">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage(p => p - 1)}
            >
              ←
            </button>

            <span>{page + 1} / {totalPages}</span>

            <button
              type="button"
              disabled={page >= totalPages - 1}
              onClick={() => setPage(p => p + 1)}
            >
              →
            </button>
          </div>
        )}

        <p className="wish-tree-hint">
          {wishes.length > 0
            ? 'Бөмбөлөг дээр дарж хүслийг уншаарай.'
            : 'Гацууртаа хамгийн анхны хүслээ нэмээрэй.'}
        </p>

      </div>

      {selectedWish && (
        <div className="wish-selected">

          <button
            type="button"
            className="wish-selected-close"
            onClick={() => setSelectedWish(null)}
            aria-label="Хаах"
          >
            ×
          </button>

          <span className="wish-selected-icon">✨</span>

          <p>{selectedWish.message}</p>

          <strong>♡ {selectedWish.author}</strong>

          <small>
            {formatDate(selectedWish.created_at)}
          </small>

          {selectedWish.user_id === userId && (
            <button
              type="button"
              className="wish-delete"
              disabled={busy}
              onClick={() => deleteWish(selectedWish)}
            >
              Хүслээ устгах
            </button>
          )}

        </div>
      )}

      <form className="wish-form" onSubmit={addWish}>

        <label htmlFor="wish-message">
          Ирэх оны хүсэл мөрөөдөл
        </label>

        <textarea
          id="wish-message"
          placeholder="2027 онд би..."
          value={message}
          onChange={e => setMessage(e.target.value)}
          maxLength={500}
          disabled={busy}
          rows={4}
          required
        />

        <div className="wish-character-count">
          {message.length} / 500
        </div>

        <button
          className="wish-add-button"
          type="submit"
          disabled={busy || loading || !message.trim()}
        >
          {busy ? 'Түр хүлээнэ үү...' : '✨ Хүслээ нэмэх'}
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

      <div className="wish-list-heading">
        <h3>Бидний хүсэл мөрөөдөл</h3>

        <button
          type="button"
          className="refresh-button"
          disabled={busy || loading}
          onClick={loadWishes}
          aria-label="Хүслийг шинэчлэх"
        >
          ↻
        </button>
      </div>

      {loading ? (
        <p className="wish-empty">Уншиж байна...</p>
      ) : wishes.length === 0 ? (
        <p className="wish-empty">
          Одоогоор хүсэл нэмэгдээгүй байна.
        </p>
      ) : (
        <div className="wish-list">

          {[...wishes].reverse().map(wish => (
            <article className="wish-card" key={wish.id}>

              <div className="wish-card-header">
                <span className="wish-card-icon">✦</span>

                <div className="wish-card-author">
                  <strong>{wish.author}</strong>
                  <small>{formatDate(wish.created_at)}</small>
                </div>

                {wish.user_id === userId && (
                  <button
                    type="button"
                    className="wish-delete"
                    disabled={busy}
                    onClick={() => deleteWish(wish)}
                  >
                    Устгах
                  </button>
                )}
              </div>

              <p>{wish.message}</p>

            </article>
          ))}

        </div>
      )}

      <button
        type="button"
        className="greetings-close"
        onClick={onClose}
      >
        Хаах
      </button>

    </div>
  )
}