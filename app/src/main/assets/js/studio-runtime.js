(() => {
'use strict';
const $ = id => document.getElementById(id);
const store = window.HemantaStorage;
const viewport = () => window.HemantaViewport;
const toast = message => { const el=$('toast'); if(!el)return; el.textContent=message; el.classList.add('show'); setTimeout(()=>el.classList.remove('show'),2300); };
const getAsset = async id => (await store.all('assets')).find(a=>a.id===id);
let moveTimer = null;
let recorder = null;
let recordedChunks = [];
let timelineStop = false;
let spawnedVehicle = null;
let vehicleProfile = null;

async function refreshAssetSelectors() {
 const assets = await store.all('assets');
 const fill = (id, category, placeholder) => { const el=$(id); if(!el)return; const old=el.value; el.replaceChildren(); const empty=document.createElement('option'); empty.value=''; empty.textContent=placeholder; el.append(empty); assets.filter(a=>a.category===category).forEach(a=>{const o=document.createElement('option');o.value=a.id;o.textContent=a.name;el.append(o);}); if([...el.options].some(o=>o.value===old))el.value=old; };
 fill('characterActionAsset','Characters','Choose character');
 fill('manualCharacter','Characters','Choose character');
 fill('timelineCharacter','Characters','Choose approved character');
 fill('vehicleAsset','Vehicles','Choose vehicle');
}
async function loadCharacter(id) {
 if(!id) throw new Error('Character select karo');
 if(!viewport()?.addAssetToWorld) throw new Error('Pehle My Worlds me world open karo');
 const object = await viewport().addAssetToWorld(id);
 const clips = object.userData.animations || [];
 const select = $('characterClip');
 if (select) { select.replaceChildren(); clips.forEach((clip,index)=>{ const option=document.createElement('option'); option.value=String(index); option.textContent=clip.name || `Animation ${index+1}`; select.append(option); }); if (!clips.length) { const option=document.createElement('option'); option.value='0'; option.textContent='No embedded animations'; select.append(option); } }
 return object;
}
$('loadCharacterWorld')?.addEventListener('click',async()=>{try{await loadCharacter($('characterActionAsset').value);toast('Character world me load ho gaya');}catch(e){toast(e.message);}});
$('directorLoadCharacter')?.addEventListener('click',async()=>{try{await loadCharacter($('manualCharacter').value);toast('Character loaded');}catch(e){toast(e.message);}});
$('playCharacterAnimation')?.addEventListener('click',()=>{const ok=viewport()?.playSelectedAnimation(Number($('characterClip')?.value)||0,true);toast(ok?'Animation playing':'Selected model me GLTF animation clip nahi mila');});
$('stopCharacterAnimation')?.addEventListener('click',()=>viewport()?.stopSelectedAnimation());

function setCamera(mode){const ok=viewport()?.followObject(mode);if(!ok)toast('Pehle viewport me character/model select ya load karo');}
function playAction(name, loop = false) {
    const engine = viewport();
    const selected = engine?.getSelected?.();
    const clips = selected?.userData?.animations || [];

    if (!selected || !clips.length) return false;

    const aliases = {
        idle: ['idle', 'standing', 'stand', 'breathing', 'rest'],
        walk: ['walk', 'walking', 'locomotion'],
        run: ['run', 'running', 'sprint'],
        jump: ['jump', 'jumping'],
        dance: ['dance', 'dancing'],
        wave: ['wave', 'waving'],
        talk: ['talk', 'talking', 'speak', 'speaking', 'conversation'],
        clap: ['clap', 'clapping'],
        cheer: ['cheer', 'cheering', 'celebrate', 'celebration'],
        bow: ['bow', 'bowing'],
        think: ['think', 'thinking', 'ponder'],
        laugh: ['laugh', 'laughing']
    };

    const actionName = String(name || '').toLowerCase();
    const keywords = aliases[actionName] || [actionName];

    const normalize = value =>
        String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');

    const names = clips.map(clip => normalize(clip.name));

    let index = names.findIndex(clipName =>
        keywords.some(key => clipName === normalize(key))
    );

    if (index < 0) {
        index = names.findIndex(clipName =>
            keywords.some(key => {
                const keyword = normalize(key);
                return keyword.length > 1 && clipName.includes(keyword);
            })
        );
    }

    if (index < 0) {
        console.warn('No matching animation clip:', actionName, clips.map(c => c.name));
        return false;
    }

    return engine.playSelectedAnimation(index, loop);
}
$('cameraClose')?.addEventListener('click',()=>setCamera('close'));
$('cameraFar')?.addEventListener('click',()=>setCamera('far'));
$('cameraManual')?.addEventListener('click',()=>setCamera('manual'));
$('cameraFree')?.addEventListener('click',()=>setCamera('free'));
$('manualCamera')?.addEventListener('change',e=>setCamera(e.target.value));

// Manual Director camera controls use the existing viewport camera.
function setDirectorCamera(mode, label) {
    const ok = viewport()?.followObject(mode);
    if (!ok) {
        toast('Pehle character ya model select karo.');
        return;
    }
    const status = $('directorCameraLabel');
    if (status) status.textContent = 'Camera · ' + label;
}

$('cameraFree')?.addEventListener('click', () => setDirectorCamera('free', 'Free'));
$('cameraClose')?.addEventListener('click', () => setDirectorCamera('close', 'Follow'));
$('cameraFar')?.addEventListener('click', () => setDirectorCamera('far', 'Far Follow'));

$('directorCinematic')?.addEventListener('click', () => {
    setDirectorCamera('cinematic', 'Cinematic');
});

$('directorResetWorld')?.addEventListener('click', () => {
    viewport()?.resetCamera?.();
    const status = $('directorCameraLabel');
    if (status) status.textContent = 'Camera · Reset';
    toast('Camera view reset.');
});


function isManualDirectorActive() {
    return Boolean($('page-manual')?.classList.contains('active'));
}

let movementAction = 'walk';
let movementWasAnimating = false;

function startMove(direction) {
    stopMove();

    if (direction === 'stop') return;
    if (!isManualDirectorActive()) return;

    const engine = viewport();

    if (!engine?.moveSelected?.(direction)) {
        toast('Pehle Manual Director mein character select karo.');
        return;
    }

    // Match character animation with the selected movement speed.
    movementWasAnimating = playAction(movementAction, true);

    moveTimer = setInterval(() => {
        if (!isManualDirectorActive()) {
            stopMove();
            return;
        }

        if (!viewport()?.moveSelected?.(direction)) {
            stopMove();
        }
    }, 45);
}

function stopMove() {
    if (moveTimer !== null) {
        clearInterval(moveTimer);
        moveTimer = null;
    }

    if (movementWasAnimating) {
        viewport()?.stopSelectedAnimation?.();
        movementWasAnimating = false;
    }
}

const heldKeys = new Set();

const keyMoves = {
    w: 'forward',
    arrowup: 'forward',
    s: 'back',
    arrowdown: 'back',
    a: 'left',
    arrowleft: 'left',
    d: 'right',
    arrowright: 'right'
};

document.addEventListener('keydown', event => {
    if (!isManualDirectorActive()) return;

    const tag = event.target?.tagName?.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || event.repeat) return;

    const key = event.key.toLowerCase();
    const direction = keyMoves[key];

    if (direction && !heldKeys.has(key)) {
        event.preventDefault();
        heldKeys.add(key);
        startMove(direction);
    }
});

document.addEventListener('keyup', event => {
    heldKeys.delete(event.key.toLowerCase());
    if (!heldKeys.size) stopMove();
});

window.addEventListener('blur', () => {
    heldKeys.clear();
    stopMove();
});

document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        heldKeys.clear();
        stopMove();
    }
});

