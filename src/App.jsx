import { supabase } from './supabase'
import { useState, useEffect, useCallback } from 'react'
import PrivateLetters from './PrivateLetters'
import MemoryAlbum from './MemoryAlbum'
import WishTree from './WishTree'
import Register from './Register'
import './App.css'

const target = new Date('2027-01-01T00:00:00+08:00')

function getTimeLeft() {
  const seconds = Math.max(
    0, Math.floor((target - new Date()) / 1000)
  )

  return [
    Math.floor(seconds / 86400),
    Math.floor((seconds % 86400) / 3600),
    Math.floor((seconds % 3600) / 60),
    seconds % 60
  ]
}

const snowflakes = Array.from({ length: 65 }, (_, i) => ({
  left: `${(i * 37.7) % 100}%`,
  animationDuration: `${7 + (i % 12)}s`,
  animationDelay: `${-(i % 15)}s`,
  fontSize: `${8 + (i % 16)}px`,
  opacity: 0.3 + (i % 6) / 10
}))

const features = [
  {
    icon: '💌',
    title: 'Мэндчилгээ',
    desc: 'Хайртай хүмүүстээ сэтгэлийн үгээ илгээгээрэй.'
  },
  {
    icon: '🔐',
    title: 'Нууц захидал',
    desc: 'Зөвхөн чамд зориулсан нандин үгс.'
  },
  {
    icon: '📸',
    title: 'Дурсамжийн цомог',
    desc: 'Хамтдаа өнгөрүүлсэн аз жаргалтай мөчүүд.'
  },
  {
    icon: '🎄',
    title: 'Хүслийн гацуур',
    desc: 'Ирэх оны хүсэл мөрөөдлөө хуваалцаарай.'
  }
]

// Огноо, цагийн формат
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

