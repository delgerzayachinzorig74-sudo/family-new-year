
import { useState } from 'react'
import { supabase } from './supabase'
import './Register.css'

export default function Register({
  session,
  onBack,
  onComplete,
  onClose
}) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [inviteCode, setInviteCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function handleRegister(e) {
    e.preventDefault()

    if (busy) return

    setError('')
    setSuccess('')

    if (password.length < 8) {
      setError('Нууц үг хамгийн багадаа 8 тэмдэгттэй байна.')
      return
    }

    if (password !== confirmPassword) {
      setError('Нууц үг хоорондоо тохирохгүй байна.')
      return
    }

    setBusy(true)

    try {
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: window.location.origin
        }
      })

      if (error) throw error

      setSuccess(
        'И-мэйл хаягаа шалгаж, баталгаажуулах холбоос дээр дарна уу. Дараа нь нэвтэрч урилгын кодоо оруулаарай.'
      )

      setPassword('')
      setConfirmPassword('')

    } catch (err) {
      console.error(err)
      setError('Бүртгүүлэхэд алдаа гарлаа. Мэдээллээ шалгана уу.')
    } finally {
      setBusy(false)
    }
  }

  async function handleInvite(e) {
    e.preventDefault()

    if (busy) return

    setError('')
    setSuccess('')

    if (fullName.trim().length < 2) {
      setError('Нэрээ зөв оруулна уу.')
      return
    }

    if (!/^[A-F0-9]{32}$/.test(inviteCode.trim().toUpperCase())) {
      setError('Урилгын код 32 тэмдэгттэй байна.')
      return
    }

    setBusy(true)

    try {
      const { data, error } = await supabase.rpc(
        'redeem_family_invite',
        {
          p_code: inviteCode.trim().toUpperCase(),
          p_full_name: fullName.trim()
        }
      )

      if (error) throw error

      if (data !== true) {
        throw new Error('Invite failed')
      }

      setInviteCode('')
      setSuccess('Гэр бүлдээ тавтай морил! ❤️')

      if (onComplete) {
        await onComplete()
      }

    } catch (err) {
      console.error(err)

      if (err.message.includes('Invalid or expired invite')) {
        setError(
          'Урилгын код буруу, ашиглагдсан эсвэл хугацаа нь дууссан байна.'
        )
      } else if (err.message.includes('Email confirmation required')) {
        setError('Эхлээд и-мэйл хаягаа баталгаажуулна уу.')
      } else if (err.message.includes('Already a family member')) {
        setError('Та аль хэдийн гэр бүлийн гишүүн болсон байна.')
      } else {
        setError('Урилгыг баталгаажуулахад алдаа гарлаа.')
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="register-section">

      <div className="register-intro">
        <div className="register-icon">
          {session ? '🔑' : '🎄'}
        </div>

        <h3>
          {session
            ? 'Гэр бүлдээ нэгдэх'
            : 'Шинээр бүртгүүлэх'}
        </h3>

        <p>
          {session
            ? 'Нэр болон гэр бүлийн урилгын кодоо оруулна уу.'
            : 'Гэр бүлийнхээ нандин дурсамжийн нэг хэсэг болоорой.'}
        </p>
      </div>

      {session ? (

        <form
          className="register-form"
          onSubmit={handleInvite}
        >
          <label htmlFor="register-name">
            Таны нэр
          </label>

          <input
            id="register-name"
            type="text"
            placeholder="Нэрээ оруулна уу"
            value={fullName}
            onChange={e => setFullName(e.target.value)}
            maxLength={80}
            autoComplete="name"
            disabled={busy}
            required
          />

          <label htmlFor="register-invite">
            Урилгын код
          </label>

          <input
            id="register-invite"
            type="text"
            className="register-invite-input"
            placeholder="Урилгын кодоо оруулна уу"
            value={inviteCode}
            onChange={e =>
              setInviteCode(e.target.value.toUpperCase())
            }
            maxLength={32}
            autoComplete="off"
            spellCheck={false}
            disabled={busy}
            required
          />

          <p className="register-hint">
            Урилгын кодыг гэр бүлийн вебийн админаас авна.
          </p>

          <button
            className="register-submit"
            type="submit"
            disabled={busy}
          >
            {busy
              ? 'Шалгаж байна...'
              : '✨ Гэр бүлдээ нэгдэх'}
          </button>

        </form>

      ) : (

        <form
          className="register-form"
          onSubmit={handleRegister}
        >
          <label htmlFor="register-email">
            И-мэйл хаяг
          </label>

          <input
            id="register-email"
            type="email"
            placeholder="И-мэйл хаягаа оруулна уу"
            value={email}
            onChange={e => setEmail(e.target.value)}
            autoComplete="email"
            disabled={busy}
            required
          />

          <label htmlFor="register-password">
            Нууц үг
          </label>

          <input
            id="register-password"
            type="password"
            placeholder="Өөрийн нууц үгээ зохионо уу"
            value={password}
            onChange={e => setPassword(e.target.value)}
            autoComplete="new-password"
            minLength={8}
            disabled={busy}
            required
          />

          <label htmlFor="register-confirm">
            Нууц үг давтах
          </label>

          <input
            id="register-confirm"
            type="password"
            placeholder="Нууц үгээ давтан оруулна уу"
            value={confirmPassword}
            onChange={e =>
              setConfirmPassword(e.target.value)
            }
            autoComplete="new-password"
            minLength={8}
            disabled={busy}
            required
          />

          <p className="register-hint">
            Нууц үг хамгийн багадаа 8 тэмдэгттэй байна.
          </p>

          <button
            className="register-submit"
            type="submit"
            disabled={busy}
          >
            {busy
              ? 'Бүртгэж байна...'
              : '✨ Бүртгүүлэх'}
          </button>

        </form>

      )}

      {error && (
        <p className="register-error" role="alert">
          {error}
        </p>
      )}

      {success && (
        <p className="register-success" role="status">
          {success}
        </p>
      )}

      {!session && (
        <button
          type="button"
          className="register-back"
          onClick={onBack}
          disabled={busy}
        >
          Бүртгэлтэй юу? Нэвтрэх
        </button>
      )}

      <button
        type="button"
        className="greetings-close"
        onClick={onClose}
        disabled={busy}
      >
        Хаах
      </button>

    </div>
  )
}
