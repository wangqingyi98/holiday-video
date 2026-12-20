"use client";

import { useEffect, useRef, useState } from "react";

import { makeMessage } from "../lib/message";

export default function Home() {
  const [name, setName] = useState("");
  const [praise, setPraise] = useState("");
  const [draft, setDraft] = useState("");
  const [playing, setPlaying] = useState("");
  const [notice, setNotice] = useState("");
  const [sampleNotice, setSampleNotice] = useState("");
  const result = useRef<HTMLDivElement>(null);
  const active = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(() => {
    window.speechSynthesis?.getVoices();
    return () => { active.current = null; window.speechSynthesis?.cancel(); };
  }, []);

  function stop() {
    active.current = null;
    window.speechSynthesis?.cancel();
    setPlaying("");
    setSampleNotice("");
    setNotice("");
  }

  function listen(text: string, id: string) {
    const wasPlaying = playing === id;
    stop();
    if (wasPlaying) return;
    const report = id === "sample" ? setSampleNotice : setNotice;
    const synth = window.speechSynthesis;
    const voices = synth?.getVoices() ?? [];
    const voice = voices.find(v => v.localService && /^en/i.test(v.lang));
    if (!voice) {
      report("Your browser has no local English voice available. You can still read the message here.");
      return;
    }
    const line = new SpeechSynthesisUtterance(text);
    line.voice = voice;
    line.rate = 0.91;
    active.current = line;
    line.onend = () => { if (active.current === line) setPlaying(""); };
    line.onerror = () => {
      if (active.current === line) {
        setPlaying("");
        report("Audio is unavailable. You can still read the message here.");
      }
    };
    setPlaying(id);
    synth.speak(line);
  }

  const sample = makeMessage("Mia", "You read bedtime stories to your little sister.");
  const [showSample, setShowSample] = useState(false);
  const [previewId, setPreviewId] = useState("");
  const [buying, setBuying] = useState(false);

  async function buy() {
    setBuying(true);
    setNotice("Opening test checkout…");
    try {
      const response = await fetch("/api/checkout", {
        method: "POST", headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ id: previewId, name: name.trim(), praise: praise.trim() })
      });
      if (!response.ok) throw new Error();
      const {url} = await response.json();
      window.location.assign(url);
    } catch {
      setNotice("Could not open test checkout. Please try again.");
      setBuying(false);
    }
  }
  function edit() { stop(); setDraft(""); }
  return <main>
    <header><a className="brand" href="#" aria-label="Wonderpost home"><b aria-hidden="true">✧</b> Wonderpost</a>
      <nav aria-label="Main navigation"><a href="#keepsake">What's included</a><a className="navbutton" href="#preview-form">Create a preview</a></nav></header>
    <section className="hero">
      <div className="intro">
        <p className="eyebrow"><span aria-hidden="true">✦</span> A little note from Santa</p>
        <h1>A personalized video from <em>Santa</em> for your child</h1>
        <p className="lead">Did they help a friend or read to a little sister? Give Santa one kind moment to celebrate by name in a Christmas message.</p>
        <a className="button" href="#preview-form">Preview my message for free</a>
        <p className="price">Free to preview <span>·</span> $4.99 for the keepsake</p>
      </div>
      <figure className="postcard">
        <img src="/santa.webp" alt="Santa looking up from his book in a warmly lit Christmas workshop" width="900" height="600"/>
        <figcaption><span>From Santa’s workshop</span><button aria-expanded={showSample} aria-controls="sample" onClick={() => {stop();setShowSample(!showSample);}}>{showSample ? "Close sample" : "Read Mia’s message"}</button></figcaption>
      </figure>
    </section>
    {showSample && <section className="sample" id="sample"><p className="eyebrow">Sample message</p><h2>For Mia</h2><p>{sample}</p><button className="secondary" onClick={() => listen(sample,"sample")}>{playing === "sample" ? "Stop audio" : "Listen in a device voice"}</button><p role="status">{sampleNotice}</p></section>}
    <section id="keepsake" className="includes"><div><p className="eyebrow">The $4.99 keepsake</p><h2>A Christmas memory to keep.</h2></div>
      <div className="detail"><i aria-hidden="true">▸</i><div><h3>A personal Santa video</h3><p>45–60 seconds in full HD, with your child’s name and a moment worth celebrating.</p></div></div>
      <div className="detail"><i aria-hidden="true">✧</i><div><h3>A Nice List certificate</h3><p>A printable certificate with their name, ready to tuck under the tree.</p></div></div></section>
    <section className="studio" id="studio"><div><p className="eyebrow">Your free preview</p><h2>Tell Santa a little<br/>about your child.</h2><h3>What can I personalize?</h3>
        <p>Choose the first name or nickname Santa uses and tell him one kind thing your child did. Both appear in the message.</p>
        <h3>What can I preview for free?</h3>
        <p>You can read the full message, change the details and preview it again before checkout.</p>
        <h3>Whose voice will I hear?</h3>
        <p>The preview reads your message aloud using a local English voice on your device. If your browser has no suitable voice, you can still read the text.</p></div>
      <form id="preview-form" aria-label="Create your free preview" onSubmit={e => {e.preventDefault();stop();setPreviewId(crypto.randomUUID());setDraft(makeMessage(name.trim(),praise.trim()));requestAnimationFrame(() => result.current?.focus());}}>
        <p className="note">Local test checkout · Use fictional details. Files go to the configured test inbox only.</p>
        <label htmlFor="name">Child’s first name or nickname</label>
        <input id="name" disabled={buying} required maxLength={40} pattern=".*\S.*" value={name} onChange={e => {edit();setName(e.target.value);}} placeholder="e.g. Mia"/>
        <label htmlFor="praise">What would you like Santa to praise?</label>
        <textarea id="praise" disabled={buying} required maxLength={180} value={praise} onChange={e => {edit();e.target.setCustomValidity(e.target.value.trim() ? "" : "Please describe one kind moment.");setPraise(e.target.value);}} placeholder="You read bedtime stories to your little sister."/>
        <button className="button" disabled={buying} type="submit">Preview my message</button>
        {draft && <div ref={result} tabIndex={-1} className="result"><h3>Santa’s message for {name.trim()}</h3><p>{draft}</p><button type="button" className="secondary" onClick={() => listen(draft,"draft")}>{playing === "draft" ? "Stop audio" : "Listen in a device voice"}</button><button type="button" className="button" disabled={buying} onClick={buy}>Buy keepsake · $4.99 (test)</button><p role="status">{notice}</p></div>}
      </form></section>
    <footer><span className="brand">✧ Wonderpost</span><span>Independent, AI-assisted Christmas keepsakes</span></footer>
  </main>;
}
