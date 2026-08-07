/* =========================================================================
   FOYER QUEST — app.js
   Application complète en un seul fichier, sans build.
   Sommaire :
     1. Firebase init + config
     2. Constantes & état global
     3. Utilitaires (dates, toasts, modales, animations)
     4. Auth / connexion profils
     5. Couche de données Firestore (lecture/écoute/écriture)
     6. Bootstrap des données par défaut
     7. Rendu — Planning
     8. Rendu — Réservations
     9. Rendu — Classement + coffre
    10. Rendu — Boutique
    11. Rendu — Sac
    12. Rendu — Chat
    13. Rendu — Personnalisation
    14. Rendu — Notifications
    15. Rendu — Administration (tous les sous-panneaux)
    16. Navigation & initialisation
   ========================================================================= */

/* ----------------------------------------------------------------------
   0. DIAGNOSTIC PRÉCOCE — s'exécute avant tout le reste.
   Garantit qu'un écran de chargement ne reste JAMAIS bloqué indéfiniment,
   même si le SDK Firebase ne se charge pas ou si la config est invalide.
   ---------------------------------------------------------------------- */
function fqShowFatalError(message, detail){
  try{
    const overlay = document.getElementById("loading-overlay");
    if(overlay) overlay.classList.add("hide");
    let banner = document.getElementById("fq-fatal-banner");
    if(!banner){
      banner = document.createElement("div");
      banner.id = "fq-fatal-banner";
      banner.style.cssText = "position:fixed;inset:0;z-index:99999;background:#1a0d0d;color:#ffdcdc;"+
        "display:flex;flex-direction:column;align-items:center;justify-content:center;"+
        "font-family:system-ui,-apple-system,sans-serif;padding:24px;text-align:center;gap:12px;";
      document.body.appendChild(banner);
    }
    banner.innerHTML =
      '<div style="font-size:40px;">⚠️</div>'+
      '<div style="font-size:17px;font-weight:700;max-width:480px;">'+message+'</div>'+
      (detail ? '<div style="font-size:12.5px;color:#ffb3b3;max-width:480px;font-family:monospace;white-space:pre-wrap;background:#2a1414;padding:10px;border-radius:8px;">'+detail+'</div>' : '');
  }catch(bannerErr){
    // Dernier recours si même l'affichage échoue
    document.title = "Erreur — " + message;
  }
}
window.addEventListener("error", function(e){
  fqShowFatalError("Une erreur JavaScript a bloqué le chargement de l'application.",
    (e.message || "") + (e.filename ? ("\n" + e.filename + ":" + e.lineno) : ""));
});
window.addEventListener("unhandledrejection", function(e){
  const reason = e && e.reason ? e.reason : {};
  fqShowFatalError("Une opération a échoué et a bloqué le chargement.",
    (reason.code ? reason.code + " — " : "") + (reason.message || String(reason)));
});
// Filet de dernier recours : si rien n'a débloqué l'écran de chargement après 10s,
// on affiche un message générique plutôt que de laisser tourner indéfiniment.
setTimeout(function(){
  const overlay = document.getElementById("loading-overlay");
  if(overlay && !overlay.classList.contains("hide")){
    fqShowFatalError(
      "Le chargement prend trop de temps.",
      "Cause probable : le SDK Firebase n'a pas pu se charger (bloqué par un bloqueur de pub/réseau/hors-ligne), ou la clé API/config Firebase est invalide.\nOuvre la console (F12) pour plus de détails."
    );
  }
}, 10000);
if(typeof firebase === "undefined"){
  fqShowFatalError(
    "Le SDK Firebase n'a pas pu être chargé.",
    "Les fichiers depuis gstatic.com n'ont pas pu être téléchargés. Vérifie ta connexion internet, désactive un éventuel bloqueur de pub/traqueurs, ou réessaie plus tard."
  );
  throw new Error("Firebase SDK introuvable — arrêt de l'initialisation.");
}

/* ----------------------------------------------------------------------
   1. FIREBASE INIT
   ---------------------------------------------------------------------- */
const firebaseConfig = {
  apiKey: "AIzaSyBie7mPwa8uHfF9VCUlYokv5Sl94d3McZQ",
  authDomain: "taches-cbfc3.firebaseapp.com",
  projectId: "taches-cbfc3",
  storageBucket: "taches-cbfc3.firebasestorage.app",
  messagingSenderId: "435624650611",
  appId: "1:435624650611:web:a77d8bfb73e4bb6a050706"
};
let auth, db, FieldValue;
try{
  firebase.initializeApp(firebaseConfig);
  auth = firebase.auth();
  db = firebase.firestore();
  // Corrige les blocages silencieux (chargement infini sans erreur) qui surviennent
  // sur certains réseaux/VPN/proxys/extensions où la connexion temps réel WebChannel
  // de Firestore reste bloquée sans jamais rejeter de promesse.
  db.settings({ experimentalAutoDetectLongPolling: true, merge: true });
  FieldValue = firebase.firestore.FieldValue;
}catch(initErr){
  fqShowFatalError(
    "Impossible d'initialiser Firebase.",
    (initErr && initErr.message) || String(initErr)
  );
  throw initErr;
}

/* ----------------------------------------------------------------------
   2. CONSTANTES & ÉTAT GLOBAL
   ---------------------------------------------------------------------- */
const PROFILES = [
  { id:"lya",    name:"Lya",    role:"member", authEmail:"lya.soundaram@gmail.com" },
  { id:"kehys",  name:"Kehys",  role:"member" },
  { id:"keryan", name:"Keryan", role:"member", authEmail:"keryan.soundaram@gmail.com" },
  { id:"admin",  name:"Admin",  role:"admin"  }
];

const SLOT_META = {
  morning: { label:"Matin", icon:"⏰", pillClass:"pill-morning" },
  noon:    { label:"Midi",  icon:"☀️", pillClass:"pill-noon" },
  evening: { label:"Soir",  icon:"🌙", pillClass:"pill-evening" }
};

const DEFAULT_TASKS = [
  { name:"Mettre la table",        description:"Dresser la table pour le repas.",              xp:10, slot:"morning", repeat:"daily", active:true },
  { name:"Débarrasser la table",   description:"Retirer assiettes, couverts et plats.",         xp:8,  slot:"noon",    repeat:"daily", active:true },
  { name:"Nettoyer la table",      description:"Essuyer et désinfecter la table.",              xp:6,  slot:"noon",    repeat:"daily", active:true },
  { name:"Faire la vaisselle",     description:"Laver toute la vaisselle sale.",                xp:15, slot:"evening", repeat:"daily", active:true,
    sizes:[ { label:"Petite", xp:8 }, { label:"Moyenne", xp:15 }, { label:"Grande", xp:25 } ] },
  { name:"Débarrasser la vaisselle", description:"Ranger la vaisselle propre dans les placards.", xp:8, slot:"evening", repeat:"daily", active:true }
];

const DEFAULT_SHOP_ITEMS = [
  { name:"Gel — Toutes tâches", description:"Aucune tâche à faire pendant 1 jour, l'XP est quand même gagnée.", icon:"🧊", price:80,  stock:-1, quota:1, discount:0, allowedUsers:[], type:"streak_freeze", group:"freeze", meta:{taskId:"all", durationHours:24} },
  { name:"Boost XP x1.5",description:"Multiplie l'XP gagnée pendant 24h.", icon:"✨", price:60,  stock:-1, quota:1, discount:0, allowedUsers:[], type:"xp_boost", group:"boost", meta:{mult:1.5, durationHours:24, taskId:"all"} },
  { name:"Boost XP x2",  description:"Multiplie l'XP gagnée pendant 24h.", icon:"🌟", price:110, stock:-1, quota:1, discount:0, allowedUsers:[], type:"xp_boost", group:"boost", meta:{mult:2, durationHours:24, taskId:"all"} },
  { name:"Boost XP x2.5",description:"Multiplie l'XP gagnée pendant 24h.", icon:"💫", price:160, stock:-1, quota:1, discount:0, allowedUsers:[], type:"xp_boost", group:"boost", meta:{mult:2.5, durationHours:24, taskId:"all"} },
  { name:"Boost XP x3",  description:"Multiplie l'XP gagnée pendant 24h.", icon:"🔥", price:220, stock:-1, quota:1, discount:0, allowedUsers:[], type:"xp_boost", group:"boost", meta:{mult:3, durationHours:24, taskId:"all"} }
];

const SHOP_GROUPS = {
  boost:  { label:"Boost XP",     icon:"🌟", description:"Multiplie l'XP gagnée pendant une durée limitée." },
  freeze: { label:"Gel de série", icon:"🧊", description:"T'exempte d'une tâche sans perdre l'XP." }
};

const DEFAULT_SETTINGS = {
  minDailyTasksEnabled:true,
  minDailyTasks:3,
  rotationDays:2,
  weekResetDay:1, // 1 = lundi
  allowSelfValidation:true // si false, seul l'Admin peut valider une tâche réalisée
};

const DEFAULT_LEADERBOARD_CONFIG = {
  topRewards:{ 1:"150 gemmes + badge Champion", 2:"90 gemmes + badge Vice-champion", 3:"50 gemmes + badge Podium" },
  tierRewards:[
    { xp:100,  reward:"20 gemmes" },
    { xp:250,  reward:"50 gemmes" },
    { xp:500,  reward:"Boost XP x2" },
    { xp:1000, reward:"120 gemmes" },
    { xp:2000, reward:"Récompense surprise Admin" }
  ]
};

const THEME_SWATCHES = [
  "#f5c542","#ffb020","#ff8a3d","#ff6b6b","#ff6b8b","#ff5cc9","#e05cff","#c15cff",
  "#9b6bff","#7c8bff","#5aa9ff","#4fd1e8","#3ddad0","#4ade80","#8fe34f","#c9e34f",
  "#e3d14f","#c98f4f","#a0785a","#c9c9e8"
];

const WEEKDAYS_FR = ["Dimanche","Lundi","Mardi","Mercredi","Jeudi","Vendredi","Samedi"];
const WEEKDAYS_SHORT = ["Dim","Lun","Mar","Mer","Jeu","Ven","Sam"];
const MONTHS_FR = ["Janvier","Février","Mars","Avril","Mai","Juin","Juillet","Août","Septembre","Octobre","Novembre","Décembre"];

// État global de l'application (en mémoire, synchronisé avec Firestore)
const STATE = {
  currentUser:null,      // profil connecté {id,name,role}
  userDoc:null,           // document Firestore de l'utilisateur courant
  allUsers:[],            // tous les documents utilisateurs (pour classement/admin)
  tasks:[],                // modèles de tâches
  reservations:[],         // réservations (toutes, écoute temps réel)
  shopItems:[],
  settings:{...DEFAULT_SETTINGS},
  leaderboardConfig:JSON.parse(JSON.stringify(DEFAULT_LEADERBOARD_CONFIG)),
  badges:[],
  notifications:[],
  chatGlobal:[],
  chatPrivate:{},          // {peerId: [messages]}
  giftCodes:[],
  planningView:"day",
  planningDate:new Date(),
  chatMode:"global",
  chatPeer:null,
  chatUnreadGlobal:false,
  chatUnreadPrivate:{},
  unsubscribers:[]
};

/* ----------------------------------------------------------------------
   3. UTILITAIRES
   ---------------------------------------------------------------------- */
function pad2(n){ return String(n).padStart(2,"0"); }
function dateKey(d){ return `${d.getFullYear()}-${pad2(d.getMonth()+1)}-${pad2(d.getDate())}`; }
function isSameDay(a,b){ return dateKey(a)===dateKey(b); }
function startOfWeek(d){ const x=new Date(d); const day=(x.getDay()+6)%7; x.setDate(x.getDate()-day); x.setHours(0,0,0,0); return x; }
function addDays(d,n){ const x=new Date(d); x.setDate(x.getDate()+n); return x; }
function todayKey(){ return dateKey(new Date()); }
function isoWeekId(d){
  const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = (x.getUTCDay()+6)%7;
  x.setUTCDate(x.getUTCDate()-dayNum+3);
  const firstThursday = new Date(Date.UTC(x.getUTCFullYear(),0,4));
  const week = 1 + Math.round(((x-firstThursday)/86400000 - 3 + ((firstThursday.getUTCDay()+6)%7))/7);
  return `${x.getUTCFullYear()}-W${pad2(week)}`;
}
function timeAgo(ts){
  if(!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  const s = Math.floor((Date.now()-d.getTime())/1000);
  if(s<60) return "à l'instant";
  if(s<3600) return `il y a ${Math.floor(s/60)} min`;
  if(s<86400) return `il y a ${Math.floor(s/3600)} h`;
  return `il y a ${Math.floor(s/86400)} j`;
}
function escapeHtml(str){
  return String(str??"").replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
// Un message de chat reste dans Firestore après suppression (soft delete) :
// il est juste filtré côté client selon qui l'a supprimé.
function isChatMsgVisible(m){
  if(m.deletedForAll) return false;
  if((m.deletedFor||[]).includes(STATE.currentUser.id)) return false;
  return true;
}
function fqTimeMs(ts){
  if(!ts) return Date.now(); // écriture locale en attente (serverTimestamp pas encore résolu) : la place à la fin
  if(typeof ts.toMillis === "function") return ts.toMillis();
  if(ts.seconds!=null) return ts.seconds*1000;
  return Date.now();
}

function initials(name){ return (name||"?").slice(0,2).toUpperCase(); }
// Rend l'avatar d'un utilisateur : image importée > emoji choisi > bouclier (admin) > initiales
function avatarHtml(u, isAdminFlag){
  if(!u) return isAdminFlag ? "🛡️" : "?";
  if(u.avatarImage) return `<img src="${u.avatarImage}" style="width:100%; height:100%; object-fit:cover; border-radius:inherit;">`;
  if(u.avatarEmoji) return u.avatarEmoji;
  return isAdminFlag ? "🛡️" : initials(u.name);
}

// ---- Utilitaires couleur (pour la personnalisation à palette libre) ----
function shadeColor(hex, percent){
  hex = (hex||"#f5c542").replace("#","");
  if(hex.length===3) hex = hex.split("").map(c=>c+c).join("");
  const num = parseInt(hex,16);
  let r = (num>>16), g=(num>>8 & 0x00FF), b=(num & 0x0000FF);
  r = Math.min(255, Math.max(0, Math.round(r + (percent/100)*(percent>0?(255-r):r))));
  g = Math.min(255, Math.max(0, Math.round(g + (percent/100)*(percent>0?(255-g):g))));
  b = Math.min(255, Math.max(0, Math.round(b + (percent/100)*(percent>0?(255-b):b))));
  return "#" + (0x1000000 + r*0x10000 + g*0x100 + b).toString(16).slice(1);
}
function hexToRgba(hex, alpha){
  hex = (hex||"#f5c542").replace("#","");
  if(hex.length===3) hex = hex.split("").map(c=>c+c).join("");
  const num = parseInt(hex,16);
  const r=(num>>16), g=(num>>8 & 0x00FF), b=(num & 0x0000FF);
  return `rgba(${r},${g},${b},${alpha})`;
}
function applyAccentColor(hex){
  if(!hex) return;
  const root = document.body.style;
  root.setProperty("--gold", hex);
  root.setProperty("--gold-bright", shadeColor(hex, 35));
  root.setProperty("--gold-dark", shadeColor(hex, -35));
  root.setProperty("--line-gold", hexToRgba(hex, .38));
  root.setProperty("--accent", hex);
}

function toast(msg, type="info", icon){
  const stack = document.getElementById("toast-stack");
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  const ic = icon || (type==="success" ? "✅" : type==="error" ? "⚠️" : "ℹ️");
  el.innerHTML = `<span class="t-ico">${ic}</span><span>${escapeHtml(msg)}</span>`;
  stack.appendChild(el);
  setTimeout(()=>{ el.classList.add("leaving"); setTimeout(()=>el.remove(),300); }, 3200);
}

function bumpHeader(kind){
  const el = document.getElementById(kind==="xp"?"hdr-xp":"hdr-gems");
  el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump");
}

// ---- Système de modales génériques ----
function openModal({title, bodyHtml, center=false, onMount}){
  closeModal();
  const root = document.getElementById("modal-root");
  const overlay = document.createElement("div");
  overlay.className = "modal-overlay" + (center?" center":"");
  overlay.id = "active-modal";
  overlay.innerHTML = `
    <div class="modal-sheet">
      ${center?"":'<div class="modal-handle"></div>'}
      <div class="modal-title"><span>${escapeHtml(title)}</span><button class="modal-close" id="modal-close-btn">✕</button></div>
      <div id="modal-body">${bodyHtml}</div>
    </div>`;
  root.appendChild(overlay);
  requestAnimationFrame(()=>overlay.classList.add("show"));
  overlay.addEventListener("click", e=>{ if(e.target===overlay) closeModal(); });
  document.getElementById("modal-close-btn").addEventListener("click", closeModal);
  if(onMount) onMount(overlay);
}
function closeModal(){
  const m = document.getElementById("active-modal");
  if(!m) return;
  m.classList.remove("show");
  setTimeout(()=>m.remove(), 250);
}

/* ----------------------------------------------------------------------
   4. AUTH / CONNEXION PROFILS
   ---------------------------------------------------------------------- */
let pendingAuthProfile = null; // profil membre (non-admin) en attente de saisie du mot de passe

function renderProfileGrid(){
  const grid = document.getElementById("profile-grid");
  grid.innerHTML = PROFILES.map(p=>`
    <button class="profile-card ${p.role==='admin'?'is-admin':''}" data-id="${p.id}">
      <div class="profile-avatar">${p.role==='admin' ? '🛡️' : initials(p.name)}</div>
      <div class="profile-name">${p.name}</div>
      <div class="profile-role">${p.role==='admin'?'Administrateur':'Membre'}</div>
    </button>`).join("");
  grid.querySelectorAll(".profile-card").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const profile = PROFILES.find(p=>p.id===btn.dataset.id);
      if(profile.role==="admin"){
        document.getElementById("admin-login-box").classList.add("show");
        grid.style.display="none";
      } else if(profile.authEmail){
        pendingAuthProfile = profile;
        document.getElementById("member-login-name").textContent = "Connexion — " + profile.name;
        document.getElementById("member-password").value = "";
        document.getElementById("member-login-error").style.display = "none";
        document.getElementById("member-login-box").classList.add("show");
        grid.style.display="none";
      } else {
        if(btn.disabled) return;
        btn.disabled = true;
        const prevHtml = btn.innerHTML;
        btn.style.opacity = "0.6";
        loginAsMember(profile).catch(err=>{
          console.error("Échec de connexion (" + profile.id + ") :", err);
          btn.disabled = false;
          btn.style.opacity = "";
          btn.innerHTML = prevHtml;
          const code = err && err.code ? err.code : "";
          let msg = "Connexion impossible : " + (err && err.message ? err.message : "erreur inconnue.");
          if(code === "permission-denied"){
            msg = "Accès Firestore refusé. Vérifie les règles de sécurité Firestore (Firebase Console → Firestore Database → Règles).";
          } else if(code === "unavailable"){
            msg = "Impossible de joindre Firestore (réseau ou clé API invalide). Vérifie ta connexion et la configuration Firebase.";
          }
          toast(msg, "error");
        });
      }
    });
  });
}
document.getElementById("admin-login-back").addEventListener("click", ()=>{
  document.getElementById("admin-login-box").classList.remove("show");
  document.getElementById("profile-grid").style.display="grid";
});
document.getElementById("member-login-back").addEventListener("click", ()=>{
  pendingAuthProfile = null;
  document.getElementById("member-login-box").classList.remove("show");
  document.getElementById("profile-grid").style.display="grid";
});
// Messages d'erreur Firebase Auth traduits et actionnables (facilite le diagnostic)
const AUTH_ERROR_MESSAGES = {
  "auth/user-not-found": "Aucun compte Admin n'existe avec cet e-mail. Crée-le dans Firebase Console → Authentication → Users → Add user.",
  "auth/invalid-credential": "E-mail ou mot de passe incorrect (ou compte inexistant).",
  "auth/wrong-password": "Mot de passe incorrect.",
  "auth/invalid-email": "Adresse e-mail invalide.",
  "auth/operation-not-allowed": "La méthode Email/Mot de passe n'est pas activée. Active-la dans Firebase Console → Authentication → Sign-in method.",
  "auth/too-many-requests": "Trop de tentatives. Réessaie dans quelques minutes.",
  "auth/unauthorized-domain": "Ce domaine n'est pas autorisé pour l'authentification. Ajoute-le dans Firebase Console → Authentication → Settings → Authorized domains (et évite d'ouvrir le fichier directement en double-clic : utilise un serveur local ou GitHub Pages).",
  "auth/network-request-failed": "Problème réseau : vérifie ta connexion internet."
};

