const $ = (id) => document.getElementById(id);

let installPrompt = null;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  if ($("installApp")) $("installApp").hidden = false;
});
if ($("installApp")) {
  $("installApp").addEventListener("click", async () => {
    if (!installPrompt) return;
    try {
      installPrompt.prompt();
      await installPrompt.userChoice;
    } catch (error) {
      console.warn("App install prompt was unavailable:", error);
    }
    installPrompt = null;
    $("installApp").hidden = true;
  });
}
window.addEventListener("appinstalled", () => {
  if ($("installApp")) $("installApp").hidden = true;
});
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

$("year").textContent = new Date().getFullYear();
$("menu").addEventListener("click", () => {
  const open = $("nav").classList.toggle("open");
  $("menu").setAttribute("aria-expanded", open);
});
document.querySelectorAll("#nav a").forEach((link) => link.addEventListener("click", () => {
  $("nav").classList.remove("open");
  $("menu").setAttribute("aria-expanded", "false");
}));


function setStatus(id, message) { $(id).textContent = message; }

const demoPinKey = "sbwf_owner_demo_pin";
const memberInviteKey = "sbwf_member_invite_code";
const walletKey = "sbwf_demo_wallet";
let adminUnlocked = false;
const incidentReports = [];

function setForumAccess(access) {
  sessionStorage.setItem("sbwf_member_access", access ? "granted" : "locked");
  $("memberGate").hidden = access;
  $("forumArea").hidden = !access;
  if (!access) document.querySelectorAll(".forum-room").forEach((room) => room.hidden = true);
}

$("inviteForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const configuredCode = localStorage.getItem(memberInviteKey);
  if (!configuredCode) {
    setStatus("inviteStatus", "No member invite code is configured. Ask the owner to set one in the admin wallet console.");
    return;
  }
  if ($("inviteCode").value === configuredCode) {
    $("inviteCode").value = "";
    setForumAccess(true);
    setStatus("inviteStatus", "Member forum access granted for this browser session.");
  } else {
    setStatus("inviteStatus", "The invite code is not valid.");
  }
});

$("memberLogout").addEventListener("click", () => setForumAccess(false));

function renderIncidentQueue() {
  const queue = $("incidentQueue");
  queue.replaceChildren();
  if (incidentReports.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "No reports in this page session.";
    queue.append(empty);
    return;
  }

  incidentReports.forEach((report) => {
    const card = document.createElement("article");
    card.className = "incident-card";
    const heading = document.createElement("h4");
    heading.textContent = `${report.id} · ${report.type}`;
    const details = document.createElement("p");
    details.textContent = `${report.country} · ${report.date} · ${report.summary}`;
    const status = document.createElement("select");
    status.setAttribute("aria-label", `Moderation status for ${report.id}`);
    ["Needs review","Follow-up recommended","Member directed to local authorities","Closed"].forEach((value) => {
      const option = new Option(value, value);
      option.selected = report.status === value;
      status.add(option);
    });
    status.addEventListener("change", () => { report.status = status.value; });
    card.append(heading, details, status);
    queue.append(card);
  });
}

$("incidentForm").addEventListener("submit", (event) => {
  event.preventDefault();
  if (sessionStorage.getItem("sbwf_member_access") !== "granted") {
    setForumAccess(false);
    return setStatus("incidentStatus", "Enter a valid member invite before submitting a report.");
  }
  const summary = $("incidentSummary").value.trim();
  if (summary.length < 20) {
    return setStatus("incidentStatus", "Please provide a brief summary of at least 20 characters.");
  }
  const report = {
    id:`SBWF-${Date.now().toString(36).toUpperCase()}`,
    type:$("incidentType").value,
    country:$("incidentCountry").value.trim(),
    date:$("incidentDate").value,
    summary,
    status:"Needs review"
  };
  incidentReports.unshift(report);
  $("incidentForm").reset();
  setStatus("incidentStatus", `Demo report ${report.id} entered in this page’s temporary moderation queue. No authority was contacted.`);
  if (adminUnlocked) renderIncidentQueue();
});

$("incidentDate").max = new Date().toISOString().slice(0,10);

document.querySelectorAll(".forum-open").forEach((button) => {
  button.addEventListener("click", () => {
    $("forumRoom").hidden = false;
    $("forumRoomTitle").textContent = `${button.dataset.forum} Member Forum`;
    const posts = loadLocal(`sbwf_forum_${button.dataset.forum}`, []);
    $("forumPosts").innerHTML = posts.map((post) => `<p><b>${escapeHtml(post.name)} · Pending review</b>${escapeHtml(post.text)}</p>`).join("") || "<p>No posts yet.</p>";
  });
});