document.querySelectorAll('#page-manual [data-move]').forEach(button => {
    const direction = button.dataset.move;

    button.addEventListener('pointerdown', event => {
        event.preventDefault();

        try {
            button.setPointerCapture(event.pointerId);
        } catch (_) {}

        startMove(direction);
    });

    button.addEventListener('pointerup', stopMove);
    button.addEventListener('pointercancel', stopMove);
    button.addEventListener('lostpointercapture', stopMove);
});

document.addEventListener('pointerup', stopMove);
document.addEventListener('pointercancel', stopMove);

document.querySelectorAll('[data-emotion]').forEach(button => {
    button.addEventListener('click', () => {
        const expression = button.dataset.emotion;
        const result = viewport()?.setSelectedExpression?.(expression);

        if (result?.ok) {
            toast(expression.toUpperCase() + ' expression applied.');
        } else if (result?.reason === 'no-selection') {
            toast('Pehle character select karo.');
        } else {
            toast('Is GLB model mein compatible facial morph target nahi mila.');
        }
    });
});
document.querySelectorAll('#page-manual [data-action]').forEach(button => {
    button.addEventListener('click', () => {
        const action = button.dataset.action;

        if (action === 'walk' || action === 'run') {
            movementAction = action;

            // Change animation only while the character is actually moving.
            if (moveTimer !== null) {
                viewport()?.stopSelectedAnimation?.();
                movementWasAnimating = playAction(action, true);

                if (!movementWasAnimating) {
                    toast('Matching ' + action + ' animation GLB mein nahi mili.');
                }
            }

            return;
        }

        // One-shot and other actions must not leave movement running.
        stopMove();

        if (action === 'jump') {
            const jumped = viewport()?.jumpSelected?.();

            if (!jumped) {
                toast('Character select karo ya jump complete hone do.');
                return;
            }

            const animated = playAction('jump', false);

            if (!animated) {
                toast('Physical jump hua; GLB Jump animation available nahi hai.');
            }
            return;
        }

        const loop = action === 'idle' || action === 'dance';
        const ok = playAction(action, loop);

        if (!ok) {
            toast('Is character mein matching GLB animation clip nahi hai.');
        }
    });
});