document.getElementById("admin-login-submit").addEventListener("click", async ()=>{
  const email = document.getElementById("admin-email").value.trim();
  const pass = document.getElementById("admin-password").value;
  const errEl = document.getElementById("admin-login-error");
  errEl.style.display="none";
  if(!email || !pass){ errEl.textContent="Merci de renseigner e-mail et mot de passe."; errEl.style.display="block"; return; }
  const btn = document.getElementById("admin-login-submit");
  btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
  try{
    await fqWithTimeout(auth.signInWithEmailAndPassword(email, pass), 8000, "connexion Admin");
    try{
      await loginAsMember(PROFILES.find(p=>p.id==="admin"));
    }catch(innerErr){
      // L'authentification a réussi mais l'accès aux données a échoué (règles Firestore, etc.)
      // On se déconnecte pour repartir sur un état propre plutôt que de rester bloqué.
      console.error("Échec après authentification Admin :", innerErr);
      await auth.signOut();
      document.getElementById("app-shell").style.display = "none";
      document.getElementById("login-screen").classList.remove("hide");
      errEl.textContent = "Connexion Firebase réussie, mais l'accès à la base de données Firestore a été refusé. Vérifie tes règles de sécurité Firestore (Firebase Console → Firestore Database → Règles).";
      errEl.style.display="block";
      return;
    }
  }catch(e){
    console.error("Erreur de connexion Admin :", e.code, e.message);
    errEl.textContent = AUTH_ERROR_MESSAGES[e.code] || ("Connexion impossible : " + (e.message || "identifiants invalides."));
    errEl.style.display="block";
  }finally{
    btn.disabled=false; btn.innerHTML="🔐 Se connecter";
  }
});

document.getElementById("member-login-submit").addEventListener("click", async ()=>{
  const profile = pendingAuthProfile;
  const errEl = document.getElementById("member-login-error");
  errEl.style.display="none";
  if(!profile){ errEl.textContent="Profil introuvable, retourne aux profils et réessaie."; errEl.style.display="block"; return; }
  const pass = document.getElementById("member-password").value;
  if(!pass){ errEl.textContent="Merci de renseigner ton mot de passe."; errEl.style.display="block"; return; }
  const btn = document.getElementById("member-login-submit");
  btn.disabled = true; btn.innerHTML = '<span class="spinner"></span>';
  try{
    await fqWithTimeout(auth.signInWithEmailAndPassword(profile.authEmail, pass), 8000, "connexion");
    try{
      await loginAsMember(profile);
    }catch(innerErr){
      // L'authentification a réussi mais l'accès aux données a échoué (règles Firestore, etc.)
      console.error("Échec après authentification de " + profile.id + " :", innerErr);
      await auth.signOut();
      document.getElementById("app-shell").style.display = "none";
      document.getElementById("login-screen").classList.remove("hide");
      errEl.textContent = "Connexion Firebase réussie, mais l'accès à la base de données Firestore a été refusé. Vérifie tes règles de sécurité Firestore (Firebase Console → Firestore Database → Règles).";
      errEl.style.display="block";
      return;
    }
  }catch(e){
    console.error("Erreur de connexion (" + profile.id + ") :", e.code, e.message);
    errEl.textContent = AUTH_ERROR_MESSAGES[e.code] || ("Connexion impossible : " + (e.message || "identifiants invalides."));
    errEl.style.display="block";
  }finally{
    btn.disabled=false; btn.innerHTML="🔐 Se connecter";
  }
});
document.getElementById("member-password").addEventListener("keydown", e=>{
  if(e.key==="Enter") document.getElementById("member-login-submit").click();
});
document.getElementById("admin-password").addEventListener("keydown", e=>{
  if(e.key==="Enter") document.getElementById("admin-login-submit").click();
});

function fqWithTimeout(promise, ms, label){
  return Promise.race([
    promise,
    new Promise((_, reject)=>setTimeout(()=>reject(new Error("Délai dépassé (" + label + "). Vérifie ta connexion ou la configuration Firebase.")), ms))
  ]);
}

async function loginAsMember(profile){
  STATE.currentUser = profile;
  localStorage.setItem("fq_profile", profile.id);
  await fqWithTimeout(ensureUserDoc(profile), 8000, "connexion au profil");
  document.getElementById("login-screen").classList.add("hide");
  document.getElementById("app-shell").style.display = "block";
  await fqWithTimeout(bootstrapDefaults(), 8000, "chargement des données");
  attachRealtimeListeners();
  applyPersonalTheme();
  updateChatNavBadge();
  document.getElementById("avatar-btn").innerHTML = avatarHtml(STATE.userDoc, profile.role==='admin');
  goToPage("planning");
}

async function ensureUserDoc(profile){
  const ref = db.collection("users").doc(profile.id);
  const snap = await ref.get();
  if(!snap.exists){
    await ref.set({
      name:profile.name, role:profile.role, xp:0, weeklyXP:0, totalXP:0, gems:0,
      inventory:[], badges:[], accentColor:"#f5c542", mode:"dark", activeBoosts:[],
      createdAt: FieldValue.serverTimestamp()
    });
  }
  const fresh = await ref.get();
  STATE.userDoc = { id:ref.id, ...fresh.data() };
}

function applyPersonalTheme(){
  if(!STATE.userDoc) return;
  document.body.setAttribute("data-mode", STATE.userDoc.mode || "dark");
  applyAccentColor(STATE.userDoc.accentColor || "#f5c542");
  updateChatNavBadge();
}

function logout(){
  STATE.unsubscribers.forEach(u=>u());
  STATE.unsubscribers = [];
  localStorage.removeItem("fq_profile");
  if(auth.currentUser) auth.signOut();
  location.reload();
}

/* ----------------------------------------------------------------------
   5-6. BOOTSTRAP DES DONNÉES PAR DÉFAUT (une seule fois, idempotent)
   ---------------------------------------------------------------------- */
async function bootstrapDefaults(){
  // Tâches par défaut
  const tasksSnap = await db.collection("tasks").limit(1).get();
  if(tasksSnap.empty){
    const batch = db.batch();
    DEFAULT_TASKS.forEach(t=>{
      const ref = db.collection("tasks").doc();
      batch.set(ref, {...t, createdAt:FieldValue.serverTimestamp()});
    });
    await batch.commit();
  }
  // Boutique par défaut
  const shopSnap = await db.collection("shopItems").limit(1).get();
  if(shopSnap.empty){
    const batch = db.batch();
    DEFAULT_SHOP_ITEMS.forEach(it=>{
      const ref = db.collection("shopItems").doc();
      batch.set(ref, {...it, createdAt:FieldValue.serverTimestamp()});
    });
    await batch.commit();
  }
  // Paramètres globaux
  const settingsRef = db.collection("settings").doc("global");
  const settingsSnap = await settingsRef.get();
  if(!settingsSnap.exists){ await settingsRef.set(DEFAULT_SETTINGS); }
  // Config classement
  const lbRef = db.collection("settings").doc("leaderboard");
  const lbSnap = await lbRef.get();
  if(!lbSnap.exists){ await lbRef.set(DEFAULT_LEADERBOARD_CONFIG); }
}

/* ----------------------------------------------------------------------
   NOTIFICATIONS DE CHAT (bulle colorée dans le menu, si l'utilisateur
   est concerné : message privé qui lui est adressé, message global qui
   le mentionne avec @Prénom, ou annonce de l'Admin dans le chat global)
   ---------------------------------------------------------------------- */
function chatSeenKey(convKey){ return `fq_chatseen_${STATE.currentUser.id}_${convKey}`; }
function getChatLastSeen(convKey){
  const v = localStorage.getItem(chatSeenKey(convKey));
  if(v==null){ const now = Date.now(); localStorage.setItem(chatSeenKey(convKey), String(now)); return now; }
  return Number(v);
}
function markChatSeen(convKey){ localStorage.setItem(chatSeenKey(convKey), String(Date.now())); }
function messageMentionsMe(text){
  if(!text) return false;
  const firstName = (STATE.currentUser.name||"").trim().split(/\s+/)[0].toLowerCase();
  if(!firstName) return false;
  return text.toLowerCase().includes("@"+firstName);
}
function updateChatNavBadge(){
  const badge = document.getElementById("chat-nav-badge");
  if(!badge) return;
  const anyUnread = STATE.chatUnreadGlobal || Object.values(STATE.chatUnreadPrivate||{}).some(Boolean);
  badge.classList.toggle("show", !!anyUnread);
  if(STATE.userDoc && STATE.userDoc.accentColor) badge.style.background = STATE.userDoc.accentColor;
}

/* ----------------------------------------------------------------------
   ÉCOUTES TEMPS RÉEL FIRESTORE
   ---------------------------------------------------------------------- */
function attachRealtimeListeners(){
  // Utilisateur courant (XP / gemmes / inventaire en direct)
  STATE.unsubscribers.push(
    db.collection("users").doc(STATE.currentUser.id).onSnapshot(snap=>{
      if(!snap.exists) return;
      const prev = STATE.userDoc;
      STATE.userDoc = { id:snap.id, ...snap.data() };
      if(prev){
        if(prev.xp !== STATE.userDoc.xp) bumpHeader("xp");
        if(prev.gems !== STATE.userDoc.gems) bumpHeader("gems");
      }
      renderHeader();
      renderBag();
      renderCustomization();
      applyPersonalTheme();
      const avBtn = document.getElementById("avatar-btn");
      if(avBtn) avBtn.innerHTML = avatarHtml(STATE.userDoc, STATE.currentUser.role==="admin");
    })
  );

  // Tous les utilisateurs (classement, admin, chat)
  STATE.unsubscribers.push(
    db.collection("users").onSnapshot(snap=>{
      STATE.allUsers = snap.docs.map(d=>({id:d.id, ...d.data()}));
      renderLeaderboard();
      renderChatDmList();
      if(currentPage()==="admin") renderAdmin();
    })
  );

  // Tâches
  STATE.unsubscribers.push(
    db.collection("tasks").onSnapshot(snap=>{
      STATE.tasks = snap.docs.map(d=>({id:d.id, ...d.data()}));
      renderPlanning();
      if(currentPage()==="admin") renderAdmin();
    })
  );

  // Réservations (toutes, pour rotation + planning + réservations perso)
  STATE.unsubscribers.push(
    db.collection("reservations").onSnapshot(snap=>{
      STATE.reservations = snap.docs.map(d=>({id:d.id, ...d.data()}));
      renderPlanning();
      renderReservations();
      if(currentPage()==="admin") renderAdmin();
    })
  );

  // Boutique
  STATE.unsubscribers.push(
    db.collection("shopItems").onSnapshot(snap=>{
      STATE.shopItems = snap.docs.map(d=>({id:d.id, ...d.data()}));
      renderShop();
      if(currentPage()==="admin") renderAdmin();
    })
  );

  // Paramètres globaux
  STATE.unsubscribers.push(
    db.collection("settings").doc("global").onSnapshot(snap=>{
      if(snap.exists){ STATE.settings = snap.data(); renderPlanning(); if(currentPage()==="admin") renderAdmin(); }
    })
  );
  STATE.unsubscribers.push(
    db.collection("settings").doc("leaderboard").onSnapshot(snap=>{
      if(snap.exists){ STATE.leaderboardConfig = snap.data(); renderLeaderboard(); if(currentPage()==="admin") renderAdmin(); }
    })
  );

  // Badges
  STATE.unsubscribers.push(
    db.collection("badges").onSnapshot(snap=>{
      STATE.badges = snap.docs.map(d=>({id:d.id, ...d.data()}));
      if(currentPage()==="admin") renderAdmin();
    })
  );

  // Notifications (globales + ciblées à l'utilisateur)
  STATE.unsubscribers.push(
    db.collection("notifications").orderBy("createdAt","desc").limit(100).onSnapshot(snap=>{
      const all = snap.docs.map(d=>({id:d.id, ...d.data()}));
      const clearedAt = STATE.userDoc ? fqTimeMs(STATE.userDoc.notifClearedAt) : 0;
      STATE.notifications = all.filter(n=>
        (n.target==="all" || n.target===STATE.currentUser.id) &&
        n.deleted!==true &&
        !(n.deletedFor||[]).includes(STATE.currentUser.id) &&
        (!STATE.userDoc || !STATE.userDoc.notifClearedAt || fqTimeMs(n.createdAt) > clearedAt)
      );
      const unread = STATE.notifications.some(n=> !(n.read && n.read[STATE.currentUser.id]));
      document.getElementById("notif-dot").classList.toggle("show", unread);
      if(currentPage()==="admin") renderAdmin();
    })
  );

  // Chat global
  STATE.unsubscribers.push(
    db.collection("chatMessages").where("to","==","global")
      .onSnapshot(snap=>{
        STATE.chatGlobal = snap.docs.map(d=>({id:d.id, ...d.data()}))
          .filter(isChatMsgVisible)
          .sort((a,b)=> fqTimeMs(a.createdAt) - fqTimeMs(b.createdAt))
          .slice(-200);
        const viewingGlobal = currentPage()==="chat" && STATE.chatMode==="global";
        if(viewingGlobal){
          markChatSeen("global");
          STATE.chatUnreadGlobal = false;
        } else {
          const lastSeen = getChatLastSeen("global");
          STATE.chatUnreadGlobal = STATE.chatGlobal.some(m=>
            m.from!==STATE.currentUser.id && fqTimeMs(m.createdAt)>lastSeen &&
            (messageMentionsMe(m.text) || (m.from==="admin" && STATE.currentUser.role!=="admin"))
          );
        }
        updateChatNavBadge();
        if(viewingGlobal) renderChat();
      }, err=>{
        console.error("Erreur écoute chat global :", err);
        toast("Le chat ne se met pas à jour (" + err.code + "). Vérifie les règles Firestore (permission 'list').", "error");
      })
  );

  // Messages privés adressés à l'utilisateur courant (toutes conversations,
  // pour la bulle de notification du menu — indépendant de la conversation ouverte)
  STATE.unsubscribers.push(
    db.collection("chatMessages").where("toUsers","array-contains",STATE.currentUser.id)
      .onSnapshot(snap=>{
        snap.docs.map(d=>({id:d.id, ...d.data()})).forEach(m=>{
          if(m.from===STATE.currentUser.id) return;
          const peerId = m.from;
          const key = [STATE.currentUser.id, peerId].sort().join("_");
          const viewingThis = currentPage()==="chat" && STATE.chatMode==="private" && STATE.chatPeer===peerId;
          if(viewingThis){
            markChatSeen(key);
            STATE.chatUnreadPrivate[peerId] = false;
          } else if(fqTimeMs(m.createdAt) > getChatLastSeen(key)){
            STATE.chatUnreadPrivate[peerId] = true;
          }
        });
        updateChatNavBadge();
      }, err=>{ console.error("Erreur écoute notifications chat privé :", err); })
  );

  // Codes cadeaux
  STATE.unsubscribers.push(
    db.collection("giftCodes").onSnapshot(snap=>{
      STATE.giftCodes = snap.docs.map(d=>({id:d.id, ...d.data()}));
      if(currentPage()==="codes") renderGiftCodesPage();
      if(currentPage()==="admin" && STATE.adminTab==="codes") renderAdmin();
    }, err=>console.error("Erreur écoute codes cadeaux :", err))
  );
}

function listenPrivateChat(peerId){
  const key = [STATE.currentUser.id, peerId].sort().join("_");
  db.collection("chatMessages").where("to","==",key)
    .onSnapshot(snap=>{
      STATE.chatPrivate[peerId] = snap.docs.map(d=>({id:d.id, ...d.data()}))
        .filter(isChatMsgVisible)
        .sort((a,b)=> fqTimeMs(a.createdAt) - fqTimeMs(b.createdAt))
        .slice(-200);
      const viewingThis = currentPage()==="chat" && STATE.chatMode==="private" && STATE.chatPeer===peerId;
      if(viewingThis){
        markChatSeen(key);
        STATE.chatUnreadPrivate[peerId] = false;
        updateChatNavBadge();
        renderChat();
      }
    }, err=>{
      console.error("Erreur écoute chat privé :", err);
      toast("Le chat privé ne se met pas à jour (" + err.code + "). Vérifie les règles Firestore (permission 'list').", "error");
    });
}

/* ----------------------------------------------------------------------
   RÈGLE DE ROTATION — une tâche réservée par un utilisateur ne peut pas
   être reprise par ce même utilisateur avant N jours (configurable).
   ---------------------------------------------------------------------- */
function isTaskLockedForUser(taskId, userId, forDateKey){
  const days = Number(STATE.settings.rotationDays ?? 2);
  if(days<=0) return false;
  const forDate = new Date(forDateKey+"T00:00:00");
  return STATE.reservations.some(r=>{
    if(r.taskId!==taskId || r.userId!==userId) return false;
    const rDate = new Date(r.date+"T00:00:00");
    const diffDays = Math.round((forDate-rDate)/86400000);
    return diffDays>=0 && diffDays<days;
  });
}

/* ----------------------------------------------------------------------
   HEADER
   ---------------------------------------------------------------------- */
function renderHeader(){
  if(!STATE.userDoc) return;
  document.getElementById("hdr-xp-val").textContent = STATE.userDoc.xp ?? 0;
  document.getElementById("hdr-gems-val").textContent = STATE.userDoc.gems ?? 0;
}

/* ----------------------------------------------------------------------
   7. PLANNING
   ---------------------------------------------------------------------- */
function getReservationFor(dateK, taskId){
  return STATE.reservations.find(r=>r.date===dateK && r.taskId===taskId) || null;
}

function buildDayTaskList(dateK){
  const activeTasks = STATE.tasks.filter(t=>t.active!==false);
  return activeTasks.map(t=>{
    const res = getReservationFor(dateK, t.id);
    let status = "free";
    if(res){ status = res.status==="validated" ? "done" : res.status==="rejected" ? "notdone" : "reserved"; }
    return {...t, status, reservation:res};
  }).sort((a,b)=>{
    const order={morning:0,noon:1,evening:2};
    return (order[a.slot]??9)-(order[b.slot]??9);
  });
}

function renderPlanning(){
  if(currentPage()!=="planning" || !STATE.tasks) { /* still compute hint */ }
  const hint = document.getElementById("planning-min-hint");
  if(STATE.settings.minDailyTasksEnabled){
    hint.textContent = `Objectif du foyer : au moins ${STATE.settings.minDailyTasks} tâches réservées par jour.`;
  } else { hint.textContent = ""; }

  document.querySelectorAll("#planning-view-switch button").forEach(b=>{
    b.classList.toggle("active", b.dataset.view===STATE.planningView);
  });

  const label = document.getElementById("planning-date-label");
  const d = STATE.planningDate;
  if(STATE.planningView==="day"){
    label.innerHTML = `${WEEKDAYS_FR[d.getDay()]} ${d.getDate()} ${MONTHS_FR[d.getMonth()]}<small>${d.getFullYear()}</small>`;
  } else if(STATE.planningView==="week"){
    const s = startOfWeek(d), e = addDays(s,6);
    label.innerHTML = `${s.getDate()} ${MONTHS_FR[s.getMonth()].slice(0,3)} — ${e.getDate()} ${MONTHS_FR[e.getMonth()].slice(0,3)}<small>${e.getFullYear()}</small>`;
  } else {
    label.innerHTML = `${MONTHS_FR[d.getMonth()]}<small>${d.getFullYear()}</small>`;
  }

  const stripEl = document.getElementById("planning-week-strip");
  const contentEl = document.getElementById("planning-content");

  if(STATE.planningView==="day"){
    stripEl.innerHTML = "";
    contentEl.innerHTML = renderDayView(dateKey(d));
  } else if(STATE.planningView==="week"){
    stripEl.innerHTML = renderWeekStrip(d);
    contentEl.innerHTML = renderWeekView(d);
  } else {
    stripEl.innerHTML = "";
    contentEl.innerHTML = renderMonthView(d);
  }
  bindPlanningActions();
}

function renderDayView(dateK){
  const list = buildDayTaskList(dateK);
  if(list.length===0){
    return `<div class="empty-state"><span class="emoji">🗓️</span><b>Aucune tâche ce jour</b>Reviens plus tard ou demande à l'Admin d'en ajouter.</div>`;
  }
  return list.map(t=>renderTaskCard(t, dateK)).join("");
}