$("forumPostForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const text = $("forumPost").value.trim();
  if (!text) return;
  const title = $("forumRoomTitle").textContent.replace(" Member Forum","");
  const key = `sbwf_forum_${title}`;
  const posts = loadLocal(key, []);
  const profile = loadLocal("sbwf_profile", {});
  posts.unshift({name:profile.name || "Member",text});
  saveLocal(key, posts.slice(0,100));
  $("forumPost").value = "";
  $("forumPosts").innerHTML = posts.map((post) => `<p><b>${escapeHtml(post.name)} · Pending review</b>${escapeHtml(post.text)}</p>`).join("");
});

let radioStations = [];

const fallbackRadioStations = [
  {name:"BBC World Service",url:"https://stream.live.vc.bbcmedia.co.uk/bbc_world_service",homepage:"https://www.bbc.com/sounds/play/live:bbc_world_service",country:"GB"},
  {name:"NPR News",url:"https://npr-edge.streamguys1.com/live.mp3",homepage:"https://www.npr.org/",country:"US"},
  {name:"WNYC 93.9 FM",url:"https://fm939.wnyc.org/wnycfm-web",homepage:"https://www.wnyc.org/",country:"US"}
];

function renderRadioStations(stations) {
  radioStations = stations.filter((station) =>
    station && station.name && station.url_resolved && !/^(http:\/\/127|http:\/\/localhost)/.test(station.url_resolved)
  ).slice(0,20);
  if (radioStations.length === 0) radioStations = fallbackRadioStations;

  $("radioStation").replaceChildren();
  radioStations.forEach((station, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = `${station.name}${station.country ? ` · ${station.country}` : ""}`;
    $("radioStation").append(option);
  });
  selectRadioStation();
}

function selectRadioStation() {
  const station = radioStations[Number($("radioStation").value)] || radioStations[0];
  if (!station) return;
  const streamUrl = station.url_resolved || station.url;
  $("radioPlayer").removeAttribute("src");
  $("radioSource").href = station.homepage || station.url || "#";
  $("radioSource").style.pointerEvents = station.homepage || station.url ? "auto" : "none";
  $("radioStatus").textContent = `${station.name} selected. Choose LISTEN LIVE to start.`;
  $("radioPlay").dataset.streamUrl = streamUrl || "";
  loadIcecastPublicStats(streamUrl, station);
}

function parseIcecastLegacyStats(data) {
  let stats = data;

  if (Array.isArray(stats)) {
    stats = stats.find((item) => item && typeof item === "object" && item.icestats) || stats[1] || stats[0];
  }
  if (stats && stats.icestats) stats = stats.icestats;

  if (!stats || typeof stats !== "object") return null;

  let sources = stats.source;
  if (Array.isArray(sources)) return sources;
  if (sources && typeof sources === "object") {
    return Object.entries(sources).map(([mount, source]) =>
      source && typeof source === "object" ? {mount, ...source} : {mount}
    );
  }
  return [];
}

function findIcecastMount(stats, streamUrl) {
  if (!streamUrl) return null;
  const stream = new URL(streamUrl);
  const mount = stream.pathname.replace(/\/+$/, "") || "/";

  return stats.find((source) => {
    const listenUrl = source.listenurl || source.listen_url;
    if (listenUrl) {
      try {
        return new URL(listenUrl).pathname.replace(/\/+$/, "") === mount;
      } catch {
        return false;
      }
    }
    const sourceMount = String(source.mount || "");
    return sourceMount === mount || sourceMount === stream.pathname;
  }) || (stats.length === 1 ? stats[0] : null);
}

function parseIcecastStatsXml(text) {
  const document = new DOMParser().parseFromString(text, "application/xml");
  if (document.querySelector("parsererror")) return [];

  return Array.from(document.querySelectorAll("source")).map((source) => {
    const values = {};
    Array.from(source.children).forEach((child) => {
      values[child.localName || child.tagName] = child.textContent.trim();
    });
    const mount = source.getAttribute("mount");
    if (mount) values.mount = mount;
    return values;
  });
}

