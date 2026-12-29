(() => {
'use strict';

const $ = selector => document.querySelector(selector);
const { all, put, remove } = window.HemantaStorage;

let activeWorld = null;

function showEditor(world) {
    activeWorld = world;

    $('#worldGrid').hidden = true;
    $('#worldEditor').hidden = false;
    document.dispatchEvent(new CustomEvent('hemanta-world-opened', { detail: world }));

    $('#worldEditorTitle').textContent = world.name;
    $('#worldName').value = world.name;
    $('#worldTemplate').value = world.template || 'custom';
    $('#worldSize').value = world.size || 'medium';
    $('#worldTime').value = world.time || 'morning';
    $('#worldWeather').value = world.weather || 'clear';

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function closeEditor() {
    activeWorld = null;
    $('#worldEditor').hidden = true;
    document.dispatchEvent(new CustomEvent('hemanta-world-closed'));
    $('#worldGrid').hidden = false;
}

async function openWorld(id) {
    const worlds = await all('projects');
    const world = worlds.find(item => item.id === id);

    if (!world) {
        alert('World not found.');
        return;
    }

    showEditor(world);
}

async function deleteWorld(id) {
    const worlds = await all('projects');
    const world = worlds.find(item => item.id === id);

    if (!world) return;

    if (!confirm(`Delete world "${world.name}"?`)) return;

    await remove('projects', id);

    if (activeWorld?.id === id) closeEditor();

    await window.HemantaStorage.all('projects');
    window.dispatchEvent(new CustomEvent('hemanta-worlds-updated'));

    // Refresh the visible world cards.
    document.dispatchEvent(new CustomEvent('hemanta-refresh-worlds'));
    document.dispatchEvent(new CustomEvent('hemanta-world-settings-saved', { detail: activeWorld }));
}

async function saveWorld() {
    if (!activeWorld) return;

    const name = $('#worldName').value.trim();

    if (!name) {
        alert('Please enter a world name.');
        return;
    }

    if (window.HemantaViewport?.flushWorldSave) {
        await window.HemantaViewport.flushWorldSave();
        const latestWorlds = await all('projects');
        activeWorld = latestWorlds.find(item => item.id === activeWorld.id) || activeWorld;
    }

    activeWorld.name = name;
    activeWorld.template = $('#worldTemplate').value;
    activeWorld.size = $('#worldSize').value;
    activeWorld.time = $('#worldTime').value;
    activeWorld.weather = $('#worldWeather').value;
    activeWorld.updatedAt = Date.now();

    await put('projects', activeWorld);

    $('#worldEditorTitle').textContent = name;

    const toast = $('#toast');
    toast.textContent = 'World settings saved locally';
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2400);

    document.dispatchEvent(new CustomEvent('hemanta-refresh-worlds'));
}

document.addEventListener('click', event => {
    const open = event.target.closest('[data-world-open]');
    const del = event.target.closest('[data-world-delete]');

    if (open) openWorld(open.dataset.worldOpen);
    if (del) deleteWorld(del.dataset.worldDelete);
});

$('#saveWorldSettings').addEventListener('click', saveWorld);
$('#closeWorldEditor').addEventListener('click', closeEditor);
$('#cancelWorldEdit').addEventListener('click', closeEditor);

document.addEventListener('hemanta-refresh-worlds', async () => {
    if (activeWorld) return;

    const grid = $('#worldGrid');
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
        info.textContent = `${world.template || 'Custom'} · ${world.status}`;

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
});

// Public entry point for Manual Director. Uses the same saved-world loader.
window.HemantaWorldEditor = {
    open: openWorld,
    getActive: () => activeWorld
};

})();