function renderTaskCard(t, dateK){
  const meta = SLOT_META[t.slot] || SLOT_META.morning;
  const isMine = t.reservation && t.reservation.userId===STATE.currentUser.id;
  const isAdmin = STATE.currentUser.role==="admin";
  const isPast = dateK < todayKey();
  const locked = t.status==="free" && isTaskLockedForUser(t.id, STATE.currentUser.id, dateK);
  let actionHtml = "";

  if(isAdmin){
    if(t.status==="free"){
      actionHtml = `<span class="pill pill-free">Libre</span>`;
    } else if(t.status==="reserved"){
      actionHtml = `
        <button class="icon-btn" style="color:var(--success);" data-admin-action="validateOk" data-admin-arg="${t.reservation.id}">✔</button>
        <button class="icon-btn danger" data-admin-action="validateKo" data-admin-arg="${t.reservation.id}">✘</button>`;
    } else if(t.status==="done"){
      actionHtml = t.reservation && t.reservation.selfValidated
        ? `<button class="icon-btn danger" title="Annuler l'auto-validation" data-admin-action="revertSelf" data-admin-arg="${t.reservation.id}">↩️</button>`
        : `<span class="pill pill-done">✔ Réalisée</span>`;
    } else if(t.status==="notdone"){
      actionHtml = `<span class="pill pill-notdone">✘ Non faite</span>`;
    }
  } else {
    if(t.status==="free"){
      actionHtml = isPast
        ? `<span class="pill pill-locked">Expirée</span>`
        : locked
          ? `<span class="pill pill-locked">🔒 Indispo.</span>`
          : `<button class="btn btn-gold btn-sm" data-reserve="${t.id}" data-date="${dateK}">Réserver</button>`;
    } else if(t.status==="reserved"){
      const selfValidationOn = !STATE.settings || STATE.settings.allowSelfValidation!==false;
      actionHtml = isMine
        ? `<button class="btn btn-ghost btn-sm" data-unreserve="${t.reservation.id}">Annuler</button>${selfValidationOn?`<button class="btn btn-gold btn-sm" data-selfvalidate="${t.reservation.id}">✔ Fait</button>`:`<span class="pill pill-reserved">⏳ À valider par l'Admin</span>`}`
        : `<span class="pill pill-reserved">👤 ${escapeHtml(t.reservation.userName)}</span>`;
    } else if(t.status==="done"){
      actionHtml = `<span class="pill pill-done">✔ Réalisée</span>`;
    } else if(t.status==="notdone"){
      actionHtml = `<span class="pill pill-notdone">✘ Non faite</span>`;
    }
  }
  const statusPill = t.status==="reserved" ? `<span class="pill ${isMine||isAdmin?'pill-reserved':'pill-locked'}">${isAdmin?('👤 '+escapeHtml(t.reservation.userName)):(isMine?'À toi':'Réservée')}</span>` : "";
  const selfPill = (t.status==="done" && t.reservation && t.reservation.selfValidated) ? `<span class="pill pill-self">🙋 Auto-validée</span>` : "";
  const sizeLabel = t.reservation && t.reservation.size ? t.reservation.size
    : (Array.isArray(t.sizes) && t.sizes.length ? null : null);
  const xpDisplay = t.reservation ? t.reservation.xp
    : (Array.isArray(t.sizes) && t.sizes.length ? `${Math.min(...t.sizes.map(s=>s.xp))}–${Math.max(...t.sizes.map(s=>s.xp))}` : t.xp);
  const sizePill = sizeLabel ? `<span class="pill pill-locked">📏 ${escapeHtml(sizeLabel)}</span>` : "";
  return `
    <div class="task-card">
      <div class="t-slot-ico">${meta.icon}</div>
      <div class="t-info">
        <div class="t-name">${escapeHtml(t.name)}</div>
        <div class="t-desc">${escapeHtml(t.description||"")}</div>
        <div class="t-meta">
          <span class="pill ${meta.pillClass}">${meta.icon} ${meta.label}</span>
          <span class="t-xp">⭐ ${xpDisplay} XP</span>
          ${statusPill}${selfPill}${sizePill}
        </div>
      </div>

      <div class="t-action">${actionHtml}</div>
    </div>`;
}

function renderWeekStrip(d){
  const s = startOfWeek(d);
  let html = '<div class="week-strip">';
  for(let i=0;i<7;i++){
    const day = addDays(s,i);
    const k = dateKey(day);
    const hasTasks = STATE.reservations.some(r=>r.date===k);
    html += `<div class="week-day ${isSameDay(day,new Date())?'today':''}" data-jump="${k}">
      <div class="wd-name">${WEEKDAYS_SHORT[day.getDay()]}</div>
      <div class="wd-num">${day.getDate()}</div>
      <div class="wd-dot ${hasTasks?'show':''}"></div>
    </div>`;
  }
  html += '</div>';
  return html;
}

function renderWeekView(d){
  const s = startOfWeek(d);
  let html = "";
  for(let i=0;i<7;i++){
    const day = addDays(s,i);
    const k = dateKey(day);
    const list = buildDayTaskList(k);
    html += `<div class="day-group-label">${WEEKDAYS_FR[day.getDay()]} ${day.getDate()} ${MONTHS_FR[day.getMonth()].slice(0,3)}</div>`;
    html += list.length ? list.map(t=>renderTaskCard(t,k)).join("") : `<div class="empty-state" style="padding:16px;"><span class="emoji">😴</span>Rien ce jour-là</div>`;
  }
  return html;
}

function renderMonthView(d){
  const year=d.getFullYear(), month=d.getMonth();
  const first = new Date(year,month,1);
  const startOffset = (first.getDay()+6)%7;
  const daysInMonth = new Date(year,month+1,0).getDate();
  let html = '<div class="month-grid">';
  WEEKDAYS_SHORT.slice(1).concat(WEEKDAYS_SHORT[0]).forEach(w=>{ html += `<div class="month-weekday-hd">${w}</div>`; });
  for(let i=0;i<startOffset;i++) html += `<div class="month-cell empty"></div>`;
  for(let day=1; day<=daysInMonth; day++){
    const cellDate = new Date(year,month,day);
    const k = dateKey(cellDate);
    const hasTasks = STATE.reservations.some(r=>r.date===k);
    html += `<div class="month-cell ${isSameDay(cellDate,new Date())?'today':''}" data-jump="${k}">${day}${hasTasks?'<div class="mc-dot"></div>':''}</div>`;
  }
  html += '</div>';
  html += `<div class="section-label">Détail du jour sélectionné</div>`;
  html += renderDayView(dateKey(d));
  return html;
}

function bindPlanningActions(){
  document.querySelectorAll("[data-jump]").forEach(el=>{
    el.addEventListener("click", ()=>{
      STATE.planningDate = new Date(el.dataset.jump+"T00:00:00");
      if(STATE.planningView==="month"){ renderPlanning(); }
      else { STATE.planningView="day"; renderPlanning(); }
    });
  });
  document.querySelectorAll("[data-reserve]").forEach(btn=>{
    btn.addEventListener("click", ()=>reserveTask(btn.dataset.reserve, btn.dataset.date));
  });
  document.querySelectorAll("[data-unreserve]").forEach(btn=>{
    btn.addEventListener("click", ()=>unreserveTask(btn.dataset.unreserve));
  });
  document.querySelectorAll("[data-selfvalidate]").forEach(btn=>{
    btn.addEventListener("click", ()=>selfValidateReservation(btn.dataset.selfvalidate));
  });
  document.querySelectorAll("#planning-content [data-admin-action]").forEach(el=>{
    el.addEventListener("click", ()=>{
      const action = el.dataset.adminAction, arg = el.dataset.adminArg;
      ADMIN_ACTIONS[action] && ADMIN_ACTIONS[action](arg, el);
    });
  });
}

document.getElementById("planning-view-switch").addEventListener("click", e=>{
  const btn = e.target.closest("button[data-view]");
  if(!btn) return;
  STATE.planningView = btn.dataset.view;
  renderPlanning();
});
document.getElementById("planning-prev").addEventListener("click", ()=>{
  shiftPlanningDate(-1); renderPlanning();
});
document.getElementById("planning-next").addEventListener("click", ()=>{
  shiftPlanningDate(1); renderPlanning();
});
function shiftPlanningDate(dir){
  if(STATE.planningView==="day") STATE.planningDate = addDays(STATE.planningDate, dir);
  else if(STATE.planningView==="week") STATE.planningDate = addDays(STATE.planningDate, dir*7);
  else STATE.planningDate = new Date(STATE.planningDate.getFullYear(), STATE.planningDate.getMonth()+dir, 1);
}

async function reserveTask(taskId, dateK, size){
  const task = STATE.tasks.find(t=>t.id===taskId);
  if(!task) return;
  if(Array.isArray(task.sizes) && task.sizes.length && !size){
    openTaskSizeModal(taskId, dateK);
    return;
  }
  if(dateK < todayKey()){
    toast("Impossible de réserver une tâche à une date déjà passée.", "error"); return;
  }
  if(isTaskLockedForUser(taskId, STATE.currentUser.id, dateK)){
    toast("Cette tâche est encore en rotation pour toi.", "error"); return;
  }
  const existing = getReservationFor(dateK, taskId);
  if(existing){ toast("Cette tâche vient d'être réservée.", "error"); return; }
  try{
    await db.collection("reservations").add({
      date:dateK, taskId, taskName:task.name, xp: size ? size.xp : task.xp, slot:task.slot,
      size: size ? size.label : null,
      userId:STATE.currentUser.id, userName:STATE.currentUser.name,
      status:"reserved", reservedAt:FieldValue.serverTimestamp()
    });
    toast(`"${task.name}" réservée !`, "success", "📌");
  }catch(e){ toast("Erreur lors de la réservation.", "error"); }
}

// Modale de sélection de précision (ex : petite / moyenne / grande vaisselle)
function openTaskSizeModal(taskId, dateK){
  const task = STATE.tasks.find(t=>t.id===taskId);
  if(!task || !Array.isArray(task.sizes) || !task.sizes.length) return;
  let chosen = 0;
  openModal({
    title: `${escapeHtml(task.name)} — Précision`,
    bodyHtml:`
      <div style="font-size:12.5px; color:var(--text-muted); margin-bottom:12px;">Choisis l'ampleur de la tâche pour cette réservation.</div>
      <div id="size-options-list">
        ${task.sizes.map((s,i)=>`
          <div class="size-option ${i===0?'selected':''}" data-size-idx="${i}">
            <div class="so-radio"></div>
            <div class="so-label">${escapeHtml(s.label)}</div>
            <div class="so-xp">⭐ ${s.xp} XP</div>
          </div>`).join("")}
      </div>
      <button class="btn btn-gold btn-block" id="confirm-size-btn">Réserver</button>
    `,
    onMount:(overlay)=>{
      overlay.querySelectorAll("[data-size-idx]").forEach(el=>{
        el.addEventListener("click", ()=>{
          chosen = Number(el.dataset.sizeIdx);
          overlay.querySelectorAll("[data-size-idx]").forEach(x=>x.classList.toggle("selected", x===el));
        });
      });
      document.getElementById("confirm-size-btn").addEventListener("click", async ()=>{
        const size = task.sizes[chosen];
        closeModal();
        await reserveTask(taskId, dateK, size);
      });
    }
  });
}

async function unreserveTask(resId){
  try{
    await db.collection("reservations").doc(resId).delete();
    toast("Réservation annulée.", "info", "↩️");
  }catch(e){ toast("Erreur lors de l'annulation.", "error"); }
}

/* ----------------------------------------------------------------------
   8. RÉSERVATIONS (page dédiée à l'utilisateur connecté)
   ---------------------------------------------------------------------- */
STATE.reservationsTab = "pending";
function renderReservations(){
  const el = document.getElementById("reservations-content");
  const isAdmin = STATE.currentUser.role==="admin";
  const tabsBar = document.getElementById("reservations-tabs");
  if(tabsBar && !tabsBar.dataset.bound){
    tabsBar.dataset.bound = "1";
    tabsBar.querySelectorAll("[data-res-tab]").forEach(b=>{
      b.addEventListener("click", ()=>{
        STATE.reservationsTab = b.dataset.resTab;
        tabsBar.querySelectorAll("[data-res-tab]").forEach(x=>x.classList.toggle("active", x===b));
        renderReservations();
      });
    });
  }
  const base = (isAdmin ? STATE.reservations.slice() : STATE.reservations.filter(r=>r.userId===STATE.currentUser.id))
    // "archived" (Admin) masque pour tout le monde ; "archivedFor" masque seulement pour son
    // propriétaire. Dans les deux cas, le document Firestore et les XP restent intacts pour
    // les statistiques (page Statistiques), qui lisent STATE.reservations sans ce filtre.
    .filter(r=> !r.archived)
    .filter(r=> isAdmin || !(r.archivedFor||[]).includes(STATE.currentUser.id));
  const tab = STATE.reservationsTab;
  const list = base
    .filter(r=>{
      if(tab==="pending") return r.status==="reserved";
      if(tab==="validated") return r.status==="validated" || r.status==="rejected";
      return true; // all
    })
    .sort((a,b)=> a.date<b.date ? 1 : -1);
  if(list.length===0){
    const emptyMsg = tab==="pending" ? "Aucune tâche en attente." : tab==="validated" ? "Aucune tâche validée pour l'instant." : "Rien n'a encore été réservé par le foyer.";
    el.innerHTML = `<div class="empty-state"><span class="emoji">📭</span><b>Aucune réservation</b>${emptyMsg}</div>`;
    return;
  }
  let lastDate = null; let html = "";
  list.forEach(r=>{
    if(r.date!==lastDate){ html += `<div class="day-group-label">${formatDateLong(r.date)}</div>`; lastDate=r.date; }
    const meta = SLOT_META[r.slot]||SLOT_META.morning;
    const pill = r.status==="validated" ? '<span class="pill pill-done">✔ Réalisée</span>'
               : r.status==="rejected" ? '<span class="pill pill-notdone">✘ Non faite</span>'
               : '<span class="pill pill-reserved">⏳ En attente</span>';
    const ownerPill = isAdmin ? `<span class="pill pill-locked">👤 ${escapeHtml(r.userName)}</span>` : "";
    const selfPill = (r.status==="validated" && r.selfValidated) ? `<span class="pill pill-self">🙋 Auto-validée</span>` : "";
    const sizePill = r.size ? `<span class="pill pill-locked">📏 ${escapeHtml(r.size)}</span>` : "";
    let actionHtml = "";
    if(isAdmin && r.status==="reserved"){
      actionHtml = `
        <button class="icon-btn" style="color:var(--success);" data-admin-action="validateOk" data-admin-arg="${r.id}">✔</button>
        <button class="icon-btn danger" data-admin-action="validateKo" data-admin-arg="${r.id}">✘</button>`;
    } else if(isAdmin && r.status==="validated" && r.selfValidated){
      actionHtml = `<button class="icon-btn danger" title="Annuler l'auto-validation" data-admin-action="revertSelf" data-admin-arg="${r.id}">↩️</button>`;
    } else if(!isAdmin && r.status==="reserved"){
      const selfValidationOn = !STATE.settings || STATE.settings.allowSelfValidation!==false;
      actionHtml = `<button class="btn btn-ghost btn-sm" data-unreserve="${r.id}">Annuler</button>${selfValidationOn?`<button class="btn btn-gold btn-sm" data-selfvalidate="${r.id}">✔ Fait</button>`:`<span class="pill pill-reserved">⏳ À valider par l'Admin</span>`}`;
    }
    if(r.status==="validated" || r.status==="rejected"){
      actionHtml += isAdmin
        ? `<button class="icon-btn" title="Retirer de l'historique (garde les stats)" data-admin-action="archiveReservation" data-admin-arg="${r.id}">🗑️</button>`
        : `<button class="icon-btn" title="Retirer de mon historique" data-archive-mine="${r.id}">🗑️</button>`;
    }
    html += `
      <div class="task-card">
        <div class="t-slot-ico">${meta.icon}</div>
        <div class="t-info">
          <div class="t-name">${escapeHtml(r.taskName)}</div>
          <div class="t-meta">
            <span class="pill ${meta.pillClass}">${meta.icon} ${meta.label}</span>
            <span class="t-xp">⭐ ${r.xp} XP</span>
            ${pill}${ownerPill}${selfPill}${sizePill}
          </div>
        </div>
        <div class="t-action">${actionHtml}</div>
      </div>`;
  });
  el.innerHTML = html;
  el.querySelectorAll("[data-unreserve]").forEach(btn=>{
    btn.addEventListener("click", ()=>unreserveTask(btn.dataset.unreserve));
  });
  el.querySelectorAll("[data-selfvalidate]").forEach(btn=>{
    btn.addEventListener("click", ()=>selfValidateReservation(btn.dataset.selfvalidate));
  });
  el.querySelectorAll("[data-archive-mine]").forEach(btn=>{
    btn.addEventListener("click", ()=>archiveReservationForMe(btn.dataset.archiveMine));
  });
  el.querySelectorAll("[data-admin-action]").forEach(elm=>{
    elm.addEventListener("click", ()=>{
      const action = elm.dataset.adminAction, arg = elm.dataset.adminArg;
      ADMIN_ACTIONS[action] && ADMIN_ACTIONS[action](arg, elm);
    });
  });
}
// Retire une tâche réalisée de MON historique personnel uniquement (les stats et la vue Admin
// gardent la donnée intacte).
async function archiveReservationForMe(resId){
  try{
    await db.collection("reservations").doc(resId).update({ archivedFor: FieldValue.arrayUnion(STATE.currentUser.id) });
  }catch(e){ console.error(e); toast("Suppression impossible.", "error"); }
}
function formatDateLong(k){
  const d = new Date(k+"T00:00:00");
  return `${WEEKDAYS_FR[d.getDay()]} ${d.getDate()} ${MONTHS_FR[d.getMonth()]} ${d.getFullYear()}`;
}

/* ----------------------------------------------------------------------
   8.5 STATISTIQUES (semaine / mois, filtrable par membre)
   Tout est calculé côté client à partir de STATE.reservations (déjà en
   temps réel via le listener Firestore) : pas de requête supplémentaire,
   pas de collection dupliquée à maintenir en plus des réservations.
   ---------------------------------------------------------------------- */
STATE.statsView = "week";
STATE.statsDate = new Date();
STATE.statsUserFilter = "all";

function statsRangeBounds(){
  if(STATE.statsView==="week"){
    const start = startOfWeek(STATE.statsDate);
    const end = addDays(start,6);
    return { start, end, label:`Semaine ${isoWeekId(STATE.statsDate)}` };
  }
  const y = STATE.statsDate.getFullYear(), m = STATE.statsDate.getMonth();
  const start = new Date(y,m,1);
  const end = new Date(y,m+1,0);
  return { start, end, label:`${MONTHS_FR[m]} ${y}` };
}
function statsDayList(start,end){
  const days = []; let d = new Date(start);
  while(d<=end){ days.push(dateKey(d)); d = addDays(d,1); }
  return days;
}
function shiftStatsDate(dir){
  if(STATE.statsView==="week") STATE.statsDate = addDays(STATE.statsDate, dir*7);
  else STATE.statsDate = new Date(STATE.statsDate.getFullYear(), STATE.statsDate.getMonth()+dir, 1);
}
function renderStats(){
  const isAdmin = STATE.currentUser.role==="admin";
  const members = STATE.allUsers.filter(u=>u.role!=="admin");
  const sel = document.getElementById("stats-user-filter");
  if(sel && (sel.dataset.built!=="1" || sel.dataset.count!==String(members.length))){
    sel.innerHTML = `<option value="all">👨‍👩‍👧‍👦 Tout le foyer</option>` +
      members.map(u=>`<option value="${u.id}">${escapeHtml(u.name)}</option>`).join("");
    sel.dataset.built = "1";
    sel.dataset.count = String(members.length);
    sel.addEventListener("change", ()=>{ STATE.statsUserFilter = sel.value; renderStats(); });
  }
  if(sel) sel.value = STATE.statsUserFilter;

  const { start, end, label } = statsRangeBounds();
  const dlbl = document.getElementById("stats-date-label");
  if(dlbl) dlbl.textContent = label;

  const startK = dateKey(start), endK = dateKey(end);
  const rows = STATE.reservations.filter(r=>
    r.status==="validated" && r.date>=startK && r.date<=endK &&
    (STATE.statsUserFilter==="all" || r.userId===STATE.statsUserFilter)
  );

  const totalXP = rows.reduce((s,r)=>s+(r.xpGiven||r.xp||0),0);
  const activeDays = new Set(rows.map(r=>r.date)).size;
  const summary = document.getElementById("stats-summary");
  if(summary) summary.innerHTML = `
    <div class="stat-box"><div class="sb-val">${rows.length}</div><div class="sb-label">Tâches réalisées</div></div>
    <div class="stat-box"><div class="sb-val">${totalXP}</div><div class="sb-label">⭐ XP gagné</div></div>
    <div class="stat-box"><div class="sb-val">${activeDays}</div><div class="sb-label">Jours actifs</div></div>`;

  const byTask = {};
  rows.forEach(r=>{
    const key = r.taskName || "—";
    if(!byTask[key]) byTask[key] = { count:0, xp:0 };
    byTask[key].count++;
    byTask[key].xp += (r.xpGiven||r.xp||0);
  });
  const taskRows = Object.entries(byTask).sort((a,b)=>b[1].xp-a[1].xp);
  const table = document.getElementById("stats-table");
  if(table) table.innerHTML = taskRows.length ? taskRows.map(([name,v])=>`
    <div class="admin-row">
      <div class="ar-main">
        <div class="ar-title">${escapeHtml(name)}</div>
        <div class="ar-sub">Réalisée ${v.count}× · ⭐ ${v.xp} XP au total</div>
      </div>
    </div>`).join("") : `<div class="empty-state" style="padding:16px;">Aucune tâche réalisée sur cette période.</div>`;

  const days = statsDayList(start,end);
  const dailyXP = days.map(k=> rows.filter(r=>r.date===k).reduce((s,r)=>s+(r.xpGiven||r.xp||0),0));
  let running = 0;
  const cumulXP = dailyXP.map(v=> (running += v));
  const dayLabels = days.map(k=> String(Number(k.slice(8,10))));

  drawStatsChart("stats-chart-daily", dayLabels, dailyXP, "bar");
  drawStatsChart("stats-chart-cumul", dayLabels, cumulXP, "line");
}
// Petit moteur de graphique canvas, sans dépendance externe (barres pour l'XP/jour,
// courbe pour l'XP cumulé). Redessine à chaque renderStats() ; coût négligeable
// (quelques dizaines de points max, pour une semaine ou un mois).
function drawStatsChart(canvasId, labels, values, type){
  const canvas = document.getElementById(canvasId);
  if(!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.parentElement.clientWidth || 300;
  const cssH = 160;
  canvas.width = Math.round(cssW*dpr);
  canvas.height = Math.round(cssH*dpr);
  canvas.style.width = cssW+"px";
  canvas.style.height = cssH+"px";
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,cssW,cssH);

  const padL=30, padR=8, padT=10, padB=20;
  const w = Math.max(10, cssW-padL-padR), h = cssH-padT-padB;
  const n = Math.max(1, values.length);
  const maxVal = Math.max(1, ...values);

  ctx.strokeStyle = "rgba(255,255,255,0.15)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(padL, padT); ctx.lineTo(padL, padT+h); ctx.lineTo(padL+w, padT+h);
  ctx.stroke();

  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "9px sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(String(maxVal), padL-5, padT+8);
  ctx.fillText("0", padL-5, padT+h);

  const accent = (getComputedStyle(document.documentElement).getPropertyValue('--gold-bright')||"#e8c14d").trim() || "#e8c14d";

  if(type==="bar"){
    const slot = w/n;
    const bw = Math.max(2, slot*0.55);
    values.forEach((v,i)=>{
      const x = padL + i*slot + (slot-bw)/2;
      const bh = (v/maxVal)*h;
      ctx.fillStyle = accent;
      ctx.fillRect(x, padT+h-bh, bw, Math.max(bh,0));
    });
  } else {
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    values.forEach((v,i)=>{
      const x = padL + (i+0.5)*(w/n);
      const y = padT + h - (v/maxVal)*h;
      if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
    });
    ctx.stroke();
    ctx.fillStyle = accent;
    values.forEach((v,i)=>{
      const x = padL + (i+0.5)*(w/n);
      const y = padT + h - (v/maxVal)*h;
      ctx.beginPath(); ctx.arc(x,y,2,0,Math.PI*2); ctx.fill();
    });
  }

  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.textAlign = "center";
  const step = Math.max(1, Math.ceil(n/8));
  labels.forEach((lb,i)=>{
    if(i%step!==0 && i!==n-1) return;
    const x = padL + (i+0.5)*(w/n);
    ctx.fillText(lb, x, cssH-6);
  });
}
document.getElementById("stats-view-switch").addEventListener("click", e=>{
  const btn = e.target.closest("button[data-view]");
  if(!btn) return;
  STATE.statsView = btn.dataset.view;
  document.querySelectorAll("#stats-view-switch button").forEach(b=>b.classList.toggle("active", b===btn));
  renderStats();
});
document.getElementById("stats-prev").addEventListener("click", ()=>{ shiftStatsDate(-1); renderStats(); });
document.getElementById("stats-next").addEventListener("click", ()=>{ shiftStatsDate(1); renderStats(); });

