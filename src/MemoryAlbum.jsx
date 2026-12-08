import { useState, useEffect } from 'react'
import { supabase } from './supabase'
import './MemoryAlbum.css'

const BUCKET = 'family-photos'

export default function MemoryAlbum({ userId, onClose }) {
  const [photos, setPhotos] = useState([])
  const [file, setFile] = useState(null)
  const [caption, setCaption] = useState('')
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [message, setMessage] = useState('')
  const [selectedPhoto, setSelectedPhoto] = useState(null)

  async function loadPhotos() {
    setLoading(true)

    try {
      const { data, error } = await supabase
        .from('photos')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error

      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('id, full_name')

      if (profileError) throw profileError

      const names = Object.fromEntries(
        (profiles || []).map(p => [p.id, p.full_name])
      )

      const items = await Promise.all(
        (data || []).map(async photo => {
          const { data: signed, error: urlError } = await supabase
            .storage
            .from(BUCKET)
            .createSignedUrl(photo.image_path, 3600)

          return {
            ...photo,
            url: urlError ? null : signed?.signedUrl,
            author: names[photo.user_id] || 'Гэр бүлийн гишүүн'
          }
        })
      )

      setPhotos(items)
    } catch (error) {
      setMessage('Зураг уншихад алдаа гарлаа: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPhotos()
  }, [userId])

  async function uploadPhoto(e) {
    e.preventDefault()
    setMessage('')

    if (!file) {
      setMessage('Эхлээд зургаа сонгоорой.')
      return
    }

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setMessage('JPG, PNG эсвэл WEBP зураг сонгоорой.')
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      setMessage('Зургийн хэмжээ 10 MB-аас их байна.')
      return
    }

    setUploading(true)

    const extension = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp'
    }[file.type]

    const path = `${userId}/${crypto.randomUUID()}.${extension}`

    try {
      const { error: uploadError } = await supabase
        .storage
        .from(BUCKET)
        .upload(path, file, {
          contentType: file.type,
          upsert: false
        })

      if (uploadError) throw uploadError

      const { error: insertError } = await supabase
        .from('photos')
        .insert({
          user_id: userId,
          image_path: path,
          caption: caption.trim()
        })

      if (insertError) {
        const { error: cleanupError } = await supabase
          .storage
          .from(BUCKET)
          .remove([path])

        if (cleanupError) {
          throw new Error(
            insertError.message + ' — Файл цэвэрлэхэд алдаа гарлаа.'
          )
        }

        throw insertError
      }

      setFile(null)
      setCaption('')
      setMessage('Дурсамж амжилттай нэмэгдлээ! ♡')

      await loadPhotos()
    } catch (error) {
      setMessage('Зураг оруулахад алдаа гарлаа: ' + error.message)
    } finally {
      setUploading(false)
    }
  }

  async function deletePhoto(photo) {
    if (photo.user_id !== userId) return

    if (!window.confirm('Энэ зургийг устгах уу?')) return

    setMessage('')

    try {
      const { error: storageError } = await supabase
        .storage
        .from(BUCKET)
        .remove([photo.image_path])

      if (storageError) throw storageError

      const { error: deleteError } = await supabase
        .from('photos')
        .delete()
        .eq('id', photo.id)
        .eq('user_id', userId)

      if (deleteError) throw deleteError

      setSelectedPhoto(null)
      setMessage('Зураг устгагдлаа.')

      await loadPhotos()
    } catch (error) {
      setMessage('Устгахад алдаа гарлаа: ' + error.message)
      await loadPhotos()
    }
  }

  return (
    <div className="memory-album">

      <div className="album-intro">
        <span className="album-sparkle">✦ ❄ ✦</span>
        <h3>Бидний нандин дурсамжууд</h3>
        <p>
          Хамтдаа өнгөрүүлсэн аз жаргалтай мөчүүдээ
          энд мөнхөлцгөөе.
        </p>
      </div>

      <form className="album-upload" onSubmit={uploadPhoto}>

        <label className="album-file-label">
          <span className="album-upload-icon">📷</span>

          <strong>
            {file ? file.name : 'Дурсамжийн зураг сонгох'}
          </strong>

          <small>JPG, PNG, WEBP · 10 MB хүртэл</small>

          <input
            key={file ? 'selected' : 'empty'}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={uploading}
            onChange={e => setFile(e.target.files?.[0] || null)}
          />
        </label>

        <textarea
          placeholder="Энэ дурсамжийн тухай бичээрэй..."
          value={caption}
          maxLength={300}
          disabled={uploading}
          onChange={e => setCaption(e.target.value)}
        />

        <button
          className="album-upload-button"
          type="submit"
          disabled={uploading || !file}
        >
          {uploading ? 'Зураг оруулж байна...' : '✨ Дурсамж нэмэх'}
        </button>

      </form>

      {message && (
        <div className="album-message" role="status">
          {message}
        </div>
      )}

      <div className="album-section-title">
        <h3>Манай гэр бүлийн цомог</h3>
        <span>{photos.length} зураг</span>
      </div>

      {loading ? (
        <div className="album-empty">Зургуудыг уншиж байна...</div>
      ) : photos.length === 0 ? (
        <div className="album-empty">
          <span>🖼️</span>
          <h4>Одоогоор зураг байхгүй байна</h4>
          <p>Хамгийн анхны дурсамжаа нэмээрэй!</p>
        </div>
      ) : (
        <div className="album-grid">

          {photos.map(photo => (
            <article className="album-photo-card" key={photo.id}>

              <button
                type="button"
                className="album-image-button"
                onClick={() => setSelectedPhoto(photo)}
                disabled={!photo.url}
              >
                {photo.url ? (
                  <img
                    src={photo.url}
                    alt={photo.caption || 'Гэр бүлийн дурсамж'}
                    loading="lazy"
                  />
                ) : (
                  <span>Зураг ачаалагдсангүй</span>
                )}
              </button>

              <div className="album-photo-info">

                {photo.caption && <p>{photo.caption}</p>}

                <strong>♡ {photo.author}</strong>

                <small>
                  {new Date(photo.created_at).toLocaleDateString('mn-MN')}
                </small>

                {photo.user_id === userId && (
                  <button
                    className="album-delete"
                    onClick={() => deletePhoto(photo)}
                  >
                    Устгах
                  </button>
                )}

              </div>
            </article>
          ))}

        </div>
      )}

      {selectedPhoto && (
        <div
          className="album-lightbox"
          onClick={() => setSelectedPhoto(null)}
        >
          <button
            className="album-lightbox-close"
            onClick={() => setSelectedPhoto(null)}
            aria-label="Хаах"
          >
            ×
          </button>

          <div
            className="album-lightbox-content"
            onClick={e => e.stopPropagation()}
          >
            <img
              src={selectedPhoto.url}
              alt={selectedPhoto.caption || 'Дурсамж'}
            />

            <p>{selectedPhoto.caption}</p>
            <small>♡ {selectedPhoto.author}</small>
          </div>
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