// Мэндчилгээний хэсэг
function Greetings({ userId, profile, onClose }) {
  const [message, setMessage] = useState('')
  const [greetings, setGreetings] = useState([])
  const [reactions, setReactions] = useState([])
  const [profiles, setProfiles] = useState({})
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Өгөгдлийн сангаас мэдээлэл авах
  const loadGreetings = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const { data: greetingData, error: greetingError } =
        await supabase
          .from('greetings')
          .select('id, sender_id, recipient_id, message, created_at')
          .is('recipient_id', null)
          .order('created_at', { ascending: false })

      if (greetingError) throw greetingError

      const ids = greetingData.map(item => item.id)

      let reactionData = []

      if (ids.length > 0) {
        const { data, error } = await supabase
          .from('reactions')
          .select('id, user_id, greeting_id')
          .in('greeting_id', ids)

        if (error) throw error

        reactionData = data || []
      }

      const { data: profileData, error: profileError } =
        await supabase
          .from('profiles')
          .select('id, full_name')

      if (profileError) {
        console.error('Profiles error:', profileError)
      }

      const names = {}

      for (const item of profileData || []) {
        names[item.id] = item.full_name
      }

      if (profile?.full_name) {
        names[userId] = profile.full_name
      }

      setGreetings(greetingData || [])
      setReactions(reactionData)
      setProfiles(names)

    } catch (err) {
      console.error('Greetings error:', err)
      setError('Мэндчилгээг уншихад алдаа гарлаа.')
    } finally {
      setLoading(false)
    }
  }, [userId, profile])

  useEffect(() => {
    loadGreetings()
  }, [loadGreetings])

  // Мэндчилгээ нийтлэх
  async function handlePublish(e) {
    e.preventDefault()

    const text = message.trim()

    if (!text || busy) return

    if (text.length > 1000) {
      setError('Мэндчилгээ 1000 тэмдэгтээс хэтрэхгүй байна.')
      return
    }

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const { error } = await supabase
        .from('greetings')
        .insert({
          sender_id: userId,
          recipient_id: null,
          message: text
        })

      if (error) throw error

      setMessage('')
      setSuccess('Мэндчилгээ амжилттай нийтлэгдлээ! ♡')

      await loadGreetings()

    } catch (err) {
      console.error('Publish error:', err)
      setError('Мэндчилгээ нийтлэхэд алдаа гарлаа.')
    } finally {
      setBusy(false)
    }
  }

  // Зүрх дарах, цуцлах
  async function handleReaction(greetingId) {
    if (busy || loading) return

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const existing = reactions.find(
        item =>
          item.greeting_id === greetingId &&
          item.user_id === userId
      )

      if (existing) {
        const { error } = await supabase
          .from('reactions')
          .delete()
          .eq('id', existing.id)
          .eq('user_id', userId)

        if (error) throw error

      } else {
        const { error } = await supabase
          .from('reactions')
          .insert({
            user_id: userId,
            greeting_id: greetingId
          })

        if (error && error.code !== '23505') {
          throw error
        }
      }

      await loadGreetings()

    } catch (err) {
      console.error('Reaction error:', err)
      setError('Зүрх дарах үйлдэл амжилтгүй боллоо.')
    } finally {
      setBusy(false)
    }
  }

  // Өөрийн мэндчилгээг устгах
  async function handleDelete(greetingId) {
    if (busy || loading) return

    const confirmed = window.confirm(
      'Та энэ мэндчилгээг устгахдаа итгэлтэй байна уу?'
    )

    if (!confirmed) return

    setBusy(true)
    setError('')
    setSuccess('')

    try {
      const { error } = await supabase
        .from('greetings')
        .delete()
        .eq('id', greetingId)
        .eq('sender_id', userId)

      if (error) throw error

      await loadGreetings()

    } catch (err) {
      console.error('Delete error:', err)
      setError('Мэндчилгээг устгаж чадсангүй.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="greetings-section">

      <p className="greetings-intro">
        Хайртай хүмүүстээ сэтгэлийн үгээ үлдээгээрэй.
      </p>

      <form
        className="greeting-form"
        onSubmit={handlePublish}
      >
        <label htmlFor="greeting-message">
          Мэндчилгээ бичих
        </label>

        <textarea
          id="greeting-message"
          placeholder="Хайртай гэр бүлийнхэндээ..."
          value={message}
          onChange={e => setMessage(e.target.value)}
          maxLength={1000}
          rows={5}
          required
        />

        <div className="character-count">
          {message.length} / 1000
        </div>

        <button
          type="submit"
          className="publish-button"
          disabled={busy || loading || !message.trim()}
        >
          {busy
            ? 'Түр хүлээнэ үү...'
            : 'Мэндчилгээ нийтлэх ✦'}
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

      <div className="greetings-heading">
        <h3>Бидний мэндчилгээ</h3>

        <button
          type="button"
          onClick={loadGreetings}
          disabled={loading || busy}
          className="refresh-button"
          aria-label="Мэндчилгээ шинэчлэх"
        >
          ↻
        </button>
      </div>

      {loading ? (
        <p className="empty-message">
          Мэндчилгээг уншиж байна...
        </p>
      ) : greetings.length === 0 ? (
        <div className="empty-greetings">
          <span>💌</span>
          <h3>Анхны мэндчилгээгээ бичээрэй</h3>
          <p>
            Энд бидний сэтгэлийн үгс хадгалагдана.
          </p>
        </div>
      ) : (
        <div className="greeting-list">
          {greetings.map(item => {
            const name =
              profiles[item.sender_id] ||
              'Гэр бүлийн гишүүн'

            const itemReactions = reactions.filter(
              reaction => reaction.greeting_id === item.id
            )

            const liked = itemReactions.some(
              reaction => reaction.user_id === userId
            )

            return (
              <article
                className="greeting-card"
                key={item.id}
              >

                <div className="greeting-header">

                  <div className="greeting-avatar">
                    {name.charAt(0).toUpperCase()}
                  </div>

                  <div className="greeting-author">
                    <strong>{name}</strong>

                    <span>
                      {formatDate(item.created_at)}
                    </span>
                  </div>

                  {item.sender_id === userId && (
                    <button
                      type="button"
                      className="delete-button"
                      onClick={() => handleDelete(item.id)}
                      disabled={busy}
                      title="Мэндчилгээ устгах"
                    >
                      Устгах
                    </button>
                  )}

                </div>

                <p className="greeting-content">
                  {item.message}
                </p>

                <div className="greeting-actions">
                  <button
                    type="button"
                    className={`reaction-button ${liked ? 'liked' : ''}`}
                    onClick={() => handleReaction(item.id)}
                    disabled={busy}
                    aria-pressed={liked}
                  >
                    {liked ? '❤️' : '🤍'}
                    {' '}
                    {itemReactions.length}
                  </button>
                </div>

              </article>
            )
          })}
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

function App() {
  const [time, setTime] = useState(getTimeLeft)
  const [selected, setSelected] = useState(null)

  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [profileLoading, setProfileLoading] = useState(true)
  const [authReady, setAuthReady] = useState(false)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [profileError, setProfileError] = useState('')
  const [loading, setLoading] = useState(false)

  const [isRecovering, setIsRecovering] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [resetMessage, setResetMessage] = useState('')

  // Шинэ жилийн тоолуур
  useEffect(() => {
    const timer = setInterval(() => {
      setTime(getTimeLeft())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  // Нэвтэрсэн хэрэглэгчийн төлөв
  useEffect(() => {
    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((event, newSession) => {
        setSession(newSession)
        setAuthReady(true)

        if (event === 'PASSWORD_RECOVERY' && newSession) {
          setIsRecovering(true)
          setNewPassword('')
          setConfirmPassword('')
          setError('')
          setResetMessage('')
          setSelected('Шинэ нууц үг')
          return
        }

        if (!newSession) {
          setProfile(null)
          setSelected(null)
          setIsRecovering(false)
        }
      })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const userId = session?.user?.id

  const isMember = Boolean(
    userId && profile?.id === userId
  )

  // Хэрэглэгчийн профайл
  useEffect(() => {
    if (isRecovering) return

    let active = true

    setProfile(null)
    setProfileError('')

    if (!userId) {
      setProfileLoading(false)
      return
    }

    setProfileLoading(true)

    async function loadProfile() {
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('id, full_name')
          .eq('id', userId)
          .maybeSingle()

        if (!active) return

        if (error) throw error

        if (data) {
          setProfile(data)

          setSelected(current =>
            current === 'Гэр бүлдээ нэгдэх' ||
            current === 'Бүртгүүлэх' ||
            current === 'Нэвтрэх'
              ? null
              : current
          )
        } else {
          setProfile(null)
          setSelected('Гэр бүлдээ нэгдэх')
        }

      } catch (err) {
        if (!active) return

        console.error('Profile error:', err)

        setProfileError(
          'Хэрэглэгчийн эрхийг шалгахад алдаа гарлаа.'
        )
      } finally {
        if (active) {
          setProfileLoading(false)
        }
      }
    }

    loadProfile()

    return () => {
      active = false
    }
  }, [userId, isRecovering])

  // Урилга баталгаажсаны дараа профайл шинэчлэх
  async function refreshProfile() {
    setProfileLoading(true)
    setProfileError('')

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name')
        .eq('id', userId)
        .single()

      if (error) throw error

      setProfile(data)
      setSelected(null)

    } catch (err) {
      console.error('Profile refresh error:', err)

      setProfileError(
        'Профайл шинэчлэхэд алдаа гарлаа. Дахин нэвтэрнэ үү.'
      )
    } finally {
      setProfileLoading(false)
    }
  }

  // Цонх нээлттэй үед арын хэсгийг гүйлгэхгүй
  useEffect(() => {
    if (!selected && !isRecovering) return

    const previous = document.body.style.overflow

    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previous
    }
  }, [selected, isRecovering])

  // Нэвтрэх
  async function handleLogin(e) {
    e.preventDefault()

    setError('')
    setLoading(true)

    try {
      const { error } =
        await supabase.auth.signInWithPassword({
          email: email.trim(),
          password
        })

      if (error) {
        console.error('Login error:', error.message)

        if (error.message === 'Email not confirmed') {
          setError(
            'Эхлээд и-мэйл хаягаа баталгаажуулна уу.'
          )
        } else {
          setError(
            'Нэвтэрч чадсангүй. И-мэйл, нууц үгээ шалгана уу.'
          )
        }

        return
      }

      setEmail('')
      setPassword('')

    } catch (err) {
      console.error(err)
      setError('Холболтын алдаа гарлаа.')
    } finally {
      setLoading(false)
    }
  }

  // Нууц үг сэргээх цонх нээх
  function openForgotPassword() {
    setError('')
    setResetMessage('')
    setPassword('')
    setSelected('Нууц үг сэргээх')
  }

  // Нууц үг сэргээх холбоос илгээх
  async function handleResetPassword(e) {
    e.preventDefault()

    setError('')
    setResetMessage('')
    setLoading(true)

    try {
      const { error } =
        await supabase.auth.resetPasswordForEmail(
          email.trim(),
          {
            redirectTo:
              window.location.origin + '/?recovery=1'
          }
        )

      if (error) throw error

      setResetMessage(
        'Хэрэв бүртгэлтэй имэйл бол нууц үг сэргээх холбоос илгээгдэнэ. Имэйлээ шалгана уу.'
      )

    } catch (err) {
      console.error('Password reset error:', err)

      setError(
        'Холбоос илгээж чадсангүй. Түр хүлээгээд дахин оролдоно уу.'
      )
    } finally {
      setLoading(false)
    }
  }

  // Шинэ нууц үг хадгалах
  async function handleUpdatePassword(e) {
    e.preventDefault()

    setError('')
    setResetMessage('')

    if (!isRecovering || !session) {
      setError('Сэргээх холбоос хүчингүй байна.')
      return
    }

    if (newPassword.length < 8) {
      setError(
        'Нууц үг хамгийн багадаа 8 тэмдэгттэй байна.'
      )
      return
    }

    if (newPassword !== confirmPassword) {
      setError('Нууц үг хоорондоо тохирохгүй байна.')
      return
    }

    setLoading(true)

    try {
      const { error } =
        await supabase.auth.updateUser({
          password: newPassword
        })

      if (error) throw error

      const { error: logoutError } =
        await supabase.auth.signOut()

      if (logoutError) {
        setError(
          'Нууц үг шинэчлэгдсэн боловч гарах үйлдэл амжилтгүй боллоо.'
        )
        return
      }

      setNewPassword('')
      setConfirmPassword('')
      setPassword('')
      setEmail('')
      setIsRecovering(false)

      window.history.replaceState(
        {},
        '',
        window.location.pathname
      )

      setSelected('Нэвтрэх')

      setResetMessage(
        'Нууц үг амжилттай шинэчлэгдлээ. Шинэ нууц үгээрээ нэвтэрнэ үү.'
      )

    } catch (err) {
      console.error('Update password error:', err)

      setError(
        'Нууц үг шинэчилж чадсангүй. Холбоос болон нууц үгээ шалгана уу.'
      )
    } finally {
      setLoading(false)
    }
  }

  // Гарах
  async function handleLogout() {
    const { error } = await supabase.auth.signOut()

    if (error) {
      alert('Гарах үйлдэл амжилтгүй боллоо.')
      return
    }

    setSession(null)
    setProfile(null)
    setSelected(null)
  }

  function openLogin() {
    if (isRecovering) return

    setError('')
    setResetMessage('')
    setPassword('')
    setSelected('Нэвтрэх')
  }

  function openRegister() {
    if (isRecovering) return

    setError('')
    setResetMessage('')
    setPassword('')
    setSelected('Бүртгүүлэх')
  }

  function closeModal() {
    if (isRecovering) return

    setSelected(null)
    setPassword('')
    setError('')
    setResetMessage('')
  }

  function openFeature(title) {
    if (!authReady || isRecovering) return

    if (!session) {
      openLogin()
      return
    }

    if (profileLoading) return

    if (!isMember) {
      setSelected('Гэр бүлдээ нэгдэх')
      return
    }

    setSelected(title)
  }

  const activeModal = isRecovering
    ? 'Шинэ нууц үг'
    : selected

  return (
    <div className="app">

      <div className="snow" aria-hidden="true">
        {snowflakes.map((style, i) => (
          <span key={i} style={style}>❄</span>
        ))}
      </div>

      <header className="navbar">
        <div className="logo">✦ FAMILY 2027</div>

        {session ? (
          <div className="user-menu">

            <span>
              {profile?.full_name || session.user.email}
            </span>

            {!isMember && !profileLoading && (
              <button
                onClick={() =>
                  setSelected('Гэр бүлдээ нэгдэх')
                }
              >
                Нэгдэх
              </button>
            )}

            <button onClick={handleLogout}>
              Гарах
            </button>

          </div>
        ) : (
          <button
            onClick={openLogin}
            disabled={!authReady}
          >
            Нэвтрэх
          </button>
        )}
      </header>

      <main>
        <section className="hero">

          <div className="tree">🎄</div>

          <p className="eyebrow">
            ✦ ХАЙР ДҮҮРЭН ШИНЭ ЖИЛ ✦
          </p>

          <h1>
            Манай гэр бүлийн<br />шинэ жил
          </h1>

          <div className="year">2027</div>

          <p className="subtitle">
            Хамтдаа бүтээсэн дурсамж,
            сэтгэлээсээ илгээсэн мэндчилгээ.
          </p>

          {isMember && (
            <p className="welcome-message">
              Тавтай морил, {profile.full_name}! ♡
            </p>
          )}

          {session && !isMember && !profileLoading && (
            <p className="welcome-message">
              Урилгын кодоо баталгаажуулж гэр бүлдээ нэгдээрэй.
            </p>
          )}

          {profileError && (
            <p className="login-error">
              {profileError}
            </p>
          )}

          <p className="countdown-title">
            Шинэ жил хүртэл
          </p>

          <div className="countdown">
            {time.map((value, i) => (
              <div className="time-box" key={i}>
                <strong>
                  {String(value).padStart(2, '0')}
                </strong>

                <span>
                  {['Хоног', 'Цаг', 'Минут', 'Секунд'][i]}
                </span>
              </div>
            ))}
          </div>

          <button
            className="primary-button"
            disabled={
              !authReady || (session && profileLoading)
            }
            onClick={() => {
              if (!session) {
                openLogin()
              } else if (!isMember) {
                setSelected('Гэр бүлдээ нэгдэх')
              } else {
                document
                  .getElementById('family-features')
                  .scrollIntoView({
                    behavior: 'smooth'
                  })
              }
            }}
          >
            {!session
              ? 'Гэр бүлийн буланд нэвтрэх →'
              : isMember
                ? 'Гэр бүлийн булан руу орох →'
                : 'Гэр бүлдээ нэгдэх →'}
          </button>
        </section>

        <section
          className="features"
          id="family-features"
        >
          <p className="eyebrow">
            ✦ БИДНИЙ НАНДИН БУЛАН ✦
          </p>

          <h2>Хамтдаа бүтээх дурсамж</h2>

          <div className="feature-grid">
            {features.map(item => (
              <button
                className="feature-card"
                key={item.title}
                onClick={() => openFeature(item.title)}
              >
                <span className="feature-icon">
                  {item.icon}
                </span>

                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </button>
            ))}
          </div>
        </section>
      </main>

      {(selected || isRecovering) && (
        <div className="modal-overlay">
          <div
            className={`modal ${
              activeModal === 'Мэндчилгээ' ||
              activeModal === 'Нууц захидал' ||
              activeModal === 'Дурсамжийн цомог' ||
              activeModal === 'Хүслийн гацуур'
                ? 'greetings-modal'
                : ''
            }`}
            role="dialog"
            aria-modal="true"
            aria-label={activeModal}
          >

            <h2>
              {activeModal === 'Мэндчилгээ'
                ? '💌 Гэр бүлийн мэндчилгээ'
                : activeModal === 'Нууц захидал'
                  ? '🔐 Нууц захидал'
                  : activeModal === 'Дурсамжийн цомог'
                    ? '📸 Дурсамжийн цомог'
                    : activeModal === 'Хүслийн гацуур'
                      ? '🎄 Хүслийн гацуур'
                      : activeModal}
            </h2>

            {activeModal === 'Нэвтрэх' ? (
              <form
                className="login-form"
                onSubmit={handleLogin}
              >
                <p>
                  Гэр бүлийнхээ шинэ жилийн
                  ертөнцөд тавтай морил.
                </p>

                <label htmlFor="email">
                  Имэйл хаяг
                </label>

                <input
                  id="email"
                  type="email"
                  placeholder="Имэйл хаягаа оруулна уу"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />

                <label htmlFor="password">
                  Нууц үг
                </label>

                <input
                  id="password"
                  type="password"
                  placeholder="Нууц үгээ оруулна уу"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />

                {error && (
                  <p className="login-error" role="alert">
                    {error}
                  </p>
                )}

                {resetMessage && (
                  <p className="success-message" role="status">
                    {resetMessage}
                  </p>
                )}

                <button
                  className="login-submit"
                  type="submit"
                  disabled={loading}
                >
                  {loading
                    ? 'Нэвтэрч байна...'
                    : 'Нэвтрэх'}
                </button>

                <button
                  type="button"
                  className="register-back"
                  onClick={openForgotPassword}
                  disabled={loading}
                >
                  Нууц үгээ мартсан уу?
                </button>

                <button
                  type="button"
                  className="register-back"
                  onClick={openRegister}
                  disabled={loading}
                >
                  Бүртгэлгүй юу? Шинээр бүртгүүлэх
                </button>

                <button
                  type="button"
                  onClick={closeModal}
                  disabled={loading}
                >
                  Хаах
                </button>
              </form>

            ) : activeModal === 'Нууц үг сэргээх' ? (

              <form
                className="login-form"
                onSubmit={handleResetPassword}
              >
                <p>
                  Бүртгэлтэй имэйл хаягаа оруулна уу.
                  Нууц үг сэргээх холбоос илгээнэ.
                </p>

                <label htmlFor="reset-email">
                  Имэйл хаяг
                </label>

                <input
                  id="reset-email"
                  type="email"
                  placeholder="Имэйл хаягаа оруулна уу"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />

                {error && (
                  <p className="login-error" role="alert">
                    {error}
                  </p>
                )}

                {resetMessage && (
                  <p className="success-message" role="status">
                    {resetMessage}
                  </p>
                )}

                <button
                  type="submit"
                  className="login-submit"
                  disabled={loading}
                >
                  {loading
                    ? 'Илгээж байна...'
                    : 'Сэргээх холбоос илгээх'}
                </button>

                <button
                  type="button"
                  className="register-back"
                  onClick={openLogin}
                  disabled={loading}
                >
                  ← Нэвтрэх хэсэг рүү буцах
                </button>

                <button
                  type="button"
                  onClick={closeModal}
                  disabled={loading}
                >
                  Хаах
                </button>
              </form>

            ) : activeModal === 'Шинэ нууц үг'
                && isRecovering && session ? (

              <form
                className="login-form"
                onSubmit={handleUpdatePassword}
              >
                <p>
                  Шинэ нууц үгээ оруулна уу.
                  Хамгийн багадаа 8 тэмдэгттэй байна.
                </p>

                <label htmlFor="new-password">
                  Шинэ нууц үг
                </label>

                <input
                  id="new-password"
                  type="password"
                  placeholder="Шинэ нууц үг"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  required
                />

                <label htmlFor="confirm-password">
                  Нууц үг давтах
                </label>

                <input
                  id="confirm-password"
                  type="password"
                  placeholder="Нууц үгээ дахин оруулна уу"
                  value={confirmPassword}
                  onChange={e =>
                    setConfirmPassword(e.target.value)
                  }
                  autoComplete="new-password"
                  minLength={8}
                  required
                />

                {error && (
                  <p className="login-error" role="alert">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="login-submit"
                  disabled={loading}
                >
                  {loading
                    ? 'Хадгалж байна...'
                    : 'Шинэ нууц үг хадгалах'}
                </button>

                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={loading}
                >
                  Цуцлах
                </button>
              </form>

            ) : activeModal === 'Бүртгүүлэх' && !session ? (

              <Register
                session={null}
                onBack={openLogin}
                onClose={closeModal}
              />

            ) : activeModal === 'Гэр бүлдээ нэгдэх'
                && session && !isMember ? (

              <Register
                key={userId}
                session={session}
                onBack={closeModal}
                onComplete={refreshProfile}
                onClose={closeModal}
              />

            ) : activeModal === 'Мэндчилгээ' && isMember ? (

              <Greetings
                key={userId}
                userId={userId}
                profile={profile}
                onClose={closeModal}
              />

            ) : activeModal === 'Нууц захидал' && isMember ? (

              <PrivateLetters
                key={userId}
                userId={userId}
                profile={profile}
                onClose={closeModal}
              />

            ) : activeModal === 'Дурсамжийн цомог' && isMember ? (

              <MemoryAlbum
                key={userId}
                userId={userId}
                onClose={closeModal}
              />

            ) : activeModal === 'Хүслийн гацуур' && isMember ? (

              <WishTree
                key={userId}
                userId={userId}
                onClose={closeModal}
              />

            ) : (
              <>
                <p>
                  Энэ хэсгийг дараагийн шатанд
                  өгөгдлийн сантай холбоно.
                </p>

                <button onClick={closeModal}>
                  Хаах
                </button>
              </>
            )}

          </div>
        </div>
      )}

      <footer>
        Хайраар бүтээв ♡ · 2027
      </footer>

    </div>
  )
}

export default App