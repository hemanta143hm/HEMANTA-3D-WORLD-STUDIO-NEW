from pathlib import Path
import shutil

root = Path("app/src/main/assets")
app = root / "js/app.js"
html = root / "index.html"
ai_html = root / "manual-studio/index.html"
ai_js = root / "manual-studio/js/ai.js"
main_js = root / "manual-studio/js/main.js"
css = root / "styles.css"

files = [app, html, ai_html, ai_js, main_js, css]
for p in files:
    if not p.exists():
        raise SystemExit(f"Missing file: {p}")
    shutil.copy2(p, Path(str(p) + ".before_project_library"))

a = app.read_text()
h = html.read_text()
ah = ai_html.read_text()
aj = ai_js.read_text()
m = main_js.read_text()
c = css.read_text()

# Navigation and page title
if 'data-page="library"' not in h:
    marker = '<button class="nav-item" data-page="settings">'
    if marker not in h:
        raise SystemExit("Sidebar insertion point not found")
    h = h.replace(marker,
        '<button class="nav-item" data-page="library">▣ <span>My Projects</span></button>' + marker, 1)

if 'id="page-library"' not in h:
    marker = '<section class="page" id="page-settings">'
    page = '''
<section class="page" id="page-library">
  <div class="page-intro">
    <div><span class="eyebrow">YOUR CREATION COLLECTION</span>
      <h2>My Projects</h2>
      <p>Saved stories and recorded films. Open, play, rename or delete them.</p>
    </div>
    <button class="secondary" id="refreshProjectLibrary">↻ Refresh</button>
  </div>
  <div class="section-head"><div><span class="eyebrow">AI DIRECTOR</span><h2>Saved Stories</h2></div></div>
  <div class="asset-grid" id="savedStoryGrid"><div class="empty-state">No saved stories yet.</div></div>
  <div class="section-head"><div><span class="eyebrow">VIDEO COLLECTION</span><h2>Saved Films</h2></div></div>
  <div class="asset-grid" id="savedFilmGrid"><div class="empty-state">No saved films yet.</div></div>
</section>
'''
    if marker not in h:
        raise SystemExit("Settings page insertion point not found")
    h = h.replace(marker, page + marker, 1)

# Add library title and refresh route
if "library: 'My Projects'" not in a:
    a = a.replace("settings: 'Settings'", "library: 'My Projects',\n    settings: 'Settings'", 1)

if "if (page === 'library') renderProjectLibrary();" not in a:
    marker = "if (page === 'dashboard') renderRecent();"
    if marker not in a:
        raise SystemExit("Navigation render insertion point not found")
    a = a.replace(marker, marker + "\n    if (page === 'library') renderProjectLibrary();", 1)