$('spawnVehicle')?.addEventListener('click',async()=>{try{const id=$('vehicleAsset').value;if(!id)throw new Error('Vehicle select karo');spawnedVehicle=await viewport()?.addAssetToWorld(id);vehicleProfile=await getAsset(id);toast('Vehicle loaded');}catch(e){toast(e.message);}});
function drive(direction){if(!spawnedVehicle){toast('Pehle vehicle load karo');return;}const speed=Math.max(1,Number($('vehicleSpeed')?.value)||60);const step=Math.min(.45,speed/1800);if(direction==='forward')spawnedVehicle.position.z-=step;if(direction==='reverse')spawnedVehicle.position.z+=step;if(direction==='left')spawnedVehicle.rotation.y+=.06;if(direction==='right')spawnedVehicle.rotation.y-=.06;window.HemantaViewport?.selectObject?.(spawnedVehicle);window.HemantaViewport?.flushWorldSave?.();}
['vehicleForward','vehicleReverse','vehicleLeft','vehicleRight'].forEach(id=>$(id)?.addEventListener('click',()=>drive(({vehicleForward:'forward',vehicleReverse:'reverse',vehicleLeft:'left',vehicleRight:'right'})[id])));
$('vehicleStop')?.addEventListener('click',()=>toast('Vehicle stopped'));

async function playTimeline(){
 const rows=await store.all('projects');const record=rows.find(x=>x.kind==='studio:animation-timeline');const items=record?.data||[];if(!items.length){toast('Timeline empty hai');return;}
 timelineStop=false;
 for(const item of items){if(timelineStop)break;const assets=await store.all('assets');const asset=assets.find(a=>a.id===item.characterId);if(asset){try{await loadCharacter(asset.id);}catch(e){console.warn(e);}}
 const ok=playAction(item.action,item.repeat==='loop');if(!ok)toast(`${item.action}: matching model animation clip nahi mila`);
 const repeat=item.repeat==='loop'?1:Math.max(1,Number(item.repeat)||1);for(let n=0;n<repeat&&!timelineStop;n++)await new Promise(resolve=>setTimeout(resolve,item.duration*1000));
 }
 viewport()?.stopSelectedAnimation();
}
$('playTimeline')?.addEventListener('click',playTimeline);
$('stopTimeline')?.addEventListener('click',()=>{timelineStop=true;viewport()?.stopSelectedAnimation();});

$('storyToDirector')?.addEventListener('click',async()=>{const records=await store.all('projects');const story=records.find(x=>x.kind==='studio:storyboard')?.data||[];if(!story.length){toast('Pehle storyboard banao');return;}const shots=story.map((scene,i)=>({id:`story-${Date.now()}-${i}`,characterId:'',characterName:'Unassigned',action:scene.note||'Plan scene',camera:'Cinematic',duration:scene.duration,move:''}));const old=records.find(x=>x.kind==='studio:manual-shots');await store.put('projects',{id:old?.id||crypto.randomUUID(),kind:'studio:manual-shots',name:'studio:manual-shots',createdAt:old?.createdAt||Date.now(),updatedAt:Date.now(),data:shots});toast('Storyboard Director shot list me bhej diya; page reopen karo');});


