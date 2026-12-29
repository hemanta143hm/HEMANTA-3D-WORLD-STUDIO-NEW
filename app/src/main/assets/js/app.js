(() => {
'use strict';

const { all, put, remove } = window.HemantaStorage;
const $ = selector => document.querySelector(selector);

const titles = {
    dashboard: 'Dashboard',
    assets: 'Asset Library',
    worlds: 'My Worlds',
    characters: 'Characters',
    vehicles: 'Vehicles',
    animation: 'Animation Studio',
    ai: 'AI Video Studio',
    manual: 'Manual Director',
    library: 'My Projects',
    settings: 'Settings'
};

function toast(message) {
    const element = $('#toast');
    if (!element) return;
    element.textContent = message;
    element.classList.add('show');
    setTimeout(() => element.classList.remove('show'), 2400);
}

function go(page) {
    if (!titles[page]) return;

    document.querySelectorAll('.page').forEach(element => {
        element.classList.toggle('active', element.id === 'page-' + page);
    });

    window.HemantaDirectorDock?.(page);

    document.querySelectorAll('.nav-item').forEach(element => {
        element.classList.toggle('active', element.dataset.page === page);
    });

    $('#pageTitle').textContent = titles[page];
    $('#sidebar').classList.remove('open');

    if (page === 'assets') renderAssets();
    if (page === 'worlds') renderWorlds();
    if (page === 'dashboard') renderRecent();
    if (page === 'library') renderProjectLibrary();
    window.HemantaCharacterLibrary?.open(page);

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function category(filename) {
    const name = filename.toLowerCase();

    if (/car|bike|vehicle|bus|truck|train|boat|tractor/.test(name))
        return 'Vehicles';

    if (/tree|grass|rock|flower|plant/.test(name))
        return 'Nature';

    if (/house|building|school|shop|hospital/.test(name))
        return 'Buildings';

    if (/walk|run|dance|anim/.test(name))
        return 'Animations';

    if (/character|human|person/.test(name))
        return 'Characters';

    return 'Objects & Props';
}

async function renderAssets() {
    const grid = $('#assetGrid');
    if (!grid) return;

    try {
        let assets = await all('assets');
        const query = ($('#assetSearch')?.value || '').toLowerCase();
        const filter = $('#assetCategory')?.value || 'all';

        assets = assets.filter(asset =>
            (!query || asset.name.toLowerCase().includes(query)) &&
            (filter === 'all' || asset.category === filter)
        );

        grid.replaceChildren();

        if (!assets.length) {
            grid.innerHTML = '<div class="empty-state">Your library is empty. Import a model to begin.</div>';
            return;
        }

        for (const asset of assets) {
            const card = document.createElement('article');
            card.className = 'asset-card';

            const preview = document.createElement('div');
            preview.className = 'asset-preview';
            preview.textContent = '◇';

            const heading = document.createElement('h3');
            heading.textContent = asset.displayName || asset.name;

            const info = document.createElement('small');
            info.textContent =
                `${asset.category} · ${(asset.size / 1048576).toFixed(2)} MB`;

            const actions = document.createElement('div');
            actions.className = 'asset-actions';
            const categorySelect = document.createElement('select');
            categorySelect.className = 'asset-category-select';
            ['Characters','Objects & Props','Buildings','Nature','Roads & Structures','Vehicles','Animations'].forEach(value => { const option=document.createElement('option'); option.value=value; option.textContent=value; categorySelect.append(option); });
            categorySelect.value = asset.category;
            categorySelect.addEventListener('change', async () => { asset.category=categorySelect.value; await put('assets',asset); await renderAssets(); window.dispatchEvent(new Event('hemanta-assets-updated')); toast('Asset category saved'); });
            const approve = document.createElement('button');
            approve.textContent = asset.approved ? 'Unapprove' : 'Approve';
            approve.addEventListener('click', async () => { asset.approved=!asset.approved; await put('assets',asset); await renderAssets(); window.dispatchEvent(new Event('hemanta-assets-updated')); toast(asset.approved ? 'Asset approved' : 'Approval removed'); });

            const rename = document.createElement('button');
            rename.textContent = 'Rename';
            rename.addEventListener('click', async () => {
                const name = prompt('New display name:', asset.displayName || asset.name);
                if (!name?.trim()) return;

                asset.displayName = name.trim();
                await put('assets', asset);
                renderAssets();
                toast('Asset display name updated');
            });

            const del = document.createElement('button');
            del.textContent = 'Delete';
            del.addEventListener('click', async () => {
                const projects = await all('projects');
                const references = projects.filter(project =>
                    (project.objects || []).some(object => object.assetId === asset.id)
                );

                if (references.length) {
                    toast(`Cannot delete: used in ${references.length} world(s). Remove it from those worlds first.`);
                    return;
                }

                if (!confirm(`Delete ${asset.name}?`)) return;
                await remove('assets', asset.id);
                renderAssets();
                window.dispatchEvent(new Event('hemanta-assets-updated'));
                toast('Asset deleted');
            });

            const addToWorld = document.createElement('button');
            addToWorld.textContent = 'Add to World';
            const extension = asset.name.split('.').pop().toLowerCase();
            const isModel = ['glb', 'gltf'].includes(extension);

            addToWorld.disabled = !isModel;
            if (!isModel) {
                addToWorld.title = 'Only GLB and GLTF models can be added to a world';
            }

            addToWorld.addEventListener('click', async () => {
                try {
                    const viewport = window.HemantaViewport;
                    if (!viewport?.addAssetToWorld) {
                        throw new Error('3D viewport available nahi hai');
                    }
                    await viewport.addAssetToWorld(asset.id);
                    await viewport.flushWorldSave?.();
                    window.dispatchEvent(new Event('hemanta-assets-updated'));
                    toast('Model added to World: ' + asset.name);
                } catch (error) {
                    console.error('Add to World failed:', error);
                    toast(error.message || 'Model add nahi hua');
                }
            });

            actions.append(addToWorld, rename, del, approve);
            card.append(preview, heading, info, categorySelect, actions);
            grid.append(card);
        }
    } catch (error) {
        console.error(error);
        grid.innerHTML =
            '<div class="empty-state">Storage error. Please restart the app.</div>';
    }
}

async function renderWorlds() {
    const grid = $('#worldGrid');
    if (!grid) return;

    const worlds = (await all('projects'))
        .filter(project => project.kind === 'world');

    grid.replaceChildren();

    if (!worlds.length) {
        grid.innerHTML = '<div class="empty-state">No worlds created yet.</div>';
        return;
    }

    worlds.forEach(world => {
        const card = document.createElement('article');
        card.className = 'asset-card';

        const heading = document.createElement('h3');
        heading.textContent = world.name;

        const info = document.createElement('small');
        info.textContent =
            `${world.template || 'Custom'} · ${world.status}`;

        const actions = document.createElement('div');
        actions.className = 'asset-actions';

        const open = document.createElement('button');
        open.textContent = 'Open / Edit';
        open.dataset.worldOpen = world.id;

        const del = document.createElement('button');
        del.textContent = 'Delete';
        del.dataset.worldDelete = world.id;

        actions.append(open, del);
        card.append(heading, info, actions);
        grid.append(card);
    });
}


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

async function renderRecent() {
    const grid = $('#recentProjects');
    if (!grid) return;

    const projects = (await all('projects'))
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 5);

    grid.replaceChildren();

    if (!projects.length) {
        grid.innerHTML =
            '<div class="empty-state">No projects yet. Create your first local project.</div>';
        return;
    }

    projects.forEach(project => {
        const card = document.createElement('div');
        card.className = 'asset-card';
        card.textContent =
            `${project.name} · ${project.kind} · ${project.status}`;
        grid.append(card);
    });
}

async function createProject(kind) {
    const name = prompt(
        kind === 'world' ? 'Enter world name:' : 'Enter project name:',
        kind === 'world' ? 'My New World' : 'My Project'
    );

    if (!name?.trim()) return;

    await put('projects', {
        id: crypto.randomUUID(),
        name: name.trim(),
        kind,
        ...(kind === 'world' ? {
            template: 'village',
            size: 'medium',
            time: 'morning',
            weather: 'clear',
            objects: []
        } : {}),
        createdAt: Date.now(),
        status: 'Draft'
    });

    toast('Project saved locally');

    if (kind === 'world') renderWorlds();
    else renderRecent();
}

async function importAssets(event) {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;

    const batchId = crypto.randomUUID();
    let saved = 0;
    let failed = 0;

    async function saveAsset(file, relativePath, groupId) {
        await put('assets', {
            id: crypto.randomUUID(),
            importBatchId: groupId,
            relativePath: relativePath || file.name,
            name: file.name,
            category: category(file.name),
            mime: file.type || 'application/octet-stream',
            size: file.size,
            blob: file,
            addedAt: Date.now()
        });
        saved++;
    }

    for (const file of files) {
        try {
            const ext = file.name.split('.').pop().toLowerCase();

            if (ext !== 'zip') {
                await saveAsset(file, file.webkitRelativePath || file.name, batchId);
                continue;
            }

            if (!window.fflate?.unzipSync) {
                throw new Error('ZIP library unavailable');
            }

            if (file.size > 100 * 1024 * 1024) {
                throw new Error('ZIP file 100 MB se bada hai');
            }

            const archive = window.fflate.unzipSync(
                new Uint8Array(await file.arrayBuffer())
            );

            const entries = Object.entries(archive)
                .filter(([name]) => !name.endsWith('/') && !name.startsWith('__MACOSX/'));

            if (!entries.length) throw new Error('ZIP package empty hai');

            const totalSize = entries.reduce((sum, [, data]) => sum + data.length, 0);
            if (totalSize > 300 * 1024 * 1024) {
                throw new Error('Extracted ZIP 300 MB se bada hai');
            }

            const zipBatchId = crypto.randomUUID();

            for (const [path, data] of entries) {
                const cleanPath = path.replace(/\\/g, '/');
                const name = cleanPath.split('/').pop();
                if (!name) continue;

                const extension = name.split('.').pop().toLowerCase();
                const mimeTypes = {
                    glb: 'model/gltf-binary',
                    gltf: 'model/gltf+json',
                    bin: 'application/octet-stream',
                    png: 'image/png',
                    jpg: 'image/jpeg',
                    jpeg: 'image/jpeg',
                    webp: 'image/webp'
                };

                const blob = new Blob([data], {
                    type: mimeTypes[extension] || 'application/octet-stream'
                });

                await saveAsset(
                    new File([blob], name, { type: blob.type }),
                    cleanPath,
                    zipBatchId
                );
            }

            console.log('ZIP extracted:', file.name, entries.length, 'files');
        } catch (error) {
            failed++;
            console.error('Asset import failed:', file.name, error);
        }
    }

    event.target.value = '';
    await renderAssets();
    window.dispatchEvent(new Event('hemanta-assets-updated'));

    toast(`${saved} assets imported · ${failed} failed`);
}
function bytesToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk)
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    return btoa(binary);
}
function base64ToBlob(base64, mime) {
    const binary = atob(base64); const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime || 'application/octet-stream' });
}
async function exportBackup() {
    try {
        // Save pending edits in the active world before exporting.
        await window.HemantaViewport?.flushWorldSave?.();

        const projects = await all('projects');
        const assets = await all('assets');
        const settings = await all('settings');
        const packed = [];

        for (const asset of assets) {
            const { blob, ...metadata } = asset;
            packed.push({
                ...metadata,
                blobBase64: blob ? bytesToBase64(await blob.arrayBuffer()) : null
            });
        }

        const data = {
            app: 'HEMANTA 3D WORLD STUDIO',
            version: '2.0.0',
            exportedAt: new Date().toISOString(),
            projects,
            assets: packed,
            settings,
            backupType: 'full-with-binary-assets'
        };

        const url = URL.createObjectURL(
            new Blob([JSON.stringify(data)], { type: 'application/json' })
        );
        const link = document.createElement('a');
        link.href = url;
        link.download = 'HEMANTA_3D_WORLD_STUDIO_FULL_BACKUP.json';
        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(url), 5000);
        toast(`Full backup exported · ${assets.length} assets`);
    } catch (error) {
        console.error('Backup export failed:', error);
        toast('Backup export failed: ' + error.message);
    }
}

