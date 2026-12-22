import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../services/api";
import "../styles/elevate.css";
const links = [
  ["/home","◈","Learn"], ["/conversations","◉","Conversations"],
  ["/ai-chat","✦","Lina tutor"], ["/srs","▤","Smart review"],
  ["/sessions","◷","History"], ["/profile","◎","Profile"]
];
export default function LearnerLayout({children,headerTitle,headerSubtitle,compact=false}) {
 const {sessionToken, logout}=useAuth();
 const {pathname}=useLocation();
 useEffect(()=>{window.scrollTo(0,0)},[pathname]);
 const active=to=>pathname===to||pathname.startsWith(to+"/")||(to==="/conversations"&&pathname.startsWith("/practice"));
 return <div className="elevate-shell">
 <aside className="elevate-sidebar">
 <Link to="/home" className="elevate-logo"><span>✳</span> lingua<span className="elevate-name-accent">coach.</span></Link>
 <nav aria-label="Learner navigation">{links.map(([to,icon,label])=><Link key={to} to={to} aria-label={label} aria-current={active(to)?"page":undefined} className={active(to)?"elevate-active":""}><span aria-hidden="true">{icon}</span><span className="elevate-nav-label">{label}</span><span aria-hidden="true" className="elevate-nav-short">{to==="/conversations"?"Talk":to==="/srs"?"Review":to==="/ai-chat"?"Lina":label}</span></Link>)}</nav>
 <div className="elevate-side-card"><span>✦</span><strong>Speak with confidence</strong><p>Practice a real conversation with your personal tutor.</p><Link to="/ai-chat">Open Lina →</Link></div>
 <button className="elevate-logout" onClick={async()=>{try{await api.post("/auth/logout",{sessionToken},{timeout:5000})}catch{}finally{logout()}}}>Sign out ↗</button>
 </aside>
 <main className="elevate-main">
 <div className="elevate-mobile-brand"><Link to="/home">✳ linguacoach.</Link><button onClick={async()=>{try{await api.post("/auth/logout",{sessionToken},{timeout:5000})}catch{}finally{logout()}}}>Sign out</button></div>
 {compact?children:<><header className="studio-page-heading"><h1>{headerTitle}</h1>{headerSubtitle&&<p>{headerSubtitle}</p>}</header><div className="learner-content">{children}</div></>}
 </main></div>
}