// User's own voice recording/import. No speech generation.
let voiceRecorder = null, voiceChunks = [], voiceBlob = null, voiceUrl = '';
let voiceContext = null, voiceSource = null, voiceDestination = null;
let activeVideoStream = null;

function setVoiceBlob(blob, label) {
    if (!blob || !blob.size) { toast('Audio file empty hai.'); return; }
    voiceBlob = blob;
    if (voiceUrl) URL.revokeObjectURL(voiceUrl);
    voiceUrl = URL.createObjectURL(blob);
    const audio = $('directorVoicePreview');
    audio.src = voiceUrl;
    audio.hidden = false;
    $('directorPlayVoice').disabled = false;
    $('directorClearVoice').disabled = false;
    $('directorVoiceStatus').textContent = label + ' · ' + (blob.size / 1048576).toFixed(2) + ' MB';
}

$('directorRecordVoice')?.addEventListener('click', async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        toast('Microphone recording supported nahi hai.'); return;
    }
    try {
        const mic = await navigator.mediaDevices.getUserMedia({audio:true});
        const type = ['audio/webm;codecs=opus','audio/webm','audio/mp4']
            .find(t => MediaRecorder.isTypeSupported(t));
        voiceChunks = [];
        voiceRecorder = new MediaRecorder(mic, type ? {mimeType:type} : undefined);
        voiceRecorder.ondataavailable = e => { if (e.data?.size) voiceChunks.push(e.data); };
        voiceRecorder.onstop = () => {
            setVoiceBlob(new Blob(voiceChunks,{type:voiceRecorder.mimeType || 'audio/webm'}),'Voice recording ready');
            mic.getTracks().forEach(t => t.stop());
            $('directorRecordVoice').disabled = false;
            $('directorStopVoice').disabled = true;
        };
        voiceRecorder.start(500);
        $('directorRecordVoice').disabled = true;
        $('directorStopVoice').disabled = false;
        $('directorVoiceStatus').textContent = 'Recording… Stop Voice dabao jab complete ho.';
    } catch (e) {
        console.error(e); toast('Microphone permission ya recording failed.');
    }
});

$('directorStopVoice')?.addEventListener('click', () => {
    if (voiceRecorder && voiceRecorder.state !== 'inactive') voiceRecorder.stop();
});

$('directorVoiceFile')?.addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('audio/') && !/\.(mp3|m4a|wav|aac|ogg|opus|webm)$/i.test(file.name)) {
        toast('Audio file select karo.'); e.target.value=''; return;
    }
    setVoiceBlob(file,'Imported: '+file.name);
});

$('directorPlayVoice')?.addEventListener('click', async () => {
    try {
        const audio = $('directorVoicePreview');
        audio.currentTime = 0;
        await audio.play();
    } catch (e) { console.error(e); toast('Audio preview play nahi hua.'); }
});

$('directorClearVoice')?.addEventListener('click', () => {
    if (recorder && recorder.state !== 'inactive') { toast('Pehle video stop karo.'); return; }
    voiceBlob = null;
    const audio = $('directorVoicePreview');
    audio.pause(); audio.removeAttribute('src'); audio.hidden = true;
    $('directorVoiceFile').value = '';
    $('directorPlayVoice').disabled = true;
    $('directorClearVoice').disabled = true;
    $('directorVoiceStatus').textContent = 'Audio clear ho gaya.';
    if (voiceUrl) URL.revokeObjectURL(voiceUrl);
    voiceUrl = '';
});

