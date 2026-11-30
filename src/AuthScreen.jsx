import { useState } from 'react'
import './AuthScreen.css'

function AuthScreen({ supabase, configurationMissing = false }) {
  const [mode, setMode] = useState('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('info')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const isSignUp = mode === 'sign-up'

  async function handleSubmit(event) {
    event.preventDefault()
    if (!supabase || isSubmitting) return

    setIsSubmitting(true)
    setMessage('')
    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password })
        if (error) throw error
        setMessage(data.session
          ? 'Your account is ready. You are signed in.'
          : 'Account created. Check your email to confirm it, then sign in.')
        setMessageType('success')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
      }
    } catch (error) {
      setMessage(error.message || 'Could not complete sign in. Try again.')
      setMessageType('error')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <header className="auth-topbar">
        <a className="brand" href="/" aria-label="DocuMind AI home">
          <span className="brand-mark" aria-hidden="true">D</span>
          <span>DocuMind <span className="brand-light">AI</span></span>
        </a>
        <span className="private-label"><span aria-hidden="true">●</span> Private workspace</span>
      </header>

      <section className="auth-card" aria-labelledby="auth-title">
        <p className="eyebrow">YOUR DOCUMENT WORKSPACE</p>
        <h1 id="auth-title">{configurationMissing ? 'Finish setup' : isSignUp ? 'Create your account' : 'Welcome back'}</h1>
        <p className="auth-description">
          {configurationMissing
            ? 'Add the Supabase URL and publishable key to the frontend environment file to turn on sign in.'
            : 'Sign in to keep your saved PDFs private to your account.'}
        </p>

        {configurationMissing ? (
          <p className="auth-feedback error" role="status">Configure VITE_SUPABASE_URL and VITE_SUPABASE_KEY in the project root .env.local, then restart Vite.</p>
        ) : (
          <form className="auth-form" onSubmit={handleSubmit}>
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              maxLength={254}
              disabled={isSubmitting}
            />
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={8}
              maxLength={128}
              disabled={isSubmitting}
            />
            <button className="auth-submit" type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
            </button>
            {message && <p className={`auth-feedback ${messageType}`} role="status">{message}</p>}
            <p className="auth-switch">
              {isSignUp ? 'Already have an account?' : 'New to DocuMind?'}{' '}
              <button type="button" onClick={() => { setMode(isSignUp ? 'sign-in' : 'sign-up'); setMessage('') }} disabled={isSubmitting}>
                {isSignUp ? 'Sign in' : 'Create an account'}
              </button>
            </p>
          </form>
        )}
        <p className="auth-privacy">Each account can access only the PDFs it uploads.</p>
      </section>
      <footer className="auth-footer"><span>DOCUMIND AI</span><span>Private documents, clearer ideas.</span></footer>
    </main>
  )
}

export default AuthScreen