/* ----------------------------------------------------------------------
   9. CLASSEMENT + COFFRE ANIMÉ
   ---------------------------------------------------------------------- */
function renderLeaderboard(){
  const members = STATE.allUsers.filter(u=>u.role!=="admin").sort((a,b)=>(b.weeklyXP||0)-(a.weeklyXP||0));
  document.getElementById("leaderboard-week-label").textContent = `Semaine ${isoWeekId(new Date())} — se réinitialise chaque semaine`;

  // Podium
  const top3 = members.slice(0,3);
  const podiumEl = document.getElementById("leaderboard-podium");
  if(top3.length===0){
    podiumEl.innerHTML = `<div class="empty-state"><span class="emoji">🏆</span><b>Le classement démarre</b>Réalise des tâches pour gagner de l'XP !</div>`;
  } else {
    podiumEl.innerHTML = `<div class="podium">` + top3.map((u,i)=>`
      <div class="podium-slot rank${i+1}">
        <div class="p-avatar">${avatarHtml(u)}</div>
        <div class="p-name">${escapeHtml(u.name)}</div>
        <div class="p-xp">${u.weeklyXP||0} XP</div>
        <div class="p-bar">${i+1}</div>
      </div>`).join("") + `</div>`;
  }

  // Liste complète
  const listEl = document.getElementById("leaderboard-list");
  listEl.innerHTML = members.map((u,i)=>`
    <div class="rank-row ${u.id===STATE.currentUser.id?'me':''}">
      <div class="r-pos">${i+1}</div>
      <div class="r-avatar">${avatarHtml(u)}</div>
      <div class="r-name">${escapeHtml(u.name)}</div>
      <div class="r-xp">${u.weeklyXP||0} XP</div>
    </div>`).join("") || "";

  // Paliers
  const myXP = STATE.userDoc ? (STATE.userDoc.weeklyXP||0) : 0;
  const tiers = (STATE.leaderboardConfig.tierRewards||[]).slice().sort((a,b)=>a.xp-b.xp);
  const nextTier = tiers.find(t=>myXP<t.xp);
  const heroEl = document.getElementById("leaderboard-tier-hero");
  if(heroEl){
    if(nextTier){
      const pct = Math.max(2, Math.min(100, Math.round((myXP/nextTier.xp)*100)));
      const remaining = nextTier.xp - myXP;
      heroEl.style.display = "block";
      heroEl.innerHTML = `
        <div class="card gold-edge" style="text-align:center;">
          <div style="font-size:12.5px; color:var(--text-muted); font-weight:800; text-transform:uppercase; letter-spacing:.04em;">Prochain palier</div>
          <div style="font-family:var(--font-display); font-size:22px; color:var(--gold-bright); margin:4px 0 2px;">${escapeHtml(nextTier.reward)}</div>
          <div style="font-size:12px; color:var(--text-muted); font-weight:700; margin-bottom:12px;">Plus que <b style="color:var(--gold-bright);">${remaining} XP</b> à gagner !</div>
          <div style="position:relative; height:22px; border-radius:11px; background:rgba(255,255,255,.08); overflow:hidden;">
            <div style="position:absolute; inset:0; width:${pct}%; background:linear-gradient(90deg,var(--gold-dark),var(--gold-bright)); border-radius:11px; transition:width .6s cubic-bezier(.22,1,.4,1); box-shadow:0 0 14px rgba(245,197,66,.5);"></div>
            <div style="position:relative; height:100%; display:flex; align-items:center; justify-content:center; font-size:11px; font-weight:800; color:#fff; text-shadow:0 1px 2px rgba(0,0,0,.5);">${pct}%</div>
          </div>
          <div style="font-size:10.5px; color:var(--text-faint); font-weight:700; margin-top:6px;">${myXP} / ${nextTier.xp} XP cette semaine</div>
        </div>`;
    } else if(tiers.length){
      heroEl.style.display = "block";
      heroEl.innerHTML = `<div class="card gold-edge" style="text-align:center;">
        <div style="font-size:34px;">🏆</div>
        <div style="font-family:var(--font-display); font-size:16px; color:var(--gold-bright); margin-top:4px;">Tous les paliers sont débloqués !</div>
        <div style="font-size:11.5px; color:var(--text-muted); font-weight:700;">Bravo, tu es au sommet cette semaine.</div>
      </div>`;
    } else {
      heroEl.style.display = "none";
    }
  }
  document.getElementById("leaderboard-tiers").innerHTML = tiers.map(t=>{
    const achieved = myXP>=t.xp;
    const pct = Math.min(100, Math.round((myXP/t.xp)*100));
    return `<div class="tier-row ${achieved?'achieved':''}">
      <div class="tier-xp">${t.xp} XP</div>
      <div class="tier-bar-wrap"><div class="tier-bar" style="width:${pct}%"></div></div>
      <div class="tier-reward">${achieved?'✔ ':''}${escapeHtml(t.reward)}</div>
    </div>`;
  }).join("");
}

// ---- Coffre animé (utilisé pour classement / boutique / cadeaux admin) ----
function showChestReveal(rewardIcon, rewardName, rewardSub){
  openModal({
    title:"Coffre de récompense",
    center:true,
    bodyHtml:`
      <div class="chest-wrap">
        <div class="chest-burst" id="chest-burst-el"></div>
        <div class="chest" id="chest-el">🎁</div>
        <div class="reward-card" id="reward-card-el">
          <span class="rc-ico">${rewardIcon}</span>
          <div class="rc-name">${escapeHtml(rewardName)}</div>
          <div class="rc-sub">${escapeHtml(rewardSub||"")}</div>
        </div>
      </div>`,
    onMount:()=>{
      const chest = document.getElementById("chest-el");
      const burst = document.getElementById("chest-burst-el");
      const card = document.getElementById("reward-card-el");
      setTimeout(()=>chest.classList.add("shake"), 150);
      setTimeout(()=>{
        chest.classList.add("opened"); chest.textContent="📦✨";
        burst.classList.add("go");
      }, 800);
      setTimeout(()=> card.classList.add("show"), 1050);
    }
  });
}

/* ----------------------------------------------------------------------
   10. BOUTIQUE
   ---------------------------------------------------------------------- */
function isItemAllowedForUser(item){
  if(!item.allowedUsers || item.allowedUsers.length===0) return true;
  return item.allowedUsers.includes(STATE.currentUser.id);
}
function purchaseCountThisWeek(itemId){
  // Compte simplifié via le champ 'purchases' du user doc (voir achat)
  const purchases = (STATE.userDoc && STATE.userDoc.purchases) || {};
  const rec = purchases[itemId];
  if(!rec) return 0;
  return rec.week===isoWeekId(new Date()) ? rec.count : 0;
}

function shopIconHtml(it, size){
  size = size || 34;
  if(it.iconUrl) return `<img src="${it.iconUrl}" style="width:${size}px;height:${size}px;object-fit:cover;border-radius:10px;" alt="">`;
  return `<span>${escapeHtml(it.icon||'🎁')}</span>`;
}

function renderShop(){
  const grid = document.getElementById("shop-grid");
  const items = STATE.shopItems.filter(isItemAllowedForUser);
  if(items.length===0){
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><span class="emoji">🛒</span><b>Boutique vide</b>Reviens plus tard !</div>`;
    return;
  }
  // Regroupement : les objets avec un "group" (boost / freeze) sont représentés
  // par une seule carte ; les objets personnalisés restent individuels.
  const grouped = {};
  const standalone = [];
  items.forEach(it=>{
    if(it.group && SHOP_GROUPS[it.group]){
      grouped[it.group] = grouped[it.group] || [];
      grouped[it.group].push(it);
    } else standalone.push(it);
  });

  let html = "";
  Object.keys(SHOP_GROUPS).forEach(g=>{
    if(!grouped[g] || grouped[g].length===0) return;
    const meta = SHOP_GROUPS[g];
    const cheapest = Math.min(...grouped[g].map(it=> it.discount>0 ? Math.round(it.price*(1-it.discount/100)) : it.price));
    html += `
    <div class="shop-item" data-open-group="${g}">
      <div class="si-img">${meta.icon}<span class="si-discount" style="background:var(--gem-dark);">${grouped[g].length} choix</span></div>
      <div class="si-body">
        <div class="si-name">${meta.label}</div>
        <div class="si-desc">${escapeHtml(meta.description)}</div>
        <div class="si-stock">À partir de 💎 ${cheapest}</div>
        <div class="si-price-row">
          <div></div>
          <button class="btn btn-gem btn-sm" data-open-group-btn="${g}">Voir</button>
        </div>
      </div>
    </div>`;
  });
  standalone.forEach(it=>{ html += renderShopItemCard(it); });

  grid.innerHTML = html;
  grid.querySelectorAll("[data-open-group],[data-open-group-btn]").forEach(el=>{
    el.addEventListener("click", (e)=>{ e.stopPropagation(); openShopGroupModal(el.dataset.openGroup || el.dataset.openGroupBtn); });
  });
  grid.querySelectorAll("[data-buy]").forEach(btn=>{
    btn.addEventListener("click", (e)=>{ e.stopPropagation(); buyItem(btn.dataset.buy); });
  });
}

function renderShopItemCard(it){
  const finalPrice = it.discount>0 ? Math.round(it.price*(1-it.discount/100)) : it.price;
  const outOfStock = it.stock===0;
  const boughtCount = purchaseCountThisWeek(it.id);
  const quotaReached = it.quota>0 && boughtCount>=it.quota;
  const disabled = outOfStock || quotaReached || (STATE.userDoc.gems||0)<finalPrice;
  return `
    <div class="shop-item">
      <div class="si-img">${shopIconHtml(it,34)}${it.discount>0?`<span class="si-discount">-${it.discount}%</span>`:''}</div>
      <div class="si-body">
        <div class="si-name">${escapeHtml(it.name)}</div>
        <div class="si-desc">${escapeHtml(it.description||"")}${it.type==='xp_purchase'?` <b style="color:var(--gold-bright);">⭐ +${it.meta?.xpAmount||0} XP</b>`:''}</div>
        <div class="si-stock">${it.stock===-1?'Stock illimité':`Stock : ${it.stock}`}${it.quota>0?` · Limite ${it.quota}/sem.`:''}</div>
        <div class="si-price-row">
          <div class="si-price">${it.discount>0?`<span class="old">${it.price}</span>`:''}💎 ${finalPrice}</div>
          <button class="btn btn-gem btn-sm" ${disabled?'disabled':''} data-buy="${it.id}">Acheter</button>
        </div>
      </div>
    </div>`;
}

function openShopGroupModal(group){
  const meta = SHOP_GROUPS[group];
  const variants = STATE.shopItems.filter(it=>it.group===group && isItemAllowedForUser(it));
  openModal({
    title: `${meta.icon} ${meta.label}`,
    bodyHtml: variants.length ? variants.map(it=>{
      const finalPrice = it.discount>0 ? Math.round(it.price*(1-it.discount/100)) : it.price;
      const boughtCount = purchaseCountThisWeek(it.id);
      const quotaReached = it.quota>0 && boughtCount>=it.quota;
      const disabled = it.stock===0 || quotaReached || (STATE.userDoc.gems||0)<finalPrice;
      const taskLabel = it.meta && it.meta.taskId && it.meta.taskId!=="all"
        ? (STATE.tasks.find(t=>t.id===it.meta.taskId)?.name || "Tâche supprimée") : "Toutes les tâches";
      return `<div class="admin-row">
        <div class="ar-main">
          <div class="ar-title">${escapeHtml(it.name)}</div>
          <div class="ar-sub">${it.type==='xp_boost'?`Cible : ${escapeHtml(taskLabel)} · Durée ${it.meta?.durationHours||24}h`:`Gèle : ${escapeHtml(taskLabel)} · Durée ${it.meta?.durationHours||24}h`}</div>
          <div class="ar-sub">💎 ${finalPrice}${it.discount>0?` (au lieu de ${it.price})`:''}</div>
        </div>
        <div class="ar-actions"><button class="btn btn-gem btn-sm" ${disabled?'disabled':''} data-buy-variant="${it.id}">Acheter</button></div>
      </div>`;
    }).join("") : `<div class="empty-state"><span class="emoji">${meta.icon}</span><b>Aucune variante disponible</b></div>`,
    onMount:(overlay)=>{
      overlay.querySelectorAll("[data-buy-variant]").forEach(btn=>{
        btn.addEventListener("click", async ()=>{ await buyItem(btn.dataset.buyVariant); closeModal(); });
      });
    }
  });
}

async function buyItem(itemId){
  const item = STATE.shopItems.find(i=>i.id===itemId);
  if(!item) return;
  const finalPrice = item.discount>0 ? Math.round(item.price*(1-item.discount/100)) : item.price;
  if((STATE.userDoc.gems||0)<finalPrice){ toast("Pas assez de gemmes.", "error"); return; }

  const userRef = db.collection("users").doc(STATE.currentUser.id);
  const isXpPurchase = item.type==="xp_purchase";
  const xpAmount = isXpPurchase ? Number(item.meta?.xpAmount||0) : 0;
  try{
    await db.runTransaction(async (tx)=>{
      const snap = await tx.get(userRef);
      const data = snap.data();
      if((data.gems||0)<finalPrice) throw new Error("insufficient_gems");

      const week = isoWeekId(new Date());
      const purchases = {...(data.purchases||{})};
      const rec = purchases[itemId];
      purchases[itemId] = rec && rec.week===week ? {week, count:rec.count+1} : {week, count:1};

      if(isXpPurchase){
        // Achat direct d'XP : pas d'ajout au sac, XP créditée immédiatement.
        tx.update(userRef, {
          gems: FieldValue.increment(-finalPrice),
          xp: FieldValue.increment(xpAmount),
          weeklyXP: FieldValue.increment(xpAmount),
          totalXP: FieldValue.increment(xpAmount),
          purchases
        });
      } else {
        const inv = Array.isArray(data.inventory) ? [...data.inventory] : [];
        const existingIdx = inv.findIndex(i=>i.itemId===itemId);
        if(existingIdx>=0 && item.type!=="xp_boost" && item.type!=="streak_freeze"){
          inv[existingIdx] = {...inv[existingIdx], qty:(inv[existingIdx].qty||1)+1};
        } else {
          inv.push({ itemId, name:item.name, icon:item.icon, iconUrl:item.iconUrl||null, type:item.type, meta:item.meta||{}, effectHtml:item.effectHtml||null, qty:1 });
        }
        tx.update(userRef, { gems: FieldValue.increment(-finalPrice), inventory: inv, purchases });
      }
      if(item.stock>0){
        tx.update(db.collection("shopItems").doc(itemId), { stock: FieldValue.increment(-1) });
      }
    });
    if(isXpPurchase){
      showChestReveal(item.icon||"⭐", item.name, `+${xpAmount} XP`);
      toast(`+${xpAmount} XP reçue !`, "success", "⭐");
      checkTierRewards(STATE.currentUser.id);
    } else {
      showChestReveal(item.iconUrl ? "🎁" : (item.icon||"🎁"), item.name, `Ajouté à ton sac`);
      toast(`${item.name} acheté !`, "success", "🛍️");
    }
  }catch(e){
    toast(e.message==="insufficient_gems" ? "Pas assez de gemmes." : "Achat impossible.", "error");
  }
}

/* ----------------------------------------------------------------------
   11. SAC / INVENTAIRE
   ---------------------------------------------------------------------- */
function renderBag(){
  const grid = document.getElementById("bag-grid");
  if(!STATE.userDoc) return;
  const inv = STATE.userDoc.inventory || [];
  const activeBoosts = (STATE.userDoc.activeBoosts || []).filter(b=>b.expiresAt>Date.now());

  let activeHtml = "";
  if(activeBoosts.length){
    activeHtml = `<div class="section-label">⏱ Effets actifs</div>` + activeBoosts.map(b=>{
      const remainMin = Math.max(0, Math.round((b.expiresAt-Date.now())/60000));
      const remainTxt = remainMin>=60 ? `${Math.floor(remainMin/60)}h${pad2(remainMin%60)}` : `${remainMin} min`;
      const taskLabel = b.taskId && b.taskId!=="all" ? (STATE.tasks.find(t=>t.id===b.taskId)?.name || "Tâche") : "Toutes les tâches";
      return `<div class="admin-row">
        <div class="ar-main"><div class="ar-title">${b.icon||'✨'} ${escapeHtml(b.name)}</div>
        <div class="ar-sub">Cible : ${escapeHtml(taskLabel)} · Expire dans ${remainTxt}</div></div>
      </div>`;
    }).join("") + `<div class="section-label">🎒 Objets</div>`;
  }

  if(inv.length===0){
    grid.innerHTML = "";
    document.getElementById("bag-grid").insertAdjacentHTML("beforebegin", activeHtml);
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1;"><span class="emoji">🎒</span><b>Sac vide</b>Achète des objets dans la Boutique !</div>`;
    return;
  }
  // Nettoyage d'un éventuel bloc "effets actifs" précédent injecté avant la grille
  const prevBlock = document.getElementById("bag-active-block");
  if(prevBlock) prevBlock.remove();
  if(activeHtml){
    const div = document.createElement("div");
    div.id = "bag-active-block";
    div.innerHTML = activeHtml;
    grid.parentElement.insertBefore(div, grid);
  }

  grid.innerHTML = inv.map(i=>`
    <div class="bag-item" data-use="${i.itemId}">
      <div class="bi-qty">x${i.qty}</div>
      <div class="bi-ico">${i.iconUrl?`<img src="${i.iconUrl}" style="width:28px;height:28px;object-fit:cover;border-radius:8px;">`:(i.icon||'🎁')}</div>
      <div class="bi-name">${escapeHtml(i.name)}</div>
    </div>`).join("");
  grid.querySelectorAll("[data-use]").forEach(el=>{
    el.addEventListener("click", ()=>useInventoryItem(el.dataset.use));
  });
}