$('startCapture')?.addEventListener('click', async () => {
    const canvas = viewport()?.getCanvas();
    if (!canvas?.captureStream || !window.MediaRecorder) {
        toast('Video capture supported nahi hai.'); return;
    }
    try {
        const video = canvas.captureStream(30);
        const tracks = [...video.getVideoTracks()];
        const audio = $('directorVoicePreview');

        if (voiceBlob) {
            if (!voiceContext) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) throw new Error('Audio mixing supported nahi hai');
                voiceContext = new AC();
                voiceSource = voiceContext.createMediaElementSource(audio);
                voiceDestination = voiceContext.createMediaStreamDestination();
                voiceSource.connect(voiceContext.destination);
                voiceSource.connect(voiceDestination);
            }
            await voiceContext.resume();
            audio.pause(); audio.currentTime = 0;
            tracks.push(...voiceDestination.stream.getAudioTracks());
        }

        activeVideoStream = new MediaStream(tracks);
        const mime = ['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm']
            .find(t => MediaRecorder.isTypeSupported(t));
        recorder = new MediaRecorder(activeVideoStream,mime ? {mimeType:mime} : undefined);
        recordedChunks = [];
        recorder.ondataavailable = e => { if (e.data?.size) recordedChunks.push(e.data); };
        recorder.onstop = () => {
            const blob = new Blob(recordedChunks,{type:recorder.mimeType || 'video/webm'});
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'hemanta-director-' + Date.now() + '.webm';
            link.click();
            setTimeout(() => URL.revokeObjectURL(url),10000);
            $('captureStatus').textContent = 'Video ready · ' +
                (blob.size/1048576).toFixed(1) + ' MB · ' +
                (voiceBlob ? 'Original voice included' : 'No voice audio');
            activeVideoStream?.getTracks().forEach(t => t.stop());
            activeVideoStream = null;
            $('startCapture').disabled = false;
            $('stopCapture').disabled = true;
        };
        recorder.start(1000);
        $('startCapture').disabled = true;
        $('stopCapture').disabled = false;
        $('captureStatus').textContent = voiceBlob ?
            'Recording 3D viewport + your voice…' : 'Recording 3D viewport…';
        if (voiceBlob) {
            await audio.play();
            audio.onended = () => {
                if (recorder && recorder.state !== 'inactive') recorder.stop();
            };
        }
    } catch (e) {
        console.error(e);
        activeVideoStream?.getTracks().forEach(t => t.stop());
        activeVideoStream = null;
        $('startCapture').disabled = false;
        $('stopCapture').disabled = true;
        toast('Video recording failed: ' + (e.message || 'unknown'));
    }
});

$('stopCapture')?.addEventListener('click',()=>{if(recorder&&recorder.state!=='inactive')recorder.stop();});


// Manual Director: move the existing live viewport without reinitializing Three.js.
(function installDirectorViewportDock() {
    const panel = document.querySelector('.viewport-panel');
    const dock = document.getElementById('directorViewportDock');
    if (!panel || !dock) {
        console.warn('Director viewport docking: required elements missing.');
        return;
    }

    const anchor = document.createComment('Original 3D viewport position');
    panel.parentNode.insertBefore(anchor, panel);

    function moveViewport(page) {
        if (page === 'manual') {
            if (panel.parentNode !== dock) {
                dock.replaceChildren();
                dock.appendChild(panel);
            }
        } else if (anchor.parentNode && panel.parentNode !== anchor.parentNode) {
            anchor.parentNode.insertBefore(panel, anchor.nextSibling);
        }

        requestAnimationFrame(() => {
            window.HemantaViewport?.resize?.();
        });
    }

    window.HemantaDirectorDock = moveViewport;

    // Support the initially active page too.
    const manualPage = document.getElementById('page-manual');
    if (manualPage?.classList.contains('active')) {
        moveViewport('manual');
    }
})();


// Manual Director character editing controls.
$('directorDuplicateCharacter')?.addEventListener('click', () => {
    const engine = window.HemantaViewport;
    if (!engine?.getSelected?.()) {
        toast('Pehle character select karo.');
        return;
    }
    engine.duplicateObject?.();
    engine.flushWorldSave?.();
    toast('Selected object duplicated.');
});

$('directorDeleteCharacter')?.addEventListener('click', () => {
    const engine = window.HemantaViewport;
    if (!engine?.getSelected?.()) {
        toast('Pehle character select karo.');
        return;
    }
    engine.deleteObject?.();
    engine.flushWorldSave?.();
    toast('Selected object remove kiya.');
});

