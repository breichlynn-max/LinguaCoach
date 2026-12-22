import "../styles/elevate-auth.css";
export default function AuthLayout({children,headerTitle,headerSubtitle}) {
  return <div className="passport-auth">
    <section className="passport-story">
      <div className="passport-wordmark"><span>✳</span> linguacoach.</div>
      <div className="passport-copy"><h1>Speak the world.<br/>One day at a time.</h1><p>Find your voice through daily lessons, real conversations and a personal AI coach.</p></div>
      <img className="auth-editorial" src={`${process.env.PUBLIC_URL||""}/studio/artwork.png`} alt="Adults practicing a conversation at a café" />
      <p className="passport-features">5 languages &nbsp; · &nbsp; Guided learning &nbsp; · &nbsp; Smart review</p>
    </section>
    <main className="passport-panel"><div className="passport-mobile-logo">✳ linguacoach.</div><div className="passport-form">{children}</div></main>
  </div>
}