async function useInventoryItem(itemId){
  const inv = STATE.userDoc.inventory || [];
  const item = inv.find(i=>i.itemId===itemId);
  if(!item) return;
  openModal({
    title: item.name, center:true,
    bodyHtml:`
      <div style="text-align:center; padding:8px 0 4px;">
        <div style="font-size:44px;">${item.iconUrl?`<img src="${item.iconUrl}" style="width:56px;height:56px;object-fit:cover;border-radius:14px;">`:(item.icon||'🎁')}</div>
        <div style="font-weight:800; margin:10px 0 4px; color:var(--text-bright);">Utiliser cet objet ?</div>
        <div style="color:var(--text-muted); font-size:12.5px; text-align:left;">${describeItemType(item)}</div>
        <button class="btn btn-gold btn-block" style="margin-top:18px;" id="confirm-use-btn">Utiliser</button>
      </div>`,
    onMount:()=>{
      document.getElementById("confirm-use-btn").addEventListener("click", async ()=>{
        await consumeInventoryItem(item);
        closeModal();
      });
    }
  });
}
function describeItemType(item){
  const meta = item.meta || {};
  const taskLabel = meta.taskId && meta.taskId!=="all" ? (STATE.tasks.find(t=>t.id===meta.taskId)?.name || "cette tâche") : "toutes les tâches";
  if(item.type==="streak_freeze") return `Te dispense de <b>${escapeHtml(taskLabel)}</b> aujourd'hui — l'XP (+${meta.bonusXp||10}) est quand même accordée.`;
  if(item.type==="xp_boost") return `Multiplie ton XP par <b>${meta.mult||2}</b> sur <b>${escapeHtml(taskLabel)}</b>, pendant ${meta.durationHours||24}h.`;
  if(item.type==="custom") return item.effectHtml || "Objet spécial personnalisé.";
  return "Objet spécial.";
}
async function consumeInventoryItem(item){
  const userRef = db.collection("users").doc(STATE.currentUser.id);
  const meta = item.meta || {};
  try{
    await db.runTransaction(async (tx)=>{
      const snap = await tx.get(userRef);
      const data = snap.data();
      const inv = [...(data.inventory||[])];
      const idx = inv.findIndex(i=>i.itemId===item.itemId);
      if(idx<0) return;
      const newQty = (inv[idx].qty||1)-1;
      if(newQty<=0) inv.splice(idx,1); else inv[idx] = {...inv[idx], qty:newQty};

      const update = { inventory:inv };
      if(item.type==="xp_boost"){
        const boosts = [...(data.activeBoosts||[])];
        boosts.push({
          id: item.itemId+"_"+Date.now(), type:"xp_boost", name:item.name, icon:item.icon,
          mult: meta.mult||2, taskId: meta.taskId||"all",
          expiresAt: Date.now() + (meta.durationHours||24)*3600000
        });
        update.activeBoosts = boosts;
      } else if(item.type==="streak_freeze"){
        update.xp = FieldValue.increment(meta.bonusXp||10);
        update.weeklyXP = FieldValue.increment(meta.bonusXp||10);
        update.totalXP = FieldValue.increment(meta.bonusXp||10);
      }
      tx.update(userRef, update);
    });
    if(item.type==="streak_freeze") showChestReveal(item.icon||"🧊", "XP accordée !", `+${meta.bonusXp||10} XP sans effort`);
    toast(`${item.name} utilisé !`, "success", "✨");
  }catch(e){ toast("Impossible d'utiliser cet objet.", "error"); }
}

// Vérifie et purge les boosts expirés, avec notification à l'utilisateur.
async function checkExpiredBoosts(userDoc){
  const list = userDoc.activeBoosts || [];
  const now = Date.now();
  const expired = list.filter(b=>b.expiresAt<=now);
  if(expired.length===0) return;
  const remaining = list.filter(b=>b.expiresAt>now);
  try{
    await db.collection("users").doc(userDoc.id).update({ activeBoosts: remaining });
    for(const b of expired){
      await db.collection("notifications").add({
        title:"⏱️ Effet expiré", body:`${b.name} n'est plus actif.`, target:userDoc.id, type:"info",
        createdAt: FieldValue.serverTimestamp(), read:{}
      });
    }
  }catch(e){ console.error("checkExpiredBoosts", e); }
}
setInterval(()=>{ if(STATE.userDoc) checkExpiredBoosts(STATE.userDoc); }, 60000);

/* ----------------------------------------------------------------------
   12. CHAT
   ---------------------------------------------------------------------- */
function renderChatDmList(){
  const wrap = document.getElementById("chat-dm-list");
  if(STATE.chatMode!=="private"){ wrap.style.display="none"; return; }
  wrap.style.display="flex";
  const peers = STATE.allUsers.filter(u=>u.id!==STATE.currentUser.id);
  wrap.innerHTML = peers.map(p=>`
    <button class="dm-chip ${STATE.chatPeer===p.id?'active':''}" data-peer="${p.id}">
      <span class="dm-av">${initials(p.name)}</span>${escapeHtml(p.name)}
    </button>`).join("");
  wrap.querySelectorAll("[data-peer]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      STATE.chatPeer = btn.dataset.peer;
      const key = [STATE.currentUser.id, STATE.chatPeer].sort().join("_");
      markChatSeen(key);
      STATE.chatUnreadPrivate[STATE.chatPeer] = false;
      updateChatNavBadge();
      if(!STATE.chatPrivate[STATE.chatPeer]) listenPrivateChat(STATE.chatPeer);
      renderChatDmList(); renderChat();
    });
  });
}

function renderChat(){
  const el = document.getElementById("chat-messages");
  document.getElementById("chat-tab-global").classList.toggle("active", STATE.chatMode==="global");
  document.getElementById("chat-tab-private").classList.toggle("active", STATE.chatMode==="private");
  renderChatDmList();
  renderChatClearBar();

  let msgs = [];
  if(STATE.chatMode==="global"){ msgs = STATE.chatGlobal; }
  else if(STATE.chatPeer){ msgs = STATE.chatPrivate[STATE.chatPeer] || []; }

  if(STATE.chatMode==="private" && !STATE.chatPeer){
    el.innerHTML = `<div class="empty-state"><span class="emoji">✉️</span><b>Choisis une conversation</b>Sélectionne un membre ci-dessus.</div>`;
    return;
  }
  if(msgs.length===0){
    el.innerHTML = `<div class="empty-state"><span class="emoji">💬</span><b>Aucun message</b>Sois le premier à écrire !</div>`;
  } else {
    const isAdmin = STATE.currentUser.role==="admin";
    el.innerHTML = msgs.map(m=>{
      const mine = m.from===STATE.currentUser.id;
      const canDelete = mine || isAdmin;
      return `<div class="chat-msg ${mine?'mine':''}">
        <div class="cm-av">${initials(m.fromName)}</div>
        <div>
          <div class="cm-name">${escapeHtml(m.fromName)} ${m.badge?`<span class="chat-badge" style="background:${m.badgeColor||'#8a6a1a'};color:#fff;">${escapeHtml(m.badge)}</span>`:''} <span style="color:var(--text-faint); font-weight:600;">· ${timeAgo(m.createdAt)}</span></div>
          <div class="cm-bubble" style="position:relative;">
            <div class="cm-text">${escapeHtml(m.text)}</div>
            ${canDelete?`<button data-del-msg="${m.id}" data-del-mine="${mine?1:0}" style="position:absolute; top:-8px; ${mine?'left':'right'}:-8px; width:20px; height:20px; border-radius:50%; background:var(--bg-void); border:1px solid var(--line-soft); color:var(--danger); font-size:10px; line-height:1;">✕</button>`:''}
          </div>
        </div>
      </div>`;
    }).join("");
    el.querySelectorAll("[data-del-msg]").forEach(btn=>{
      btn.addEventListener("click", ()=>promptDeleteChatMessage(btn.dataset.delMsg, btn.dataset.delMine==="1"));
    });
  }
  el.scrollTop = el.scrollHeight;
  ensureChatInputBar();
}

function renderChatClearBar(){
  let bar = document.getElementById("chat-clear-bar");
  const shouldShow = STATE.currentUser.role==="admin" && STATE.chatMode==="global";
  if(!bar){
    bar = document.createElement("div");
    bar.id = "chat-clear-bar";
    bar.style.cssText = "margin-bottom:10px; text-align:right;";
    bar.innerHTML = `<button class="btn btn-danger btn-sm" id="clear-global-chat-btn">🗑️ Vider le chat global</button>`;
    document.getElementById("chat-messages").parentElement.insertBefore(bar, document.getElementById("chat-messages"));
    bar.querySelector("button").addEventListener("click", clearGlobalChat);
  }
  bar.style.display = shouldShow ? "block" : "none";
}

// Suppression "pour moi" : ajoute mon id à deletedFor (le message reste visible pour les autres).
async function deleteChatMessageForMe(msgId){
  try{
    await db.collection("chatMessages").doc(msgId).update({ deletedFor: FieldValue.arrayUnion(STATE.currentUser.id) });
  }catch(e){ console.error(e); toast("Suppression impossible.", "error"); }
}
// Suppression "pour tout le monde" (Admin uniquement) : soft delete, le document est conservé.
async function deleteChatMessageForAll(msgId){
  try{
    await db.collection("chatMessages").doc(msgId).update({
      deletedForAll:true, deletedForAllBy:STATE.currentUser.id, deletedForAllAt:FieldValue.serverTimestamp()
    });
  }catch(e){ console.error(e); toast("Suppression impossible.", "error"); }
}
function promptDeleteChatMessage(msgId, mine){
  const isAdmin = STATE.currentUser.role==="admin";
  if(!isAdmin){
    if(confirm("Supprimer ce message pour toi ?")) deleteChatMessageForMe(msgId);
    return;
  }
  if(!mine){
    if(confirm("Supprimer ce message pour tout le monde ?")) deleteChatMessageForAll(msgId);
    return;
  }
  openModal({
    title:"Supprimer le message",
    center:true,
    bodyHtml:`
      <button class="btn btn-ghost btn-block" id="del-msg-me" style="margin-bottom:8px;">Supprimer pour moi</button>
      <button class="btn btn-danger btn-block" id="del-msg-all">Supprimer pour tout le monde</button>`,
    onMount:()=>{
      document.getElementById("del-msg-me").addEventListener("click", ()=>{ closeModal(); deleteChatMessageForMe(msgId); });
      document.getElementById("del-msg-all").addEventListener("click", ()=>{ closeModal(); deleteChatMessageForAll(msgId); });
    }
  });
}

async function clearGlobalChat(){
  if(!confirm("Vider tout le chat global pour tout le monde ? Les messages restent en base (historique) mais ne s'afficheront plus.")) return;
  try{
    const snap = await db.collection("chatMessages").where("to","==","global").get();
    const docs = snap.docs;
    for(let i=0;i<docs.length;i+=450){
      const batch = db.batch();
      docs.slice(i,i+450).forEach(d=>batch.update(d.ref, {
        deletedForAll:true, deletedForAllBy:STATE.currentUser.id, deletedForAllAt:FieldValue.serverTimestamp()
      }));
      await batch.commit();
    }
    toast("Chat global vidé.", "success", "🗑️");
  }catch(e){ console.error(e); toast("Erreur lors du vidage du chat.", "error"); }
}

function ensureChatInputBar(){
  let bar = document.getElementById("chat-input-bar");
  if(!bar){
    bar = document.createElement("div");
    bar.id = "chat-input-bar";
    bar.innerHTML = `<input type="text" id="chat-input" placeholder="Écrire un message…" maxlength="500"><button id="chat-send-btn">➤</button>`;
    document.getElementById("app-shell").appendChild(bar);
    document.getElementById("chat-send-btn").addEventListener("click", sendChatMessage);
    document.getElementById("chat-input").addEventListener("keydown", e=>{ if(e.key==="Enter") sendChatMessage(); });
  }
  bar.style.display = currentPage()==="chat" ? "flex" : "none";
}

async function sendChatMessage(){
  const input = document.getElementById("chat-input");
  const text = input.value.trim();
  if(!text) return;
  if(STATE.chatMode==="private" && !STATE.chatPeer){ toast("Choisis d'abord un destinataire.", "error"); return; }
  const to = STATE.chatMode==="global" ? "global" : [STATE.currentUser.id, STATE.chatPeer].sort().join("_");
  const toUsers = STATE.chatMode==="global" ? null : [STATE.currentUser.id, STATE.chatPeer];
  const badgeInfo = (STATE.userDoc.badges&&STATE.userDoc.badges[0]) ? STATE.badges.find(b=>b.id===STATE.userDoc.badges[0]) : null;
  input.value = ""; // optimiste : on vide tout de suite le champ pour une UX fluide
  try{
    await db.collection("chatMessages").add({
      from:STATE.currentUser.id, fromName:STATE.currentUser.name, to, toUsers,
      text, badge:badgeInfo?badgeInfo.name:null, badgeColor:badgeInfo?badgeInfo.color:null,
      createdAt:FieldValue.serverTimestamp()
    });
  }catch(e){
    console.error("Envoi de message échoué :", e);
    toast("Message non envoyé (vérifie les règles Firestore).", "error");
    input.value = text; // on restitue le texte pour ne pas le perdre
  }
}

document.getElementById("chat-tab-global").addEventListener("click", ()=>{
  STATE.chatMode="global";
  markChatSeen("global");
  STATE.chatUnreadGlobal = false;
  updateChatNavBadge();
  renderChat();
});
document.getElementById("chat-tab-private").addEventListener("click", ()=>{ STATE.chatMode="private"; renderChat(); });

/* ----------------------------------------------------------------------
   12b. CODES CADEAUX
   ---------------------------------------------------------------------- */
function renderGiftCodesPage(){
  const btn = document.getElementById("giftcode-redeem-btn");
  if(btn && !btn.dataset.bound){
    btn.dataset.bound = "1";
    btn.addEventListener("click", redeemGiftCode);
    document.getElementById("giftcode-input").addEventListener("keydown", e=>{ if(e.key==="Enter") redeemGiftCode(); });
  }
  // hiddenBy masque le code de MON historique uniquement : redeemedBy (anti-réutilisation
  // et statistiques admin) n'est jamais modifié.
  const used = (STATE.giftCodes||[]).filter(c=>
    (c.redeemedBy||[]).includes(STATE.currentUser.id) && !(c.hiddenBy||[]).includes(STATE.currentUser.id)
  );
  const hist = document.getElementById("giftcode-history");
  hist.innerHTML = used.length
    ? used.map(c=>`
      <div class="admin-row">
        <div class="ar-main">
          <div class="ar-title">🎁 ${escapeHtml(c.code)}</div>
          <div class="ar-sub">${[c.gems?`💎 ${c.gems}`:null, c.xp?`⭐ ${c.xp} XP`:null, c.itemName?`🎁 ${escapeHtml(c.itemName)}`:null].filter(Boolean).join(" · ")}</div>
        </div>
        <button data-hide-code="${c.id}" title="Retirer de mon historique" style="width:26px; height:26px; border-radius:50%; background:transparent; border:1px solid var(--line-soft); color:var(--text-faint); font-size:12px; flex-shrink:0;">✕</button>
      </div>`).join("")
    : `<div class="empty-state" style="padding:16px;">Aucun code utilisé pour l'instant</div>`;
  hist.querySelectorAll("[data-hide-code]").forEach(btn=>{
    btn.addEventListener("click", ()=>hideGiftCodeFromHistory(btn.dataset.hideCode));
  });
}
async function hideGiftCodeFromHistory(codeId){
  try{
    await db.collection("giftCodes").doc(codeId).update({ hiddenBy: FieldValue.arrayUnion(STATE.currentUser.id) });
  }catch(e){ console.error(e); toast("Suppression impossible.", "error"); }
}

async function redeemGiftCode(){
  const input = document.getElementById("giftcode-input");
  const raw = input.value.trim().toUpperCase();
  if(!raw){ toast("Entre un code.", "error"); return; }
  const codeDoc = (STATE.giftCodes||[]).find(c=>(c.code||"").toUpperCase()===raw);
  if(!codeDoc){ toast("Code invalide.", "error"); return; }
  if(codeDoc.active===false){ toast("Ce code n'est plus actif.", "error"); return; }
  if((codeDoc.redeemedBy||[]).includes(STATE.currentUser.id)){ toast("Tu as déjà utilisé ce code.", "error"); return; }
  try{
    await db.runTransaction(async (tx)=>{
      const ref = db.collection("giftCodes").doc(codeDoc.id);
      const userRef = db.collection("users").doc(STATE.currentUser.id);
      const snap = await tx.get(ref);
      const userSnap = await tx.get(userRef);
      const data = snap.data();
      const userData = userSnap.data() || {};
      if(!data || (data.redeemedBy||[]).includes(STATE.currentUser.id)) throw new Error("already");
      if(data.active===false) throw new Error("inactive");
      const update = { };
      if(data.gems) update.gems = FieldValue.increment(data.gems);
      if(data.xp){ update.xp = FieldValue.increment(data.xp); update.weeklyXP = FieldValue.increment(data.xp); update.totalXP = FieldValue.increment(data.xp); }
      if(data.itemId){
        const item = STATE.shopItems.find(i=>i.id===data.itemId);
        const inv = Array.isArray(userData.inventory) ? [...userData.inventory] : [];
        const existingIdx = inv.findIndex(i=>i.itemId===data.itemId);
        if(existingIdx>=0 && item && item.type!=="xp_boost" && item.type!=="streak_freeze"){
          inv[existingIdx] = {...inv[existingIdx], qty:(inv[existingIdx].qty||1)+1};
        } else {
          inv.push({ itemId:data.itemId, name:item?item.name:(data.itemName||"Objet"), icon:item?item.icon:(data.itemIcon||"🎁"), iconUrl:item?item.iconUrl||null:null, type:item?item.type:"custom", meta:item?item.meta||{}:{}, effectHtml:item?item.effectHtml||null:null, qty:1 });
        }
        update.inventory = inv;
      }
      if(Object.keys(update).length) tx.update(userRef, update);
      tx.update(ref, { redeemedBy: FieldValue.arrayUnion(STATE.currentUser.id) });
    });
    input.value = "";
    toast("Code validé ! Récompense reçue 🎉", "success", "🎁");
  }catch(err){
    console.error("Échec de validation du code :", err);
    if(err.message==="already") toast("Tu as déjà utilisé ce code.", "error");
    else if(err.message==="inactive") toast("Ce code n'est plus actif.", "error");
    else toast("Erreur lors de la validation du code.", "error");
  }
}


function renderCustomization(){
  if(!STATE.userDoc) return;
  bindAvatarControls();
  document.getElementById("mode-dark").classList.toggle("selected", (STATE.userDoc.mode||"dark")==="dark");
  document.getElementById("mode-light").classList.toggle("selected", STATE.userDoc.mode==="light");
  const current = STATE.userDoc.accentColor || "#f5c542";
  const swWrap = document.getElementById("theme-swatches");
  swWrap.innerHTML = THEME_SWATCHES.map(hex=>`
    <div class="swatch ${current.toLowerCase()===hex.toLowerCase()?'selected':''}" data-color="${hex}" style="background:${hex};"></div>`).join("")
    + `<label class="swatch swatch-custom" style="background:conic-gradient(from 0deg,#ff0000,#ffff00,#00ff00,#00ffff,#0000ff,#ff00ff,#ff0000); display:flex; align-items:center; justify-content:center; cursor:pointer;">
         🎨<input type="color" id="custom-color-input" value="${current}" style="opacity:0; position:absolute; width:52px; height:52px; cursor:pointer;">
       </label>`;
  swWrap.querySelectorAll("[data-color]").forEach(el=>{
    el.addEventListener("click", ()=>{
      applyAccentColor(el.dataset.color);
      updatePreference({accentColor:el.dataset.color});
    });
  });
  const customInput = document.getElementById("custom-color-input");
  customInput.addEventListener("input", ()=> applyAccentColor(customInput.value));
  customInput.addEventListener("change", ()=> updatePreference({accentColor:customInput.value}));
}
document.getElementById("mode-dark").addEventListener("click", ()=>updatePreference({mode:"dark"}));
document.getElementById("mode-light").addEventListener("click", ()=>updatePreference({mode:"light"}));