async function importBackup(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
        const data = JSON.parse(await file.text());

        if (
            data.app !== 'HEMANTA 3D WORLD STUDIO' ||
            !Array.isArray(data.projects) ||
            !Array.isArray(data.assets) ||
            (data.settings !== undefined && !Array.isArray(data.settings))
        ) {
            throw new Error('Invalid HEMANTA backup file');
        }

        for (const asset of data.assets) {
            if (
                !asset ||
                typeof asset !== 'object' ||
                (asset.blobBase64 !== null &&
                 asset.blobBase64 !== undefined &&
                 typeof asset.blobBase64 !== 'string')
            ) {
                throw new Error('Backup contains invalid asset data');
            }
        }

        if (!confirm(
            `Restore ${data.projects.length} projects and ${data.assets.length} assets? Existing records with matching IDs will be replaced.`
        )) return;

        // Flush current edits before replacing stored records.
        await window.HemantaViewport?.flushWorldSave?.();

        for (const project of data.projects) {
            await put('projects', project);
        }

        for (const asset of data.assets) {
            const { blobBase64, ...metadata } = asset;
            await put('assets', {
                ...metadata,
                blob: blobBase64 ? base64ToBlob(blobBase64, asset.mime) : null
            });
        }

        for (const setting of (data.settings || [])) {
            await put('settings', setting);
        }

        toast('Backup restored. Reloading workspace...');
        setTimeout(() => window.location.reload(), 700);

    } catch (error) {
        console.error('Backup restore failed:', error);
        toast(`Restore failed: ${error.message}`);
    } finally {
        event.target.value = '';
    }
}