$('directorApplyTransform')?.addEventListener('click', () => {
    const engine = window.HemantaViewport;
    if (!engine?.getSelected?.()) {
        toast('Pehle character select karo.');
        return;
    }

    const mapping = {
        directorPosX: 'objectPosX',
        directorPosY: 'objectPosY',
        directorPosZ: 'objectPosZ',
        directorRotY: 'objectRotY',
        directorScale: 'objectScale'
    };

    for (const [sourceId, targetId] of Object.entries(mapping)) {
        const source = $(sourceId);
        const target = $(targetId);
        if (!source || !target) {
            toast('Transform input missing: ' + sourceId);
            return;
        }
        const value = Number(source.value);
        if (!Number.isFinite(value)) {
            toast('Valid transform value enter karo.');
            return;
        }
        target.value = String(value);
    }

    engine.editTransform?.();
    engine.flushWorldSave?.();
    toast('Character transform updated.');
});


// Manual Director: world and environment controls.
$('directorSunTime')?.addEventListener('change', event => {
    const engine = window.HemantaViewport;
    const ok = engine?.setTimeOfDay?.(event.target.value, true);

    if (ok) {
        toast('Sun time updated: ' + event.target.value);
    } else {
        toast('Sun time update nahi ho paya.');
    }
});

$('directorSaveWorld')?.addEventListener('click', async () => {
    const engine = window.HemantaViewport;

    if (!engine?.hasActiveWorld?.()) {
        toast('Pehle My Worlds me ek world open karo.');
        return;
    }

    try {
        // Save world editor settings first, then flush 3D objects/environment.
        $('saveWorldSettings')?.click();
        await engine.flushWorldSave?.();
        toast('World save completed locally.');
    } catch (error) {
        console.error('Manual Director world save failed:', error);
        toast('World save failed. Console check karo.');
    }
});

$('directorNewWorld')?.addEventListener('click', () => {
    const createButton = $('createWorld');

    if (!createButton) {
        toast('Existing New World control nahi mila.');
        return;
    }

    createButton.click();
    document.querySelector('[data-go="worlds"]')?.click();
});

$('directorEnvironment')?.addEventListener('change', event => {
    const templates = {
        Village: 'village',
        City: 'city',
        Beach: 'beach',
        Horror: 'horror',
        School: 'school',
        Market: 'market',
        Jungle: 'forest'
    };

    const template = templates[event.target.value];

    if (!template) {
        toast('Is environment ka world template abhi available nahi hai.');
        return;
    }

    const worldTemplate = $('worldTemplate');
    if (!worldTemplate) {
        toast('World template control nahi mila.');
        return;
    }

    worldTemplate.value = template;
    worldTemplate.dispatchEvent(new Event('change', { bubbles: true }));

    if (window.HemantaViewport?.hasActiveWorld?.()) {
        $('saveWorldSettings')?.click();
        toast(event.target.value + ' world template selected.');
    } else {
        toast('Template selected. My Worlds me world open karke save karo.');
    }
});


// Manual Director: saved worlds are selected here, not edited here.
async function refreshDirectorWorlds() {
    const select = $('directorSavedWorld');
    if (!select) return;

    const previous = select.value;
    const worlds = (await store.all('projects'))
        .filter(item => item.kind === 'world')
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));

    select.replaceChildren();
    const empty = document.createElement('option');
    empty.value = '';
    empty.textContent = worlds.length ? 'Choose saved world' : 'No saved worlds yet';
    select.append(empty);

    for (const world of worlds) {
        const option = document.createElement('option');
        option.value = world.id;
        option.textContent = world.name || 'Untitled World';
        select.append(option);
    }

    if (worlds.some(world => world.id === previous)) {
        select.value = previous;
    }
}


// Manual Director shot preview: play saved shots in sequence.
async function previewDirectorShots() {
    const records = await store.all('projects');
    const shots = records.find(item => item.kind === 'studio:manual-shots')?.data || [];

    if (!shots.length) {
        toast('Pehle Add Shot se shots record karo.');
        return;
    }

    if (!viewport()?.hasActiveWorld?.()) {
        toast('Pehle saved shooting world load karo.');
        return;
    }

    timelineStop = false;
    toast('Director shot preview started.');

    for (const shot of shots) {
        if (timelineStop) break;

        if (shot.characterId) {
            try {
                await loadCharacter(shot.characterId);
            } catch (error) {
                console.warn('Shot character load:', error);
                toast('Shot character load nahi hua.');
                continue;
            }
        }

        if (timelineStop) break;

        const camera = String(shot.camera || '').toLowerCase();
        if (camera.includes('cinematic')) viewport()?.followObject('cinematic');
        else if (camera.includes('far')) viewport()?.followObject('far');
        else if (camera.includes('follow')) viewport()?.followObject('close');

        if (shot.action) {
            const ok = playAction(shot.action, false);
            if (!ok) {
                console.warn('No matching GLTF animation clip:', shot.action);
            }
        }

        const duration = Math.max(0.5, Number(shot.duration) || 5);
        await new Promise(resolve => setTimeout(resolve, duration * 1000));
    }

    viewport()?.stopSelectedAnimation?.();
    if (!timelineStop) toast('Director shot preview finished.');
}

