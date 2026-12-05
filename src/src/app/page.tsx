"use client";
import {useEffect,useRef,useState} from "react";
type Msg={role:"user"|"assistant";content:string};
export default function Home(){
 const [messages,setMessages]=useState<Msg[]>([{role:"assistant",content:"Hello, I'm FRIDAY. നമസ്കാരം! How can I help you today?"}]);
 const [value,setValue]=useState(""); const [busy,setBusy]=useState(false); const [voiceOn,setVoiceOn]=useState(false);
 const [lang,setLang]=useState<"ml-IN"|"en-IN">("ml-IN"); const [status,setStatus]=useState("Ready");
 const rec=useRef<any>(null); const voice=useRef(false); const busyRef=useRef(false);
 useEffect(()=>{voice.current=voiceOn},[voiceOn]);
 useEffect(()=>()=>{voice.current=false;try{rec.current?.stop()}catch{};if(typeof speechSynthesis!=="undefined")speechSynthesis.cancel()},[]);
 function startListening(){
  const w=window as any; const SR=w.SpeechRecognition||w.webkitSpeechRecognition;
  if(!SR){setStatus("Voice input is not supported in this browser. Try Chrome on Android.");setVoiceOn(false);voice.current=false;return}
  try{const r=new SR();r.lang=lang;r.continuous=false;r.interimResults=false;r.maxAlternatives=1;
   r.onstart=()=>setStatus("Listening… speak naturally");
   r.onerror=(e:any)=>{setStatus(e.error==="not-allowed"?"Allow microphone access in Chrome settings.":"I couldn't hear that. Tap the mic to try again.");if(e.error==="not-allowed"){voice.current=false;setVoiceOn(false)}};
   r.onresult=(e:any)=>{const heard=e.results?.[0]?.[0]?.transcript?.trimֻǱ˞