/* ---- Avatar personnalisé ---- */
const AVATAR_EMOJIS = ["😀","😎","🤩","🥳","😺","🐶","🐼","🦊","🐵","🦁","🐸","🐧","🦄","🐙","🌟","🔥","⚡","🎮","⚽","🎨","🚀","👑","🥷","🧙","🦸","🍕","🍩","🌈"];
function renderAvatarPreview(){
  const el = document.getElementById("avatar-preview");
  if(!el || !STATE.userDoc) return;
  el.innerHTML = avatarHtml(STATE.userDoc, STATE.currentUser.role==="admin");
}
function bindAvatarControls(){
  const uploadBtn = document.getElementById("avatar-upload-btn");
  const fileInput = document.getElementById("avatar-file-input");
  const emojiBtn = document.getElementById("avatar-emoji-btn");
  const emojiPicker = document.getElementById("avatar-emoji-picker");
  const resetBtn = document.getElementById("avatar-reset-btn");
  if(!uploadBtn || uploadBtn.dataset.bound) { renderAvatarPreview(); return; }
  uploadBtn.dataset.bound = "1";
  uploadBtn.addEventListener("click", ()=>fileInput.click());
  fileInput.addEventListener("change", ()=>{
    const file = fileInput.files[0];
    if(!file) return;
    if(file.size > 900*1024){ toast("Image trop lourde (max ~900 Ko).", "error"); return; }
    const reader = new FileReader();
    reader.onload = async ()=>{
      await updatePreference({ avatarImage: reader.result, avatarEmoji: null });
      renderAvatarPreview();
    };
    reader.readAsDataURL(file);
  });
  emojiBtn.addEventListener("click", ()=>{
    if(emojiPicker.style.display==="flex"){ emojiPicker.style.display="none"; return; }
    emojiPicker.innerHTML = AVATAR_EMOJIS.map(e=>`<span style="cursor:pointer;" data-emoji="${e}">${e}</span>`).join("");
    emojiPicker.style.display = "flex";
    emojiPicker.querySelectorAll("[data-emoji]").forEach(s=>{
      s.addEventListener("click", async ()=>{
        await updatePreference({ avatarEmoji: s.dataset.emoji, avatarImage: null });
        emojiPicker.style.display = "none";
        renderAvatarPreview();
      });
    });
  });
  resetBtn.addEventListener("click", async ()=>{
    await updatePreference({ avatarImage: null, avatarEmoji: null });
    renderAvatarPreview();
  });
  renderAvatarPreview();
}
async function updatePreference(patch){
  try{
    if(patch.mode) document.body.setAttribute("data-mode", patch.mode);
    await db.collection("users").doc(STATE.currentUser.id).update(patch);
    toast("Préférence enregistrée.", "success", "🎨");
  }catch(e){ toast("Erreur d'enregistrement.", "error"); }
}

/* ----------------------------------------------------------------------
   14. NOTIFICATIONS (centre)
   ---------------------------------------------------------------------- */
document.getElementById("notif-btn").addEventListener("click", openNotifCenter);
function openNotifCenter(){
  openModal({
    title:"🔔 Notifications",
    bodyHtml: STATE.notifications.length ? `
      <div style="text-align:right; margin-bottom:8px;">
        <button class="btn btn-ghost btn-sm" id="clear-my-notifs-btn">🗑️ Effacer mon historique</button>
      </div>
      ` + STATE.notifications.map(n=>{
      const unread = !(n.read && n.read[STATE.currentUser.id]);
      const iconMap = {info:"ℹ️", gems_add:"💎", gems_remove:"➖", promo:"🎉", weekly:"📊", monthly:"🗓️"};
      return `<div class="notif-row ${unread?'unread':''}" style="position:relative;">
        <div class="n-ico">${iconMap[n.type]||"🔔"}</div>
        <div style="flex:1;">
          <div class="n-title">${escapeHtml(n.title)}</div>
          <div class="n-body">${escapeHtml(n.body||"")}</div>
          <div class="n-time">${timeAgo(n.createdAt)}</div>
        </div>
        <button data-del-notif="${n.id}" title="Supprimer" style="align-self:flex-start; width:22px; height:22px; border-radius:50%; background:transparent; border:1px solid var(--line-soft); color:var(--text-faint); font-size:11px; line-height:1; flex-shrink:0;">✕</button>
      </div>`;
    }).join("") : `<div class="empty-state"><span class="emoji">🔕</span><b>Aucune notification</b></div>`,
    onMount:(overlay)=>{
      markNotificationsRead();
      overlay.querySelectorAll("[data-del-notif]").forEach(btn=>{
        btn.addEventListener("click", ()=>deleteNotifForMe(btn.dataset.delNotif));
      });
      const clearBtn = overlay.querySelector("#clear-my-notifs-btn");
      if(clearBtn) clearBtn.addEventListener("click", clearMyNotifHistory);
    }
  });
}
// Suppression "pour moi" d'une notification : n'affecte pas les autres destinataires.
async function deleteNotifForMe(notifId){
  try{
    await db.collection("notifications").doc(notifId).update({ deletedFor: FieldValue.arrayUnion(STATE.currentUser.id) });
    STATE.notifications = STATE.notifications.filter(n=>n.id!==notifId);
    if(document.getElementById("modal-root").querySelector(".notif-row")) openNotifCenter();
  }catch(e){ console.error(e); toast("Suppression impossible.", "error"); }
}
// Efface tout mon historique en une seule écriture (curseur de date sur mon profil),
// sans toucher aux documents ni aux statistiques qui ne dépendent pas des notifications.
async function clearMyNotifHistory(){
  if(!confirm("Effacer tout ton historique de notifications ?")) return;
  try{
    await db.collection("users").doc(STATE.currentUser.id).update({ notifClearedAt: FieldValue.serverTimestamp() });
    STATE.notifications = [];
    closeModal();
    toast("Historique de notifications effacé.", "info", "🗑️");
  }catch(e){ console.error(e); toast("Erreur lors de l'effacement.", "error"); }
}
async function markNotificationsRead(){
  const unread = STATE.notifications.filter(n=> !(n.read && n.read[STATE.currentUser.id]));
  for(const n of unread){
    try{ await db.collection("notifications").doc(n.id).update({ [`read.${STATE.currentUser.id}`]:true }); }catch(e){}
  }
}

/* ----------------------------------------------------------------------
   16. NAVIGATION
   ---------------------------------------------------------------------- */
function currentPage(){
  const active = document.querySelector(".page.active");
  return active ? active.id.replace("page-","") : "planning";
}
function goToPage(pageId){
  document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active", p.id===`page-${pageId}`));
  document.querySelectorAll(".nav-btn").forEach(b=>b.classList.toggle("active", b.dataset.page===pageId));
  ensureChatInputBar();
  if(pageId==="planning") renderPlanning();
  if(pageId==="reservations") renderReservations();
  if(pageId==="leaderboard") renderLeaderboard();
  if(pageId==="shop") renderShop();
  if(pageId==="bag") renderBag();
  if(pageId==="chat"){
    if(STATE.chatMode==="global"){
      markChatSeen("global"); STATE.chatUnreadGlobal=false;
    } else if(STATE.chatMode==="private" && STATE.chatPeer){
      markChatSeen([STATE.currentUser.id, STATE.chatPeer].sort().join("_"));
      STATE.chatUnreadPrivate[STATE.chatPeer] = false;
    }
    updateChatNavBadge();
    renderChat();
  }
  if(pageId==="codes") renderGiftCodesPage();
  if(pageId==="custom") renderCustomization();
  if(pageId==="stats") renderStats();
  if(pageId==="admin") renderAdmin();
  window.scrollTo({top:0, behavior:"smooth"});
}
document.getElementById("app-nav").addEventListener("click", e=>{
  const btn = e.target.closest(".nav-btn");
  if(btn) goToPage(btn.dataset.page);
});
document.getElementById("avatar-btn").addEventListener("click", openProfileMenu);
function openProfileMenu(){
  const isAdmin = STATE.currentUser.role==="admin";
  openModal({
    title:"Profil",
    center:true,
    bodyHtml:`
      <div style="text-align:center; padding:6px 0 14px;">
        <div class="profile-avatar" style="margin:0 auto 10px; overflow:hidden; ${isAdmin?'background:linear-gradient(135deg,#c9c9e8,#6a6ea0); color:#171833;':''}">${avatarHtml(STATE.userDoc, isAdmin)}</div>
        <div style="font-weight:800; font-size:16px; color:var(--text-bright);">${escapeHtml(STATE.currentUser.name)}</div>
        <div style="color:var(--text-muted); font-size:12px; font-weight:700; margin-top:2px;">${isAdmin?'Administrateur':'Membre du foyer'}</div>
      </div>
      <button class="btn btn-ghost btn-block" id="goto-stats-btn" style="margin-bottom:10px;">📊 Statistiques</button>
      ${isAdmin? `<button class="btn btn-gold btn-block" id="goto-admin-btn" style="margin-bottom:10px;">⚙️ Panneau d'administration</button>`:``}
      <button class="btn btn-ghost btn-block" id="logout-btn">🚪 Changer de profil</button>`,
    onMount:()=>{
      document.getElementById("goto-stats-btn").addEventListener("click", ()=>{ closeModal(); goToPage("stats"); });
      if(isAdmin) document.getElementById("goto-admin-btn").addEventListener("click", ()=>{ closeModal(); goToPage("admin"); });
      document.getElementById("logout-btn").addEventListener("click", logout);
    }
  });
}

/* ----------------------------------------------------------------------
   15. ADMINISTRATION
   ---------------------------------------------------------------------- */
STATE.adminTab = "users";
const ADMIN_TABS = [
  { id:"users",       label:"👤 Utilisateurs" },
  { id:"tasks",        label:"📝 Tâches" },
  { id:"rotation",     label:"🔄 Rotation" },
  { id:"validation",   label:"✔ Validation" },
  { id:"shop",         label:"🛒 Boutique" },
  { id:"codes",        label:"🎁 Codes" },
  { id:"notifications",label:"🔔 Notifications" },
  { id:"gems",         label:"💎 Gemmes" },
  { id:"xp",           label:"⭐ XP" },
  { id:"leaderboard",  label:"🏆 Classement" },
  { id:"badges",       label:"🎖 Badges" },
  { id:"settings",     label:"⚙️ Paramètres" }
];

function renderAdmin(){
  if(STATE.currentUser.role!=="admin") return;
  const tabbar = document.getElementById("admin-tabbar");
  tabbar.innerHTML = ADMIN_TABS.map(t=>`<button class="tab-chip ${STATE.adminTab===t.id?'active':''}" data-tab="${t.id}">${t.label}</button>`).join("");
  tabbar.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click", ()=>{ STATE.adminTab=b.dataset.tab; renderAdmin(); }));

  const content = document.getElementById("admin-content");
  const renderers = {
    users:renderAdminUsers, tasks:renderAdminTasks, rotation:renderAdminRotation,
    validation:renderAdminValidation, shop:renderAdminShop, notifications:renderAdminNotifications,
    codes:renderAdminCodes,
    gems:renderAdminGems, xp:renderAdminXP, leaderboard:renderAdminLeaderboardCfg, badges:renderAdminBadges, settings:renderAdminSettings
  };
  content.innerHTML = renderers[STATE.adminTab] ? renderers[STATE.adminTab]() : "";
  bindAdminActions();
}

function bindAdminActions(){
  document.querySelectorAll("[data-admin-action]").forEach(el=>{
    el.addEventListener("click", ()=>{
      const [action, arg] = [el.dataset.adminAction, el.dataset.adminArg];
      ADMIN_ACTIONS[action] && ADMIN_ACTIONS[action](arg, el);
    });
  });
}

/* ---- 15.1 Utilisateurs ---- */
function renderAdminUsers(){
  const members = STATE.allUsers.filter(u=>u.role!=="admin");
  return `
    <div class="stat-grid">
      <div class="stat-box"><div class="sb-val">${members.length}</div><div class="sb-label">Membres</div></div>
      <div class="stat-box"><div class="sb-val">${members.reduce((s,u)=>s+(u.totalXP||0),0)}</div><div class="sb-label">XP total</div></div>
      <div class="stat-box"><div class="sb-val">${members.reduce((s,u)=>s+(u.gems||0),0)}</div><div class="sb-label">Gemmes en jeu</div></div>
    </div>
    ${members.map(u=>`
      <div class="admin-row">
        <div class="ar-main">
          <div class="ar-title">${escapeHtml(u.name)}</div>
          <div class="ar-sub">⭐ ${u.xp||0} XP (semaine) · ⭐ ${u.totalXP||0} total · 💎 ${u.gems||0} · 🎒 ${(u.inventory||[]).length} objets</div>
        </div>
        <div class="ar-actions">
          <button class="icon-btn" data-admin-action="viewUser" data-admin-arg="${u.id}">👁️</button>
        </div>
      </div>`).join("")}
  `;
}
function openUserDetail(userId){
  const u = STATE.allUsers.find(x=>x.id===userId);
  if(!u) return;
  const history = STATE.reservations.filter(r=>r.userId===userId).sort((a,b)=>a.date<b.date?1:-1).slice(0,15);
  openModal({
    title:`👤 ${u.name}`,
    bodyHtml:`
      <div class="stat-grid">
        <div class="stat-box"><div class="sb-val">${u.xp||0}</div><div class="sb-label">XP semaine</div></div>
        <div class="stat-box"><div class="sb-val">${u.totalXP||0}</div><div class="sb-label">XP total</div></div>
        <div class="stat-box"><div class="sb-val">${u.gems||0}</div><div class="sb-label">Gemmes</div></div>
      </div>
      <div class="field-row">
        <div class="field"><label>XP (semaine)</label><input type="number" id="edit-xp" value="${u.xp||0}"></div>
        <div class="field"><label>Gemmes</label><input type="number" id="edit-gems" value="${u.gems||0}"></div>
      </div>
      <button class="btn btn-gold btn-block" id="save-user-btn">Enregistrer</button>
      <button class="btn btn-danger btn-block" id="reset-user-xp-btn" style="margin-top:8px;">🔁 Réinitialiser l'XP de ${escapeHtml(u.name)}</button>
      <div class="section-label">🎒 Inventaire</div>
      ${(u.inventory||[]).length ? `<div class="bag-grid">${u.inventory.map(i=>`<div class="bag-item"><div class="bi-qty">x${i.qty}</div><div class="bi-ico">${i.icon||'🎁'}</div><div class="bi-name">${escapeHtml(i.name)}</div></div>`).join("")}</div>` : `<div class="empty-state" style="padding:16px;">Sac vide</div>`}
      <div class="section-label">🕓 Historique récent</div>
      ${history.length ? history.map(r=>`<div class="admin-row"><div class="ar-main"><div class="ar-title">${escapeHtml(r.taskName)}</div><div class="ar-sub">${formatDateLong(r.date)} · ${r.status}</div></div></div>`).join("") : `<div class="empty-state" style="padding:16px;">Aucun historique</div>`}
    `,
    onMount:()=>{
      document.getElementById("save-user-btn").addEventListener("click", async ()=>{
        const xp = Number(document.getElementById("edit-xp").value)||0;
        const gems = Number(document.getElementById("edit-gems").value)||0;
        await db.collection("users").doc(userId).update({xp, weeklyXP:xp, gems});
        toast("Utilisateur mis à jour.", "success"); closeModal();
      });
      document.getElementById("reset-user-xp-btn").addEventListener("click", async ()=>{
        if(!confirm(`Réinitialiser l'XP (semaine + hebdo) de ${u.name} ?`)) return;
        await db.collection("users").doc(userId).update({ xp:0, weeklyXP:0, claimedTiers:[] });
        toast("XP réinitialisé pour " + u.name + ".", "success", "🔁");
        closeModal();
      });
    }
  });
}

/* ---- 15.2 Tâches ---- */
function renderAdminTasks(){
  return `
    <button class="btn btn-gold btn-block" data-admin-action="newTask" style="margin-bottom:14px;">➕ Nouvelle tâche</button>
    ${STATE.tasks.map(t=>{
      const meta = SLOT_META[t.slot]||SLOT_META.morning;
      const sizesInfo = Array.isArray(t.sizes) && t.sizes.length ? ` · 📏 ${t.sizes.map(s=>`${escapeHtml(s.label)} (${s.xp})`).join(", ")}` : "";
      return `<div class="admin-row">
        <div class="ar-main">
          <div class="ar-title">${escapeHtml(t.name)} ${t.active===false?'<span class="pill pill-locked">Inactive</span>':''}</div>
          <div class="ar-sub">${meta.icon} ${meta.label} · ⭐ ${t.xp} XP · ${t.repeat==="daily"?"Quotidienne":t.repeat}${sizesInfo}</div>
        </div>
        <div class="ar-actions">
          <button class="icon-btn" data-admin-action="editTask" data-admin-arg="${t.id}">✏️</button>
          <button class="icon-btn danger" data-admin-action="deleteTask" data-admin-arg="${t.id}">🗑️</button>
        </div>
      </div>`;
    }).join("")}
  `;
}
function openTaskForm(taskId){
  const t = taskId ? STATE.tasks.find(x=>x.id===taskId) : { name:"", description:"", xp:10, slot:"morning", repeat:"daily", active:true, sizes:[] };
  let sizes = Array.isArray(t.sizes) ? t.sizes.map(s=>({...s})) : [];
  const renderSizesList = ()=> sizes.map((s,i)=>`
    <div class="field-row" data-size-row="${i}" style="align-items:center;">
      <div class="field"><label>${i===0?'Libellé':''}</label><input type="text" class="tk-size-label" value="${escapeHtml(s.label)}" placeholder="Ex : Petite"></div>
      <div class="field" style="flex:0 0 90px;"><label>${i===0?'XP':''}</label><input type="number" class="tk-size-xp" value="${s.xp}"></div>
      <button type="button" class="icon-btn danger" data-remove-size="${i}" style="align-self:${i===0?'flex-end':'center'}; margin-bottom:${i===0?'2px':'0'};">🗑️</button>
    </div>`).join("");
  openModal({
    title: taskId ? "Modifier la tâche" : "Nouvelle tâche",
    bodyHtml:`
      <div class="field"><label>Nom</label><input id="tk-name" value="${escapeHtml(t.name)}"></div>
      <div class="field"><label>Description</label><textarea id="tk-desc">${escapeHtml(t.description||"")}</textarea></div>
      <div class="field-row">
        <div class="field"><label>XP par défaut</label><input type="number" id="tk-xp" value="${t.xp}"></div>
        <div class="field"><label>Créneau</label>
          <select id="tk-slot">
            <option value="morning" ${t.slot==='morning'?'selected':''}>⏰ Matin</option>
            <option value="noon" ${t.slot==='noon'?'selected':''}>☀️ Midi</option>
            <option value="evening" ${t.slot==='evening'?'selected':''}>🌙 Soir</option>
          </select>
        </div>
      </div>
      <div class="field"><label>Répétition</label>
        <select id="tk-repeat">
          <option value="daily" ${t.repeat==='daily'?'selected':''}>Quotidienne</option>
          <option value="weekly" ${t.repeat==='weekly'?'selected':''}>Hebdomadaire</option>
          <option value="once" ${t.repeat==='once'?'selected':''}>Une seule fois</option>
        </select>
      </div>
      <div class="checkline"><input type="checkbox" id="tk-active" ${t.active!==false?'checked':''}> Tâche active</div>

      <div class="section-label">📏 Précision (optionnel)</div>
      <div class="field-hint" style="margin-bottom:8px;">Ex : pour "Faire la vaisselle", propose Petite / Moyenne / Grande avec un XP différent. Si activé, l'utilisateur choisit une précision en réservant, et le XP par défaut ci-dessus n'est plus utilisé.</div>
      <div id="tk-sizes-list">${renderSizesList()}</div>
      <button type="button" class="btn btn-ghost btn-block" id="tk-add-size" style="margin-bottom:14px;">➕ Ajouter une précision</button>

      <button class="btn btn-gold btn-block" id="save-task-btn">Enregistrer</button>
    `,
    onMount:(overlay)=>{
      const listEl = document.getElementById("tk-sizes-list");
      function bindRemove(){
        listEl.querySelectorAll("[data-remove-size]").forEach(btn=>{
          btn.addEventListener("click", ()=>{
            sizes.splice(Number(btn.dataset.removeSize),1);
            listEl.innerHTML = renderSizesList();
            bindRemove();
          });
        });
      }
      bindRemove();
      document.getElementById("tk-add-size").addEventListener("click", ()=>{
        sizes.push({label:"", xp:10});
        listEl.innerHTML = renderSizesList();
        bindRemove();
      });
      document.getElementById("save-task-btn").addEventListener("click", async ()=>{
        // Récupère les valeurs actuelles des champs de précision avant sauvegarde
        const rows = listEl.querySelectorAll("[data-size-row]");
        const finalSizes = Array.from(rows).map(row=>({
          label: row.querySelector(".tk-size-label").value.trim(),
          xp: Number(row.querySelector(".tk-size-xp").value)||0
        })).filter(s=>s.label);
        const payload = {
          name:document.getElementById("tk-name").value.trim(),
          description:document.getElementById("tk-desc").value.trim(),
          xp:Number(document.getElementById("tk-xp").value)||0,
          slot:document.getElementById("tk-slot").value,
          repeat:document.getElementById("tk-repeat").value,
          active:document.getElementById("tk-active").checked,
          sizes: finalSizes
        };
        if(!payload.name){ toast("Le nom est requis.", "error"); return; }
        if(taskId) await db.collection("tasks").doc(taskId).update(payload);
        else await db.collection("tasks").add({...payload, createdAt:FieldValue.serverTimestamp()});
        toast("Tâche enregistrée.", "success"); closeModal();
      });
    }
  });
}