$('directorPreview')?.addEventListener('click', () => {
    previewDirectorShots().catch(error => {
        console.error('Director preview failed:', error);
        toast('Preview error. Console check karo.');
    });
});


const directorEnvironmentControls = {
    directorBirds: 'birds',
    directorButterflies: 'butterflies',
    directorDeer: 'deer',
    directorTigers: 'tigers',
    directorMonkeys: 'monkeys',
    directorGrass: 'grass',
    directorClouds: 'clouds'
};

Object.entries(directorEnvironmentControls).forEach(([id, category]) => {
    $(id)?.addEventListener('change', event => {
        const ok = viewport()?.setEnvironmentAnimation?.(category, event.target.checked);
        if (!ok) toast('Environment animation control unavailable.');
    });
});

$('directorStartAnimations')?.addEventListener('click', () => {
    const controls = Object.entries(directorEnvironmentControls);
    const allEnabled = controls.every(([id]) => $(id)?.checked);

    controls.forEach(([id, category]) => {
        const input = $(id);
        if (input) input.checked = !allEnabled;
        viewport()?.setEnvironmentAnimation?.(category, !allEnabled);
    });

    toast(allEnabled
        ? 'Environment animations paused.'
        : 'Available imported environment models animated.');
});

$('directorSceneCheck')?.addEventListener('click', async () => {
    const warnings = [];
    const engine = viewport();

    if (!engine?.hasActiveWorld?.()) {
        warnings.push('Shooting world load nahi hai.');
    }

    const records = await store.all('projects');
    const shots = records.find(item => item.kind === 'studio:manual-shots')?.data || [];
    const assets = await store.all('assets');

    if (!shots.length) {
        warnings.push('Shot timeline empty hai.');
    }

    for (const [index, shot] of shots.entries()) {
        if (!shot.characterId) {
            warnings.push('Shot ' + (index + 1) + ': character assign nahi hai.');
        } else if (!assets.some(asset => asset.id === shot.characterId)) {
            warnings.push('Shot ' + (index + 1) + ': character asset missing hai.');
        }
        if (!Number.isFinite(Number(shot.duration)) || Number(shot.duration) <= 0) {
            warnings.push('Shot ' + (index + 1) + ': duration invalid hai.');
        }
    }

    if (warnings.length) {
        console.warn('Director Scene Check:', warnings);
        toast('Scene Check: ' + warnings.length + ' issue(s). Details console mein.');
    } else {
        toast('Scene Check passed: world and shot references available.');
    }
});

$('directorLoadSavedWorld')?.addEventListener('click', async () => {
    const id = $('directorSavedWorld')?.value;
    if (!id) {
        toast('Pehle saved world select karo.');
        return;
    }

    const button = $('directorLoadSavedWorld');
    if (button) button.disabled = true;

    try {
        await window.HemantaWorldEditor?.open?.(id);
        if (!window.HemantaViewport?.hasActiveWorld?.()) {
            throw new Error('World viewport mein load nahi hua.');
        }
        toast('Saved shooting world loaded.');
        window.HemantaViewport.resize?.();
    } catch (error) {
        console.error('Director saved world load failed:', error);
        toast(error.message || 'World load nahi hua.');
    } finally {
        if (button) button.disabled = false;
    }
});

window.addEventListener('hemanta-worlds-updated', refreshDirectorWorlds);
document.addEventListener('hemanta-refresh-worlds', refreshDirectorWorlds);
refreshDirectorWorlds().catch(error => console.error('Director world library:', error));

window.addEventListener('hemanta-assets-updated',refreshAssetSelectors);
refreshAssetSelectors().catch(console.error);
})();