/* Dashboard and navigation clicks */
document.addEventListener('click', event => {
    const pageButton = event.target.closest('[data-page]');
    const goButton = event.target.closest('[data-go]');

    if (pageButton) {
        go(pageButton.dataset.page);
        return;
    }

    if (goButton) {
        go(goButton.dataset.go);
    }
});

$('#menuBtn')?.addEventListener('click', () => {
    $('#sidebar').classList.toggle('open');
});

$('#newProject')?.addEventListener('click', () => createProject('project'));
$('#createWorld')?.addEventListener('click', () => createProject('world'));

$('#assetInput')?.addEventListener('change', importAssets);
$('#assetSearch')?.addEventListener('input', renderAssets);
$('#assetCategory')?.addEventListener('change', renderAssets);

$('#graphics')?.addEventListener('change', async event => {
    await put('settings', {
        key: 'graphics',
        value: event.target.value
    });
    toast('Graphics preference saved');
});

$('#exportBackup')?.addEventListener('click', exportBackup);
$('#importBackup')?.addEventListener('change', importBackup);


/* Gemini key setup: Android Keystore-backed storage */
function setupGeminiKeyUI() {
    const overlay = $('#geminiSetupOverlay');
    const input = $('#geminiApiKeyInput');
    const status = $('#geminiKeyStatus');
    const saveButton = $('#geminiTestSave');

    if (!overlay || !input || !status || !saveButton) return;

    const native = window.HemantaNative;
    const show = () => {
        status.textContent = 'API key device par encrypted save hogi.';
        input.value = '';
        overlay.hidden = false;
    };

    if (!native) {
        status.textContent = 'Android app mein key setup available hai. Browser mode mein native secure storage nahi mila.';
        $('#geminiManageKey')?.addEventListener('click', show);
        return;
    }

    if (!native.hasGeminiKey()) show();

    $('#geminiManageKey')?.addEventListener('click', show);
    $('#geminiSkip')?.addEventListener('click', () => {
        overlay.hidden = true;
    });

    saveButton.addEventListener('click', () => {
        const key = input.value.trim();
        if (!key) {
            status.textContent = 'Pehle API key enter karo.';
            return;
        }

        saveButton.disabled = true;
        status.textContent = 'Gemini connection test ho raha hai...';

        try {
            const result = native.testGeminiKey(key);
            if (result !== 'OK') {
                status.textContent = result.replace(/^ERROR:\s*/, 'Connection failed: ');
                return;
            }

            if (!native.saveGeminiKey(key)) {
                status.textContent = 'Encrypted storage mein key save nahi ho payi.';
                return;
            }

            input.value = '';
            status.textContent = 'Gemini API key successfully tested and saved on this device.';
            overlay.hidden = true;
            toast('Gemini API key saved securely');
        } catch (error) {
            status.textContent = 'Setup failed: ' + (error.message || 'Unknown error');
        } finally {
            saveButton.disabled = false;
        }
    });
}

/* Initial dashboard loading */
async function start() {
    try {
        await renderRecent();
        await renderAssets();
        setupGeminiKeyUI();

        const setting = (await all('settings'))
            .find(item => item.key === 'graphics');

        if (setting && $('#graphics')) {
            $('#graphics').value = setting.value;
        }

        console.log('HEMANTA 3D WORLD STUDIO initialized');
    } catch (error) {
        console.error('Studio initialization failed:', error);
        toast('Studio initialization error');
    }
}

start();

})();

document.getElementById('refreshProjectLibrary')?.addEventListener('click', () => renderProjectLibrary());
