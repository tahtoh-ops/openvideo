import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, AudioLines, Check, ChevronDown, CircleHelp, Clapperboard, Clock3,
  Download, Film, FolderOpen, Gauge, Layers3, LoaderCircle, MoreHorizontal,
  Pause, Play, Plus, Radio, Scissors, Settings2, ShieldCheck, Sparkles,
  Square, WandSparkles, X,
} from 'lucide-react';
import { demoProject, formatTime, type ProviderStatus, type Scene, type VideoProject } from './types';
import './styles.css';

type Notice = { kind: 'success' | 'error' | 'info'; text: string };
const STORAGE_KEY = 'cinematic-studio-project-v1';
const readProject = (): VideoProject => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as VideoProject;
      if (parsed.schemaVersion === 1 && Array.isArray(parsed.scenes)) return parsed;
    }
  } catch { /* start with the included editable demo */ }
  return demoProject;
};

export default function App() {
  const [project, setProject] = useState<VideoProject>(readProject);
  const [selectedId, setSelectedId] = useState(project.scenes[0]?.id ?? '');
  const [activeTab, setActiveTab] = useState<'scene' | 'project'>('scene');
  const [playing, setPlaying] = useState(false);
  const [playhead, setPlayhead] = useState(0);
  const [idea, setIdea] = useState('');
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [showConnections, setShowConnections] = useState(false);
  const [keyProvider, setKeyProvider] = useState('gemini');
  const [apiKey, setApiKey] = useState('');
  const [credits, setCredits] = useState<{ dailyRemaining: number; weeklyRemaining: number } | null>(null);
  const tick = useRef<number | null>(null);

  const selected = project.scenes.find((scene) => scene.id === selectedId) ?? project.scenes[0];
  const currentScene = project.scenes.find((scene) => playhead >= scene.start && playhead < scene.start + scene.duration) ?? selected;
  const progress = project.duration ? Math.min(100, (playhead / project.duration) * 100) : 0;
  const providersReady = providers.some((p) => p.configured);
  const tracks = useMemo(() => [
    { label: 'NARRATION', icon: AudioLines, color: 'track-voice' },
    { label: 'PICTURE', icon: Film, color: 'track-picture' },
    { label: 'TITLES', icon: Layers3, color: 'track-titles' },
    { label: 'SOUND DESIGN', icon: Radio, color: 'track-sound' },
  ], []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...project, updatedAt: new Date().toISOString() }));
  }, [project]);
  useEffect(() => {
    void refreshStatus();
    void refreshCredits();
  }, []);
  useEffect(() => {
    if (!playing) { if (tick.current) window.clearInterval(tick.current); return; }
    tick.current = window.setInterval(() => setPlayhead((time) => {
      if (time + 0.12 >= project.duration) { setPlaying(false); return 0; }
      return time + 0.12;
    }), 120);
    return () => { if (tick.current) window.clearInterval(tick.current); };
  }, [playing, project.duration]);

  async function refreshStatus() {
    try {
      const response = await fetch('/api/providers/status');
      if (response.ok) setProviders((await response.json() as { providers: ProviderStatus[] }).providers);
    } catch { setProviders([]); }
  }
  async function refreshCredits() {
    try {
      const response = await fetch('/api/credits');
      if (response.ok) setCredits(await response.json() as { dailyRemaining: number; weeklyRemaining: number });
    } catch { setCredits(null); }
  }
  function updateScene(id: string, patch: Partial<Scene>) {
    setProject((previous) => ({ ...previous, scenes: previous.scenes.map((scene) => scene.id === id ? { ...scene, ...patch } : scene) }));
  }
  function addScene() {
    const last = project.scenes[project.scenes.length - 1];
    const scene: Scene = { id: crypto.randomUUID(), title: 'New scene', start: last ? last.start + last.duration : 0, duration: 6, narration: '', visual: 'Describe the visual direction for this scene.', camera: 'Static', onScreenText: '', color: '#b69a66', transition: 'Cross dissolve' };
    setProject((previous) => ({ ...previous, duration: Math.max(previous.duration, scene.start + scene.duration), scenes: [...previous.scenes, scene] }));
    setSelectedId(scene.id);
    setActiveTab('scene');
    setNotice({ kind: 'success', text: 'Scene added to the project.' });
  }
  async function makeProductionPlan() {
    if (!idea.trim()) { setNotice({ kind: 'error', text: 'Write a film idea before starting production.' }); return; }
    setBusy(true); setNotice(null);
    try {
      const response = await fetch('/api/production/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idea, duration: project.duration, aspectRatio: project.aspectRatio }) });
      const data = await response.json() as { error?: string; project?: VideoProject };
      if (!response.ok || !data.project) throw new Error(data.error ?? 'Production planning failed.');
      setProject(data.project); setSelectedId(data.project.scenes[0]?.id ?? ''); setPlayhead(0);
      setNotice({ kind: 'success', text: 'AI plan generated and saved to this browser. Review every research claim before publishing.' });
      await refreshCredits();
    } catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not reach the production service.' }); }
    finally { setBusy(false); }
  }
  async function saveProviderKey() {
    if (!apiKey.trim()) { setNotice({ kind: 'error', text: 'Enter a provider key first.' }); return; }
    setBusy(true);
    try {
      const response = await fetch(`/api/providers/${keyProvider}/key`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: apiKey }) });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error ?? 'Could not save credentials.');
      setApiKey(''); await refreshStatus(); setNotice({ kind: 'success', text: 'Credential encrypted on the local server. It is not stored in this browser.' });
    } catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Provider setup failed.' }); }
    finally { setBusy(false); }
  }
  async function testProvider(id: string) {
    setBusy(true);
    try {
      const response = await fetch(`/api/providers/${id}/test`, { method: 'POST' });
      const result = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error ?? 'Connection test failed.');
      setNotice({ kind: 'success', text: result.message ?? `${id} connection verified.` });
    } catch (error) { setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Connection test failed.' }); }
    finally { setBusy(false); }
  }
  function downloadProject() {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
    anchor.href = url; anchor.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.project.json`; anchor.click(); URL.revokeObjectURL(url);
    setNotice({ kind: 'success', text: 'Editable project JSON exported. This is not a rendered video.' });
  }

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#studio" aria-label="Cinematic AI Studio home"><span className="brand-mark"><Clapperboard size={17} /></span><span>CINEMATIC <b>STUDIO</b></span></a>
      <div className="top-project"><span className="project-dot" />{project.title}<ChevronDown size={14} /></div>
      <div className="top-actions"><span className="save-state"><span className="green-dot" /> Saved locally</span><button className="icon-button" title="Project settings" onClick={() => setActiveTab('project')}><Settings2 size={16}/></button><button className="avatar" title="Local development workspace">T</button></div>
    </header>
    <div className="workspace">
      <aside className="rail">
        <button className="rail-button active" title="Editor"><Clapperboard size={18}/></button>
        <button className="rail-button" title="Projects" onClick={() => setNotice({kind:'info',text:'This starter stores one active project locally. Multi-project accounts are not configured.'})}><FolderOpen size={18}/></button>
        <button className="rail-button" title="AI agents" onClick={() => setShowConnections(true)}><Sparkles size={18}/></button>
        <div className="rail-spacer"/><button className="rail-button" title="Help and setup" onClick={() => setNotice({kind:'info',text:'See README for local setup, security requirements and current integration boundaries.'})}><CircleHelp size={18}/></button>
      </aside>
      <aside className="project-sidebar">
        <div className="sidebar-heading"><span>PROJECT</span><button className="subtle-icon" title="Project actions"><MoreHorizontal size={17}/></button></div>
        <div className="project-card-mini"><div className="mini-thumb"><div className="mini-disc"/><span>DEMO · EDITABLE</span></div><strong>{project.title}</strong><small>{project.aspectRatio} <i/> {project.duration}s <i/> Draft</small></div>
        <div className="sidebar-heading section-heading"><span>PRODUCTION</span><span className="section-count">05</span></div>
        <nav className="production-nav">
          {['Creative brief','Research & script','Storyboard','Visual bible','Scenes & timeline'].map((label, index) => <button key={label} className={`nav-item ${index === 4 ? 'current' : ''}`} onClick={() => index === 3 ? setActiveTab('project') : index === 2 ? setActiveTab('scene') : setNotice({kind:'info',text:`${label} is part of the project record. Select a scene to edit its storyboard fields.`})}><span className="nav-number">{String(index + 1).padStart(2,'0')}</span>{label}{index < 4 && <Check size={13} className="nav-check"/>}</button>)}
        </nav>
        <div className="sidebar-bottom"><div className="sidebar-heading"><span>RENDER ENGINE</span><span className="offline-tag">SETUP</span></div><select className="engine-select" value={project.engine} onChange={(e) => setProject((p) => ({...p, engine:e.target.value as VideoProject['engine']}))}><option value="cinematic-code">Cinematic Code · preview</option><option value="remotion">Remotion · adapter pending</option><option value="hyperframes">HyperFrames · adapter pending</option></select><p className="engine-note">Preview is an interactive art direction board, not rendered footage.</p></div>
      </aside>
      <main className="editor-main">
        <div className="editor-toolbar"><div className="breadcrumb"><span>PROJECTS</span><span>/</span><strong>{project.title}</strong><span className="draft-pill">DRAFT</span></div><div className="toolbar-actions"><button className="toolbar-button" onClick={() => setShowConnections(true)}><Radio size={14}/> Providers</button><button className="toolbar-button" onClick={downloadProject}><Download size={14}/> Export project</button><button className="render-button" onClick={() => setNotice({kind:'error',text:'MP4 rendering is not connected in this build. No render was started. Configure a compatible worker before export.'})}><Clapperboard size={15}/> Render video</button></div></div>
        {notice && <div className={`notice ${notice.kind}`} role="status"><span>{notice.kind === 'error' ? <ShieldCheck size={15}/> : <Check size={15}/>} {notice.text}</span><button onClick={() => setNotice(null)} aria-label="Dismiss"><X size={15}/></button></div>}
        <div className="editor-grid">
          <section className="preview-column">
            <div className="preview-topline"><div><span className="eyebrow">PROGRAM MONITOR</span><span className="preview-state"><span className="green-dot"/> EDITABLE STORYBOARD</span></div><div className="preview-tools"><span>{project.aspectRatio}</span><button className="subtle-icon" onClick={() => setProject((p) => ({...p, aspectRatio: p.aspectRatio === '9:16' ? '16:9' : '9:16'}))} title="Toggle 9:16 / 16:9"><Settings2 size={15}/></button></div></div>
            <div className="monitor-stage"><div className={`film-frame ratio-${project.aspectRatio.replace(':','-')}`} style={{'--scene-accent':currentScene?.color ?? '#b69a66'} as React.CSSProperties}>
              <div className="frame-grain"/><div className="frame-top"><span>FIELD NOTES&nbsp; / &nbsp;{currentScene?.title.toUpperCase()}</span><span>NO. 0{Math.max(1,project.scenes.indexOf(currentScene) + 1)}</span></div>
              <div className="frame-art"><div className="orbit orbit-a"/><div className="orbit orbit-b"/><div className="gear gear-one">✳</div><div className="gear gear-two">✳</div><div className="gear gear-three">✳</div><div className="artifact-core"><span>AEGEAN<br/>ARCHIVE</span></div><div className="crosshair crosshair-one"/><div className="crosshair crosshair-two"/><div className="art-caption">{currentScene?.visual}</div></div>
              <div className="frame-title"><span className="title-kicker">{currentScene?.onScreenText || 'ANCIENT ENGINEERING'}</span><h2>{currentScene?.title}</h2><p>{currentScene?.narration}</p></div><div className="frame-footer"><span>ANTIKYTHERA · {formatTime(playhead)}</span><span>ART DIRECTION PREVIEW</span></div>
            </div></div>
            <div className="transport"><div className="transport-left"><button className="play-button" onClick={() => setPlaying((v) => !v)} title={playing?'Pause':'Play preview'}>{playing?<Pause size={15} fill="currentColor"/>:<Play size={15} fill="currentColor"/>}</button><button className="frame-step" onClick={() => setPlayhead((t)=>Math.max(0,t-.5))} title="Step back"><Square size={12}/></button><span className="timecode">{formatTime(playhead)} <i>/</i> {formatTime(project.duration)}</span></div><div className="transport-center"><span>PREVIEW QUALITY</span><button onClick={() => setNotice({kind:'info',text:'This is a live CSS storyboard preview. No video resolution or frame-rate render has been produced.'})}>DRAFT <ChevronDown size={12}/></button></div><button className="fullscreen-button" title="Preview info" onClick={() => setNotice({kind:'info',text:'The current monitor is an HTML art-direction preview, not a decoded video file.'})}><Gauge size={16}/></button></div>
          </section>
          <aside className="inspector"><div className="inspector-tabs"><button className={activeTab==='scene'?'selected':''} onClick={()=>setActiveTab('scene')}>SCENE</button><button className={activeTab==='project'?'selected':''} onClick={()=>setActiveTab('project')}>PROJECT</button><button className="subtle-icon" title="Inspector options"><MoreHorizontal size={16}/></button></div>
            {activeTab==='scene' && selected ? <div className="inspector-content"><div className="property-heading"><div><span className="eyebrow">SCENE {String(project.scenes.indexOf(selected)+1).padStart(2,'0')}</span><h3>{selected.title}</h3></div><button className="subtle-icon" title="Add scene" onClick={addScene}><Plus size={16}/></button></div>
              <label className="field-label">SCENE TITLE<input value={selected.title} onChange={(e)=>updateScene(selected.id,{title:e.target.value})}/></label>
              <div className="field-row"><label className="field-label">START <input type="number" min="0" value={selected.start} onChange={(e)=>updateScene(selected.id,{start:Number(e.target.value)})}/></label><label className="field-label">DURATION <input type="number" min="1" max="120" value={selected.duration} onChange={(e)=>updateScene(selected.id,{duration:Number(e.target.value)})}/></label></div>
              <label className="field-label">NARRATION<textarea rows={4} value={selected.narration} onChange={(e)=>updateScene(selected.id,{narration:e.target.value})}/></label>
              <label className="field-label">VISUAL DIRECTION<textarea rows={3} value={selected.visual} onChange={(e)=>updateScene(selected.id,{visual:e.target.value})}/></label>
              <label className="field-label">CAMERA MOVE<select value={selected.camera} onChange={(e)=>updateScene(selected.id,{camera:e.target.value})}>{['Static','Slow push-in','Slow pull-back','Pan left','Pan right','Macro dolly-in','Orbit right','Tilt up','Parallax'].map(x=><option key={x}>{x}</option>)}</select></label>
              <label className="field-label">ON-SCREEN TEXT<input value={selected.onScreenText} onChange={(e)=>updateScene(selected.id,{onScreenText:e.target.value})}/></label>
              <label className="field-label">TRANSITION<select value={selected.transition} onChange={(e)=>updateScene(selected.id,{transition:e.target.value})}>{['Cut','Cross dissolve','Fade through black','Match cut','Ink reveal','Fade out'].map(x=><option key={x}>{x}</option>)}</select></label>
              <div className="color-field"><span className="field-label">SCENE ACCENT</span><input aria-label="Scene accent color" type="color" value={selected.color} onChange={(e)=>updateScene(selected.id,{color:e.target.value})}/><code>{selected.color.toUpperCase()}</code></div>
              <button className="ai-assist" onClick={()=>{setIdea(`Improve the visual direction for this scene: ${selected.title}`);setNotice({kind:'info',text:'AI assistance requires a connected provider. Use the production brief below to generate a complete project plan.'});}}><WandSparkles size={14}/> Refine with AI <span>PROVIDER REQUIRED</span></button>
            </div> : <div className="inspector-content"><div className="property-heading"><div><span className="eyebrow">PROJECT SETTINGS</span><h3>Creative brief</h3></div></div><label className="field-label">PROJECT TITLE<input value={project.title} onChange={(e)=>setProject((p)=>({...p,title:e.target.value}))}/></label><label className="field-label">IDEA<input value={project.idea} onChange={(e)=>setProject((p)=>({...p,idea:e.target.value}))}/></label><label className="field-label">VISUAL BIBLE<textarea rows={8} value={project.visualBible} onChange={(e)=>setProject((p)=>({...p,visualBible:e.target.value}))}/></label><div className="field-row"><label className="field-label">DURATION (SEC)<input type="number" min="10" max="180" value={project.duration} onChange={(e)=>setProject((p)=>({...p,duration:Number(e.target.value)}))}/></label><label className="field-label">FORMAT<select value={project.aspectRatio} onChange={(e)=>setProject((p)=>({...p,aspectRatio:e.target.value as VideoProject['aspectRatio']}))}><option>9:16</option><option>16:9</option><option>1:1</option><option>4:5</option></select></label></div></div>}
          </aside>
        </div>
        <section className="timeline-panel"><div className="timeline-header"><div className="timeline-title"><Scissors size={15}/><span>TIMELINE</span><span className="timeline-fps">24 FPS · {project.aspectRatio}</span></div><div className="timeline-actions"><button onClick={addScene}><Plus size={14}/> Add scene</button><button onClick={()=>setNotice({kind:'info',text:'Ripple editing and clip trimming are not implemented yet; scene properties and playhead remain editable.'})}><Clock3 size={14}/> 00:45:00</button><button className="subtle-icon" title="Timeline options"><MoreHorizontal size={16}/></button></div></div>
          <div className="timeline-scroll"><div className="ruler"><span>00:00</span><span>00:10</span><span>00:20</span><span>00:30</span><span>00:40</span><span>{formatTime(project.duration)}</span></div><div className="timeline-content"><div className="track-labels">{tracks.map(({label,icon:Icon})=><div className="track-label" key={label}><Icon size={13}/><span>{label}</span></div>)}</div><div className="track-area" onClick={(event)=>{const rect=event.currentTarget.getBoundingClientRect();setPlayhead(Math.max(0,Math.min(project.duration,((event.clientX-rect.left)/rect.width)*project.duration)));}}>{tracks.map((track,trackIndex)=><div className="track-row" key={track.label}>{project.scenes.map((scene,index)=>{const width=Math.max(2.5,(scene.duration/project.duration)*100);const left=(scene.start/project.duration)*100;return <button key={`${track.label}-${scene.id}`} className={`clip ${track.color} ${selectedId===scene.id?'clip-selected':''}`} style={{left:`${left}%`,width:`${width}%`,top:4+trackIndex*0,opacity:trackIndex>1?.62:1}} onClick={(event)=>{event.stopPropagation();setSelectedId(scene.id);setActiveTab('scene');setPlayhead(scene.start);}} title={`${scene.title} · ${scene.duration}s`}><span>{trackIndex===0?scene.narration.slice(0,28)||scene.title:trackIndex===1?scene.title:trackIndex===2?scene.onScreenText||'Title layer':'Atmosphere'}</span></button>})}</div>)}<div className="playhead" style={{left:`${progress}%`}}><span/></div></div></div></div>
          <div className="timeline-foot"><span><span className="green-dot"/> Autosaved to this browser</span><span>{project.scenes.length} scenes <i/> {project.duration} seconds</span></div>
        </section>
        <section className="production-strip"><div className="strip-heading"><div><span className="eyebrow">AI PRODUCTION</span><h3>Start with an idea</h3></div><span className={`connection-state ${providersReady?'connected':''}`}><span className="status-dot"/>{providersReady?'MODEL CONNECTED':'NO MODEL CONNECTED'}</span></div><div className="idea-form"><textarea value={idea} onChange={(e)=>setIdea(e.target.value)} placeholder="Describe a film idea… Your connected model will create a structured script and storyboard. Research claims require independent verification."/><button className="generate-button" onClick={makeProductionPlan} disabled={busy}>{busy?<LoaderCircle size={16} className="spin"/>:<Sparkles size={16}/>} Generate production plan</button></div><div className="production-foot"><span>Provider calls run server-side. No connected model means no generation.</span><button onClick={()=>setShowConnections(true)}>Configure providers <span>→</span></button></div></section>
      </main>
      <aside className="activity-sidebar"><div className="sidebar-heading"><span>STUDIO STATUS</span><Activity size={14}/></div><div className="status-card"><div className="status-icon"><Sparkles size={16}/></div><strong>Production agent</strong><p>Ready to build a project plan when a provider is configured.</p><span className={`agent-status ${providersReady?'ready':''}`}><span/> {providersReady?'READY':'AWAITING PROVIDER'}</span></div><div className="sidebar-heading usage-heading"><span>INTERNAL CREDITS</span><button className="subtle-icon" title="Credit policy info" onClick={()=>setNotice({kind:'info',text:'Internal application credits are separate from provider billing. Usage is server-accounted and not cash.'})}><CircleHelp size={14}/></button></div><div className="credit-card"><div className="credit-line"><span>DAILY REMAINING</span><b>{credits?.dailyRemaining ?? '—'} <small>/ 100</small></b></div><div className="credit-bar"><i style={{width:credits?`${credits.dailyRemaining}%`:'0%'}}/></div><div className="credit-line weekly"><span>WEEKLY REMAINING</span><b>{credits?.weeklyRemaining ?? '—'} <small>/ 500</small></b></div><div className="credit-bar weekly-bar"><i style={{width:credits?`${credits.weeklyRemaining/5}%`:'0%'}}/></div><p>{credits?'Server-side local ledger':'Local server unavailable'}</p></div><div className="sidebar-heading recent-heading"><span>PROJECT NOTES</span><MoreHorizontal size={15}/></div><div className="note-item"><span className="note-mark"/>Demo storyboard is editable; included copy is illustrative and not a verified historical research brief.</div><div className="note-item"><span className="note-mark gold"/>No archival photos, licensed media, voiceover or music are bundled.</div><div className="sidebar-bottom status-bottom"><div className="status-foot"><span>WORKSPACE</span><span>LOCAL DEVELOPMENT</span></div><button onClick={()=>setShowConnections(true)}><Radio size={14}/> Provider connections</button></div></aside>
    </div>
    {showConnections && <div className="modal-backdrop" onClick={()=>setShowConnections(false)}><div className="connection-modal" role="dialog" aria-modal="true" aria-labelledby="connections-title" onClick={(e)=>e.stopPropagation()}><div className="modal-heading"><div><span className="eyebrow">SERVER-SIDE INTEGRATIONS</span><h2 id="connections-title">AI provider connections</h2></div><button className="subtle-icon" onClick={()=>setShowConnections(false)} aria-label="Close"><X size={18}/></button></div><p className="modal-copy">Keys are encrypted by the local server when <code>API_MASTER_KEY</code> is configured. Never expose this development server to the public internet without authentication and HTTPS.</p><div className="provider-list">{(providers.length?providers:[{id:'gemini',label:'Google Gemini',configured:false,source:'not-configured',model:'gemini-2.5-flash'},{id:'openai',label:'OpenAI',configured:false,source:'not-configured',model:'gpt-4.1-mini'},{id:'glm',label:'GLM / Zhipu AI',configured:false,source:'not-configured',model:'glm-4.5'},{id:'ollama',label:'Ollama',configured:false,source:'not-configured',model:'OLLAMA_MODEL required',localOnly:true}]).map(provider=><div className="provider-row" key={provider.id}><div className="provider-logo">{provider.id==='gemini'?'G':provider.id==='openai'?'O':provider.id==='glm'?'Z':'◉'}</div><div className="provider-info"><strong>{provider.label}</strong><span>{provider.configured?`Connected · ${provider.source} · ${provider.model}`:provider.localOnly?'Not connected · local/self-hosted mode only':'Not configured · server-side credentials only'}</span></div><button className="test-button" onClick={()=>void testProvider(provider.id)} disabled={busy}>{provider.configured?'Test':'Check'}</button></div>)}</div><div className="key-entry"><label className="field-label">STORE A KEY ON THIS LOCAL SERVER<select value={keyProvider} onChange={(e)=>setKeyProvider(e.target.value)}><option value="gemini">Google Gemini</option><option value="openai">OpenAI</option><option value="glm">GLM / Zhipu AI</option></select></label><div className="key-input"><input type="password" autoComplete="off" value={apiKey} onChange={(e)=>setApiKey(e.target.value)} placeholder="Paste provider API key"/><button onClick={()=>void saveProviderKey()} disabled={busy}>Encrypt & save</button></div><div className="provider-links"><a href="https://aistudio.google.com/api-keys" target="_blank" rel="noreferrer">Gemini keys ↗</a><a href="https://platform.openai.com/api-keys" target="_blank" rel="noreferrer">OpenAI keys ↗</a></div></div><div className="modal-warning"><ShieldCheck size={15}/><span>AI Studio credentials and this app's local credential store are separate. Provider usage may incur separate charges. Cloud Ollama cannot reach your personal localhost.</span></div></div></div>}
  </div>;
}
