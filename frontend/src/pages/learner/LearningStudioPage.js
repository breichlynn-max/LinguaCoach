import { useEffect, useRef, useState } from "react";
import LearnerLayout from "../../layouts/LearnerLayout";
import { useAuth } from "../../context/AuthContext";
import { getLanguageLabel } from "../../utils/labels";
import api from "../../services/api";
import "../../styles/elevate.css";

export default function LearningStudioPage() {
  const { userId, sessionToken, currentUser, updateCurrentUserProfile } = useAuth();
  const [height, setHeight] = useState(950);
  const frame = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    if (sessionToken) api.post("/learners/profile", {sessionToken}, {signal: controller.signal})
      .then(({data}) => updateCurrentUserProfile(data))
      .catch(() => {});
    return () => controller.abort();
  }, [sessionToken, updateCurrentUserProfile]);
  useEffect(() => {
    const resize = event => {
      if (event.origin === window.location.origin && event.source === frame.current?.contentWindow &&
          event.data?.type === "linguacoach-height" && Number.isFinite(event.data.height)) {
        setHeight(Math.max(590, Math.min(14000, event.data.height)));
      }
    };
    window.addEventListener("message", resize);
    return () => window.removeEventListener("message", resize);
  }, []);
  const target = currentUser?.targetLearningLanguage ?? currentUser?.targetLanguage;
  const language = typeof target === "number" ? getLanguageLabel(target) : target || "French";
  const name = currentUser?.fullName || currentUser?.username || "";
  const hash = new URLSearchParams({profile:String(userId || "guest"),language,name:name.split(" ")[0],embedded:"1"});
  return (
    <LearnerLayout compact>
        <iframe ref={frame} title="LinguaCoach interactive learning journey" src={`${process.env.PUBLIC_URL||""}/studio/index.html#${hash}`} style={{height,width:"100%",border:0,display:"block"}} />
    </LearnerLayout>
  );
}