# Add persistent library functions
if "window.HemantaProjectLibrary" not in a:
    marker = "async function renderRecent() {"
    code = r'''
function projectLibraryToast(message) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    setTimeout(() => el.classList.remove('show'), 2600);
}

async function renderProjectLibrary() {
    const storiesGrid = $('#savedStoryGrid');
    const filmsGrid = $('#savedFilmGrid');
    if (!storiesGrid || !filmsGrid) return;

    const projects = (await all('projects'))
        .filter(x => x.kind === 'library:story')
        .sort((x,y) => (y.updatedAt || y.createdAt || 0) - (x.updatedAt || x.createdAt || 0));
    const films = (await all('assets'))
        .filter(x => x.category === 'Films' && x.blob)
        .sort((x,y) => (y.addedAt || 0) - (x.addedAt || 0));

    storiesGrid.replaceChildren();
    filmsGrid.replaceChildren();

    if (!projects.length) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.textContent = 'No saved stories yet. Generate a story in Manual Director and tap Save Story.';
        storiesGrid.append(empty);
    }

    for (const story of projects) {
        const card = document.createElement('article');
        card.className = 'asset-card';
        const title = document.createElement('h3');
        title.textContent = story.name || 'Untitled Story';
        const info = document.createElement('small');
        info.textContent = `${(story.scenes || []).length} scenes · Updated ${new Date(story.updatedAt || story.createdAt || Date.now()).toLocaleString()}`;
        const desc = document.createElement('p');
        desc.className = 'hint';
        desc.textContent = story.prompt || 'Saved AI Director story';
        const actions = document.createElement('div');
        actions.className = 'asset-actions';

        const open = document.createElement('button');
        open.textContent = 'View / Edit';
        open.addEventListener('click', () => openSavedStory(story.id));

        const rename = document.createElement('button');
        rename.textContent = 'Rename';
        rename.addEventListener('click', async () => {
            const name = prompt('Story ka naya naam:', story.name || 'Untitled Story');
            if (!name?.trim()) return;
            story.name = name.trim();
            story.updatedAt = Date.now();
            await put('projects', story);
            renderProjectLibrary();
        });

        const del = document.createElement('button');
        del.textContent = 'Delete';
        del.addEventListener('click', async () => {
            if (!confirm(`Delete story "${story.name}"?`)) return;
            await remove('projects', story.id);
            renderProjectLibrary();
            projectLibraryToast('Story deleted');
        });
        actions.append(open, rename, del);
        card.append(title, info, desc, actions);
        storiesGrid.append(card);
    }

    if (!films.length) {
        const empty = document.createElement('div');
        empty.className = 'empty-state';
        empty.textContent = 'No saved films yet. Record a video in Manual Director to save it here.';
        filmsGrid.append(empty);
    }

    for (const film of films) {
        const card = document.createElement('article');
        card.className = 'asset-card';
        const title = document.createElement('h3');
        title.textContent = film.displayName || film.name;
        const info = document.createElement('small');
        info.textContent = `${(film.size / 1048576).toFixed(2)} MB · ${film.mime || 'Video'}`;
        const actions = document.createElement('div');
        actions.className = 'asset-actions';

        const play = document.createElement('button');
        play.textContent = '▶ Play / View';
        play.addEventListener('click', () => playSavedFilm(film.id));

        const rename = document.createElement('button');
        rename.textContent = 'Rename';
        rename.addEventListener('click', async () => {
            const name = prompt('Film ka naya naam:', film.displayName || film.name);
            if (!name?.trim()) return;
            film.displayName = name.trim();
            await put('assets', film);
            renderProjectLibrary();
        });

        const del = document.createElement('button');
        del.textContent = 'Delete';
        del.addEventListener('click', async () => {
            if (!confirm(`Delete film "${film.displayName || film.name}"?`)) return;
            await remove('assets', film.id);
            renderProjectLibrary();
            projectLibraryToast('Film deleted');
        });
        actions.append(play, rename, del);
        card.append(title, info, actions);
        filmsGrid.append(card);
    }
}

async function openSavedStory(id) {
    const story = (await all('projects')).find(x => x.id === id && x.kind === 'library:story');
    if (!story) return projectLibraryToast('Story nahi mili');

    go('manual');
    const frame = document.getElementById('originalManualStudioFrame');
    const load = () => {
        const target = frame?.contentWindow;
        if (typeof target?.loadSavedStory === 'function') {
            target.loadSavedStory(story);
        } else {
            projectLibraryToast('AI Director abhi load ho raha hai. Dobara View / Edit dabao.');
        }
    };
    if (frame?.contentDocument?.readyState === 'complete') load();
    else frame?.addEventListener('load', load, { once: true });
}

function playSavedFilm(id) {
    all('assets').then(items => {
        const film = items.find(x => x.id === id && x.category === 'Films' && x.blob);
        if (!film) return projectLibraryToast('Film file nahi mili');
        const url = URL.createObjectURL(film.blob);
        const overlay = document.createElement('div');
        overlay.className = 'film-viewer-overlay';
        const panel = document.createElement('div');
        panel.className = 'film-viewer-panel';
        const heading = document.createElement('div');
        heading.className = 'film-viewer-heading';
        const title = document.createElement('strong');
        title.textContent = film.displayName || film.name;
        const close = document.createElement('button');
        close.textContent = '✕ Close';
        close.addEventListener('click', () => {
            video.pause();
            URL.revokeObjectURL(url);
            overlay.remove();
        });
        heading.append(title, close);
        const video = document.createElement('video');
        video.controls = true;
        video.playsInline = true;
        video.src = url;
        panel.append(heading, video);
        overlay.append(panel);
        overlay.addEventListener('click', e => {
            if (e.target === overlay) close.click();
        });
        document.body.append(overlay);
        video.play().catch(() => {});
    });
}

window.HemantaProjectLibrary = {
    saveStory: async data => {
        if (!data || !Array.isArray(data.scenes) || !data.scenes.length)
            throw new Error('Story mein scenes nahi hain');
        const id = data.id || crypto.randomUUID();
        const old = (await all('projects')).find(x => x.id === id);
        const record = {
            id,
            kind: 'library:story',
            name: data.name || old?.name || 'My AI Story',
            prompt: data.prompt || '',
            scenes: data.scenes,
            plannedTotal: data.plannedTotal || data.scenes.length,
            createdAt: old?.createdAt || Date.now(),
            updatedAt: Date.now(),
            status: 'Saved'
        };
        await put('projects', record);
        if ($('#page-library')?.classList.contains('active')) renderProjectLibrary();
        projectLibraryToast('Story permanently saved');
        return id;
    },
    saveFilm: async (blob, duration, width, height) => {
        if (!(blob instanceof Blob) || !blob.size) throw new Error('Empty video');
        const ext = blob.type.toLowerCase().includes('mp4') ? 'mp4' : 'webm';
        const stamp = new Date().toISOString().replace(/[:.]/g, '-');
        const record = {
            id: crypto.randomUUID(),
            name: `HEMANTA-Film-${stamp}.${ext}`,
            displayName: `My Film ${new Date().toLocaleString()}`,
            category: 'Films',
            mime: blob.type || `video/${ext}`,
            size: blob.size,
            blob,
            duration: Number(duration) || 0,
            width: Number(width) || 0,
            height: Number(height) || 0,
            addedAt: Date.now()
        };
        await put('assets', record);
        if ($('#page-library')?.classList.contains('active')) renderProjectLibrary();
        projectLibraryToast('Film permanently saved in My Projects');
        return record.id;
    },
    refresh: renderProjectLibrary
};

'''
    if marker not in a:
        raise SystemExit("App.js library function insertion point not found")
    a = a.replace(marker, code + marker, 1)

