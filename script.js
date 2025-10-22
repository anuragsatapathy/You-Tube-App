const API_KEY = 'AIzaSyDvfa8DTUI-ZooZXn7C-Kkn2LoDx56aI6Y';

function extractVideoId(url) {
  if (!url) return null;
  const patterns = [
    /v=([a-zA-Z0-9_-]{11})/,
    /youtu\.be\/([a-zA-Z0-9_-]{11})/,
    /shorts\/([a-zA-Z0-9_-]{11})/,
    /embed\/([a-zA-Z0-9_-]{11})/
  ];
  for (let p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  const parts = url.split('/');
  const last = parts.pop() || parts.pop();
  if (last && last.length === 11) return last;
  return null;
}

function ytWatchUrl(id) { return `https://www.youtube.com/watch?v=${id}`; }
function ytEmbedUrl(id) { return `https://www.youtube.com/embed/${id}`; }
function thumbFor(id) { return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`; }

function saveDownload(item){
  if(!confirm(`Do you want to save "${item.title}" to Downloads?`)) return false;
  const arr = JSON.parse(localStorage.getItem('downloads')||'[]');
  if(!arr.find(x=>x.id===item.id)){
    arr.unshift(item);
    localStorage.setItem('downloads', JSON.stringify(arr));
  }
  return true;
}

function loadDownloads(){ return JSON.parse(localStorage.getItem('downloads')||'[]'); }
function clearDownloads(){ localStorage.removeItem('downloads'); }

function escapeHtml(s){
  if(!s) return '';
  return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
}

if(document.getElementById('searchBtn')){
  const input=document.getElementById('searchInput');
  const resultsContainer=document.getElementById('resultsContainer');

  document.querySelectorAll('.chip').forEach(chip=>{
    chip.addEventListener('click',()=>{ input.value=chip.textContent; document.getElementById('searchBtn').click(); });
  });

  document.getElementById('searchBtn').addEventListener('click',async()=>{
    const query=input.value.trim();
    resultsContainer.innerHTML='';
    if(!query){ resultsContainer.innerHTML='<p class="hint">Please enter a keyword or paste a YouTube link.</p>'; return; }

    if(query.includes('youtube.com')||query.includes('youtu.be')){
      const id=extractVideoId(query);
      if(!id){ resultsContainer.innerHTML='<p class="hint">Invalid YouTube URL.</p>'; return; }
      renderResults([{id, title:'Pasted Video', channelTitle:'YouTube', thumbnail:thumbFor(id)}]);
      return;
    }

    if(!API_KEY||API_KEY==='YOUR_API_KEY_HERE'){
      resultsContainer.innerHTML='<p class="hint">No API key detected. Put your YouTube Data API key in script.js to enable real search.</p>';
      return;
    }

    resultsContainer.innerHTML=`<p class="hint">Searching for "${escapeHtml(query)}" ...</p>`;

    try{
      const url=`https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=12&q=${encodeURIComponent(query)}&key=${API_KEY}`;
      const resp=await fetch(url);
      if(!resp.ok) throw new Error(`API error ${resp.status}`);
      const data=await resp.json();
      const videos=(data.items||[]).map(it=>({
        id: it.id.videoId,
        title: it.snippet.title,
        channelTitle: it.snippet.channelTitle,
        thumbnail: it.snippet.thumbnails?.medium?.url || thumbFor(it.id.videoId)
      }));
      if(videos.length===0) resultsContainer.innerHTML=`<p class="hint">No results for "${escapeHtml(query)}".</p>`;
      else renderResults(videos);
    }catch(err){
      console.error(err);
      resultsContainer.innerHTML=`<p class="hint">Search failed. Check API key and quota. (${escapeHtml(err.message)})</p>`;
    }
  });
}

function renderResults(list){
  const grid=document.createElement('div');
  grid.className='grid';
  list.forEach(v=>{
    const card=document.createElement('div');
    card.className='result-card';
    card.innerHTML=`
      <img class="result-thumb" src="${v.thumbnail}" alt="${escapeHtml(v.title)}" />
      <div class="result-meta">
        <div>
          <p class="result-title">${escapeHtml(v.title)}</p>
          <p class="result-sub">${escapeHtml(v.channelTitle)}</p>
        </div>
        <div class="result-actions">
          <button class="btn play" data-id="${v.id}" data-title="${escapeHtml(v.title)}">Play</button>
          <button class="btn primary" data-id="${v.id}" data-title="${escapeHtml(v.title)}">Download</button>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });

  const container=document.getElementById('resultsContainer');
  container.innerHTML='';
  container.appendChild(grid);

  grid.querySelectorAll('.btn.play').forEach(btn=>{
    btn.addEventListener('click',()=>{
      localStorage.setItem('currentVideo',JSON.stringify({id:btn.dataset.id,title:btn.dataset.title}));
      window.location.href='player.html';
    });
  });

  grid.querySelectorAll('.btn.primary').forEach(btn=>{
    btn.addEventListener('click',()=>{
      const item={
        id:btn.dataset.id,
        title:btn.dataset.title,
        thumbnail: thumbFor(btn.dataset.id),
        url: ytWatchUrl(btn.dataset.id),
        savedAt: new Date().toISOString()
      };
      if(saveDownload(item)){
        btn.textContent='Saved';
        setTimeout(()=>btn.textContent='Download',1200);
      }
    });
  });
}

