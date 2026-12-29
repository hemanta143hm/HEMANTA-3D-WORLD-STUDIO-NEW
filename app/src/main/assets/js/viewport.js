(() => {
  let scene, camera, renderer, controls, transformControls;
  let animationId = null;
  const clock = window.THREE ? new THREE.Clock() : { getDelta: () => 0 };
  let initialized = false;
  let objects = [];
  let selected = null;
  let selectedObjects = [];
  let clipboardObjects = [];
  let selectionBox = null;
  let gridHelper = null;
  let groundMesh = null;
  let resizeObserver = null;
  let undoStack = [];
  let redoStack = [];
  let raycaster, pointer;
  let activeMode = 'select';
  let activeWorldId = null;
  let saveTimer = null;
  let worldSaveQueue = Promise.resolve();
  let worldLoadGeneration = 0;
  let hemiLight = null;
  let sunLight = null;

  let environmentConfig = {
    groundSize: 100,
    groundColor: '#6b9b58',
    groundHeight: 0,
    gridDivisions: 100,
    gridVisible: true,
    skyColor: '#9bc7e8',
    time: 'morning'
  };

  const $ = id => document.getElementById(id);

  function status(message) {
    const el = $('viewportStatus');
    if (el) el.textContent = message;
  }

  function snapshot() {
    return objects.map(object => ({
      object,
      position: object.position.clone(),
      rotation: object.rotation.clone(),
      scale: object.scale.clone(),
      editorColor: object.userData.editorColor || null,
      materialColors: (() => {
        const saved = [];
        object.traverse(child => {
          if (!child.isMesh || !child.material) return;
          const materials = Array.isArray(child.material)
            ? child.material
            : [child.material];
          materials.forEach(material => {
            if (material.color) {
              saved.push({
                material,
                color: material.color.getHex()
              });
            }
          });
        });
        return saved;
      })()
    }));
  }

  function remember() {
    undoStack.push(snapshot());
    if (undoStack.length > 50) undoStack.shift();
    redoStack = [];
    updateHistoryButtons();
  }

  function restore(state) {
    const keep = new Set(state.map(item => item.object));

    objects.forEach(object => {
      if (!keep.has(object)) scene.remove(object);
    });

    objects = state.map(item => {
      const object = item.object;
      scene.add(object);
      object.position.copy(item.position);
      object.rotation.copy(item.rotation);
      object.scale.copy(item.scale);

      object.userData.editorColor = item.editorColor || null;

      if (Array.isArray(item.materialColors)) {
        item.materialColors.forEach(saved => {
          if (saved.material?.color) {
            saved.material.color.setHex(saved.color);
            saved.material.needsUpdate = true;
          }
        });
      } else if (item.editorColor) {
        object.traverse(child => {
          if (!child.isMesh || !child.material) return;
          const materials = Array.isArray(child.material)
            ? child.material
            : [child.material];
          materials.forEach(material => {
            if (material.color) {
              material.color.set(item.editorColor);
              material.needsUpdate = true;
            }
          });
        });
      }

      return object;
    });

    if (selected && !keep.has(selected)) selectObject(null);
    else if (selected) selectObject(selected);

    updateHistoryButtons();
    scheduleWorldSave();
  }

  function undo() {
    if (!undoStack.length) return;
    redoStack.push(snapshot());
    restore(undoStack.pop());
    status('Undo complete');
  }

  function redo() {
    if (!redoStack.length) return;
    undoStack.push(snapshot());
    restore(redoStack.pop());
    status('Redo complete');
  }

  function updateHistoryButtons() {
    if ($('undoObject')) $('undoObject').disabled = !undoStack.length;
    if ($('redoObject')) $('redoObject').disabled = !redoStack.length;
  }

  function addObject(object, name) {
    object.userData.editorName = name || 'Object';
    scene.add(object);
    objects.push(object);
    selectObject(object);
    return object;
  }


  function createPrimitive(type) {
    if (type === 'cube') {
      return new THREE.Mesh(
        new THREE.BoxGeometry(1.5, 1.5, 1.5),
        new THREE.MeshStandardMaterial({ color: 0xe5a23b })
      );
    }

    if (type === 'sphere') {
      return new THREE.Mesh(
        new THREE.SphereGeometry(0.8, 24, 16),
        new THREE.MeshStandardMaterial({ color: 0x438bd1 })
      );
    }

    if (type === 'tree') {
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.25, 1.5, 8),
        new THREE.MeshStandardMaterial({ color: 0x79502d })
      );
      trunk.position.y = 0.75;

      const leaves = new THREE.Mesh(
        new THREE.ConeGeometry(1, 2.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x267b42 })
      );
      leaves.position.y = 2.4;

      const group = new THREE.Group();
      group.add(trunk, leaves);
      return group;
    }

    return null;
  }


  function buildGround() {
    if (!scene) return;

    if (groundMesh) {
      scene.remove(groundMesh);
      groundMesh.geometry.dispose();
      groundMesh.material.dispose();
    }

    if (gridHelper) {
      scene.remove(gridHelper);
      gridHelper.geometry.dispose();
      const materials = Array.isArray(gridHelper.material)
        ? gridHelper.material : [gridHelper.material];
      materials.forEach(material => material.dispose());
    }

    const size = Math.max(10, Math.min(500, Number(environmentConfig.groundSize) || 100));
    const divisions = Math.max(2, Math.min(300, Math.round(Number(environmentConfig.gridDivisions) || 100)));
    const height = Number(environmentConfig.groundHeight) || 0;

    groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size, 64, 64),
      new THREE.MeshStandardMaterial({
        color: environmentConfig.groundColor,
        roughness: 0.95
      })
    );

    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = height;
    groundMesh.userData.isGround = true;
    scene.add(groundMesh);

    gridHelper = new THREE.GridHelper(
      size, divisions, 0x526b4a, 0x829879
    );
    gridHelper.position.y = height + 0.025;
    gridHelper.visible = environmentConfig.gridVisible !== false;
    scene.add(gridHelper);

    const button = $('toggleGrid');
    if (button) {
      button.textContent = gridHelper.visible ? 'Hide Grid' : 'Show Grid';
    }
  }

  function applyLighting() {
    if (!scene) return;

    const presets = {
      morning: { sky: '#9bc7e8', hemi: 1.8, sun: 1.35, color: 0xffffff },
      afternoon: { sky: '#72b7ed', hemi: 2.0, sun: 1.7, color: 0xffffff },
      evening: { sky: '#e99a70', hemi: 1.0, sun: 0.85, color: 0xffc18a },
      night: { sky: '#111b36', hemi: 0.45, sun: 0.22, color: 0x9bbcff }
    };

    const preset = presets[environmentConfig.time] || presets.morning;
    const sky = environmentConfig.skyColor || preset.sky;

    scene.background.set(sky);
    if (hemiLight) hemiLight.intensity = preset.hemi;

    if (sunLight) {
      sunLight.intensity = preset.sun;
      sunLight.color.setHex(preset.color);
    }

    const host = $('worldViewport');
    if (host) host.style.background = sky;
  }

  function updateEnvironmentInputs() {
    const values = {
      groundSize: environmentConfig.groundSize,
      groundColor: environmentConfig.groundColor,
      groundHeight: environmentConfig.groundHeight,
      gridDivisions: environmentConfig.gridDivisions,
      skyColor: environmentConfig.skyColor,
      environmentTime: environmentConfig.time
    };

    Object.entries(values).forEach(([id, value]) => {
      const input = $(id);
      if (input) input.value = value;
    });
  }

  function applyEnvironment(config, shouldSave = false) {
    environmentConfig = {
      ...environmentConfig,
      ...(config || {})
    };

    environmentConfig.groundSize = Math.max(
      10, Math.min(500, Number(environmentConfig.groundSize) || 100)
    );
    environmentConfig.gridDivisions = Math.max(
      2, Math.min(300, Math.round(Number(environmentConfig.gridDivisions) || 100))
    );
    environmentConfig.groundHeight = Math.max(
      -50, Math.min(50, Number(environmentConfig.groundHeight) || 0)
    );

    if (scene) {
      buildGround();
      applyLighting();
    }

    updateEnvironmentInputs();
    if (shouldSave) scheduleWorldSave();
  }

  function bindEnvironmentControls() {
    const bindings = {
      groundSize: 'groundSize',
      groundColor: 'groundColor',
      groundHeight: 'groundHeight',
      gridDivisions: 'gridDivisions',
      skyColor: 'skyColor',
      environmentTime: 'time'
    };

    const skyPresets = {
      morning: '#9bc7e8',
      afternoon: '#72b7ed',
      evening: '#e99a70',
      night: '#111b36'
    };

    Object.entries(bindings).forEach(([id, key]) => {
      $(id)?.addEventListener('change', event => {
        environmentConfig[key] = event.target.value;

        if (key === 'time') {
          environmentConfig.skyColor = skyPresets[event.target.value] || '#9bc7e8';
        }

        applyEnvironment(environmentConfig, true);
      });
    });
  }

  function persistWorld(id) {
    if (!id) return Promise.resolve();

    // Capture a consistent snapshot immediately when save is requested.
    const savedObjects = objects
      .filter(object =>
        ['cube', 'sphere', 'tree'].includes(object.userData.editorType) ||
        object.userData.assetId
      )
      .map(object => ({
        type: object.userData.editorType || 'model',
        assetId: object.userData.assetId || null,
        name: object.userData.editorName || 'Object',
        position: object.position.toArray(),
        rotation: [object.rotation.x, object.rotation.y, object.rotation.z],
        scale: object.scale.toArray(),
        visible: object.visible,
        locked: Boolean(object.userData.locked),
        color: object.userData.editorColor || null
      }));

    const savedEnvironment = { ...environmentConfig };
    const savedTerrain = groundMesh
      ? Array.from(groundMesh.geometry.attributes.position.array)
      : null;

    worldSaveQueue = worldSaveQueue.catch(() => {}).then(async () => {
      const worlds = await window.HemantaStorage.all('projects');
      const world = worlds.find(item => item.id === id);
      if (!world) return;

      world.objects = savedObjects;
      world.environment = savedEnvironment;
      world.terrainVertices = savedTerrain;
      world.updatedAt = Date.now();

      await window.HemantaStorage.put('projects', world);

      if (activeWorldId === id) status('World saved locally');
    }).catch(error => {
      console.error('World save failed:', error);
      if (activeWorldId === id) status('World save failed');
      throw error;
    });

    return worldSaveQueue;
  }
  function flushWorldSave() {
    clearTimeout(saveTimer);
    saveTimer = null;
    return persistWorld(activeWorldId);
  }
  function scheduleWorldSave() {
    if (!activeWorldId) return;
    clearTimeout(saveTimer);
    const id = activeWorldId;
    saveTimer = setTimeout(() => { saveTimer = null; persistWorld(id).catch(() => {}); }, 500);
  }

  function disposeObjectResources(object, disposed = null) {
    if (!object) return;

    object.userData?.mixer?.stopAllAction?.();

    const released = disposed || {
      geometries: new Set(),
      materials: new Set(),
      textures: new Set(),
      skeletons: new Set()
    };

    const local = {
      geometries: new Set(),
      materials: new Set(),
      textures: new Set(),
      skeletons: new Set()
    };

    object.traverse?.(child => {
      if (child.geometry) local.geometries.add(child.geometry);

      if (child.material) {
        const list = Array.isArray(child.material)
          ? child.material : [child.material];

        list.forEach(material => {
          if (!material) return;
          local.materials.add(material);

          Object.values(material).forEach(value => {
            if (value?.isTexture) local.textures.add(value);
          });

          if (material.uniforms) {
            Object.values(material.uniforms).forEach(uniform => {
              const value = uniform?.value;
              if (value?.isTexture) local.textures.add(value);
              if (Array.isArray(value)) {
                value.forEach(item => {
                  if (item?.isTexture) local.textures.add(item);
                });
              }
            });
          }
        });
      }

      if (child.skeleton) local.skeletons.add(child.skeleton);
    });

    for (const key of Object.keys(local)) {
      for (const resource of local[key]) {
        if (released[key].has(resource)) continue;
        released[key].add(resource);
        resource.dispose?.();
      }
    }
  }


  function addVillagePart(name, x, y, z, sx, sy, sz, color) {
    const object = createPrimitive('cube');
    object.userData.editorType = 'cube';
    object.userData.editorName = name;
    object.userData.editorColor = color;
    object.scale.set(sx / 1.5, sy / 1.5, sz / 1.5);
    object.position.set(x, y, z);
    object.traverse(child => {
      if (child.material && child.material.color) child.material.color.set(color);
    });
    scene.add(object);
    objects.push(object);
    return object;
  }

  function addVillageTree(x, z, index) {
    const tree = createPrimitive('tree');
    tree.userData.editorType = 'tree';
    tree.userData.editorName = `Village tree ${index}`;
    tree.position.set(x, 0, z);
    scene.add(tree);
    objects.push(tree);
  }

  function buildVillageTestMap() {
    // Main roads and paths
    addVillagePart('Main village road', 0, .04, 0, 5, .08, 54, '#827b70');
    addVillagePart('Cross village road', 0, .04, 0, 50, .08, 4.5, '#827b70');
    addVillagePart('North footpath', -16, .03, 0, 1.5, .06, 35, '#b79b72');
    addVillagePart('South footpath', 16, .03, 0, 1.5, .06, 35, '#b79b72');

    // Four houses
    const homes = [
      [-10, -12, '#e9c99a', '#a94432'],
      [10, -12, '#e5d8ad', '#4b7651'],
      [-10, 12, '#d9b6a0', '#8b5038'],
      [10, 12, '#d6d0b8', '#536d91']
    ];

    homes.forEach(([x, z, wall, roof], i) => {
      addVillagePart(`House ${i+1} walls`, x, 1.15, z, 6, 2.3, 5, wall);
      addVillagePart(`House ${i+1} roof`, x, 2.55, z, 6.8, .55, 5.8, roof);
      addVillagePart(`House ${i+1} door`, x, .85, z+2.56, 1.05, 1.7, .12, '#68452f');
      addVillagePart(`House ${i+1} left window`, x-1.8, 1.55, z+2.57, .85, .75, .12, '#83c7df');
      addVillagePart(`House ${i+1} right window`, x+1.8, 1.55, z+2.57, .85, .75, .12, '#83c7df');
    });

    // Pond and bridge
    addVillagePart('Village pond', 22, .12, -15, 8, .22, 6, '#348fc0');
    addVillagePart('Pond bank', 22, .02, -15, 10, .06, 8, '#9a895d');
    addVillagePart('Pond bridge', 22, .28, -15, 2.2, .22, 9, '#805b3d');

    // Farming fields
    addVillagePart('Green farm field', -24, .04, 15, 12, .08, 13, '#789d42');
    addVillagePart('Golden farm field', 24, .04, 15, 12, .08, 13, '#b4a04d');

    for (let i = 0; i < 6; i++) {
      addVillagePart(`Green crop row ${i+1}`, -28+i*1.6, .13, 15, .12, .12, 11, '#426d32');
      addVillagePart(`Paddy crop row ${i+1}`, 20+i*1.6, .13, 15, .12, .12, 11, '#e1c45c');
    }

    // Temple, school and market stall
    addVillagePart('Temple building', 0, 1.2, -25, 8, 2.4, 6, '#e7d2a5');
    addVillagePart('Temple roof', 0, 2.75, -25, 9, .55, 7, '#c65b35');
    addVillagePart('Temple tower', 0, 4, -25, 2.2, 2.2, 2.2, '#d8a34d');
    addVillagePart('School building', -23, 1.2, -23, 10, 2.4, 6, '#e2d6ad');
    addVillagePart('School roof', -23, 2.65, -23, 10.8, .5, 6.8, '#4d718e');
    addVillagePart('Market counter', 23, .65, 0, 5, 1.3, 2, '#9b6138');
    addVillagePart('Market canopy', 23, 2, 0, 6, .25, 3, '#b84a3b');

    // Trees
    [
      [-18,-18],[-18,0],[-18,19],[18,-20],[18,20],
      [-5,-31],[7,-31],[-31,-5],[31,-7],[-31,25],[31,25]
    ].forEach(([x,z], i) => addVillageTree(x,z,i+1));

    status('Village test map ready. Import your character from Asset Library.');
  }

  async function loadWorldObjects(world) {
    clearTimeout(saveTimer);
    saveTimer = null;
    activeWorldId = world?.id || null;
    const loadGeneration = ++worldLoadGeneration;

    applyEnvironment(world?.environment || { time: world?.time || 'morning' });
    if (world?.terrainVertices && groundMesh && world.terrainVertices.length === groundMesh.geometry.attributes.position.array.length) {
      groundMesh.geometry.attributes.position.array.set(world.terrainVertices);
      groundMesh.geometry.attributes.position.needsUpdate = true;
      groundMesh.geometry.computeVertexNormals();
    }

    if (selectionBox) {
      scene.remove(selectionBox);
      selectionBox = null;
    }

    if (transformControls) transformControls.detach();

    objects.forEach(object => scene.remove(object));
    objects = [];
    selected = null;

    const saved = Array.isArray(world?.objects) ? world.objects : [];
    let missingModels = 0;

    if (saved.length === 0 && world?.template === 'village') {
      buildVillageTestMap();
      if (loadGeneration !== worldLoadGeneration) return;
      await persistWorld(world.id);
      updateProperties();
      updateHistoryButtons();
      return;
    }

    for (const data of saved) {
      let object = null;

      if (data.assetId) {
        try {
          object = await loadAssetObject(data.assetId, false);
          if (loadGeneration !== worldLoadGeneration) {
            disposeObjectResources(object);
            return;
          }
        } catch (error) {
          if (loadGeneration !== worldLoadGeneration) return;
          missingModels++;
          console.warn(
            'Saved model missing; skipped without replacement:',
            data.assetId,
            error
          );
          continue;
        }

        if (!object) {
          missingModels++;
          continue;
        }

        object.userData.assetId = data.assetId;
      } else {
        object = createPrimitive(data.type);
      }

      if (!object) {
        console.warn('Unsupported saved object type:', data.type);
        continue;
      }

      object.userData.editorType = data.type;
      object.userData.editorName = data.name || data.type;
      object.userData.locked = Boolean(data.locked);
      object.visible = data.visible !== false;
      if (data.color) {
        object.userData.editorColor = data.color;
        object.traverse(child => {
          if (child.material && child.material.color) child.material.color.set(data.color);
        });
      }

      if (Array.isArray(data.position)) {
        object.position.fromArray(data.position);
      }

      if (Array.isArray(data.rotation)) {
        object.rotation.set(...data.rotation);
      }

      if (Array.isArray(data.scale)) {
        object.scale.fromArray(data.scale);
      }

      if (loadGeneration !== worldLoadGeneration) return;
      scene.add(object);
      objects.push(object);
    }

    if (loadGeneration !== worldLoadGeneration) return;
    updateProperties();
    updateHistoryButtons();
    if (missingModels > 0) {
      status(`World restored with ${missingModels} missing model(s). Check Asset Library.`);
    } else {
      status(saved.length ? 'World objects restored' : 'New empty world ready');
    }
  }

  function initialize(world) {
    const host = $('worldViewport');

    if (!host || !window.THREE) {
      status('3D library ya viewport nahi mila.');
      return;
    }

    if (initialized) {
      resize();
      loadWorldObjects(world).catch(error => console.error('World restore failed', error));
      if (!animationId) animate();
      return;
    }

    try {
      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x9bc7e8);

      camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
      camera.position.set(8, 7, 10);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'low-power'
      });

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      host.appendChild(renderer.domElement);

      if (THREE.OrbitControls) {
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
      }

      hemiLight = new THREE.HemisphereLight(0xffffff, 0x64748b, 2);
      scene.add(hemiLight);

      sunLight = new THREE.DirectionalLight(0xffffff, 1.5);
      sunLight.position.set(8, 12, 6);
      scene.add(sunLight);

      buildGround();
      applyLighting();

      raycaster = new THREE.Raycaster();
      pointer = new THREE.Vector2();

      if (THREE.TransformControls) {
        transformControls = new THREE.TransformControls(
          camera,
          renderer.domElement
        );

        transformControls.setSize(0.8);
        transformControls.setSpace('world');

        transformControls.addEventListener('mouseDown', () => {
          if (selected) remember();
        });

        transformControls.addEventListener('dragging-changed', event => {
          if (controls) controls.enabled = !event.value;
        });

        transformControls.addEventListener('objectChange', () => {
          refreshSelection();
          scheduleWorldSave();
        });

        scene.add(transformControls);
      } else {
        status('TransformControls library nahi mili.');
      }

      renderer.domElement.addEventListener('pointerdown', event => { if (terrainMode) { terrainPointerDown = true; sculptTerrain(event); } else selectFromPointer(event); });
      renderer.domElement.addEventListener('pointermove', event => { if (terrainMode && terrainPointerDown) sculptTerrain(event); });
      renderer.domElement.addEventListener('pointerup', () => { terrainPointerDown = false; });
      renderer.domElement.addEventListener('pointercancel', () => { terrainPointerDown = false; });

      initialized = true;
      resize();

      if (window.ResizeObserver) {
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(host);
      }

      status('3D World ready');
      if ($('viewportLoading')) $('viewportLoading').hidden = true;
      loadWorldObjects(world).catch(error => console.error('World restore failed', error));
      animate();

    } catch (error) {
      status('3D start error: ' + error.message);
      console.error(error);
    }
  }

  function resize() {
    const host = $('worldViewport');
    if (!renderer || !camera || !host) return;

    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);

    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }


  const directorEnvironmentSettings = {
    birds:false, butterflies:false, deer:false, tigers:false,
    monkeys:false, grass:false, clouds:false
  };
  let directorEnvironmentClock = 0;

  function detectDirectorEnvironmentCategory(name) {
    const value = String(name || '').toLowerCase();
    if (/butterfl/.test(value)) return 'butterflies';
    if (/bird|eagle|pigeon|parrot/.test(value)) return 'birds';
    if (/deer|stag|doe/.test(value)) return 'deer';
    if (/tiger|tigress/.test(value)) return 'tigers';
    if (/monkey|dog|puppy/.test(value)) return 'monkeys';
    if (/grass|flower|plant|bush|shrub/.test(value)) return 'grass';
    if (/cloud/.test(value)) return 'clouds';
    return '';
  }

  function setEnvironmentAnimation(category, enabled) {
    if (!Object.prototype.hasOwnProperty.call(directorEnvironmentSettings, category)) return false;
    directorEnvironmentSettings[category] = Boolean(enabled);

    objects.forEach(object => {
      const detected = object.userData.directorEnvironmentCategory ||
        detectDirectorEnvironmentCategory(object.userData.editorName || object.name);
      if (detected !== category) return;

      if (!enabled) {
        const base = object.userData.directorMotionBase;
        if (base) {
          object.position.copy(base.position);
          object.rotation.y = base.rotationY;
          delete object.userData.directorMotionBase;
        }
        object.traverse(child => {
          if (child.userData.directorBaseRotation !== undefined) {
            child.rotation.z = child.userData.directorBaseRotation;
            delete child.userData.directorBaseRotation;
          }
        });
      } else if (!object.userData.directorMotionBase) {
        object.userData.directorMotionBase = {
          position: object.position.clone(),
          rotationY: object.rotation.y,
          phase: (objects.indexOf(object) + 1) * 1.73
        };
      }
    });
    return true;
  }

  function startAllEnvironmentAnimations(enabled = true) {
    Object.keys(directorEnvironmentSettings).forEach(category => {
      setEnvironmentAnimation(category, enabled);
    });
    return true;
  }

  function updateDirectorEnvironmentAnimations(delta) {
    directorEnvironmentClock += Math.min(Math.max(delta, 0), 0.05);

    objects.forEach(object => {
      const category = object.userData.directorEnvironmentCategory ||
        detectDirectorEnvironmentCategory(object.userData.editorName || object.name);

      if (!category || !directorEnvironmentSettings[category]) return;

      if (!object.userData.directorMotionBase) {
        object.userData.directorMotionBase = {
          position: object.position.clone(),
          rotationY: object.rotation.y,
          phase: (objects.indexOf(object) + 1) * 1.73
        };
      }

      const base = object.userData.directorMotionBase;
      const t = directorEnvironmentClock + base.phase;

      if (category === 'grass') {
        object.traverse(child => {
          if (!child.isMesh && !child.isGroup) return;
          if (child.userData.directorBaseRotation === undefined) {
            child.userData.directorBaseRotation = child.rotation.z;
          }
          child.rotation.z = child.userData.directorBaseRotation +
            Math.sin(t * 2.2 + child.id) * 0.07;
        });
      } else if (category === 'clouds') {
        object.position.x = base.position.x + Math.sin(t * 0.12) * 2.5;
        object.position.y = base.position.y + Math.sin(t * 0.25) * 0.12;
      } else {
        const aerial = category === 'birds' || category === 'butterflies';
        const radius = aerial ? 1.3 : 0.45;
        const speed = category === 'butterflies' ? 1.25 :
          category === 'birds' ? 0.75 : 0.45;

        object.position.x = base.position.x + Math.sin(t * speed) * radius;
        object.position.z = base.position.z + Math.cos(t * speed) * radius;
        object.position.y = base.position.y +
          Math.sin(t * (aerial ? 2 : 1.5)) * (aerial ? 0.35 : 0.04);
        object.rotation.y = base.rotationY +
          Math.atan2(Math.cos(t * speed), -Math.sin(t * speed));
      }
    });
  }

  function animate() {
    if (!renderer) return;

    animationId = requestAnimationFrame(animate);

    if (controls) controls.update();
    if (cameraFollow?.objects?.length) {
      const activeObjects = cameraFollow.objects.filter(object =>
        object && object.parent && objects.includes(object)
      );

      cameraFollow.objects = activeObjects;

      if (!activeObjects.length) {
        cameraFollow = null;
      } else {
        const bounds = new THREE.Box3();
        activeObjects.forEach(object => bounds.expandByObject(object));

        const center = bounds.getCenter(new THREE.Vector3());
        const sphere = bounds.getBoundingSphere(new THREE.Sphere());
        const radius = Math.max(sphere.radius, 1);

        const target = center.add(new THREE.Vector3(0, 1.2, 0));
        const shift = target.clone().sub(cameraFollow.lastTarget);

        camera.position.add(shift);
        controls.target.add(shift);
        cameraFollow.lastTarget.copy(target);

        // Near/Far group follow automatically adjusts framing as characters spread.
        // Current View mode preserves the user's manually chosen camera distance.
        if (cameraFollow.mode !== 'current') {
          const desiredDistance = radius * (
            cameraFollow.mode === 'far' ? 5.5 : 2.8
          );

          const cameraOffset = camera.position.clone().sub(controls.target);
          const currentDistance = cameraOffset.length();
          const smoothDistance = THREE.MathUtils.lerp(
            currentDistance,
            desiredDistance,
            0.08
          );

          if (cameraOffset.lengthSq() > 0.0001) {
            cameraOffset.setLength(Math.max(smoothDistance, 2));
            camera.position.copy(controls.target).add(cameraOffset);
          }
        }
      }
    } else if (cameraFollow?.object && objects.includes(cameraFollow.object)) {
      const current = cameraFollow.object.position;
      const target = current.clone().add(cameraFollow.targetOffset || new THREE.Vector3(0, 1.2, 0));
      const shift = target.sub(controls.target);

      controls.target.add(shift);
      camera.position.add(shift);
      cameraFollow.lastPosition.copy(current);
      cameraFollow.offset.copy(camera.position.clone().sub(current));
    }
    const delta = clock.getDelta();
    updateDirectorEnvironmentAnimations(delta);
    objects.forEach(object => object.userData.mixer?.update(delta));
    updateDirectorJumps(delta);
    if (selectionBox && selected) selectionBox.update();

    renderer.render(scene, camera);
  }

  function selectFromPointer(event) {
    if (!initialized || !raycaster) return;
    if (terrainMode) { sculptTerrain(event); return; }

    // Gizmo drag ko object selection na samjho.
    if (transformControls && transformControls.axis) return;

    const rect = renderer.domElement.getBoundingClientRect();

    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);

    const hits = raycaster.intersectObjects(objects, true);

    if (!hits.length) {
      selectObject(null);
      return;
    }

    let root = hits[0].object;
    while (root.parent && root.parent !== scene) {
      root = root.parent;
    }

    if (!objects.includes(root)) return;

    if (event.shiftKey) {
      const index = selectedObjects.indexOf(root);
      if (index >= 0) selectedObjects.splice(index, 1);
      else selectedObjects.push(root);

      selected = selectedObjects[selectedObjects.length - 1] || null;
      updateSelection();
    } else {
      selectObject(root);
    }
  }

  function updateSelection() {
    if (selectionBox) {
      scene.remove(selectionBox);
      selectionBox = null;
    }

    if (selected) {
      selectionBox = new THREE.BoxHelper(selected, 0xffdf45);
      scene.add(selectionBox);
    }

    if (transformControls) {
      if (selected && activeMode !== 'select' &&
          !selected.userData.locked) {
        transformControls.attach(selected);
        transformControls.setMode(activeMode);
      } else {
        transformControls.detach();
      }
    }

    updateProperties();
    updateModeButtons();
  }

  function selectObject(object) {
    selected = object;
    selectedObjects = object ? [object] : [];
    updateSelection();
  }

  function refreshSelection() {
    if (!selected) return;

    if (selectionBox) scene.remove(selectionBox);

    selectionBox = new THREE.BoxHelper(selected, 0xffdf45);
    scene.add(selectionBox);

    updateProperties();
  }

  function updateProperties() {
    const name = $('selectedObjectName');

    if (name) {
      name.textContent = selected
        ? (selected.userData.editorName || 'Object')
        : 'No object selected';
    }

    const values = {
      objectPosX: selected?.position.x ?? 0,
      objectPosY: selected?.position.y ?? 0,
      objectPosZ: selected?.position.z ?? 0,
      objectRotX: selected ? THREE.MathUtils.radToDeg(selected.rotation.x) : 0,
      objectRotY: selected ? THREE.MathUtils.radToDeg(selected.rotation.y) : 0,
      objectRotZ: selected ? THREE.MathUtils.radToDeg(selected.rotation.z) : 0,
      objectScale: selected ? selected.scale.x : 1
    };

    Object.entries(values).forEach(([id, value]) => {
      const input = $(id);
      if (input) input.value = Number(value).toFixed(2);
    });

    [
      'objectPosX', 'objectPosY', 'objectPosZ',
      'objectRotX', 'objectRotY', 'objectRotZ', 'objectScale',
      'duplicateObject', 'deleteObject'
    ].forEach(id => {
      if ($(id)) $(id).disabled = !selected;
    });

    const colorInput = $('objectColor');
    const colorDisabled = !selected || Boolean(selected.userData.locked);

    if (colorInput) {
      colorInput.value = selected?.userData.editorColor || '#ffffff';
      colorInput.disabled = colorDisabled;
    }

    document.querySelectorAll('[data-object-color]').forEach(button => {
      button.disabled = colorDisabled;
    });

    updateModeButtons();
  }

  function setSelectedObjectColor(color) {
    if (!selected || selected.userData.locked) return false;
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) return false;

    remember();

    selected.userData.editorColor = color;

    selected.traverse(child => {
      if (!child.isMesh || !child.material) return;

      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material];

      materials.forEach(material => {
        if (material.color) {
          material.color.set(color);
          material.needsUpdate = true;
        }
      });
    });

    scheduleWorldSave();
    status('Object color updated');
    return true;
  }

  function updateModeButtons() {
    const modes = {
      select: ['modeSelect', 'modeSelectPanel'],
      translate: ['modeMove', 'modeMovePanel'],
      rotate: ['modeRotate', 'modeRotatePanel'],
      scale: ['modeScale', 'modeScalePanel']
    };

    Object.entries(modes).forEach(([mode, ids]) => {
      ids.forEach(id => {
        const button = $(id);
        if (button) button.classList.toggle('active', activeMode === mode);
      });
    });
  }

  function setMode(mode) {
    activeMode = mode;

    if (transformControls) {
      if (selected && mode !== 'select') {
        transformControls.attach(selected);
        transformControls.setMode(mode);
      } else {
        transformControls.detach();
      }
    }

    updateModeButtons();

    const labels = {
      select: 'Selection mode',
      translate: 'Move mode',
      rotate: 'Rotate mode',
      scale: 'Scale mode'
    };

    status(labels[mode] || 'Ready');
  }

  function editTransform() {
    if (!selected || selected.userData.locked) return;

    remember();

    const number = id => Number($(id).value) || 0;

    selected.position.set(
      number('objectPosX'),
      number('objectPosY'),
      number('objectPosZ')
    );

    selected.rotation.set(
      THREE.MathUtils.degToRad(number('objectRotX')),
      THREE.MathUtils.degToRad(number('objectRotY')),
      THREE.MathUtils.degToRad(number('objectRotZ'))
    );

    const scale = Math.max(0.1, number('objectScale'));
    selected.scale.setScalar(scale);

    refreshSelection();
    scheduleWorldSave();
  }

  function duplicateObject() {
    if (!selectedObjects.length) return;

    remember();
    const source = [...selectedObjects];
    const copies = [];

    source.forEach(original => {
      const copy = original.clone(true);
      copy.position.x += 1.5;
      copy.userData = { ...original.userData };
      copy.userData.editorName =
        (original.userData.editorName || 'Object') + ' Copy';
      scene.add(copy);
      objects.push(copy);
      copies.push(copy);
    });

    selectedObjects = copies;
    selected = copies[copies.length - 1] || null;
    updateSelection();
    scheduleWorldSave();
    status(copies.length + ' object(s) duplicated');
  }

  function deleteObject() {
    if (!selectedObjects.length) return;

    const targets = selectedObjects.filter(object => !object.userData.locked);
    if (!targets.length) {
      status('Unlock object before deleting');
      return;
    }

    remember();

    targets.forEach(object => scene.remove(object));
    objects = objects.filter(object => !targets.includes(object));

    selectObject(null);
    scheduleWorldSave();
    status(targets.length + ' object(s) deleted');
  }

  function copyObjects() {
    if (!selectedObjects.length) return;
    clipboardObjects = selectedObjects.map(object => object.clone(true));
    status(clipboardObjects.length + ' object(s) copied');
  }

  function pasteObjects() {
    if (!clipboardObjects.length) {
      status('Clipboard empty');
      return;
    }

    remember();
    const copies = clipboardObjects.map(original => {
      const copy = original.clone(true);
      copy.position.x += 2;
      copy.userData = { ...original.userData };
      copy.userData.editorName =
        (original.userData.editorName || 'Object') + ' Copy';
      copy.userData.locked = false;
      scene.add(copy);
      objects.push(copy);
      return copy;
    });

    selectedObjects = copies;
    selected = copies[copies.length - 1] || null;
    updateSelection();
    scheduleWorldSave();
    status('Objects pasted');
  }

  function renameObject() {
    if (!selected) return;
    const input = $('renameObjectInput');
    const name = input?.value.trim();
    if (!name) {
      status('Enter an object name');
      return;
    }

    selected.userData.editorName = name;
    updateProperties();
    scheduleWorldSave();
    status('Object renamed');
  }

  function toggleObjectLock() {
    if (!selectedObjects.length) return;

    const shouldLock = selectedObjects.some(object => !object.userData.locked);
    selectedObjects.forEach(object => {
      object.userData.locked = shouldLock;
    });
    scheduleWorldSave();

    if (selected?.userData.locked && transformControls) {
      transformControls.detach();
    } else if (selected && activeMode !== 'select' && transformControls) {
      transformControls.attach(selected);
      transformControls.setMode(activeMode);
    }

    const button = $('lockObjects');
    if (button) button.textContent = shouldLock ? 'Unlock' : 'Lock';

    status(shouldLock ? 'Objects locked' : 'Objects unlocked');
  }

  function toggleObjectVisibility() {
    if (!selectedObjects.length) return;

    const show = selectedObjects.some(object => !object.visible);
    selectedObjects.forEach(object => {
      object.visible = show;
    });

    scheduleWorldSave();
    status(show ? 'Objects visible' : 'Objects hidden');
  }

  function snapToGround() {
    if (!selectedObjects.length) return;

    remember();

    selectedObjects.forEach(object => {
      if (object.userData.locked) return;
      object.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(object);
      if (!bounds.isEmpty()) {
        object.position.y += environmentConfig.groundHeight - bounds.min.y;
      }
    });

    refreshSelection();
    scheduleWorldSave();
    status('Selected objects snapped to ground');
  }

  function toggleGrid() {
    if (!gridHelper) return;
    gridHelper.visible = !gridHelper.visible;
    environmentConfig.gridVisible = gridHelper.visible;
    scheduleWorldSave();
    const button = $('toggleGrid');
    if (button) button.textContent = gridHelper.visible ? 'Hide Grid' : 'Show Grid';
  }

  function addCube() {
    if (!initialized) return;
    remember();
    const object = createPrimitive('cube');
    object.position.set(0, 0.75, 0);
    addObject(object, 'Cube');
    selected.userData.editorType = 'cube';
    scheduleWorldSave();
  }

  function addSphere() {
    if (!initialized) return;
    remember();
    const object = createPrimitive('sphere');
    object.position.set(0, 0.8, 0);
    addObject(object, 'Sphere');
    selected.userData.editorType = 'sphere';
    scheduleWorldSave();
  }

  function addTree() {
    if (!initialized) return;
    remember();
    const object = createPrimitive('tree');
    addObject(object, 'Tree');
    selected.userData.editorType = 'tree';
    scheduleWorldSave();
  }

  function resetCamera() {
    if (!camera) return;

    cameraFollow = null;
    camera.position.set(8, 7, 10);
    camera.lookAt(0, 0, 0);

    if (controls) {
      controls.target.set(0, 0, 0);
      controls.update();
    }
  }

  async function importModel(fileList) {
    const files = Array.from(fileList || []).filter(file => file && file.name);
    if (!files.length || !initialized) return;

    const modelIndex = files.findIndex(file => /\.(glb|gltf)$/i.test(file.name));
    if (modelIndex < 0) {
      status('GLB/GLTF file ke saath BIN aur texture files select karo.');
      return;
    }

    const modelFile = files[modelIndex];
    const batchId = crypto.randomUUID();
    const savedIds = [];
    const mimeTypes = {
      glb: 'model/gltf-binary',
      gltf: 'model/gltf+json',
      bin: 'application/octet-stream',
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      webp: 'image/webp'
    };

    try {
      for (const file of files) {
        const ext = file.name.split('.').pop().toLowerCase();
        const asset = {
          id: crypto.randomUUID(),
          importBatchId: batchId,
          relativePath: file.webkitRelativePath || file.name,
          name: file.name,
          category: file === modelFile ? 'model' : 'Objects & Props',
          mime: file.type || mimeTypes[ext] || 'application/octet-stream',
          size: file.size,
          blob: file,
          addedAt: Date.now()
        };

        await window.HemantaStorage.put('assets', asset);
        savedIds.push(asset.id);
      }

      await loadAssetObject(savedIds[modelIndex], true);

      const forwardToManualDirector = () => {
        const frame = document.getElementById('originalManualStudioFrame');
        const studio = frame?.contentWindow?.studio;
        if (studio && typeof studio.importCharacter === 'function') {
          studio.importCharacter(modelFile, files);
          return true;
        }
        return false;
      };
      if (!forwardToManualDirector()) {
        const frame = document.getElementById('originalManualStudioFrame');
        if (frame) frame.addEventListener('load', () => {
          if (!forwardToManualDirector()) console.warn('Manual Director not ready for GLB import.');
        }, { once: true });
        else console.warn('Manual Director iframe not found; model remains in New App.');
      }

      status('Model imported with companion files: ' + modelFile.name);
      window.dispatchEvent(new Event('hemanta-assets-updated'));
    } catch (error) {
      console.error('Model import failed:', error);

      for (const id of savedIds) {
        try {
          await window.HemantaStorage.remove('assets', id);
        } catch (cleanupError) {
          console.warn('Import cleanup failed:', cleanupError);
        }
      }

      status('Import failed: ' + (error.message || 'Check model files.'));
    }
  }
  async function loadAssetObject(assetId, addToScene = true) {
    const assets = await window.HemantaStorage.all('assets');
    const asset = assets.find(item => item.id === assetId);
    if (!asset || !asset.blob) throw new Error('Asset file not found in local storage');
    if (!THREE.GLTFLoader) throw new Error('GLTFLoader unavailable');

    const batchAssets = asset.importBatchId
      ? assets.filter(item => item.importBatchId === asset.importBatchId && item.blob)
      : [asset];

    const objectUrls = [];
    const urlByPath = new Map();
    const basenameCandidates = new Map();

    const normalizePath = value => {
      try {
        return decodeURIComponent(String(value).split('?')[0])
          .replace(/\\/g, '/')
          .replace(/^\/+/, '')
          .replace(/^\.\//, '');
      } catch (_) {
        return String(value).split('?')[0]
          .replace(/\\/g, '/')
          .replace(/^\/+/, '')
          .replace(/^\.\//, '');
      }
    };

    const assetPath = normalizePath(asset.relativePath || asset.name);
    const baseDir = assetPath.includes('/')
      ? assetPath.slice(0, assetPath.lastIndexOf('/') + 1)
      : '';

    for (const item of batchAssets) {
      const url = URL.createObjectURL(item.blob);
      objectUrls.push(url);

      const fullPath = normalizePath(item.relativePath || item.name);
      urlByPath.set(fullPath, url);

      const basename = normalizePath(item.name).split('/').pop();
      if (!basenameCandidates.has(basename)) {
        basenameCandidates.set(basename, new Set());
      }
      basenameCandidates.get(basename).add(url);
    }

    const manager = new THREE.LoadingManager();
    manager.setURLModifier(requestedUrl => {
      if (/^(data:|blob:|https?:)/i.test(requestedUrl)) {
        return requestedUrl;
      }

      let resolvedPath = normalizePath(requestedUrl);

      try {
        const baseUrl = 'https://asset.local/' + baseDir;
        resolvedPath = normalizePath(
          new URL(requestedUrl, baseUrl).pathname
        );
      } catch (_) {}

      const exact = urlByPath.get(resolvedPath);
      if (exact) return exact;

      const basename = resolvedPath.split('/').pop();
      const candidates = basenameCandidates.get(basename);

      if (candidates?.size === 1) {
        return [...candidates][0];
      }

      console.warn('GLTF dependency not found or ambiguous:', requestedUrl);
      return requestedUrl;
    });

    const extension = asset.name.split('.').pop().toLowerCase();
    const loader = new THREE.GLTFLoader(manager);

    try {
      const source = extension === 'gltf'
        ? await asset.blob.text()
        : await asset.blob.arrayBuffer();

      const result = await new Promise((resolve, reject) => {
        loader.parse(source, '', resolve, reject);
      });

      const object = result.scene || result.scenes?.[0];
      if (!object) throw new Error('GLTF scene missing');

      object.userData.editorType = 'model';
      object.userData.editorName = asset.name;
      object.userData.assetId = asset.id;
      object.userData.directorEnvironmentCategory = detectDirectorEnvironmentCategory(asset.name);
      object.userData.animations = result.animations || [];

      if (result.animations?.length) {
        object.userData.mixer = new THREE.AnimationMixer(object);
      }

      if (addToScene) {
        remember();
        addObject(object, asset.name);
        scheduleWorldSave();
      }

      return object;
    } finally {
      objectUrls.forEach(url => URL.revokeObjectURL(url));
    }
  }

  async function addAssetToWorld(assetId) {
    if (!initialized) throw new Error('Pehle ek world open karo');
    const existing = objects.find(
      item => String(item.userData.assetId) === String(assetId)
    );
    if (existing) {
      selectObject(existing);
      return existing;
    }
    const object = await loadAssetObject(assetId, true);
    object.position.set(0, 0, 0);
    selectObject(object);
    scheduleWorldSave();
    return object;
  }


  function followObject(mode) {
    if (!camera || !controls || !selected) return false;

    const target = selected.position.clone().add(new THREE.Vector3(0, 1.2, 0));
    let offset;

    if (mode === 'current') {
      offset = camera.position.clone().sub(controls.target);
    } else {
      const distance = mode === 'far' ? 11 : 4.5;
      const height = mode === 'far' ? 5 : 2.8;
      offset = new THREE.Vector3(distance * 0.7, height - 1.2, distance);
    }

    controls.target.copy(target);
    camera.position.copy(target).add(offset);
    controls.enabled = true;
    controls.update();

    cameraFollow = {
      object: selected,
      mode,
      offset: camera.position.clone().sub(selected.position),
      targetOffset: new THREE.Vector3(0, 1.2, 0),
      lastPosition: selected.position.clone()
    };

    return true;
  }
  let cameraFollow = null;
  let terrainMode = null;
  let terrainPointerDown = false;
  function moveSelected(direction, amount = 0.18) {
    if (!selected || selected.userData.locked) return false;

    const vector = {
      forward: [0, 0, -1],
      back: [0, 0, 1],
      left: [-1, 0, 0],
      right: [1, 0, 0]
    }[direction];

    if (!vector) return false;

    selected.position.x += vector[0] * amount;
    selected.position.z += vector[2] * amount;

    // Character model forward direction assumed to be local +Z.
    selected.rotation.y = Math.atan2(vector[0], vector[2]);

    refreshSelection();
    scheduleWorldSave();
    return true;
  }

  function jumpSelected(height = 0.85, duration = 0.72) {
    if (!selected || selected.userData.locked) return false;

    if (selected.userData.directorJump) return false;

    selected.userData.directorJump = {
      baseY: selected.position.y,
      elapsed: 0,
      duration: Math.max(0.3, duration),
      height: Math.max(0.2, height)
    };

    return true;
  }

  function updateDirectorJumps(delta) {
    objects.forEach(object => {
      const jump = object.userData.directorJump;
      if (!jump) return;

      jump.elapsed += delta;

      const progress = Math.min(1, jump.elapsed / jump.duration);
      const arc = 4 * jump.height * progress * (1 - progress);

      object.position.y = jump.baseY + arc;

      if (progress >= 1) {
        object.position.y = jump.baseY;
        delete object.userData.directorJump;
        scheduleWorldSave();
      }
    });
  }
  function playSelectedAnimation(index = 0, loop = false) {
    if (!selected?.userData.mixer || !selected.userData.animations?.length) return false;
    const clip = selected.userData.animations[index] || selected.userData.animations[0];
    selected.userData.mixer.stopAllAction();
    const action = selected.userData.mixer.clipAction(clip);
    action.reset(); action.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    action.clampWhenFinished = true; action.play(); return true;
  }
  function stopSelectedAnimation() { if (selected?.userData.mixer) selected.userData.mixer.stopAllAction(); }

  // MULTI-CHARACTER DIRECTOR ENGINE
  function playObjectAnimation(object, actionName = 'idle', loop = true) {
    if (!object?.userData?.mixer || !object.userData.animations?.length) {
      return false;
    }

    const clips = object.userData.animations;
    const key = String(actionName || '').toLowerCase();

    const aliases = {
      dance: ['dance', 'dancing'],
      run: ['run', 'running', 'sprint'],
      walk: ['walk', 'walking'],
      talk: ['talk', 'talking', 'speak', 'speaking'],
      idle: ['idle', 'stand', 'standing', 'breath'],
      jump: ['jump', 'jumping']
    };

    const names = aliases[key] || [key];
    let index = clips.findIndex(clip => {
      const name = String(clip.name || '').toLowerCase();
      return names.some(alias => name.includes(alias));
    });

    if (index < 0 && /^\d+$/.test(key)) {
      index = Number(key);
    }

    if (index < 0 || !clips[index]) return false;

    object.userData.mixer.stopAllAction();

    const action = object.userData.mixer.clipAction(clips[index]);
    action.reset();
    action.setLoop(
      loop ? THREE.LoopRepeat : THREE.LoopOnce,
      loop ? Infinity : 1
    );
    action.clampWhenFinished = true;
    action.play();

    return true;
  }

  function stopObjectAnimation(object) {
    if (!object?.userData?.mixer) return false;
    object.userData.mixer.stopAllAction();
    return true;
  }

  function moveObject(object, direction, amount = 0.18) {
    if (!object || object.userData?.locked) return false;

    const vectors = {
      forward: [0, 0, -1],
      back: [0, 0, 1],
      left: [-1, 0, 0],
      right: [1, 0, 0]
    };

    const vector = vectors[direction];
    if (!vector) return false;

    object.position.x += vector[0] * amount;
    object.position.z += vector[2] * amount;
    object.rotation.y = Math.atan2(vector[0], vector[2]);

    scheduleWorldSave();
    return true;
  }

  function frameObjects(targetObjects, padding = 1.45) {
    if (!camera || !controls) return false;

    const list = (Array.isArray(targetObjects) ? targetObjects : [targetObjects])
      .filter(object => object && object.parent);

    if (!list.length) return false;

    const bounds = new THREE.Box3();
    list.forEach(object => bounds.expandByObject(object));

    if (bounds.isEmpty()) return false;

    const center = bounds.getCenter(new THREE.Vector3());
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    const radius = Math.max(sphere.radius, 1);

    const verticalFov = THREE.MathUtils.degToRad(camera.fov || 45);
    const aspect = Math.max(camera.aspect || 1, 0.1);
    const horizontalFov = 2 * Math.atan(
      Math.tan(verticalFov / 2) * aspect
    );
    const limitingFov = Math.min(verticalFov, horizontalFov);
    const distance = (radius / Math.sin(limitingFov / 2)) * padding;

    const direction = new THREE.Vector3(1, 0.65, 1).normalize();

    cameraFollow = null;
    controls.enabled = true;
    controls.target.copy(center);
    camera.position.copy(center).addScaledVector(direction, distance);
    camera.near = Math.max(0.01, distance / 1000);
    camera.far = Math.max(1000, distance * 20);
    camera.updateProjectionMatrix();
    controls.update();

    return true;
  }


  // DIRECTOR FREE CAMERA CONTROLS

  function followDirectorGroup(targetObjects, mode = 'current') {
    if (!camera || !controls) return false;

    const list = (Array.isArray(targetObjects) ? targetObjects : [targetObjects])
      .filter(object => object && objects.includes(object));

    if (!list.length) return false;

    const bounds = new THREE.Box3();
    list.forEach(object => bounds.expandByObject(object));

    const center = bounds.getCenter(new THREE.Vector3());
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    const radius = Math.max(sphere.radius, 1);
    const target = center.add(new THREE.Vector3(0, 1.2, 0));

    let offset;

    if (mode === 'current') {
      offset = camera.position.clone().sub(controls.target);
    } else {
      const distance = radius * (mode === 'far' ? 5.5 : 2.8);
      const direction = new THREE.Vector3(1, 0.55, 1).normalize();
      offset = direction.multiplyScalar(distance);
    }

    controls.target.copy(target);
    camera.position.copy(target).add(offset);
    controls.enabled = true;
    controls.update();

    cameraFollow = {
      objects: list,
      lastTarget: controls.target.clone(),
      mode
    };

    return true;
  }

  function configureDirectorCameraControls() {
    if (!controls) return false;

    controls.enabled = true;
    controls.enableRotate = true;
    controls.enableZoom = true;
    controls.enablePan = true;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.rotateSpeed = 0.85;
    controls.zoomSpeed = 1.0;
    controls.panSpeed = 0.85;
    controls.screenSpacePanning = true;
    controls.minDistance = 1.2;
    controls.maxDistance = 250;

    if (controls.touches && THREE.TOUCH) {
      controls.touches.ONE = THREE.TOUCH.ROTATE;
      controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    }

    controls.update();
    return true;
  }

  function zoomDirectorCamera(direction, factor = 1.2) {
    if (!camera || !controls) return false;

    const distance = camera.position.distanceTo(controls.target);
    const safeFactor = Math.max(1.05, Math.min(Number(factor) || 1.2, 2));

    const nextDistance = direction === 'in'
      ? distance / safeFactor
      : distance * safeFactor;

    const clamped = THREE.MathUtils.clamp(
      nextDistance,
      controls.minDistance || 1.2,
      controls.maxDistance || 250
    );

    const offset = camera.position.clone().sub(controls.target);
    if (offset.lengthSq() < 0.0001) return false;

    offset.setLength(clamped);
    camera.position.copy(controls.target).add(offset);
    controls.update();
    return true;
  }

  function panDirectorCamera(horizontal = 0, vertical = 0) {
    if (!camera || !controls) return false;

    camera.updateMatrix();

    const right = new THREE.Vector3()
      .setFromMatrixColumn(camera.matrix, 0)
      .normalize();

    const up = new THREE.Vector3()
      .setFromMatrixColumn(camera.matrix, 1)
      .normalize();

    const distance = camera.position.distanceTo(controls.target);
    const scale = Math.max(0.01, distance * 0.002);

    const offset = right.multiplyScalar(Number(horizontal) * scale)
      .add(up.multiplyScalar(Number(vertical) * scale));

    camera.position.add(offset);
    controls.target.add(offset);
    controls.update();
    return true;
  }

  function focusDirectorSelection() {
    if (!selected) return false;
    return frameObjects([selected], 1.8);
  }

  function setDirectorFreeCamera() {
    cameraFollow = null;
    return configureDirectorCameraControls();
  }

  function getCanvas() { return renderer?.domElement || null; }
  function getSelected() { return selected; }

  function getWorldAssetObjects() {
    return objects.filter(object =>
      object && object.userData && object.userData.assetId
    );
  }

  function selectWorldAssetObject(index) {
    const list = getWorldAssetObjects();
    const object = list[Number(index)];
    if (!object || !objects.includes(object)) return false;
    selectObject(object);
    return true;
  }

  function removeWorldAssetObject(index) {
    const list = getWorldAssetObjects();
    const object = list[Number(index)];
    if (!object || !objects.includes(object)) return false;
    if (object.userData.locked) return false;

    remember();
    scene.remove(object);
    objects = objects.filter(item => item !== object);
    selectObject(null);
    clearTimeout(saveTimer);
    saveTimer = null;
    status('Character removed from current world');
    return true;
  }

  function setSelectedExpression(expression) {
    if (!selected) return { ok: false, reason: 'no-selection' };

    const presets = {
      happy: ['happy', 'smile', 'joy'],
      sad: ['sad', 'frown', 'sorrow'],
      angry: ['angry', 'rage', 'mad'],
      wow: ['surprise', 'surprised', 'wow']
    };

    const selectedKeys = presets[String(expression || '').toLowerCase()];
    if (!selectedKeys) return { ok: false, reason: 'unknown-expression' };

    const allExpressionKeys = Object.values(presets).flat();
    let matched = 0;

    selected.traverse(child => {
      const dictionary = child.morphTargetDictionary;
      const influences = child.morphTargetInfluences;

      if (!dictionary || !influences) return;

      for (const [name, index] of Object.entries(dictionary)) {
        if (index < 0 || index >= influences.length) continue;

        const normalized = name.toLowerCase();

        // Sirf known expression morph targets update karo.
        // Blink, eye movement aur unrelated morph targets preserve rahenge.
        if (!allExpressionKeys.some(key => normalized.includes(key))) continue;

        const active = selectedKeys.some(key => normalized.includes(key));
        influences[index] = active ? 1 : 0;

        if (active) matched++;
      }
    });

    return matched
      ? { ok: true, matched }
      : { ok: false, reason: 'no-compatible-morph-target' };
  }

  function setTerrainMode(mode) {
    terrainMode = mode;
    if (controls) controls.enabled = !mode;
    status(mode ? `Terrain ${mode}: drag on ground` : 'Terrain editing off');
    ['terrainRaise','terrainLower','terrainSmooth'].forEach(id => $(id)?.classList.toggle('active', id === `terrain${mode?.[0]?.toUpperCase()}${mode?.slice(1)}`));
  }
  function sculptTerrain(event) {
    if (!terrainMode || !groundMesh || !raycaster) return false;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObject(groundMesh, false)[0];
    if (!hit) return true;
    const local = groundMesh.worldToLocal(hit.point.clone());
    const position = groundMesh.geometry.attributes.position;
    const brush = Number($('terrainBrush')?.value || 4) * (Number(environmentConfig.groundSize) / 100) * 0.45;
    const strength = 0.055;
    const previous = terrainMode === 'smooth' ? position.array.slice() : null;
    const rowSize = 65;
    for (let i = 0; i < position.count; i++) {
      const dx = position.getX(i) - local.x;
      const dy = position.getY(i) - local.y;
      const distance = Math.sqrt(dx*dx + dy*dy);
      if (distance > brush) continue;
      const falloff = 1 - distance / brush;
      const current = position.getZ(i);
      if (terrainMode === 'raise') position.setZ(i, current - strength * falloff);
      else if (terrainMode === 'lower') position.setZ(i, current + strength * falloff);
      else {
        const neighbors = [i-1, i+1, i-rowSize, i+rowSize].filter(n => n >= 0 && n < position.count && Math.abs(Math.floor(n/rowSize)-Math.floor(i/rowSize)) <= 1);
        const average = neighbors.reduce((sum, n) => sum + previous[n*3+2], current) / (neighbors.length + 1);
        position.setZ(i, current + (average-current) * falloff * 0.55);
      }
    }
    position.needsUpdate = true;
    groundMesh.geometry.computeVertexNormals();
    scheduleWorldSave();
    return true;
  }

  function bindEditor() {
    bindEnvironmentControls();
    $('addCube')?.addEventListener('click', addCube);
    $('addSphere')?.addEventListener('click', addSphere);
    $('addTree')?.addEventListener('click', addTree);
    $('terrainRaise')?.addEventListener('click', () => setTerrainMode(terrainMode === 'raise' ? null : 'raise'));
    $('terrainLower')?.addEventListener('click', () => setTerrainMode(terrainMode === 'lower' ? null : 'lower'));
    $('terrainSmooth')?.addEventListener('click', () => setTerrainMode(terrainMode === 'smooth' ? null : 'smooth'));
    $('resetCamera')?.addEventListener('click', resetCamera);

    $('objectColor')?.addEventListener('input', event => {
      setSelectedObjectColor(event.target.value);
    });

    document.querySelectorAll('[data-object-color]').forEach(button => {
      button.addEventListener('click', () => {
        setSelectedObjectColor(button.dataset.objectColor);
        updateProperties();
      });
    });

    $('duplicateObject')?.addEventListener('click', duplicateObject);
    $('deleteObject')?.addEventListener('click', deleteObject);
    $('copyObjects')?.addEventListener('click', copyObjects);
    $('pasteObjects')?.addEventListener('click', pasteObjects);
    $('renameObject')?.addEventListener('click', renameObject);
    $('lockObjects')?.addEventListener('click', toggleObjectLock);
    $('visibilityObjects')?.addEventListener('click', toggleObjectVisibility);
    $('snapGround')?.addEventListener('click', snapToGround);
    $('toggleGrid')?.addEventListener('click', toggleGrid);
    $('undoObject')?.addEventListener('click', undo);
    $('redoObject')?.addEventListener('click', redo);

    $('modeSelect')?.addEventListener('click', () => setMode('select'));
    $('modeMove')?.addEventListener('click', () => setMode('translate'));
    $('modeRotate')?.addEventListener('click', () => setMode('rotate'));
    $('modeScale')?.addEventListener('click', () => setMode('scale'));

    $('modeSelectPanel')?.addEventListener('click', () => setMode('select'));
    $('modeMovePanel')?.addEventListener('click', () => setMode('translate'));
    $('modeRotatePanel')?.addEventListener('click', () => setMode('rotate'));
    $('modeScalePanel')?.addEventListener('click', () => setMode('scale'));

    [
      'objectPosX', 'objectPosY', 'objectPosZ',
      'objectRotX', 'objectRotY', 'objectRotZ', 'objectScale'
    ].forEach(id => {
      $(id)?.addEventListener('change', editTransform);
    });

    $('model3DInput')?.addEventListener('change', event => {
      importModel(event.target.files);
      event.target.value = '';
    });

    updateProperties();
    updateHistoryButtons();
    updateModeButtons();
  }

  document.addEventListener('hemanta-world-opened', event => initialize(event.detail));

  document.addEventListener('hemanta-world-settings-saved', event => {
    const world = event.detail;
    if (world && world.id === activeWorldId && world.template === 'village' &&
        (!Array.isArray(world.objects) || world.objects.length === 0)) {
      loadWorldObjects(world).catch(error => {
        console.error('Village generation failed:', error);
        status('Village map generation failed.');
      });
    }
  });

  document.addEventListener('hemanta-world-closed', () => {
    worldLoadGeneration++;

    // Capture and queue the final save before clearing editor references.
    flushWorldSave().catch(() => {});

    clearTimeout(saveTimer);
    saveTimer = null;
    activeWorldId = null;

    if (animationId) cancelAnimationFrame(animationId);
    animationId = null;

    if (resizeObserver) resizeObserver.disconnect();
    resizeObserver = null;

    if (transformControls) transformControls.detach();

    if (selectionBox) {
      scene.remove(selectionBox);
      disposeObjectResources(selectionBox);
      selectionBox = null;
    }

    // Include history and clipboard because cloned objects can share GPU resources.
    const allReferences = new Set([
      ...objects,
      ...selectedObjects,
      ...clipboardObjects
    ]);

    for (const history of [...undoStack, ...redoStack]) {
      for (const item of history) {
        if (item?.object) allReferences.add(item.object);
      }
    }

    const disposed = {
      geometries: new Set(),
      materials: new Set(),
      textures: new Set(),
      skeletons: new Set()
    };

    allReferences.forEach(object => {
      scene.remove(object);
      disposeObjectResources(object, disposed);
    });

    objects = [];
    selectedObjects = [];
    selected = null;
    clipboardObjects = [];
    undoStack = [];
    redoStack = [];

    updateHistoryButtons();
    updateProperties();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindEditor);
  } else {
    bindEditor();
  }

  window.HemantaViewport = {
    initialize,
    resize,
    resetCamera,
    undo,
    redo,
    setMode,
    selectObject,
    setSelectedObjectColor,
    snapToGround,
    addAssetToWorld,
    loadAssetObject,
    followObject,
    moveSelected,
    jumpSelected,
    playSelectedAnimation,
    stopSelectedAnimation,
    playObjectAnimation,
    stopObjectAnimation,
    moveObject,
    frameObjects,
    followDirectorGroup,
    configureDirectorCameraControls,
    zoomDirectorCamera,
    panDirectorCamera,
    focusDirectorSelection,
    setDirectorFreeCamera,
    getCanvas,
    getSelected,
    getWorldAssetObjects,
    selectWorldAssetObject,
    removeWorldAssetObject,
    setSelectedExpression,
    setEnvironmentAnimation,
    startAllEnvironmentAnimations,
    duplicateObject,
    deleteObject,
    editTransform,
    flushWorldSave,
    hasActiveWorld: () => Boolean(activeWorldId),
    setTimeOfDay(time, shouldSave = true) {
      const skyPresets = {
        morning: '#9bc7e8',
        afternoon: '#72b7ed',
        evening: '#e99a70',
        night: '#111b36'
      };

      if (!Object.prototype.hasOwnProperty.call(skyPresets, time)) {
        return false;
      }

      applyEnvironment({
        time,
        skyColor: skyPresets[time]
      }, shouldSave);

      return true;
    }
  };
})();