# Refresh button
if "refreshProjectLibrary" not in a:
    a += "\ndocument.getElementById('refreshProjectLibrary')?.addEventListener('click', () => renderProjectLibrary());\n"

# AI save button
if 'id="textVideoSaveStory"' not in ah:
    marker = '<button type="button" id="textVideoStop" disabled>■ Stop</button>'
    if marker not in ah:
        raise SystemExit("AI story button insertion point not found")
    ah = ah.replace(marker, marker + '\n          <button type="button" id="textVideoSaveStory">💾 Save Story</button>', 1)

# AI story save/reopen bridge
if 'window.loadSavedStory' not in aj:
    marker = 'window.getScenes=()=>scenes;'
    code = r'''
window.loadSavedStory = saved => {
 if (!saved || !Array.isArray(saved.scenes)) return;
 scenes = JSON.parse(JSON.stringify(saved.scenes));
 prompt_ = saved.prompt || '';
 plannedTotal = saved.plannedTotal || scenes.length;
 const input = $('textVideoPrompt');
 if (input) input.value = prompt_;
 render();
 status(`Saved story opened: ${scenes.length} scenes. Edit or continue your story.`);
};
const saveStoryButton = $('textVideoSaveStory');
if (saveStoryButton) saveStoryButton.addEventListener('click', async () => {
 try {
  if (!scenes.length) return status('Pehle Generate Story karo.');
  const parentLibrary = window.parent?.HemantaProjectLibrary;
  if (!parentLibrary?.saveStory) return status('Project Library connection available nahi hai.');
  saveStoryButton.disabled = true;
  const name = prompt('Story ka naam:', prompt_?.slice(0, 48) || 'My AI Story');
  if (!name?.trim()) return;
  await parentLibrary.saveStory({
   name: name.trim(),
   prompt: prompt_,
   scenes: JSON.parse(JSON.stringify(scenes)),
   plannedTotal
  });
  status('Story permanently My Projects mein save ho gayi.');
 } catch (error) {
  status('Story save failed: ' + error.message);
 } finally {
  saveStoryButton.disabled = false;
 }
});
'''
    if marker not in aj:
        raise SystemExit("AI JS save insertion point not found")
    aj = aj.replace(marker, code + marker, 1)

# Save every recorded film to IndexedDB as well as existing Downloads export
if 'saveFilm(blob, duration, width, height)' not in m:
    marker = '   if(blob.size){\n    const url=URL.createObjectURL(blob);'
    replacement = '''   if(blob.size){
    try {
     const library = window.parent?.HemantaProjectLibrary;
     if (library?.saveFilm) {
      await library.saveFilm(blob, duration, width, height);
     }
    } catch (saveError) {
     console.error("Permanent film library save failed:", saveError);
     msg("Video download hoga, lekin Library save fail hua: " + saveError.message);
    }
    const url=URL.createObjectURL(blob);'''
    if marker not in m:
        raise SystemExit("Recording save insertion point not found")
    m = m.replace(marker, replacement, 1)

# Add film playback overlay styles
if '.film-viewer-overlay' not in c:
    c += r'''

/* My Projects: saved film viewer */
.film-viewer-overlay{position:fixed;inset:0;z-index:9999;background:#030712eF;display:grid;place-items:center;padding:16px}
.film-viewer-panel{width:min(100%,960px);max-height:94vh;overflow:auto;background:#111b2b;border:1px solid var(--line);border-radius:16px;padding:14px}
.film-viewer-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px}
.film-viewer-heading button{background:#26364d;color:white;border:1px solid var(--line);padding:9px 13px;border-radius:8px}
.film-viewer-panel video{display:block;width:100%;max-height:75vh;background:#000;border-radius:10px}
'''

# Write patched files
for p, value in [(app,a),(html,h),(ai_html,ah),(ai_js,aj),(main_js,m),(css,c)]:
    p.write_text(value)

print("Stories + Films Project Library integrated.")
print("Character Store and original 24 characters were not modified.")