if(document.getElementById('videoPlayer')){
  const playerDiv=document.getElementById('videoPlayer');
  const titleEl=document.getElementById('videoTitle');
  const metaEl=document.getElementById('videoMeta');
  const openOnYTBtn=document.getElementById('openOnYT');
  const downloadBtn=document.getElementById('downloadBtn');
  const current=JSON.parse(localStorage.getItem('currentVideo')||'null');

  if(!current){
    playerDiv.innerHTML=`<div style="padding:40px;text-align:center;color:#666">No video selected.</div>`;
    titleEl.textContent='No video selected';
    if(downloadBtn) downloadBtn.disabled=true;
  }else{
    playerDiv.innerHTML=`<iframe src="${ytEmbedUrl(current.id)}" allowfullscreen></iframe>`;
    titleEl.textContent=current.title;
    metaEl.textContent=`Video ID: ${current.id}`;

    openOnYTBtn.addEventListener('click',()=>window.open(ytWatchUrl(current.id),'_blank'));

    if(downloadBtn){
      downloadBtn.addEventListener('click',()=>{
        const item={id:current.id,title:current.title,thumbnail:thumbFor(current.id),url:ytWatchUrl(current.id),savedAt:new Date().toISOString()};
        if(saveDownload(item)){
          downloadBtn.textContent='Saved';
          setTimeout(()=>downloadBtn.textContent='Add to Downloads',1200);
        }
      });
    }
  }
}


if(document.getElementById('downloadList')){
  const container=document.getElementById('downloadList');
  function render(){
    const items=loadDownloads();
    container.innerHTML='';
    if(!items || items.length===0){ container.innerHTML='<p class="hint">No downloads yet.</p>'; return; }
    items.forEach(item=>{
      const card=document.createElement('div');
      card.className='card-small';
      card.innerHTML=`
        <img src="${item.thumbnail}" />
        <div class="meta">
          <div style="font-weight:700;color:var(--title)">${escapeHtml(item.title)}</div>
          <div class="card-actions">
            <button class="btn play" data-id="${item.id}">Play</button>
            <button class="btn remove" data-id="${item.id}">Remove</button>
          </div>
        </div>
      `;
      container.appendChild(card);
    });


    container.querySelectorAll('.btn.play').forEach(btn=>{
      btn.addEventListener('click',()=>{
        const item=items.find(x=>x.id===btn.dataset.id);
        if(item) { localStorage.setItem('currentVideo',JSON.stringify(item)); window.location.href='player.html'; }
      });
    });

   
    container.querySelectorAll('.btn.remove').forEach(btn=>{
      btn.addEventListener('click',()=>{
        if(!confirm('Are you sure you want to remove this video from Downloads?')) return;
        const idx=items.findIndex(x=>x.id===btn.dataset.id);
        if(idx>-1){ items.splice(idx,1); localStorage.setItem('downloads',JSON.stringify(items)); render(); }
      });
    });
  }
  render();
}
