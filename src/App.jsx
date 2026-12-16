import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Camera, CheckCircle2, Clock3, FolderOpen, Images, LogIn, LogOut, Mail, Menu, Moon, Play, Plus, Send, ShieldCheck, Sun, Trash2, Upload, Users, X } from 'lucide-react';
import PixavynIntro from './PixavynIntro.jsx';
import { isSupabaseConfigured, publicMediaUrl, supabase } from './lib/supabase.js';

const blankRequest = { name:'', email:'', phone:'', type:'Wedding Film', preferred_date:'', details:'' };
const blankMedia = { title:'', category:'Photography', kind:'photo', description:'' };
const blankMember = { name:'', role:'', photo_url:'' };
const navItems = ['Home','Projects','Videos','Gallery','Our Team','Contact'];

export default function App() {
 const [intro,setIntro]=useState(!sessionStorage.getItem('pxi-seen'));
 const [session,setSession]=useState(null),[profile,setProfile]=useState(null),[authMode,setAuthMode]=useState('login');
 const [page,setPage]=useState('Home'),[dark,setDark]=useState(localStorage.getItem('px-theme')!=='light');
 const [authOpen,setAuthOpen]=useState(false),[requestOpen,setRequestOpen]=useState(false),[uploadOpen,setUploadOpen]=useState(false),[teamOpen,setTeamOpen]=useState(false);
 const [auth,setAuth]=useState({name:'',email:'',password:''}),[request,setRequest]=useState(blankRequest),[media,setMedia]=useState(blankMedia),[mediaFile,setMediaFile]=useState(null),[member,setMember]=useState(blankMember);
 const [projects,setProjects]=useState([]),[requests,setRequests]=useState([]),[team,setTeam]=useState([]),[contact,setContact]=useState({phone:'+91 XXXXX XXXXX',email:'hello@pixavyn.com',instagram:'https://instagram.com/'});
 const [visitors,setVisitors]=useState(0),[query,setQuery]=useState(''),[toast,setToast]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const isAdmin=profile?.role==='admin';
 const notify=(message)=>{setToast(message);window.setTimeout(()=>setToast(''),3200)};
 const go=(next)=>{setPage(next);window.scrollTo({top:0,behavior:'smooth'})};
 const report=(e)=>{const msg=e?.message||String(e);setError(msg);notify(msg)};
 const loadData=useCallback(async()=>{
  if(!supabase)return;
  const [p,r,t,c]=await Promise.all([
   supabase.from('portfolio_projects').select('*').order('created_at',{ascending:false}),
   session?.user ? supabase.from('project_requests').select('*').order('created_at',{ascending:false}) : Promise.resolve({data:[],error:null}),
   supabase.from('team_members').select('*').order('sort_order'),
   supabase.from('studio_settings').select('*').eq('id',1).maybeSingle()
  ]);
  if(p.error)report(p.error);else setProjects(p.data||[]);
  if(r.error)report(r.error);else setRequests(r.data||[]);
  if(t.error)report(t.error);else setTeam(t.data||[]);
  if(c.data)setContact({phone:c.data.phone||'',email:c.data.email||'',instagram:c.data.instagram||''});
 },[session]);
 useEffect(()=>{
  if(!supabase)return;
  supabase.auth.getSession().then(({data})=>setSession(data.session));
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>setSession(next));
  return ()=>subscription.unsubscribe();
 },[]);
 useEffect(()=>{
  if(!supabase||!session?.user)return setProfile(null);
  let alive=true;
  supabase.from('profiles').select('*').eq('id',session.user.id).single().then(({data,error})=>{if(alive){if(error)report(error);else setProfile(data);}});
  return ()=>{alive=false};
 },[session]);
 useEffect(()=>{loadData()},[loadData]);
 useEffect(()=>{if(!supabase)return;supabase.rpc('increment_visitor_count').then(({data,error})=>{if(!error)setVisitors(data||0);});},[]);
 useEffect(()=>{
  if(!supabase)return;
  const channel=supabase.channel('pixavyn-live').on('postgres_changes',{event:'*',schema:'public',table:'portfolio_projects'},loadData).on('postgres_changes',{event:'*',schema:'public',table:'project_requests'},loadData).on('postgres_changes',{event:'*',schema:'public',table:'team_members'},loadData).subscribe();
  return ()=>{supabase.removeChannel(channel)};
 },[loadData]);
 const filtered=useMemo(()=>projects.filter(p=>(p.title+' '+p.category).toLowerCase().includes(query.toLowerCase())),[projects,query]);
 const myRequests=requests.filter(r=>r.client_id===session?.user?.id || (r.client_id==null && r.email?.toLowerCase()===session?.user?.email?.toLowerCase()));
 const authenticate=async(e)=>{
  e.preventDefault();
  setBusy(true);
  setError('');
  try{
   const {data,error}=authMode==='signup'
    ? await supabase.auth.signUp({email:auth.email,password:auth.password,options:{data:{name:auth.name,full_name:auth.name}}})
    : await supabase.auth.signInWithPassword({email:auth.email,password:auth.password});
   if(error)throw error;
   setAuthOpen(false);
   setAuth({name:'',email:'',password:''});
   notify(data.session?'Login successful!':'Email check kore account confirm koro.');
  }catch(err){report(err)}finally{setBusy(false)}
 };
 const logout=async()=>{const {error}=await supabase.auth.signOut();if(error)report(error);else{setProfile(null);go('Home');notify('You have signed out securely.')}};
 const submitRequest=async(e)=>{e.preventDefault();setBusy(true);try{
  const payload={...request,client_id:session?.user?.id||null,preferred_date:request.preferred_date||null};
  const {error}=await supabase.from('project_requests').insert(payload);if(error)throw error;
  setRequest(blankRequest);setRequestOpen(false);await loadData();notify('Project request submitted.');if(session)go('Client Dashboard');
 }catch(err){report(err)}finally{setBusy(false)}};
 const uploadWork=async(e)=>{e.preventDefault();if(!mediaFile)return report(new Error('Choose a photo or video file first.'));setBusy(true);try{
  const safeName=mediaFile.name.replace(/[^a-zA-Z0-9._-]/g,'_');const path=`${session.user.id}/${crypto.randomUUID()}-${safeName}`;
  const {error:upErr}=await supabase.storage.from('portfolio-media').upload(path,mediaFile,{upsert:false,contentType:mediaFile.type});if(upErr)throw upErr;
  const {error:dbErr}=await supabase.from('portfolio_projects').insert({...media,media_path:path,kind:media.kind,status:'Published'});if(dbErr){await supabase.storage.from('portfolio-media').remove([path]);throw dbErr;}
  setMedia(blankMedia);setMediaFile(null);setUploadOpen(false);await loadData();notify('Media uploaded to secure cloud storage.');
 }catch(err){report(err)}finally{setBusy(false)}};
 const deleteProject=async(p)=>{if(!confirm(`Delete “${p.title}” and its stored media permanently?`))return;setBusy(true);try{
  if(p.media_path){const {error:storageError}=await supabase.storage.from('portfolio-media').remove([p.media_path]);if(storageError)throw storageError;}
  const {error}=await supabase.from('portfolio_projects').delete().eq('id',p.id);if(error)throw error;await loadData();notify('Project and its storage object deleted.');
 }catch(err){report(err)}finally{setBusy(false)}};
 const setStatus=async(id,status)=>{const {error}=await supabase.from('project_requests').update({status}).eq('id',id);if(error)report(error);else{notify(`Request ${status.toLowerCase()}.`);loadData()}};
 const saveMember=async(e)=>{e.preventDefault();setBusy(true);try{const {error}=await supabase.from('team_members').insert(member);if(error)throw error;setMember(blankMember);setTeamOpen(false);loadData();notify('Team member added.')}catch(err){report(err)}finally{setBusy(false)}};
 const deleteMember=async(id)=>{if(!confirm('Remove this team member?'))return;const {error}=await supabase.from('team_members').delete().eq('id',id);if(error)report(error);else loadData()};
 const saveContact=async(e)=>{e.preventDefault();const {error}=await supabase.from('studio_settings').upsert({id:1,...contact});if(error)report(error);else notify('Contact details updated.')};
 if(!isSupabaseConfigured)return <div className="site"><main className="page-section"><h1>PIXAVYN backend setup required</h1><p>Add your Supabase project URL and anon key to a <code>.env</code> file using <code>.env.example</code>, then run the SQL in <code>supabase/schema.sql</code>.</p></main></div>;
 return <div className={dark?'site dark':'site light'}>
  {intro&&<PixavynIntro onComplete={()=>{setIntro(false);sessionStorage.setItem('pxi-seen','1')}}/>}
  <header className="header"><button className="brand" onClick={()=>go('Home')}><img src="/pixavyn-logo.webp"/><span><b>PIXAVYN</b><small>CREATIVE STUDIO</small></span></button><nav className="nav">{navItems.map(n=><button key={n} className={page===n?'active':''} onClick={()=>go(n)}>{n}</button>)}</nav><div className="head-actions"><button className="theme-toggle" onClick={()=>{setDark(!dark);localStorage.setItem('px-theme',dark?'light':'dark')}}>{dark?<Sun/>:<Moon/>}{dark?'Light':'Dark'}</button>{session?<><button className="login-btn" onClick={()=>go(isAdmin?'Admin':'Client Dashboard')}>{isAdmin?'Admin':'My account'}</button><button className="icon-button" onClick={logout} title="Sign out"><LogOut/></button></>:<button className="login-btn" onClick={()=>{setAuthMode('login');setAuthOpen(true)}}><LogIn/> Client Login</button>}</div></header>
  <main>
   {page==='Home'&&<><section className="intro-brand"><img src="/pixavyn-logo.webp"/><div className="tagline">Good things happen <span>behind the lens.</span></div><p>CAPTURE · CREATE · INSPIRE</p></section><section className="hero"><div className="hero-image" style={{backgroundImage:'url(https://images.unsplash.com/photo-1519741497674-611481863552?w=1800&q=90)'}}/><div className="hero-overlay"/><div className="hero-content"><span className="eyebrow">PIXAVYN CREATIVE STUDIO</span><h1>Stories that move <em>people.</em></h1><p>We turn once-in-a-lifetime moments into timeless films and photographs.</p><div className="hero-ctas"><button className="primary" onClick={()=>go('Projects')}>Explore our work <ArrowRight/></button><button className="outline" onClick={()=>setRequestOpen(true)}>Start a project</button></div></div></section><section className="stats"><div className="stat"><Camera/><strong>{projects.length}</strong><span>Portfolio projects</span></div><div className="stat"><FolderOpen/><strong>{requests.length}</strong><span>Client requests</span></div><div className="stat"><Users/><strong>{team.length}</strong><span>Team members</span></div><div className="stat"><CheckCircle2/><strong>{visitors.toLocaleString('en-IN')}</strong><span>Website visits</span></div></section><section className="section"><div className="section-title"><div><span className="eyebrow">SELECTED WORK</span><h2>Recent <em>creations</em></h2></div><button className="text-link" onClick={()=>go('Projects')}>View all projects <ArrowRight/></button></div><div className="work-grid">{projects.slice(0,3).map(p=><WorkCard key={p.id} p={p} onClick={()=>go(p.kind==='video'?'Videos':'Gallery')}/>)}</div></section><section className="cta-band"><div><span className="eyebrow">HAVE A STORY TO TELL?</span><h2>Let's create something <em>unforgettable.</em></h2></div><button className="primary" onClick={()=>setRequestOpen(true)}>Let's talk</button></section></>}
   {page==='Projects'&&<section className="page-section"><PageHeading title="Our projects" sub="A collection of stories and ideas brought to life."/><div className="search"><input placeholder="Search projects..." value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="work-grid">{filtered.map(p=><WorkCard key={p.id} p={p}/>)}</div></section>}
   {page==='Videos'&&<section className="page-section"><PageHeading title="Watch our films" sub="Motion, sound and story."/><div className="video-grid">{projects.filter(p=>p.kind==='video').map(p=><div className="video-card" key={p.id}><video controls preload="metadata" src={publicMediaUrl(p.media_path)}/><h3>{p.title}</h3><p>{p.description}</p></div>)}</div></section>}
   {page==='Gallery'&&<section className="page-section"><PageHeading title="The photo gallery" sub="Little details. Big feelings."/><div className="gallery-grid">{projects.filter(p=>p.kind!=='video').map(p=><figure key={p.id}><img src={publicMediaUrl(p.media_path)} alt={p.title}/><figcaption><b>{p.title}</b><span>{p.category}</span></figcaption></figure>)}</div></section>}
   {page==='Our Team'&&<section className="page-section"><PageHeading title="Meet the creatives" sub="The people behind the frame."/><div className="team-grid">{team.map(t=><div className="team-card" key={t.id}><img src={t.photo_url||'/pixavyn-logo.webp'}/><h3>{t.name}</h3><p>{t.role}</p>{isAdmin&&<button className="small-btn reject" onClick={()=>deleteMember(t.id)}>Remove</button>}</div>)}</div>{isAdmin&&<button className="primary" onClick={()=>setTeamOpen(true)}>Add team member <Plus/></button>}</section>}
   {page==='Contact'&&<section className="page-section contact-layout"><div><PageHeading title="Make it happen." sub="Have a project in mind? Tell us what you're dreaming of."/><div className="contact-items"><a href={`tel:${contact.phone}`}><span><b>Call us</b><small>{contact.phone}</small></span></a><a href={`mailto:${contact.email}`}><Mail/><span><b>Email us</b><small>{contact.email}</small></span></a><a href={contact.instagram} target="_blank" rel="noreferrer"><span><b>Instagram</b><small>Follow our latest work</small></span></a></div></div><div className="contact-card"><h3>Your story starts here.</h3><button className="primary full" onClick={()=>setRequestOpen(true)}>Send a project enquiry <ArrowRight/></button>{isAdmin&&<form className="form" onSubmit={saveContact}><h3>Edit contact details</h3><label>Phone<input value={contact.phone} onChange={e=>setContact({...contact,phone:e.target.value})}/></label><label>Email<input value={contact.email} onChange={e=>setContact({...contact,email:e.target.value})}/></label><label>Instagram URL<input value={contact.instagram} onChange={e=>setContact({...contact,instagram:e.target.value})}/></label><button className="primary">Save details</button></form>}</div></section>}
   {page==='Client Dashboard'&&session&&<section className="page-section"><PageHeading title={`Welcome, ${profile?.full_name||session.user.email}`} sub="Track your project requests and updates."/><div className="request-list">{myRequests.map(r=><RequestCard key={r.id} r={r}/>)}</div><button className="primary" onClick={()=>setRequestOpen(true)}>Submit new project <Plus/></button></section>}
   {page==='Admin'&&isAdmin&&<section className="page-section"><PageHeading title="Admin dashboard" sub="Manage clients, requests, portfolio and studio information."/><div className="admin-stats"><div><b>{projects.length}</b><span>Portfolio items</span></div><div><b>{requests.length}</b><span>Client requests</span></div><div><b>{requests.filter(r=>r.status==='Pending').length}</b><span>Pending review</span></div><div><b>{visitors}</b><span>Global visits</span></div></div><div className="admin-head"><h2>Client project requests</h2><button className="primary" onClick={()=>setUploadOpen(true)}><Upload/> Upload new work</button></div><div className="request-list">{requests.map(r=><div className="request-card" key={r.id}><div className="request-top"><span className="eyebrow">{r.id.slice(0,8)}</span><Status value={r.status}/></div><h3>{r.name} · {r.type}</h3><p>{r.details}</p><div className="request-meta"><span>{r.email}</span><span>{r.phone}</span><span>{r.preferred_date||'Date not set'}</span></div><div className="request-bottom"><small>{new Date(r.created_at).toLocaleString()}</small><div><button className="small-btn" onClick={()=>setStatus(r.id,'Pending')}>Pending</button><button className="small-btn accept" onClick={()=>setStatus(r.id,'Accepted')}>Accept</button><button className="small-btn reject" onClick={()=>setStatus(r.id,'Rejected')}>Reject</button></div></div></div>)}</div><h2 className="admin-subtitle">Published portfolio</h2><div className="work-grid">{projects.map(p=><div key={p.id}><WorkCard p={p}/><button className="small-btn reject" onClick={()=>deleteProject(p)}><Trash2 size={14}/> Delete</button></div>)}</div><h2 className="admin-subtitle">Team management</h2><button className="primary" onClick={()=>setTeamOpen(true)}>Add member <Plus/></button><div className="team-grid">{team.map(t=><div className="team-card" key={t.id}><h3>{t.name}</h3><p>{t.role}</p><button className="small-btn reject" onClick={()=>deleteMember(t.id)}>Remove</button></div>)}</div></section>}
  </main>
  <footer className="footer"><div className="footer-brand"><img src="/pixavyn-logo.webp"/><span><b>PIXAVYN</b><small>CREATIVE STUDIO</small></span></div><p>Good things happen behind the lens.</p><small>© {new Date().getFullYear()} PIXAVYN Studio. All rights reserved.</small></footer>
  {toast&&<div className="toast"><CheckCircle2/>{toast}</div>}{error&&<div className="toast error-toast" onClick={()=>setError('')}>{error} ×</div>}
  {authOpen&&<Modal title={authMode==='login'?'Client login':'Create client account'} close={()=>setAuthOpen(false)}><form className="form" onSubmit={authenticate}>{authMode==='signup'&&<label>Your name<input required value={auth.name} onChange={e=>setAuth({...auth,name:e.target.value})}/></label>}<label>Email<input type="email" required value={auth.email} onChange={e=>setAuth({...auth,email:e.target.value})}/></label><label>Password<input type="password" minLength="8" required value={auth.password} onChange={e=>setAuth({...auth,password:e.target.value})}/></label><button className="primary full" disabled={busy}>{busy?'Please wait…':authMode==='login'?'Sign in':'Create account'}</button><button type="button" className="text-link" onClick={()=>setAuthMode(authMode==='login'?'signup':'login')}>{authMode==='login'?"New here? Create an account":"Already registered? Sign in"}</button></form></Modal>}
  {requestOpen&&<Modal title="Start a project" close={()=>setRequestOpen(false)}><form className="form" onSubmit={submitRequest}><div className="form-two"><label>Your name<input required value={request.name} onChange={e=>setRequest({...request,name:e.target.value})}/></label><label>Email<input type="email" required value={request.email} onChange={e=>setRequest({...request,email:e.target.value})}/></label></div><label>Contact number<input required value={request.phone} onChange={e=>setRequest({...request,phone:e.target.value})}/></label><label>Project type<select value={request.type} onChange={e=>setRequest({...request,type:e.target.value})}>{['Wedding Film','Event Coverage','Product Photography','Portrait Photography','Brand Film','Other'].map(x=><option key={x}>{x}</option>)}</select></label><label>Preferred date<input type="date" value={request.preferred_date} onChange={e=>setRequest({...request,preferred_date:e.target.value})}/></label><label>Project details<textarea rows="3" value={request.details} onChange={e=>setRequest({...request,details:e.target.value})}/></label><button className="primary full" disabled={busy}>Submit request <Send/></button></form></Modal>}
  {uploadOpen&&<Modal title="Upload portfolio media" close={()=>setUploadOpen(false)}><form className="form" onSubmit={uploadWork}><label>Project title<input required value={media.title} onChange={e=>setMedia({...media,title:e.target.value})}/></label><div className="form-two"><label>Media type<select value={media.kind} onChange={e=>setMedia({...media,kind:e.target.value})}><option value="photo">Photography</option><option value="video">Video</option></select></label><label>Category<input value={media.category} onChange={e=>setMedia({...media,category:e.target.value})}/></label></div><label>Description<textarea value={media.description} onChange={e=>setMedia({...media,description:e.target.value})}/></label><label>Choose media file<input type="file" required accept={media.kind==='video'?'video/*':'image/*'} onChange={e=>setMediaFile(e.target.files?.[0]||null)}/></label><button className="primary full" disabled={busy}>{busy?'Uploading…':'Upload & publish'} <Upload/></button></form></Modal>}
  {teamOpen&&<Modal title="Add team member" close={()=>setTeamOpen(false)}><form className="form" onSubmit={saveMember}><label>Name<input required value={member.name} onChange={e=>setMember({...member,name:e.target.value})}/></label><label>Role<input required value={member.role} onChange={e=>setMember({...member,role:e.target.value})}/></label><label>Photo URL<input type="url" value={member.photo_url} onChange={e=>setMember({...member,photo_url:e.target.value})}/></label><button className="primary full">Add member</button></form></Modal>}
 </div>;
}
function WorkCard({p,onClick=()=>{}}){
  const src=p.media_path?publicMediaUrl(p.media_path):p.cover_url;
  return <button className="work-card" onClick={onClick}>
    {p.kind==='video' && p.media_path
      ? <video src={`${src}#t=0.5`} preload="metadata" muted playsInline/>
      : <img src={src||'/pixavyn-logo.webp'} alt={p.title}/>}
    <span className="work-overlay"><span>{p.kind==='video'?<Play/>:<Images/>}</span><small>{p.category}</small><b>{p.title}</b></span>
  </button>
}
function PageHeading({title,sub}){return <div className="page-heading"><span className="eyebrow">PIXAVYN STUDIO</span><h1>{title}</h1><p>{sub}</p></div>}
function Status({value}){return <span className={'status '+String(value).toLowerCase()}>{value}</span>}
function RequestCard({r}){return <div className="request-card"><div className="request-top"><span className="eyebrow">{r.id.slice(0,8)}</span><Status value={r.status}/></div><h3>{r.type}</h3><p>{r.details}</p><div className="request-meta"><span><Mail size={14}/>{r.email}</span><span>{r.phone}</span></div><div className="request-bottom"><small>{r.preferred_date||'Date not set'}</small><small>{new Date(r.created_at).toLocaleDateString()}</small></div></div>}
function Modal({title,close,children}){return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)close()}}><div className="modal"><div className="modal-head"><h2>{title}</h2><button onClick={close}><X/></button></div>{children}</div></div>}