/* ---- 15.3 Rotation ---- */
function renderAdminRotation(){
  const days = STATE.settings.rotationDays ?? 2;
  return `
    <div class="card gold-edge">
      <div class="field">
        <label>Durée d'indisponibilité (jours)</label>
        <select id="rotation-days">
          ${[1,2,3,7,14,30].map(d=>`<option value="${d}" ${days==d?'selected':''}>${d} jour${d>1?'s':''}</option>`).join("")}
        </select>
        <div class="field-hint">Une fois qu'un utilisateur a réalisé une tâche, il ne peut pas la reprendre avant ce délai. S'applique utilisateur par utilisateur.</div>
      </div>
      <div class="field">
        <label>Valeur personnalisée</label>
        <input type="number" id="rotation-days-custom" min="0" placeholder="Ex : 5" value="${[1,2,3,7,14,30].includes(days)?'':days}">
        <div class="field-hint">Remplace la liste ci-dessus si renseigné.</div>
      </div>
      <button class="btn btn-gold btn-block" id="save-rotation-btn">Enregistrer</button>
    </div>`;
}

/* ---- 15.4 Validation ---- */
function renderAdminValidation(){
  const pending = STATE.reservations.filter(r=>r.status==="reserved").sort((a,b)=> a.date<b.date?1:-1);
  const recentSelf = STATE.reservations
    .filter(r=>r.status==="validated" && r.selfValidated)
    .sort((a,b)=> fqTimeMs(b.validatedAt)-fqTimeMs(a.validatedAt))
    .slice(0,20);

  let html = "";
  html += `<div class="section-label">⏳ En attente de validation</div>`;
  html += pending.length ? pending.map(r=>{
    const meta = SLOT_META[r.slot]||SLOT_META.morning;
    const sizeSub = r.size ? ` · 📏 ${escapeHtml(r.size)}` : "";
    return `<div class="admin-row">
      <div class="ar-main">
        <div class="ar-title">${escapeHtml(r.taskName)} — ${escapeHtml(r.userName)}</div>
        <div class="ar-sub">${meta.icon} ${meta.label} · ${formatDateLong(r.date)} · ⭐ ${r.xp} XP${sizeSub}</div>
      </div>
      <div class="ar-actions">
        <button class="icon-btn" style="color:var(--success);" data-admin-action="validateOk" data-admin-arg="${r.id}">✔</button>
        <button class="icon-btn danger" data-admin-action="validateKo" data-admin-arg="${r.id}">✘</button>
      </div>
    </div>`;
  }).join("") : `<div class="empty-state" style="padding:16px;"><span class="emoji">🎉</span><b>Rien à valider</b>Toutes les réservations sont traitées.</div>`;

  html += `<div class="section-label">🙋 Auto-validées par les membres (garde un œil)</div>`;
  html += recentSelf.length ? recentSelf.map(r=>{
    const meta = SLOT_META[r.slot]||SLOT_META.morning;
    const sizeSub = r.size ? ` · 📏 ${escapeHtml(r.size)}` : "";
    return `<div class="admin-row">
      <div class="ar-main">
        <div class="ar-title">${escapeHtml(r.taskName)} — ${escapeHtml(r.userName)}</div>
        <div class="ar-sub">${meta.icon} ${meta.label} · ${formatDateLong(r.date)} · ⭐ +${r.xpGiven||r.xp} XP${sizeSub} · ${timeAgo(r.validatedAt)}</div>
      </div>
      <div class="ar-actions">
        <button class="icon-btn danger" title="Annuler et retirer l'XP" data-admin-action="revertSelf" data-admin-arg="${r.id}">↩️</button>
      </div>
    </div>`;
  }).join("") : `<div class="empty-state" style="padding:16px;">Aucune auto-validation récente.</div>`;

  return html;
}
async function validateReservation(resId, approve){
  const res = STATE.reservations.find(r=>r.id===resId);
  if(!res) return;
  try{
    await db.collection("reservations").doc(resId).update({
      status: approve ? "validated" : "rejected", validatedAt: FieldValue.serverTimestamp()
    });
    if(approve){
      const userRef = db.collection("users").doc(res.userId);
      const snap = await userRef.get();
      const data = snap.data();
      let xpGain = res.xp;
      const boosts = (data.activeBoosts||[]).filter(b=> b.expiresAt>Date.now() && (b.taskId==="all" || b.taskId===res.taskId));
      if(boosts.length){
        const bestMult = Math.max(...boosts.map(b=>b.mult||1));
        xpGain = Math.round(res.xp * bestMult);
      }
      await userRef.update({
        xp: FieldValue.increment(xpGain),
        weeklyXP: FieldValue.increment(xpGain),
        totalXP: FieldValue.increment(xpGain)
      });
      await checkTierRewards(res.userId);
    }
    toast(approve ? "Tâche validée, XP distribuée." : "Tâche marquée non réalisée.", approve?"success":"info");
  }catch(e){ toast("Erreur de validation.", "error"); }
}
// Auto-validation par le membre lui-même : distribue l'XP immédiatement,
// mais garde une trace (selfValidated) pour que l'Admin garde un œil dessus
// et puisse annuler si besoin (voir revertSelfValidation).
async function selfValidateReservation(resId){
  const res = STATE.reservations.find(r=>r.id===resId);
  if(!res) return;
  if(STATE.settings && STATE.settings.allowSelfValidation===false){
    toast("L'auto-validation est désactivée. Attends la validation de l'Admin.", "error"); return;
  }
  if(res.userId!==STATE.currentUser.id){ toast("Tu ne peux valider que tes propres tâches.", "error"); return; }
  if(res.status!=="reserved"){ toast("Cette tâche a déjà été traitée.", "error"); return; }
  try{
    const userRef = db.collection("users").doc(STATE.currentUser.id);
    const snap = await userRef.get();
    const data = snap.data();
    let xpGain = res.xp;
    const boosts = (data.activeBoosts||[]).filter(b=> b.expiresAt>Date.now() && (b.taskId==="all" || b.taskId===res.taskId));
    if(boosts.length){
      const bestMult = Math.max(...boosts.map(b=>b.mult||1));
      xpGain = Math.round(res.xp * bestMult);
    }
    await db.collection("reservations").doc(resId).update({
      status:"validated", validatedAt:FieldValue.serverTimestamp(),
      selfValidated:true, xpGiven:xpGain
    });
    await userRef.update({
      xp: FieldValue.increment(xpGain),
      weeklyXP: FieldValue.increment(xpGain),
      totalXP: FieldValue.increment(xpGain)
    });
    await checkTierRewards(STATE.currentUser.id);
    // Notification à l'Admin pour qu'il garde un œil sur les auto-validations
    await db.collection("notifications").add({
      title:"🙋 Tâche auto-validée", body:`${STATE.currentUser.name} a validé "${res.taskName}" (+${xpGain} XP).`,
      target:"admin", type:"info", createdAt:FieldValue.serverTimestamp(), read:{}
    });
    toast(`Tâche validée, +${xpGain} XP !`, "success", "✔");
  }catch(e){ console.error(e); toast("Erreur lors de la validation.", "error"); }
}

// Annulation par l'Admin d'une auto-validation abusive : retire l'XP donnée
// et remet la réservation en attente.
async function revertSelfValidation(resId){
  const res = STATE.reservations.find(r=>r.id===resId);
  if(!res || !res.selfValidated) return;
  if(!confirm(`Annuler l'auto-validation de "${res.taskName}" par ${res.userName} ? L'XP donnée (${res.xpGiven||res.xp}) sera retirée.`)) return;
  try{
    const xpToRemove = res.xpGiven || res.xp;
    await db.collection("users").doc(res.userId).update({
      xp: FieldValue.increment(-xpToRemove),
      weeklyXP: FieldValue.increment(-xpToRemove),
      totalXP: FieldValue.increment(-xpToRemove)
    });
    await db.collection("reservations").doc(resId).update({
      status:"reserved", selfValidated:false, xpGiven:FieldValue.delete(), validatedAt:FieldValue.delete()
    });
    await db.collection("notifications").add({
      title:"↩️ Auto-validation annulée", body:`"${res.taskName}" a été remise en attente par l'Admin.`,
      target:res.userId, type:"info", createdAt:FieldValue.serverTimestamp(), read:{}
    });
    toast("Auto-validation annulée, XP retirée.", "info", "↩️");
  }catch(e){ console.error(e); toast("Erreur lors de l'annulation.", "error"); }
}

async function checkTierRewards(userId){
  const snap = await db.collection("users").doc(userId).get();
  const data = snap.data();
  const claimed = data.claimedTiers || [];
  const tiers = STATE.leaderboardConfig.tierRewards || [];
  for(const t of tiers){
    if((data.weeklyXP||0)>=t.xp && !claimed.includes(t.xp)){
      await db.collection("users").doc(userId).update({ claimedTiers: FieldValue.arrayUnion(t.xp) });
      await db.collection("notifications").add({
        title:"🎁 Palier atteint !", body:`Tu as débloqué : ${t.reward}`, target:userId, type:"promo",
        createdAt: FieldValue.serverTimestamp(), read:{}
      });
    }
  }
}

/* ---- 15.5 Boutique (admin) ---- */
function renderAdminShop(){
  const typeLabel = {xp_boost:"🌟 Boost XP", streak_freeze:"🧊 Gel de série", xp_purchase:"⭐ Achat d'XP", custom:"🎁 Personnalisé"};
  return `
    <button class="btn btn-gold btn-block" data-admin-action="newShopItem" style="margin-bottom:14px;">➕ Nouveau produit</button>
    ${STATE.shopItems.map(it=>`
      <div class="admin-row">
        <div class="ar-main">
          <div class="ar-title">${shopIconHtml(it,20)} ${escapeHtml(it.name)} <span class="pill pill-locked">${typeLabel[it.type]||'Personnalisé'}</span></div>
          <div class="ar-sub">💎 ${it.price} ${it.discount?`(-${it.discount}%)`:''} · Stock ${it.stock===-1?'∞':it.stock} · Quota ${it.quota||'∞'}/sem.${it.allowedUsers&&it.allowedUsers.length?` · Réservé à ${it.allowedUsers.length} membre(s)`:''}</div>
        </div>
        <div class="ar-actions">
          <button class="icon-btn" data-admin-action="editShopItem" data-admin-arg="${it.id}">✏️</button>
          <button class="icon-btn danger" data-admin-action="deleteShopItem" data-admin-arg="${it.id}">🗑️</button>
        </div>
      </div>`).join("")}
  `;
}

/* ---- 15.5b Codes cadeaux ---- */
function renderAdminCodes(){
  const codes = STATE.giftCodes||[];
  return `
    <button class="btn btn-gold btn-block" data-admin-action="newGiftCode" style="margin-bottom:14px;">➕ Nouveau code</button>
    ${codes.length ? codes.map(c=>`
      <div class="admin-row">
        <div class="ar-main">
          <div class="ar-title">🎁 ${escapeHtml(c.code)} ${c.active===false?'<span class="pill pill-notdone">Inactif</span>':'<span class="pill pill-done">Actif</span>'}</div>
          <div class="ar-sub">${[c.gems?`💎 ${c.gems}`:null, c.xp?`⭐ ${c.xp} XP`:null, c.itemName?`🎁 ${escapeHtml(c.itemName)}`:null].filter(Boolean).join(" · ") || "Aucun avantage configuré"}</div>
          <div class="ar-sub">Utilisé par ${(c.redeemedBy||[]).length} membre(s)</div>
        </div>
        <div class="ar-actions">
          <button class="icon-btn" data-admin-action="toggleGiftCode" data-admin-arg="${c.id}">${c.active===false?'▶️':'⏸️'}</button>
          <button class="icon-btn danger" data-admin-action="deleteGiftCode" data-admin-arg="${c.id}">🗑️</button>
        </div>
      </div>`).join("") : `<div class="empty-state"><span class="emoji">🎁</span><b>Aucun code créé</b></div>`}
  `;
}

function openGiftCodeForm(){
  const shopOptions = STATE.shopItems.map(it=>`<option value="${it.id}">${escapeHtml(it.name)}</option>`).join("");
  openModal({
    title:"➕ Nouveau code cadeau",
    bodyHtml:`
      <div class="field"><label>Code</label><input type="text" id="gc-code" placeholder="Ex : NOEL2026" style="text-transform:uppercase;"></div>
      <div class="field-row">
        <div class="field"><label>Gemmes (optionnel)</label><input type="number" id="gc-gems" value="0" min="0"></div>
        <div class="field"><label>XP (optionnel)</label><input type="number" id="gc-xp" value="0" min="0"></div>
      </div>
      <div class="field">
        <label>Objet de la boutique (optionnel)</label>
        <select id="gc-item"><option value="">— Aucun —</option>${shopOptions}</select>
      </div>
      <button class="btn btn-gold btn-block" id="save-giftcode-btn">Créer le code</button>
    `,
    onMount:()=>{
      document.getElementById("save-giftcode-btn").addEventListener("click", async ()=>{
        const code = document.getElementById("gc-code").value.trim().toUpperCase();
        const gems = Number(document.getElementById("gc-gems").value)||0;
        const xp = Number(document.getElementById("gc-xp").value)||0;
        const itemId = document.getElementById("gc-item").value || null;
        if(!code){ toast("Le code est requis.", "error"); return; }
        if(!gems && !xp && !itemId){ toast("Ajoute au moins un avantage (gemmes, XP ou objet).", "error"); return; }
        const existing = (STATE.giftCodes||[]).find(c=>(c.code||"").toUpperCase()===code);
        if(existing){ toast("Ce code existe déjà.", "error"); return; }
        const item = itemId ? STATE.shopItems.find(i=>i.id===itemId) : null;
        await db.collection("giftCodes").add({
          code, gems, xp, itemId, itemName: item?item.name:null, itemIcon: item?item.icon:null,
          active:true, redeemedBy:[], createdAt: FieldValue.serverTimestamp()
        });
        toast("Code créé.", "success", "🎁"); closeModal();
      });
    }
  });
}

function openShopItemForm(itemId){
  const it = itemId ? STATE.shopItems.find(x=>x.id===itemId) : {
    name:"",description:"",icon:"🎁",iconUrl:"",price:50,stock:-1,quota:0,discount:0,
    allowedUsers:[], type:"custom", effectHtml:"", meta:{}
  };
  const members = STATE.allUsers.filter(u=>u.role!=="admin");
  const taskOptions = (taskId)=> `<option value="all" ${(!taskId||taskId==='all')?'selected':''}>Toutes les tâches</option>` +
    STATE.tasks.map(t=>`<option value="${t.id}" ${taskId===t.id?'selected':''}>${escapeHtml(t.name)}</option>`).join("");

  openModal({
    title: itemId ? "Modifier le produit" : "Nouveau produit",
    bodyHtml:`
      <div class="field"><label>Type d'objet</label>
        <select id="si-type">
          <option value="custom" ${it.type==='custom'?'selected':''}>🎁 Objet personnalisé</option>
          <option value="xp_boost" ${it.type==='xp_boost'?'selected':''}>🌟 Boost XP</option>
          <option value="streak_freeze" ${it.type==='streak_freeze'?'selected':''}>🧊 Gel de série</option>
          <option value="xp_purchase" ${it.type==='xp_purchase'?'selected':''}>⭐ Achat d'XP (gemmes → XP)</option>
        </select>
      </div>
      <div class="field"><label>Nom</label><input id="si-name" value="${escapeHtml(it.name)}"></div>
      <div class="field"><label>Description</label><textarea id="si-desc">${escapeHtml(it.description||"")}</textarea></div>

      <div class="section-label" style="margin-top:14px;">Icône</div>
      <div class="field-row">
        <div class="field" style="flex:0 0 70px;"><label>Emoji</label><input id="si-icon" value="${escapeHtml(it.icon||'🎁')}"></div>
        <div class="field"><label>URL image (facultatif)</label><input id="si-iconurl" placeholder="https://..." value="${escapeHtml(it.iconUrl||'')}"></div>
      </div>
      <div class="field"><label>Ou importer un fichier image</label><input type="file" id="si-iconfile" accept="image/*"></div>
      <div class="field-hint">L'image prime sur l'emoji si les deux sont renseignés. Fichiers légers recommandés (&lt; 300 Ko).</div>

      <div id="si-fields-boost" style="display:${it.type==='xp_boost'?'block':'none'};">
        <div class="section-label">Paramètres du Boost XP</div>
        <div class="field-row">
          <div class="field"><label>Multiplicateur</label><input type="number" step="0.1" id="si-mult" value="${it.meta?.mult||2}"></div>
          <div class="field"><label>Durée (heures)</label><input type="number" id="si-boost-duration" value="${it.meta?.durationHours||24}"></div>
        </div>
        <div class="field"><label>Tâche ciblée</label><select id="si-boost-task">${taskOptions(it.meta?.taskId)}</select></div>
      </div>

      <div id="si-fields-freeze" style="display:${it.type==='streak_freeze'?'block':'none'};">
        <div class="section-label">Paramètres du Gel</div>
        <div class="field-row">
          <div class="field"><label>XP accordée à l'utilisation</label><input type="number" id="si-freeze-xp" value="${it.meta?.bonusXp||10}"></div>
          <div class="field"><label>Durée (heures)</label><input type="number" id="si-freeze-duration" value="${it.meta?.durationHours||24}"></div>
        </div>
        <div class="field"><label>Tâche gelable</label><select id="si-freeze-task">${taskOptions(it.meta?.taskId)}</select></div>
      </div>

      <div id="si-fields-xp" style="display:${it.type==='xp_purchase'?'block':'none'};">
        <div class="section-label">Paramètres de l'achat d'XP</div>
        <div class="field"><label>XP accordée à l'achat</label><input type="number" id="si-xp-amount" value="${it.meta?.xpAmount ?? it.price ?? 10}"></div>
        <div class="field-hint">L'utilisateur dépense le prix en gemmes (ci-dessous) et reçoit immédiatement ce nombre d'XP (semaine + total). Rien n'est ajouté au sac.</div>
      </div>

      <div id="si-fields-custom" style="display:${it.type==='custom'?'block':'none'};">
        <div class="section-label">Pouvoir personnalisé</div>
        <div class="field"><label>Code HTML de l'effet (affiché lors de l'utilisation)</label>
          <textarea id="si-effecthtml" style="min-height:110px; font-family:monospace; font-size:12px;" placeholder="Ex: &lt;b&gt;Effet spécial&lt;/b&gt;&lt;br&gt;Décris ou code ici le pouvoir de l'objet…">${escapeHtml(it.effectHtml||"")}</textarea>
        </div>
        <div class="field-hint">Ce contenu s'affiche tel quel dans le Sac quand l'utilisateur ouvre l'objet. Les attributs type onclick="…" fonctionnent (ex: bouton déclenchant une fonction JS existante).</div>
      </div>

      <div class="section-label">Vente</div>
      <div class="field-row">
        <div class="field"><label>Prix (gemmes)</label><input type="number" id="si-price" value="${it.price}"></div>
        <div class="field"><label>Remise (%)</label><input type="number" id="si-discount" value="${it.discount||0}"></div>
      </div>
      <div class="field-row">
        <div class="field"><label>Stock (-1 = illimité)</label><input type="number" id="si-stock" value="${it.stock}"></div>
        <div class="field"><label>Quota / semaine (0 = illimité)</label><input type="number" id="si-quota" value="${it.quota||0}"></div>
      </div>
      <div class="field"><label>Utilisateurs autorisés (vide = tous)</label>
        <select id="si-users" multiple size="4">
          ${members.map(m=>`<option value="${m.id}" ${(it.allowedUsers||[]).includes(m.id)?'selected':''}>${escapeHtml(m.name)}</option>`).join("")}
        </select>
      </div>
      <button class="btn btn-gold btn-block" id="save-shop-btn">Enregistrer</button>
    `,
    onMount:()=>{
      const typeSel = document.getElementById("si-type");
      typeSel.addEventListener("change", ()=>{
        document.getElementById("si-fields-boost").style.display = typeSel.value==='xp_boost' ? 'block':'none';
        document.getElementById("si-fields-freeze").style.display = typeSel.value==='streak_freeze' ? 'block':'none';
        document.getElementById("si-fields-xp").style.display = typeSel.value==='xp_purchase' ? 'block':'none';
        document.getElementById("si-fields-custom").style.display = typeSel.value==='custom' ? 'block':'none';
      });
      let uploadedDataUrl = it.iconUrl && it.iconUrl.startsWith("data:") ? it.iconUrl : null;
      document.getElementById("si-iconfile").addEventListener("change", (e)=>{
        const file = e.target.files[0];
        if(!file) return;
        if(file.size > 300*1024){ toast("Image trop lourde (max ~300 Ko). Utilise une URL à la place.", "error"); e.target.value=""; return; }
        const reader = new FileReader();
        reader.onload = ()=>{ uploadedDataUrl = reader.result; toast("Image importée.", "success"); };
        reader.readAsDataURL(file);
      });

      document.getElementById("save-shop-btn").addEventListener("click", async ()=>{
        const selected = Array.from(document.getElementById("si-users").selectedOptions).map(o=>o.value);
        const type = typeSel.value;
        const group = type==="xp_boost" ? "boost" : type==="streak_freeze" ? "freeze" : null;
        let meta = {};
        if(type==="xp_boost"){
          meta = { mult:Number(document.getElementById("si-mult").value)||2, durationHours:Number(document.getElementById("si-boost-duration").value)||24, taskId:document.getElementById("si-boost-task").value };
        } else if(type==="streak_freeze"){
          meta = { bonusXp:Number(document.getElementById("si-freeze-xp").value)||10, durationHours:Number(document.getElementById("si-freeze-duration").value)||24, taskId:document.getElementById("si-freeze-task").value };
        } else if(type==="xp_purchase"){
          meta = { xpAmount:Number(document.getElementById("si-xp-amount").value)||0 };
        }
        const iconUrlField = document.getElementById("si-iconurl").value.trim();
        const payload = {
          type, group,
          icon:document.getElementById("si-icon").value.trim()||"🎁",
          iconUrl: uploadedDataUrl || iconUrlField || null,
          name:document.getElementById("si-name").value.trim(),
          description:document.getElementById("si-desc").value.trim(),
          price:Number(document.getElementById("si-price").value)||0,
          discount:Number(document.getElementById("si-discount").value)||0,
          stock:Number(document.getElementById("si-stock").value),
          quota:Number(document.getElementById("si-quota").value)||0,
          allowedUsers:selected,
          meta
        };
        if(type==="custom") payload.effectHtml = document.getElementById("si-effecthtml").value;
        if(!payload.name){ toast("Le nom est requis.", "error"); return; }
        if(itemId) await db.collection("shopItems").doc(itemId).update(payload);
        else await db.collection("shopItems").add({...payload, createdAt:FieldValue.serverTimestamp()});
        toast("Produit enregistré.", "success"); closeModal();
      });
    }
  });
}