async function loadIcecastPublicStats(streamUrl, station) {
  if (!streamUrl) return;

  try {
    const stream = new URL(streamUrl);
    if (!["http:", "https:"].includes(stream.protocol)) return;
    const endpoints = [
      new URL("/admin/publicstats.json", stream.origin),
      new URL("/status-json.xsl", stream.origin)
    ];

    let sources = null;
    for (const endpoint of endpoints) {
      try {
        const response = await fetch(endpoint.href, {cache:"no-store", credentials:"omit"});
        if (!response.ok) continue;

        const contentType = response.headers.get("content-type") || "";
        sources = contentType.includes("json")
          ? parseIcecastLegacyStats(await response.json())
          : parseIcecastStatsXml(await response.text());
        if (sources && sources.length) break;
      } catch {
        // Try the compatibility endpoint next.
      }
    }

    if (!sources) return;
    const source = findIcecastMount(sources, streamUrl);
    if (!source) return;

    const hasListeners = source.listeners !== undefined && source.listeners !== null && String(source.listeners).trim() !== "";
    const listeners = hasListeners ? Number(source.listeners) : NaN;
    const title = source["display-title"] || source.title || source.yp_currently_playing;
    const details = [
      Number.isFinite(listeners) && listeners >= 0 ? `${listeners} listener${listeners === 1 ? "" : "s"}` : "",
      title ? `Now: ${title}` : ""
    ].filter(Boolean).join(" · ");
    if (details && $("radioPlay").dataset.streamUrl === streamUrl) {
      $("radioStatus").textContent = `${station.name} selected. ${details}`;
    }
  } catch {
    // The public Radio Browser directory remains usable when a station does not expose public stats.
  }
}

async function loadPublicRadio() {
  const region = $("radioRegion").value;
  setStatus("radioStatus", "Loading public radio stations…");
  $("radioStation").replaceChildren(new Option("Loading stations…",""));
  const params = new URLSearchParams({
    limit:"20",
    hidebroken:"true",
    order:"clickcount",
    reverse:"true",
    tag:"news"
  });
  if (region !== "worldwide") params.set("countrycode", region);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(`https://de1.api.radio-browser.info/json/stations/search?${params}`, {signal:controller.signal});
    if (!response.ok) throw new Error(`Radio directory returned ${response.status}`);
    const stations = await response.json();
    if (!Array.isArray(stations) || stations.length === 0) throw new Error("No public stations returned");
    renderRadioStations(stations);
    setStatus("radioStatus", `Loaded public stations for ${region === "worldwide" ? "worldwide" : region}.`);
  } catch {
    renderRadioStations(fallbackRadioStations);
    setStatus("radioStatus", "The live directory could not be reached. Showing a small public fallback selection.");
  } finally {
    clearTimeout(timeout);
  }
}

$("radioRegion").addEventListener("change", loadPublicRadio);
$("radioStation").addEventListener("change", selectRadioStation);
$("radioPlay").addEventListener("click", () => {
  const streamUrl = $("radioPlay").dataset.streamUrl;
  if (!streamUrl) return setStatus("radioStatus", "No playable station URL is available.");
  $("radioPlayer").src = streamUrl;
  const playPromise = $("radioPlayer").play();
  if (playPromise) {
    playPromise.catch(() => setStatus("radioStatus", "The station did not start. Use the audio player controls or try another station."));
  }
});
loadPublicRadio();

const publicNewsRegions = {
  worldwide:{hl:"en-US",gl:"US",ceid:"US:en",label:"Worldwide"},
  ng:{hl:"en-NG",gl:"NG",ceid:"NG:en",label:"Nigeria"},
  gh:{hl:"en-GH",gl:"GH",ceid:"GH:en",label:"Ghana"},
  gb:{hl:"en-GB",gl:"GB",ceid:"GB:en",label:"United Kingdom"},
  us:{hl:"en-US",gl:"US",ceid:"US:en",label:"United States"},
  ca:{hl:"en-CA",gl:"CA",ceid:"CA:en",label:"Canada"}
};

function createNewsCard(item) {
  const card = document.createElement("article");
  const meta = document.createElement("small");
  meta.textContent = item.meta;
  const title = document.createElement("h3");
  title.textContent = item.title;
  const text = document.createElement("p");
  text.textContent = item.text;
  card.append(meta, title, text);
  if (item.url) {
    const link = document.createElement("a");
    link.className = "source-link";
    link.href = item.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "OPEN PUBLIC SOURCE ↗";
    card.append(link);
  }
  return card;
}

