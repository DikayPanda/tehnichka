import { useState } from 'react'
import { ArrowRight, CarFront, Check, CircleHelp, LockKeyhole, Mail, ShieldCheck, Wrench } from 'lucide-react'
import { getAuthRedirectUrl, isSupabaseConfigured, supabase } from '../lib/supabase'
import { DEFAULT_VEHICLE_IMAGE_URL } from '../lib/catalog'

type AuthMode = 'login' | 'register' | 'forgot' | 'recover'
const CURRENT_YEAR = new Date().getFullYear()

interface AuthScreenProps {
  recoveryMode?: boolean
  onDemo: () => void
}

export default function AuthScreen({ recoveryMode = false, onDemo }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>(recoveryMode ? 'recover' : 'login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    if (!supabase) {
      setError('Подключите Supabase в файле .env, чтобы включить аккаунты.')
      return
    }
    setLoading(true)
    try {
      if (mode === 'register') {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: getAuthRedirectUrl() },
        })
        if (authError) throw authError
        if (data.session) setMessage('Аккаунт создан. Открываем ваш гараж…')
        else setMessage('Письмо отправлено. Подтвердите адрес, затем войдите в аккаунт.')
      } else if (mode === 'forgot') {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: getAuthRedirectUrl(),
        })
        if (authError) throw authError
        setMessage('Если аккаунт с таким адресом существует, письмо для сброса пароля уже отправлено.')
      } else if (mode === 'recover') {
        const { error: authError } = await supabase.auth.updateUser({ password: newPassword })
        if (authError) throw authError
        setMessage('Пароль обновлён. Теперь войдите с новым паролем.')
        setMode('login')
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (authError) throw authError
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : 'Не получилось выполнить запрос. Попробуйте ещё раз.')
    } finally {
      setLoading(false)
    }
  }

  const heading = mode === 'register' ? 'Создайте аккаунт' : mode === 'forgot' ? 'Восстановление доступа' : mode === 'recover' ? 'Новый пароль' : 'С возвращением'
  const description = mode === 'register'
    ? 'Ваша история обслуживания будет доступна на любом устройстве.'
    : mode === 'forgot'
      ? 'Отправим ссылку для сброса пароля на почту.'
      : mode === 'recover'
        ? 'Придумайте новый пароль для аккаунта.'
        : 'Войдите, чтобы продолжить вести историю автомобиля.'

  return (
    <main className="auth-page">
      <section className="auth-story" aria-label="О сервисе Техкнижка">
        <div className="auth-story-top">
          <a className="brand-lockup" href="#home" aria-label="Техкнижка — главная">
            <span className="brand-mark"><Wrench size={20} strokeWidth={2.2} /></span>
            <span>ТЕХНИЧКА</span>
          </a>
          <span className="tiny-label">ЛИЧНАЯ ИСТОРИЯ АВТО</span>
        </div>

        <div className="auth-story-copy">
          <p className="eyebrow"><span className="live-dot" /> Всё, что важно, в одном месте</p>
          <h1>История авто,<br /><em>которую удобно вести.</em></h1>
          <p className="auth-story-lede">ТО, детали и документы — под рукой, когда вы у машины, и на большом экране, когда есть время.</p>
          <div className="auth-benefits">
            <span><Check size={15} /> Записи с телефона</span>
            <span><Check size={15} /> Доступ с любого устройства</span>
            <span><Check size={15} /> Документы всегда вместе с работой</span>
          </div>
        </div>

        <div className="auth-car-art" aria-hidden="true"><img src={DEFAULT_VEHICLE_IMAGE_URL} alt="" /></div>
        <div className="auth-story-footer"><span>ПРОСТО. ЧЕСТНО. ПРО ВАШ АВТОМОБИЛЬ.</span><span>01 — 03</span></div>
      </section>

      <section className="auth-panel">
        <div className="auth-panel-top">
          <span className="mobile-brand brand-lockup"><span className="brand-mark"><Wrench size={18} /></span><span>ТЕХНИЧКА</span></span>
          <span className="auth-secure"><ShieldCheck size={15} /> Личные данные защищены</span>
        </div>

        <div className="auth-card">
          {!isSupabaseConfigured && (
            <div className="setup-note">
              <span className="setup-note-icon"><CircleHelp size={17} /></span>
              <div><strong>Подключение аккаунтов</strong><p>Добавьте ключи Supabase в `.env`, чтобы включить регистрацию и синхронизацию.</p></div>
            </div>
          )}

          <div className="auth-heading">
            <span className="auth-kicker"><LockKeyhole size={13} /> ВАШ ГАРАЖ</span>
            <h2>{heading}</h2>
            <p>{description}</p>
          </div>

          {isSupabaseConfigured && mode !== 'forgot' && mode !== 'recover' && (
            <div className="auth-switcher" role="tablist" aria-label="Тип входа">
              <button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); setMessage('') }} role="tab" aria-selected={mode === 'login'}>Войти</button>
              <button className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError(''); setMessage('') }} role="tab" aria-selected={mode === 'register'}>Регистрация</button>
            </div>
          )}

          <form className="auth-form" onSubmit={submit}>
            {mode !== 'recover' && (
              <label className="form-field">
                <span>Электронная почта</span>
                <span className="input-wrap"><Mail size={17} /><input type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} required disabled={!isSupabaseConfigured || loading} /></span>
              </label>
            )}
            {mode === 'login' || mode === 'register' ? (
              <label className="form-field">
                <span>Пароль</span>
                <input type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} placeholder="Не менее 8 символов" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required disabled={!isSupabaseConfigured || loading} />
              </label>
            ) : null}
            {mode === 'recover' && (
              <label className="form-field">
                <span>Новый пароль</span>
                <input type="password" autoComplete="new-password" placeholder="Не менее 8 символов" minLength={8} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required disabled={!isSupabaseConfigured || loading} />
              </label>
            )}
            {error && <div className="auth-message error" role="alert">{error}</div>}
            {message && <div className="auth-message success" role="status">{message}</div>}
            <button type="submit" className="button button-primary auth-submit" disabled={loading || !isSupabaseConfigured}>
              {loading ? 'Подождите…' : mode === 'register' ? 'Создать аккаунт' : mode === 'forgot' ? 'Отправить ссылку' : mode === 'recover' ? 'Сохранить пароль' : 'Войти в гараж'}
              {!loading && <ArrowRight size={17} />}
            </button>
          </form>

          {isSupabaseConfigured && mode === 'login' && <button className="text-button forgot-link" onClick={() => { setMode('forgot'); setError(''); setMessage('') }}>Забыли пароль?</button>}
          {(mode === 'forgot' || mode === 'recover') && <button className="text-button back-link" onClick={() => { setMode('login'); setError(''); setMessage('') }}>← Вернуться ко входу</button>}
          <div className="auth-divider"><span>или</span></div>
          <button type="button" className="button button-secondary demo-button" onClick={onDemo}>
            <CarFront size={17} /> Посмотреть демо <span>→</span>
          </button>
          <p className="auth-privacy"><ShieldCheck size={14} /> В демо данные сохраняются только в этом браузере.</p>
        </div>

        <div className="auth-panel-footer"><span>ТЕХНИЧКА © {CURRENT_YEAR}</span><span>Первая версия</span></div>
      </section>
    </main>
  )
}