/* ---- 15.6 Notifications (admin) ---- */
function renderAdminNotifications(){
  const members = STATE.allUsers.filter(u=>u.role!=="admin");
  return `
    <div class="card gold-edge" style="margin-bottom:16px;">
      <div class="field"><label>Titre</label><input id="ntf-title" placeholder="Ex : Nouvelle promotion !"></div>
      <div class="field"><label>Message</label><textarea id="ntf-body" placeholder="Détails du message…"></textarea></div>
      <div class="field-row">
        <div class="field"><label>Type</label>
          <select id="ntf-type">
            <option value="info">ℹ️ Information</option>
            <option value="promo">🎉 Promotion</option>
            <option value="weekly">📊 Résumé hebdo</option>
            <option value="monthly">🗓️ Résumé mensuel</option>
          </select>
        </div>
        <div class="field"><label>Cible</label>
          <select id="ntf-target">
            <option value="all">Tous</option>
            ${members.map(m=>`<option value="${m.id}">${escapeHtml(m.name)}</option>`).join("")}
          </select>
        </div>
      </div>
      <button class="btn btn-gold btn-block" id="send-notif-btn">📤 Envoyer</button>
    </div>
    <div class="section-label">Historique envoyé</div>
    ${STATE.notifications.slice(0,20).map(n=>`
      <div class="admin-row"><div class="ar-main"><div class="ar-title">${escapeHtml(n.title)}</div><div class="ar-sub">${escapeHtml(n.body||"")} · ${timeAgo(n.createdAt)}</div></div>
      <div class="ar-actions"><button class="icon-btn danger" data-admin-action="deleteNotif" data-admin-arg="${n.id}">🗑️</button></div></div>`).join("")}
  `;
}

/* ---- 15.7 Gemmes ---- */
function renderAdminGems(){
  const members = STATE.allUsers.filter(u=>u.role!=="admin");
  return `
    <div class="card gold-edge">
      <div class="field"><label>Utilisateur</label>
        <select id="gem-user">${members.map(m=>`<option value="${m.id}">${escapeHtml(m.name)} (💎 ${m.gems||0})</option>`).join("")}</select>
      </div>
      <div class="field-row">
        <div class="field"><label>Montant</label><input type="number" id="gem-amount" placeholder="Ex : 50 ou -20"></div>
      </div>
      <div class="field"><label>Message personnalisé</label><input id="gem-message" placeholder="Ex : Bravo pour ta semaine !"></div>
      <button class="btn btn-gem btn-block" id="apply-gems-btn">Appliquer</button>
    </div>`;
}

/* ---- 15.7b XP (gestion libre par l'Admin) ---- */
function renderAdminXP(){
  const members = STATE.allUsers.filter(u=>u.role!=="admin");
  return `
    <div class="card gold-edge" style="margin-bottom:16px;">
      <div class="field"><label>Utilisateur</label>
        <select id="xp-user">${members.map(m=>`<option value="${m.id}">${escapeHtml(m.name)} (⭐ ${m.xp||0} sem. / ${m.totalXP||0} total)</option>`).join("")}</select>
      </div>
      <div class="field-row">
        <div class="field"><label>Montant (+ pour ajouter, − pour retirer)</label><input type="number" id="xp-amount" placeholder="Ex : 25 ou -15"></div>
      </div>
      <div class="field"><label>Message personnalisé</label><input id="xp-message" placeholder="Ex : Bonus pour ton implication !"></div>
      <button class="btn btn-gold btn-block" id="apply-xp-btn">Appliquer</button>
      <div class="field-hint" style="margin-top:8px;">Ajuste à la fois l'XP de la semaine et l'XP total. Utilise un montant négatif pour retirer de l'XP à tout moment.</div>
    </div>
    <div class="section-label">👤 Vue rapide</div>
    ${members.map(u=>`
      <div class="admin-row">
        <div class="ar-main">
          <div class="ar-title">${escapeHtml(u.name)}</div>
          <div class="ar-sub">⭐ ${u.xp||0} XP (semaine) · ⭐ ${u.totalXP||0} XP total</div>
        </div>
      </div>`).join("")}
  `;
}

/* ---- 15.8 Classement (config) ---- */
function renderAdminLeaderboardCfg(){
  const cfg = STATE.leaderboardConfig;
  return `
    <div class="section-label">🥇 Récompenses Top 1 / 2 / 3</div>
    <div class="card gold-edge" style="margin-bottom:16px;">
      ${[1,2,3].map(r=>`<div class="field"><label>Top ${r}</label><input id="top-reward-${r}" value="${escapeHtml((cfg.topRewards&&cfg.topRewards[r])||"")}"></div>`).join("")}
      <button class="btn btn-gold btn-block" id="save-top-rewards-btn">Enregistrer le Top</button>
    </div>
    <div class="section-label">🎁 Paliers d'XP</div>
    <button class="btn btn-ghost btn-block" data-admin-action="newTier" style="margin-bottom:12px;">➕ Ajouter un palier</button>
    ${(cfg.tierRewards||[]).map((t,i)=>`
      <div class="admin-row">
        <div class="ar-main"><div class="ar-title">${t.xp} XP</div><div class="ar-sub">${escapeHtml(t.reward)}</div></div>
        <div class="ar-actions">
          <button class="icon-btn" data-admin-action="editTier" data-admin-arg="${i}">✏️</button>
          <button class="icon-btn danger" data-admin-action="deleteTier" data-admin-arg="${i}">🗑️</button>
        </div>
      </div>`).join("")}
    <div class="section-label">🔁 Réinitialisation hebdomadaire</div>
    <div class="card gold-edge">
      <p style="font-size:12.5px; color:var(--text-muted); margin:0 0 12px;">Fige le classement, distribue les récompenses du Top et des paliers, puis remet tous les XP hebdomadaires à zéro.</p>
      <button class="btn btn-danger btn-block" id="weekly-reset-btn">⚠️ Lancer la réinitialisation hebdomadaire</button>
    </div>`;
}

/* ---- 15.9 Badges ---- */
function renderAdminBadges(){
  return `
    <button class="btn btn-gold btn-block" data-admin-action="newBadge" style="margin-bottom:14px;">➕ Nouveau badge</button>
    ${STATE.badges.map(b=>`
      <div class="admin-row">
        <div class="ar-main"><div class="ar-title"><span class="chat-badge" style="background:${b.color};color:#fff;">${escapeHtml(b.name)}</span></div></div>
        <div class="ar-actions"><button class="icon-btn danger" data-admin-action="deleteBadge" data-admin-arg="${b.id}">🗑️</button></div>
      </div>`).join("") || `<div class="empty-state"><span class="emoji">🎖</span><b>Aucun badge</b></div>`}
  `;
}
function openBadgeForm(){
  openModal({
    title:"Nouveau badge",
    bodyHtml:`
      <div class="field"><label>Nom</label><input id="bg-name" placeholder="Ex : Champion"></div>
      <div class="field"><label>Couleur</label><input type="color" id="bg-color" value="#f5c542" style="height:44px; padding:4px;"></div>
      <button class="btn btn-gold btn-block" id="save-badge-btn">Créer</button>`,
    onMount:()=>{
      document.getElementById("save-badge-btn").addEventListener("click", async ()=>{
        const name = document.getElementById("bg-name").value.trim();
        const color = document.getElementById("bg-color").value;
        if(!name){ toast("Nom requis.", "error"); return; }
        await db.collection("badges").add({ name, color, createdAt:FieldValue.serverTimestamp() });
        toast("Badge créé.", "success"); closeModal();
      });
    }
  });
}

/* ---- 15.10 Paramètres généraux ---- */
function renderAdminSettings(){
  const s = STATE.settings;
  return `
    <div class="card gold-edge">
      <div class="field">
        <label>Nombre minimum de tâches quotidiennes</label>
        <div class="field-row" style="align-items:center;">
          <div class="toggle ${s.minDailyTasksEnabled?'on':''}" id="min-tasks-toggle"></div>
          <input type="number" id="min-tasks-value" value="${s.minDailyTasks??3}" style="flex:1;">
        </div>
        <div class="field-hint">Active ou non l'objectif, et définit le nombre minimum de tâches réservées chaque jour.</div>
      </div>
      <div class="field">
        <label>Auto-validation par les membres</label>
        <div class="field-row" style="align-items:center;">
          <div class="toggle ${s.allowSelfValidation!==false?'on':''}" id="self-validation-toggle"></div>
          <div style="flex:1; font-size:12.5px; color:var(--text-muted);">Si désactivé, chaque tâche marquée "Fait" doit être validée par l'Admin avant de donner l'XP.</div>
        </div>
      </div>
      <button class="btn btn-gold btn-block" id="save-settings-btn">Enregistrer les paramètres</button>
    </div>`;
}

/* ---- Table des actions admin (délégation d'événements) ---- */
const ADMIN_ACTIONS = {
  viewUser:(id)=>openUserDetail(id),
  newTask:()=>openTaskForm(null),
  editTask:(id)=>openTaskForm(id),
  deleteTask: async (id)=>{ if(confirm("Supprimer cette tâche ?")){ await db.collection("tasks").doc(id).delete(); toast("Tâche supprimée.", "info"); } },
  validateOk:(id)=>validateReservation(id, true),
  validateKo:(id)=>validateReservation(id, false),
  revertSelf:(id)=>revertSelfValidation(id),
  archiveReservation: async (id)=>{
    try{ await db.collection("reservations").doc(id).update({ archived:true, archivedAt:FieldValue.serverTimestamp(), archivedBy:STATE.currentUser.id }); toast("Retiré de l'historique (les stats gardent la donnée).", "info", "🗑️"); }
    catch(e){ console.error(e); toast("Suppression impossible.", "error"); }
  },
  newShopItem:()=>openShopItemForm(null),
  editShopItem:(id)=>openShopItemForm(id),
  deleteShopItem: async (id)=>{ if(confirm("Supprimer ce produit ?")){ await db.collection("shopItems").doc(id).delete(); toast("Produit supprimé.", "info"); } },
  newGiftCode: ()=> openGiftCodeForm(),
  toggleGiftCode: async (id)=>{
    const c = (STATE.giftCodes||[]).find(x=>x.id===id);
    if(!c) return;
    await db.collection("giftCodes").doc(id).update({ active: c.active===false ? true : false });
  },
  deleteGiftCode: async (id)=>{ if(confirm("Supprimer ce code ?")){ await db.collection("giftCodes").doc(id).delete(); toast("Code supprimé.", "info"); } },
  deleteNotif: async (id)=>{ await db.collection("notifications").doc(id).delete(); toast("Notification supprimée.", "info"); },
  newBadge:()=>openBadgeForm(),
  deleteBadge: async (id)=>{ if(confirm("Supprimer ce badge ?")){ await db.collection("badges").doc(id).delete(); toast("Badge supprimé.", "info"); } },
  newTier:()=>openTierForm(null),
  editTier:(i)=>openTierForm(Number(i)),
  deleteTier: async (i)=>{
    const cfg = STATE.leaderboardConfig;
    const tiers = [...(cfg.tierRewards||[])]; tiers.splice(Number(i),1);
    await db.collection("settings").doc("leaderboard").update({tierRewards:tiers});
    toast("Palier supprimé.", "info");
  }
};

function openTierForm(index){
  const cfg = STATE.leaderboardConfig;
  const t = (index!=null && cfg.tierRewards[index]) ? cfg.tierRewards[index] : {xp:100, reward:""};
  openModal({
    title: index!=null ? "Modifier le palier" : "Nouveau palier",
    bodyHtml:`
      <div class="field"><label>XP requis</label><input type="number" id="tier-xp" value="${t.xp}"></div>
      <div class="field"><label>Récompense</label><input id="tier-reward" value="${escapeHtml(t.reward)}"></div>
      <button class="btn btn-gold btn-block" id="save-tier-btn">Enregistrer</button>`,
    onMount:()=>{
      document.getElementById("save-tier-btn").addEventListener("click", async ()=>{
        const xp = Number(document.getElementById("tier-xp").value)||0;
        const reward = document.getElementById("tier-reward").value.trim();
        if(!reward){ toast("Récompense requise.", "error"); return; }
        const tiers = [...(cfg.tierRewards||[])];
        if(index!=null) tiers[index] = {xp,reward}; else tiers.push({xp,reward});
        await db.collection("settings").doc("leaderboard").update({tierRewards:tiers});
        toast("Palier enregistré.", "success"); closeModal();
      });
    }
  });
}

/* ---- Bind des formulaires statiques admin (delegation sur admin-content) ---- */
document.getElementById("admin-content").addEventListener("click", async (e)=>{
  if(e.target.id==="save-rotation-btn"){
    const custom = Number(document.getElementById("rotation-days-custom").value);
    const days = custom>0 ? custom : Number(document.getElementById("rotation-days").value);
    await db.collection("settings").doc("global").update({rotationDays:days});
    toast("Rotation mise à jour.", "success");
  }
  if(e.target.id==="send-notif-btn"){
    const title = document.getElementById("ntf-title").value.trim();
    const body = document.getElementById("ntf-body").value.trim();
    const type = document.getElementById("ntf-type").value;
    const target = document.getElementById("ntf-target").value;
    if(!title){ toast("Titre requis.", "error"); return; }
    await db.collection("notifications").add({ title, body, type, target, createdAt:FieldValue.serverTimestamp(), read:{} });
    toast("Notification envoyée.", "success");
    document.getElementById("ntf-title").value=""; document.getElementById("ntf-body").value="";
  }
  if(e.target.id==="apply-gems-btn"){
    const userId = document.getElementById("gem-user").value;
    const amount = Number(document.getElementById("gem-amount").value);
    const message = document.getElementById("gem-message").value.trim();
    if(!amount){ toast("Montant requis.", "error"); return; }
    await db.collection("users").doc(userId).update({ gems: FieldValue.increment(amount) });
    await db.collection("notifications").add({
      title: amount>0 ? "💎 Gemmes reçues" : "➖ Gemmes retirées",
      body: message || `${amount>0?'+':''}${amount} gemmes.`,
      type: amount>0 ? "gems_add" : "gems_remove", target:userId,
      createdAt:FieldValue.serverTimestamp(), read:{}
    });
    toast("Gemmes mises à jour.", "success");
  }
  if(e.target.id==="apply-xp-btn"){
    const userId = document.getElementById("xp-user").value;
    const amount = Number(document.getElementById("xp-amount").value);
    const message = document.getElementById("xp-message").value.trim();
    if(!amount){ toast("Montant requis.", "error"); return; }
    await db.collection("users").doc(userId).update({
      xp: FieldValue.increment(amount),
      weeklyXP: FieldValue.increment(amount),
      totalXP: FieldValue.increment(amount)
    });
    await db.collection("notifications").add({
      title: amount>0 ? "⭐ XP reçue" : "➖ XP retirée",
      body: message || `${amount>0?'+':''}${amount} XP.`,
      type: amount>0 ? "info" : "info", target:userId,
      createdAt:FieldValue.serverTimestamp(), read:{}
    });
    toast("XP mis à jour.", "success");
    document.getElementById("xp-amount").value=""; document.getElementById("xp-message").value="";
  }
  if(e.target.id==="save-top-rewards-btn"){
    const topRewards = {1:document.getElementById("top-reward-1").value.trim(),2:document.getElementById("top-reward-2").value.trim(),3:document.getElementById("top-reward-3").value.trim()};
    await db.collection("settings").doc("leaderboard").update({topRewards});
    toast("Récompenses Top enregistrées.", "success");
  }
  if(e.target.id==="weekly-reset-btn"){
    if(confirm("Confirmer la réinitialisation hebdomadaire ? Cette action distribue les récompenses puis remet les XP à zéro.")){
      await performWeeklyReset();
    }
  }
  if(e.target.id==="save-settings-btn"){
    const enabled = document.getElementById("min-tasks-toggle").classList.contains("on");
    const value = Number(document.getElementById("min-tasks-value").value)||0;
    const allowSelfValidation = document.getElementById("self-validation-toggle").classList.contains("on");
    await db.collection("settings").doc("global").update({minDailyTasksEnabled:enabled, minDailyTasks:value, allowSelfValidation});
    toast("Paramètres enregistrés.", "success");
  }
  if(e.target.id==="min-tasks-toggle" || e.target.id==="self-validation-toggle"){ e.target.classList.toggle("on"); }
});

async function performWeeklyReset(){
  const members = STATE.allUsers.filter(u=>u.role!=="admin").sort((a,b)=>(b.weeklyXP||0)-(a.weeklyXP||0));
  const weekId = isoWeekId(new Date());
  // Snapshot
  await db.collection("weeklyLeaderboard").doc(weekId).set({
    weekId, results: members.map((u,i)=>({userId:u.id, name:u.name, xp:u.weeklyXP||0, rank:i+1})),
    closedAt: FieldValue.serverTimestamp()
  });
  // Distribution récompenses Top (gemmes bonus fixes pour simplifier + notification texte)
  const cfg = STATE.leaderboardConfig;
  const topBonus = {1:100, 2:60, 3:30};
  for(let i=0;i<Math.min(3,members.length);i++){
    const u = members[i];
    await db.collection("users").doc(u.id).update({ gems: FieldValue.increment(topBonus[i+1]||0) });
    await db.collection("notifications").add({
      title:`🏆 Top ${i+1} de la semaine !`, body:`Récompense : ${cfg.topRewards[i+1]||''}`, target:u.id, type:"weekly",
      createdAt:FieldValue.serverTimestamp(), read:{}
    });
  }
  // Reset XP hebdo + paliers réclamés
  const batch = db.batch();
  STATE.allUsers.filter(u=>u.role!=="admin").forEach(u=>{
    batch.update(db.collection("users").doc(u.id), { weeklyXP:0, xp:0, claimedTiers:[] });
  });
  await batch.commit();
  toast("Réinitialisation hebdomadaire effectuée !", "success", "🔁");
}

/* ----------------------------------------------------------------------
   Délégation globale pour les actions data-admin-action ouvrant modales
   (déclarées après ADMIN_ACTIONS pour éviter les références circulaires)
   ---------------------------------------------------------------------- */

/* ----------------------------------------------------------------------
   INITIALISATION
   ---------------------------------------------------------------------- */
(function init(){
  try{
    renderProfileGrid();
  }catch(err){
    console.error("Erreur au chargement de l'écran de connexion :", err);
  }
  document.getElementById("loading-overlay").classList.add("hide");
  try{
    auth.onAuthStateChanged(()=>{ /* état géré manuellement via profils */ });
  }catch(err){
    console.error("Erreur Firebase Auth au démarrage :", err);
  }
})();

// Filet de sécurité : si une erreur non gérée survient n'importe où dans l'appli
// (ex: clé API invalide, règles Firestore, réseau), on force la disparition de
// l'écran de chargement et on affiche un message au lieu de rester bloqué.
window.addEventListener("error", function(e){
  const overlay = document.getElementById("loading-overlay");
  if(overlay && !overlay.classList.contains("hide")) overlay.classList.add("hide");
  console.error("Erreur globale interceptée :", e.error || e.message);
});
window.addEventListener("unhandledrejection", function(e){
  const overlay = document.getElementById("loading-overlay");
  if(overlay && !overlay.classList.contains("hide")) overlay.classList.add("hide");
  console.error("Promesse rejetée non gérée :", e.reason);
  if(typeof toast === "function"){
    const reason = e.reason || {};
    const msg = reason.code === "permission-denied"
      ? "Accès Firestore refusé (vérifie les règles de sécurité)."
      : "Une erreur est survenue : " + (reason.message || reason.code || "erreur inconnue.");
    toast(msg, "error");
  }
});