async function loadPublicNews() {
  const regionKey = $("newsRegion").value;
  const region = publicNewsRegions[regionKey];
  setStatus("newsStatus", `Loading public EiYE-related news for ${region.label}…`);
  $("newsFeed").replaceChildren();

  const query = encodeURIComponent('(EiYE OR "Eiye fraternity" OR "Eiye confraternity") when:14d');
  const rssUrl = `https://news.google.com/rss/search?q=${query}&hl=${region.hl}&gl=${region.gl}&ceid=${region.ceid}`;
  const proxyUrl = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(rssUrl)}&count=9`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(proxyUrl, {signal:controller.signal});
    if (!response.ok) throw new Error(`News feed returned ${response.status}`);
    const data = await response.json();
    if (data.status !== "ok" || !Array.isArray(data.items) || data.items.length === 0) {
      throw new Error("No public items returned");
    }

    data.items.forEach((item) => {
      const source = item.author ? String(item.author).replace(/<[^>]*>/g,"") : "Public news source";
      const date = item.pubDate ? new Date(item.pubDate) : null;
      const dateText = date && !Number.isNaN(date.valueOf()) ? date.toLocaleDateString() : "Recent";
      $("newsFeed").append(createNewsCard({
        meta:`${dateText} · ${source}`,
        title:String(item.title || "Public news update").replace(/<[^>]*>/g,""),
        text:String(item.description || "Open the original source for details and attribution.")
          .replace(/<[^>]*>/g," ")
          .replace(/\s+/g," ")
          .trim()
          .slice(0,220),
        url:item.link
      }));
    });
    setStatus("newsStatus", `Showing public EiYE-related search results for ${region.label}. Verify every item at the original source.`);
  } catch {
    const fallback = [
      {meta:"PUBLIC SOURCE DIRECTORY · EDITORIAL",title:"Public source verification",text:"Live search is temporarily unavailable. Use established news archives and official public records, and verify dates and attribution."},
      {meta:"PUBLIC SOURCE DIRECTORY · COMMUNITY",title:"Community programme sources",text:"Look for public statements, local reporting and institutional records rather than private-group posts or unverified claims."},
      {meta:"PUBLIC SOURCE DIRECTORY · SAFETY",title:"Responsible reporting",text:"Avoid publishing private identities or personal information. Clearly distinguish reporting, opinion and community announcements."}
    ];
    fallback.forEach((item) => $("newsFeed").append(createNewsCard(item)));
    setStatus("newsStatus", `The live public feed could not be reached. Showing source-review guidance for ${region.label}.`);
  } finally {
    clearTimeout(timeout);
  }
}

$("newsRegion").addEventListener("change", loadPublicNews);
$("newsRefresh").addEventListener("click", loadPublicNews);
loadPublicNews();

if ("speechSynthesis" in window) {
  $("speak").addEventListener("click", () => {
    window.speechSynthesis.cancel();
    const text = $("script").value.trim();
    if (!text) return setStatus("voiceStatus", "Enter a presenter script first.");
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = $("voiceLang").value;
    const voices = window.speechSynthesis.getVoices();
    const preferredGender = $("voiceType").value;
    const matching = voices.filter((voice) => voice.lang.toLowerCase().startsWith(utterance.lang.slice(0,2).toLowerCase()));
    const genderMatch = matching.find((voice) => (preferredGender === "male" ? /male|david|mark|daniel/i : /female|zira|susan|samantha|karen/i).test(voice.name));
    if (genderMatch) utterance.voice = genderMatch;
    utterance.rate = .92;
    utterance.onstart = () => { setStatus("voiceStatus", "Presenter is speaking…"); document.querySelector(".onair").textContent = "● ON AIR"; };
    utterance.onend = () => { setStatus("voiceStatus", "Presentation complete."); document.querySelector(".onair").textContent = "● READY"; };
    utterance.onerror = () => setStatus("voiceStatus", "The browser could not play this voice.");
    window.speechSynthesis.speak(utterance);
  });
  $("stop").addEventListener("click", () => {
    window.speechSynthesis.cancel();
    setStatus("voiceStatus", "Presentation stopped.");
    document.querySelector(".onair").textContent = "● READY";
  });
}

function loadLocal(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; }
}
function saveLocal(key, value) { localStorage.setItem(key, JSON.stringify(value)); }

$("adminWalletForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const enteredPin = $("adminPass").value;
  const savedPin = localStorage.getItem(demoPinKey);
  if (!savedPin) {
    if (enteredPin.length < 6) {
      setStatus("walletStatus", "Choose a demo PIN with at least 6 characters.");
      return;
    }
    localStorage.setItem(demoPinKey, enteredPin);
  } else if (enteredPin !== savedPin) {
    setStatus("walletStatus", "The admin demo PIN is not valid.");
    return;
  }
  adminUnlocked = true;
  $("adminPass").value = "";
  $("adminWallet").hidden = false;
  renderIncidentQueue();
  const wallet = loadLocal(walletKey, {balance:0,currency:"USD"});
  $("walletBalance").value = wallet.balance || 0;
  $("walletCurrency").value = wallet.currency || "USD";
  $("memberInviteCode").value = localStorage.getItem(memberInviteKey) || "";
  setStatus("walletStatus", "Demo owner console unlocked. No real funds are connected.");
});

$("saveWallet").addEventListener("click", () => {
  if (!adminUnlocked) return setStatus("walletStatus", "Unlock the owner console first.");
  const wallet = {
    balance:Number($("walletBalance").value || 0),
    currency:$("walletCurrency").value,
    updatedAt:new Date().toISOString()
  };
  saveLocal(walletKey, wallet);
  const inviteCode = $("memberInviteCode").value.trim();
  if (inviteCode) localStorage.setItem(memberInviteKey, inviteCode);
  else localStorage.removeItem(memberInviteKey);
  setStatus("walletStatus", `Demo record saved: ${wallet.balance.toFixed(2)} ${wallet.currency}. Invite code ${inviteCode ? "updated" : "cleared"}.`);
});

setForumAccess(sessionStorage.getItem("sbwf_member_access") === "granted");

const profile = loadLocal("sbwf_profile", {});
$("profileName").value = profile.name || "";
$("profileCountry").value = profile.country || "";
$("profileBio").value = profile.bio || "";
$("profileForm").addEventListener("submit", (event) => {
  event.preventDefault();
  saveLocal("sbwf_profile", {name:$("profileName").value.trim(), country:$("profileCountry").value.trim(), bio:$("profileBio").value.trim()});
  setStatus("profileStatus", "Profile saved on this device.");
});

const messages = loadLocal("sbwf_messages", [
  {name:"SBWF Community Desk",text:"Welcome to the public community discussion room.",time:"Pinned"}
]);
function renderMessages() {
  $("chatFeed").innerHTML = messages.map((message) => `<p><b>${escapeHtml(message.name)} · ${escapeHtml(message.time)}</b>${escapeHtml(message.text)}</p>`).join("");
}
function escapeHtml(value) { const node = document.createElement("div"); node.textContent = value; return node.innerHTML; }
renderMessages();
$("chatForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const profileName = $("profileName").value.trim();
  if (!profileName) return setStatus("chatStatus", "Save a display name in Member profile first.");
  const text = $("chatMessage").value.trim();
  if (!text) return setStatus("chatStatus", "Enter a community update first.");
  messages.push({name:profileName,text,time:"Pending review"});
  saveLocal("sbwf_messages", messages);
  $("chatMessage").value = "";
  renderMessages();
  setStatus("chatStatus", "Your post is saved locally and marked for review.");
});

$("intakeForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const submission = {
    id: Date.now(),
    category:$("intakeCategory").value,
    subject:$("intakeSubject").value.trim(),
    country:$("intakeCountry").value.trim(),
    contact:$("intakeContact").value.trim(),
    details:$("intakeDetails").value.trim(),
    consent:$("intakeConsent").checked,
    consentToPublish:$("intakeConsent").checked,
    status:"pending",
    sensitiveFlag:/\b(threat|weapon|gun|bomb|kidnap|drug|violence|harass)\b/i.test($("intakeSubject").value+" "+$("intakeDetails").value),
    moderatorNote:"",
    submittedAt:new Date().toISOString(),
    createdAt:new Date().toISOString()
  };
  const submissions = loadLocal("sbwf_submissions", []);
  submissions.unshift(submission);
  saveLocal("sbwf_submissions", submissions.slice(0,20));
  const reviewQueue = loadLocal("sbwfLocalIntakes", []);
  reviewQueue.unshift(submission);
  saveLocal("sbwfLocalIntakes", reviewQueue.slice(0,20));
  $("intakeForm").reset();
  setStatus("intakeStatus", "Saved for review on this device. This demo has not sent the enquiry to a live service.");
});

const toTop = $("toTop");
window.addEventListener("scroll", () => toTop.classList.toggle("visible", window.scrollY > 700), {passive:true});
toTop.addEventListener("click", () => window.scrollTo({top:0,behavior:"smooth"}));
