const stage = document.querySelector("[data-room-stage]");
const canvas = stage?.querySelector("[data-room-canvas]");
if (!stage || !canvas) {
  // This module is only included on the home page.
} else {
  const designs = [
    {
      name: "Luxury Modern",
      description: "Soft cream drapes with generous folds, warm timber details, and natural daylight.",
      index: "CURTAIN 01 / 03",
      collection: "work.html#sheer-lace",
      linkLabel: "Explore Collection",
      fabric: "linen",
      glass: 0xb4c3c0,
      wood: 0x8b7258,
      trim: 0xb59a68
    },
    {
      name: "Royal Premium",
      description: "Deep blue velvet with fine gold accents for a richer, more dramatic finish.",
      index: "CURTAIN 02 / 03",
      collection: "work.html#materials",
      linkLabel: "Explore Collection",
      fabric: "royal",
      glass: 0x91a0a0,
      wood: 0x554936,
      trim: 0xc6a65e
    },
    {
      name: "Modern Elegant",
      description: "Airy white and soft grey patterning that keeps the room light and understated.",
      index: "CURTAIN 03 / 03",
      collection: "work.html#zebra",
      linkLabel: "Explore Collection",
      fabric: "modern",
      glass: 0xc2cdca,
      wood: 0x77766d,
      trim: 0xa9aaa3
    }
  ];

  const ui = {
    index: stage.querySelector("[data-room-index]"),
    title: stage.querySelector("[data-room-title]"),
    description: stage.querySelector("[data-room-description]"),
    page: stage.querySelector("[data-room-page]"),
    collection: stage.querySelector("[data-room-collection]"),
    previous: stage.querySelector("[data-room-prev]"),
    next: stage.querySelector("[data-room-next]"),
    tour: stage.querySelector("[data-room-tour]")
  };
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const compact = window.matchMedia("(max-width: 767px)").matches;
  const windowSpacing = compact ? 2.2 : 2.75;
  const threeUrl = "https://cdn.jsdelivr.net/npm/three@0.187.0/build/three.module.js";
  let hasInteracted = false;

  // The room is authored for a wide canvas. Using the same fixed camera on a
  // narrow phone crops the curtain group and pushes it behind the info card.
  // Derive the framing from the real stage size so the whole model stays visible.
  function framing() {
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);
    if (window.innerWidth > 767) {
      return { mobile: false, fov: 41, entranceZ: 12.8, approachZ: 7.2, wideZ: 9.1, focusZ: -.05, wideTargetY: 1.58, focusTargetY: 1.86 };
    }
    const aspect = width / height;
    const fov = 52;
    const tan = Math.tan(fov * Math.PI / 360);
    const windowPlaneZ = -4.48;
    // Enough height for all three windows; enough width for the full curtain run.
    const wideHalf = Math.max(2.45, 4.4 / aspect);
    // A focused window stays fully visible in the space above the HUD.
    const focusHalf = Math.max(2.3, 1.6 / aspect);
    const wideZ = windowPlaneZ + wideHalf / tan;
    return {
      mobile: true,
      fov,
      entranceZ: wideZ + 3.2,
      approachZ: wideZ - .9,
      wideZ,
      focusZ: windowPlaneZ + focusHalf / tan,
      wideTargetY: 1.05,
      focusTargetY: 1.1
    };
  }
  let THREE;
  let renderer;
  let scene;
  let camera;
  let currentTarget;
  let raycaster;
  let pointer;
  let displays = [];
  let hitAreas = [];
  let cameraTween = null;
  let activeIndex = 0;
  let hoveredIndex = -1;
  let tourToken = 0;
  let tourTimer = 0;
  let tourActive = false;
  let frameId = 0;
  let lastFrameTime = 0;
  let elapsedSeconds = 0;
  let isInView = false;
  let started = false;
  let disposed = false;

  const hudCopy = (index) => {
    const design = designs[index];
    ui.index.textContent = design.index;
    ui.title.textContent = design.name;
    ui.description.textContent = design.description;
    ui.page.textContent = `${String(index + 1).padStart(2, "0")} / 03`;
    ui.collection.href = design.collection;
    ui.collection.firstChild.textContent = design.linkLabel;
  };

  function addBox(THREERef, parent, width, height, depth, material, x, y, z, options = {}) {
    const mesh = new THREERef.Mesh(new THREERef.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = Boolean(options.castShadow);
    mesh.receiveShadow = options.receiveShadow !== false;
    parent.add(mesh);
    return mesh;
  }

  function createFabricTexture(THREERef, kind) {
    const fabricCanvas = document.createElement("canvas");
    fabricCanvas.width = 128;
    fabricCanvas.height = 256;
    const context = fabricCanvas.getContext("2d");
    const color = context.createLinearGradient(0, 0, 128, 0);

    if (kind === "royal") {
      color.addColorStop(0, "#142239");
      color.addColorStop(.46, "#263650");
      color.addColorStop(.54, "#182740");
      color.addColorStop(1, "#101c30");
      context.fillStyle = color;
      context.fillRect(0, 0, 128, 256);
      context.strokeStyle = "rgba(211,183,112,.52)";
      context.lineWidth = 1;
      for (let y = 12; y < 256; y += 28) {
        context.beginPath();
        context.moveTo(8, y + 8);
        context.lineTo(64, y - 3);
        context.lineTo(120, y + 8);
        context.stroke();
        context.beginPath();
        context.moveTo(64, y - 3);
        context.lineTo(64, y + 18);
        context.stroke();
        context.beginPath();
        context.arc(64, y + 8, 3.5, 0, Math.PI * 2);
        context.stroke();
      }
    } else if (kind === "modern") {
      color.addColorStop(0, "#e8e7e2");
      color.addColorStop(.48, "#f7f6f1");
      color.addColorStop(.53, "#deded9");
      color.addColorStop(1, "#efeee9");
      context.fillStyle = color;
      context.fillRect(0, 0, 128, 256);
      context.strokeStyle = "rgba(115,119,116,.28)";
      context.lineWidth = 1;
      for (let x = 9; x < 128; x += 23) {
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, 256);
        context.stroke();
        for (let y = 12; y < 256; y += 34) {
          context.beginPath();
          context.moveTo(x, y - 4);
          context.lineTo(x + 4, y);
          context.lineTo(x, y + 4);
          context.lineTo(x - 4, y);
          context.closePath();
          context.stroke();
        }
      }
    } else {
      color.addColorStop(0, "#cbbd9f");
      color.addColorStop(.42, "#e9dfcd");
      color.addColorStop(.52, "#d5c8ae");
      color.addColorStop(1, "#ede5d6");
      context.fillStyle = color;
      context.fillRect(0, 0, 128, 256);
      context.strokeStyle = "rgba(125,108,77,.19)";
      context.lineWidth = 1;
      for (let x = 3; x < 128; x += 6) {
        context.beginPath();
        context.moveTo(x, 0);
        context.lineTo(x, 256);
        context.stroke();
      }
      context.strokeStyle = "rgba(255,255,255,.18)";
      for (let y = 4; y < 256; y += 8) {
        context.beginPath();
        context.moveTo(0, y);
        context.lineTo(128, y);
        context.stroke();
      }
    }

    const texture = new THREERef.CanvasTexture(fabricCanvas);
    texture.colorSpace = THREERef.SRGBColorSpace;
    texture.wrapS = THREERef.RepeatWrapping;
    texture.wrapT = THREERef.RepeatWrapping;
    texture.anisotropy = 2;
    return texture;
  }

  function createCloth(THREERef, width, height, material, side, index) {
    const geometry = new THREERef.PlaneGeometry(width, height, compact ? 14 : 20, compact ? 22 : 30);
    const positions = geometry.attributes.position;
    for (let vertex = 0; vertex < positions.count; vertex += 1) {
      const x = positions.getX(vertex);
      const u = (x + width / 2) / width;
      const fold = Math.sin(u * Math.PI * 10) * .026 + Math.sin(u * Math.PI * 20) * .009;
      positions.setX(vertex, x + fold);
      positions.setZ(vertex, Math.cos(u * Math.PI * 10) * .032);
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
    const mesh = new THREERef.Mesh(geometry, material);
    mesh.position.set(side * width / 2, 1.9, .38);
    mesh.castShadow = !compact;
    mesh.receiveShadow = true;
    mesh.userData.basePositions = Float32Array.from(geometry.attributes.position.array);
    mesh.userData.width = width;
    mesh.userData.height = height;
    mesh.userData.phase = index * 1.8 + (side > 0 ? 1.1 : 0);
    mesh.userData.side = side;
    return mesh;
  }

  function makePlant(THREERef, parent, x, z, scale, materials) {
    const plant = new THREERef.Group();
    plant.position.set(x, 0, z);
    plant.scale.setScalar(scale);
    parent.add(plant);
    const pot = new THREERef.Mesh(new THREERef.CylinderGeometry(.25, .19, .48, 12), materials.pot);
    pot.position.y = .24;
    pot.castShadow = true;
    plant.add(pot);
    const soil = new THREERef.Mesh(new THREERef.CylinderGeometry(.2, .2, .035, 12), materials.soil);
    soil.position.y = .47;
    plant.add(soil);
    for (let leaf = 0; leaf < 7; leaf += 1) {
      const angle = leaf / 7 * Math.PI * 2;
      const blade = new THREERef.Mesh(new THREERef.ConeGeometry(.13, 1.05, 5), leaf % 2 ? materials.leaf : materials.leafLight);
      blade.position.set(Math.cos(angle) * .22, .95 + (leaf % 3) * .08, Math.sin(angle) * .16);
      blade.rotation.z = Math.cos(angle) * -.42;
      blade.rotation.x = Math.sin(angle) * .35;
      blade.castShadow = !compact;
      plant.add(blade);
    }
    const stem = new THREERef.Mesh(new THREERef.CylinderGeometry(.026, .035, .9, 6), materials.stem);
    stem.position.y = .85;
    plant.add(stem);
    return plant;
  }

  function buildRoom(THREERef) {
    scene = new THREERef.Scene();
    scene.background = new THREERef.Color("#bdb09a");
    scene.fog = new THREERef.Fog("#bdb09a", 17, 33);
    const room = new THREERef.Group();
    scene.add(room);

    const wall = new THREERef.MeshStandardMaterial({ color: 0xe6ded0, roughness: .94 });
    const sideWall = new THREERef.MeshStandardMaterial({ color: 0xd4c9b7, roughness: .94 });
    const floorMaterial = new THREERef.MeshStandardMaterial({ color: 0x8b7458, roughness: .82 });
    const wood = new THREERef.MeshStandardMaterial({ color: 0x775e42, roughness: .58 });
    const lightWood = new THREERef.MeshStandardMaterial({ color: 0xb79b73, roughness: .52 });
    const rugMaterial = new THREERef.MeshStandardMaterial({ color: 0xc7b99e, roughness: .94 });
    const sofaMaterial = new THREERef.MeshStandardMaterial({ color: 0xc9bea9, roughness: .9 });
    const cushionMaterial = new THREERef.MeshStandardMaterial({ color: 0xe0d8c9, roughness: .94 });
    const goldMaterial = new THREERef.MeshStandardMaterial({ color: 0xc4a460, metalness: .58, roughness: .36 });
    const greenMaterial = new THREERef.MeshStandardMaterial({ color: 0x58634c, roughness: .88 });
    const leafLight = new THREERef.MeshStandardMaterial({ color: 0x7c8661, roughness: .91 });
    const potMaterial = new THREERef.MeshStandardMaterial({ color: 0x8a6c54, roughness: .75 });
    const soilMaterial = new THREERef.MeshStandardMaterial({ color: 0x3b352c, roughness: 1 });
    const stemMaterial = new THREERef.MeshStandardMaterial({ color: 0x596144, roughness: .9 });

    const floor = new THREERef.Mesh(new THREERef.PlaneGeometry(11.4, 15), floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -.06, 2.8);
    floor.receiveShadow = true;
    room.add(floor);
    addBox(THREERef, room, 11.4, 3.9, .22, wall, 0, 1.92, -4.65);
    addBox(THREERef, room, .2, 3.9, 15, sideWall, -5.7, 1.92, 2.8);
    addBox(THREERef, room, .2, 3.9, 15, sideWall, 5.7, 1.92, 2.8);

    const cornice = new THREERef.MeshStandardMaterial({ color: 0xf0e9dc, roughness: .74 });
    addBox(THREERef, room, 11.3, .2, .32, cornice, 0, 3.68, -4.43);
    addBox(THREERef, room, 11.1, .17, .16, lightWood, 0, .16, -4.48);
    for (let x = -5.1; x <= 5.11; x += 1.7) {
      addBox(THREERef, room, .018, 2.95, .02, lightWood, x, 1.9, -4.525);
    }
    const cove = new THREERef.MeshStandardMaterial({ color: 0xffdc9e, emissive: 0xffc36d, emissiveIntensity: .72, roughness: .38 });
    addBox(THREERef, room, 9.6, .04, .05, cove, 0, 3.53, -4.3);

    const sun = new THREERef.DirectionalLight(0xffe4bf, 2.25);
    sun.position.set(-4.4, 5.3, 5.1);
    sun.castShadow = !compact;
    if (!compact) {
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.left = -8;
      sun.shadow.camera.right = 8;
      sun.shadow.camera.top = 7;
      sun.shadow.camera.bottom = -5;
      sun.shadow.bias = -.00035;
    }
    scene.add(sun);
    scene.add(new THREERef.HemisphereLight(0xfff4df, 0x625744, compact ? 1.65 : 1.42));
    const warmFill = new THREERef.PointLight(0xffd89d, 1.7, 12, 2);
    warmFill.position.set(0, 2.9, -1.2);
    scene.add(warmFill);

    const rug = addBox(THREERef, room, 5.2, .035, 3.25, rugMaterial, 0, -.005, 1.05);
    rug.receiveShadow = true;
    addBox(THREERef, room, 3.35, .42, 1.15, sofaMaterial, 0, .43, 1.7, { castShadow: true });
    addBox(THREERef, room, 3.35, .86, .32, sofaMaterial, 0, 1.03, 1.23, { castShadow: true });
    addBox(THREERef, room, .33, .64, 1.12, sofaMaterial, -1.52, .78, 1.7, { castShadow: true });
    addBox(THREERef, room, .33, .64, 1.12, sofaMaterial, 1.52, .78, 1.7, { castShadow: true });
    for (const x of [-1.02, 0, 1.02]) addBox(THREERef, room, .94, .16, .82, cushionMaterial, x, .74, 1.62, { castShadow: true });
    for (const x of [-1.24, 1.24]) {
      for (const z of [1.28, 2.04]) addBox(THREERef, room, .09, .34, .09, wood, x, .18, z, { castShadow: true });
    }
    const pillow = new THREERef.MeshStandardMaterial({ color: 0x79806b, roughness: .98 });
    addBox(THREERef, room, .6, .55, .2, pillow, -1.12, 1.06, 1.34, { castShadow: true });
    addBox(THREERef, room, .6, .55, .2, cushionMaterial, 1.12, 1.06, 1.34, { castShadow: true });

    addBox(THREERef, room, 2.1, .12, 1.08, lightWood, 0, .58, .05, { castShadow: true });
    for (const x of [-.82, .82]) {
      for (const z of [-.34, .42]) addBox(THREERef, room, .075, .56, .075, wood, x, .28, z, { castShadow: true });
    }
    const vaseMaterial = new THREERef.MeshStandardMaterial({ color: 0xd3c3a5, roughness: .38, metalness: .08 });
    const vase = new THREERef.Mesh(new THREERef.CylinderGeometry(.1, .16, .48, 12), vaseMaterial);
    vase.position.set(.58, .88, .05);
    vase.castShadow = !compact;
    room.add(vase);
    makePlant(THREERef, room, -4.65, -.35, .95, { pot: potMaterial, soil: soilMaterial, leaf: greenMaterial, leafLight, stem: stemMaterial });
    makePlant(THREERef, room, 4.62, -.48, .8, { pot: potMaterial, soil: soilMaterial, leaf: greenMaterial, leafLight, stem: stemMaterial });

    displays = designs.map((design, index) => {
      const x = (index - 1) * windowSpacing;
      const group = new THREERef.Group();
      group.position.set(x, 0, -4.48);
      room.add(group);
      const glassMaterial = new THREERef.MeshStandardMaterial({
        color: design.glass,
        emissive: 0x374742,
        emissiveIntensity: .28,
        roughness: .2,
        metalness: .08,
        transparent: true,
        opacity: .68
      });
      const frameMaterial = new THREERef.MeshStandardMaterial({ color: design.wood, roughness: .54, metalness: .04 });
      const recessMaterial = new THREERef.MeshStandardMaterial({ color: 0x37352e, roughness: .84 });
      addBox(THREERef, group, 1.91, 2.65, .08, recessMaterial, 0, 1.9, .025);
      addBox(THREERef, group, 1.76, 2.48, .04, glassMaterial, 0, 1.92, .09);
      addBox(THREERef, group, .045, 2.42, .045, frameMaterial, 0, 1.92, .13);
      addBox(THREERef, group, 1.7, .045, .045, frameMaterial, 0, 1.92, .13);
      for (const side of [-1, 1]) addBox(THREERef, group, .075, 2.64, .1, frameMaterial, side * .94, 1.9, .18);
      addBox(THREERef, group, 2.02, .09, .12, frameMaterial, 0, 3.22, .18);
      addBox(THREERef, group, 2.02, .1, .13, frameMaterial, 0, .59, .18);

      const railMaterial = index === 1 ? goldMaterial : frameMaterial;
      const rail = new THREERef.Mesh(new THREERef.CylinderGeometry(.035, .035, 2.18, 12), railMaterial);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0, 3.21, .34);
      rail.castShadow = !compact;
      group.add(rail);
      for (const side of [-1, 1]) addBox(THREERef, group, .08, .11, .2, railMaterial, side * 1.02, 3.17, .3);

      const texture = createFabricTexture(THREERef, design.fabric);
      const fabricMaterial = new THREERef.MeshStandardMaterial({
        color: 0xffffff,
        map: texture,
        roughness: design.fabric === "royal" ? .72 : .88,
        metalness: design.fabric === "royal" ? .035 : 0,
        side: THREERef.DoubleSide,
        emissive: 0x000000,
        emissiveIntensity: .24
      });
      const panelWidth = .9;
      const leftPanel = createCloth(THREERef, panelWidth, 2.48, fabricMaterial, -1, index);
      const rightPanel = createCloth(THREERef, panelWidth, 2.48, fabricMaterial, 1, index);
      group.add(leftPanel, rightPanel);

      if (index === 1) {
        const valance = new THREERef.MeshStandardMaterial({ color: 0x25344b, map: texture, roughness: .69, side: THREERef.DoubleSide });
        addBox(THREERef, group, 1.94, .2, .06, valance, 0, 3.02, .4, { castShadow: true });
        addBox(THREERef, group, 1.86, .025, .075, goldMaterial, 0, 2.89, .43);
        for (const side of [-1, 1]) {
          const tie = new THREERef.Mesh(new THREERef.TorusGeometry(.13, .018, 6, 18), goldMaterial);
          tie.position.set(side * .39, 1.4, .47);
          tie.rotation.y = Math.PI / 2;
          group.add(tie);
        }
      } else if (index === 2) {
        const valance = new THREERef.MeshStandardMaterial({ color: 0xe6e5df, roughness: .9, side: THREERef.DoubleSide });
        addBox(THREERef, group, 1.9, .11, .05, valance, 0, 3.02, .39);
      } else {
        const valance = new THREERef.MeshStandardMaterial({ color: 0xd6c9b1, roughness: .91, side: THREERef.DoubleSide });
        addBox(THREERef, group, 1.9, .11, .05, valance, 0, 3.02, .39);
      }

      const hitArea = new THREERef.Mesh(
        new THREERef.PlaneGeometry(2.16, 2.84),
        new THREERef.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREERef.DoubleSide })
      );
      hitArea.position.set(x, 1.93, -4.03);
      hitArea.userData.designIndex = index;
      hitAreas.push(hitArea);
      scene.add(hitArea);
      return { group, leftPanel, rightPanel, panelWidth, open: .08, targetOpen: .08, fabricMaterial };
    });

    const trimLight = new THREERef.PointLight(0xffdcac, 1.1, 7, 2);
    trimLight.position.set(0, 3.25, -2.9);
    scene.add(trimLight);
  }

  function setActive(index) {
    activeIndex = (index + designs.length) % designs.length;
    hudCopy(activeIndex);
    displays.forEach((display, position) => {
      // Focused curtain opens gently; others rest in a soft closed pose.
      display.targetOpen = position === activeIndex ? .3 : .045;
    });
  }

  function showHovered(index) {
    if (hoveredIndex === index) return;
    if (hoveredIndex >= 0) displays[hoveredIndex].fabricMaterial.emissive.setHex(0x000000);
    hoveredIndex = index;
    if (hoveredIndex >= 0) {
      displays[hoveredIndex].fabricMaterial.emissive.setHex(0x352b1a);
      hudCopy(hoveredIndex);
    } else {
      hudCopy(activeIndex);
    }
    canvas.style.cursor = hoveredIndex >= 0 ? "pointer" : "grab";
  }

  function eased(value) {
    return value < .5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2;
  }

  function moveCamera(position, target, duration = 1100, onComplete) {
    const nextPosition = new THREE.Vector3(...position);
    const nextTarget = new THREE.Vector3(...target);
    const safeDuration = reducedMotion ? 0 : duration;
    if (!safeDuration) {
      camera.position.copy(nextPosition);
      currentTarget.copy(nextTarget);
      camera.lookAt(currentTarget);
      cameraTween = null;
      onComplete?.();
      return;
    }
    cameraTween = {
      fromPosition: camera.position.clone(),
      toPosition: nextPosition,
      fromTarget: currentTarget.clone(),
      toTarget: nextTarget,
      start: performance.now(),
      duration: safeDuration,
      onComplete
    };
  }

  function stopTour() {
    tourToken += 1;
    tourActive = false;
    window.clearTimeout(tourTimer);
    tourTimer = 0;
    cameraTween = null;
    if (ui.tour) ui.tour.textContent = "Replay room tour";
  }

  function startTour() {
    stopTour();
    hasInteracted = true;
    const token = tourToken;
    const leftX = -windowSpacing;
    const rightX = windowSpacing;
    const frame = framing();
    const focusY = frame.focusTargetY;
    const wideY = frame.wideTargetY;
    const stops = [
      // 1) Wide room entrance view
      { camera: [0, 1.72, frame.entranceZ], target: [0, frame.mobile ? wideY : 1.55, -2.2], duration: 1200 },
      // 2) Slowly move into the living room and reveal all three curtain designs
      { camera: [0, 1.68, frame.approachZ], target: [0, frame.mobile ? wideY : 1.72, -3.1], duration: 1700 },
      // 3) Focus on Curtain 01 (Luxury Modern)
      { camera: [leftX * .96, 1.66, frame.focusZ], target: [leftX, focusY, -4.2], index: 0, duration: 1350 },
      // 4) Transition smoothly towards Curtain 02 (Royal Premium)
      { camera: [0, 1.66, frame.focusZ], target: [0, focusY, -4.2], index: 1, duration: 1250 },
      // 5) Move towards Curtain 03 (Modern Elegant)
      { camera: [rightX * .96, 1.66, frame.focusZ], target: [rightX, focusY, -4.2], index: 2, duration: 1250 },
      // 6) Finish with a beautiful wide-angle view of the complete showroom
      { camera: [0, 1.74, frame.wideZ], target: [0, wideY, -2.15], index: 2, duration: 1500 }
    ];
    let stopIndex = 0;
    tourActive = true;
    if (ui.tour) ui.tour.textContent = "Room tour playing";
    const visitNext = () => {
      if (token !== tourToken || stopIndex >= stops.length) {
        if (token === tourToken) tourActive = false;
        if (token === tourToken && ui.tour) ui.tour.textContent = "Replay room tour";
        return;
      }
      const stop = stops[stopIndex++];
      if (stop.index !== undefined) setActive(stop.index);
      moveCamera(stop.camera, stop.target, stop.duration, () => {
        tourTimer = window.setTimeout(visitNext, reducedMotion ? 0 : 260);
      });
    };
    visitNext();
  }

  function focusCurtain(index) {
    stopTour();
    hasInteracted = true;
    setActive(index);
    const x = (index - 1) * windowSpacing;
    const frame = framing();
    moveCamera([x * .88, 1.62, frame.focusZ], [x, frame.focusTargetY, -4.23], 1150);
  }

  function getDisplayAtEvent(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return -1;
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(hitAreas, false)[0]?.object;
    return hit ? hit.userData.designIndex : -1;
  }

  function onPointerMove(event) {
    showHovered(getDisplayAtEvent(event));
  }

  function onPointerLeave() {
    showHovered(-1);
  }

  function resize() {
    if (!renderer || !camera) return;
    const width = Math.max(1, stage.clientWidth);
    const height = Math.max(1, stage.clientHeight);
    const small = window.innerWidth <= 767;
    const frame = framing();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.1 : 1.45));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.fov = frame.fov;
    camera.updateProjectionMatrix();
    // Re-frame immediately after a rotation/resize so the model never stays cropped.
    if (!cameraTween && !tourActive) {
      if (hasInteracted) {
        const x = (activeIndex - 1) * windowSpacing;
        camera.position.set(x * .88, 1.62, frame.focusZ);
        currentTarget.set(x, frame.focusTargetY, -4.23);
      } else {
        camera.position.set(0, 1.68, frame.mobile ? frame.wideZ : 12.4);
        currentTarget.set(0, frame.mobile ? frame.wideTargetY : 1.55, -2.05);
      }
      camera.lookAt(currentTarget);
    }
    requestFrame();
  }

  function updateCloth(time) {
    const wind = reducedMotion ? .035 : compact ? .32 : .55;
    displays.forEach((display, index) => {
      display.open += (display.targetOpen - display.open) * .055;
      for (const panel of [display.leftPanel, display.rightPanel]) {
        const side = panel.userData.side;
        panel.scale.x = 1 - display.open * .67;
        panel.position.x = side * (display.panelWidth / 2 + display.open * display.panelWidth * .35);
        const geometry = panel.geometry;
        const positions = geometry.attributes.position.array;
        const base = panel.userData.basePositions;
        const width = panel.userData.width;
        const height = panel.userData.height;
        for (let offset = 0; offset < positions.length; offset += 3) {
          const u = (base[offset] + width / 2) / width;
          const v = (base[offset + 1] + height / 2) / height;
          const phase = panel.userData.phase;
          positions[offset] = base[offset] + Math.sin(time * .82 + v * 2.2 + phase) * .012 * wind * (0.3 + v);
          positions[offset + 2] = base[offset + 2] + Math.sin(time * 1.12 + u * 4.4 + v * 2.1 + phase) * .026 * wind * (0.2 + v * .8);
        }
        geometry.attributes.position.needsUpdate = true;
        geometry.computeVertexNormals();
      }
      display.fabricMaterial.emissiveIntensity = index === hoveredIndex ? .32 : .18;
    });
  }

  function requestFrame() {
    if (!renderer || frameId || disposed || !isInView || document.visibilityState === "hidden") return;
    frameId = window.requestAnimationFrame(renderFrame);
  }

  function renderFrame(now) {
    frameId = 0;
    if (!renderer || disposed || !isInView || document.visibilityState === "hidden") return;
    const minInterval = 1000 / (compact ? 24 : 42);
    if (now - lastFrameTime < minInterval) {
      requestFrame();
      return;
    }
    const delta = Math.min(.05, (now - (lastFrameTime || now)) / 1000);
    lastFrameTime = now;
    elapsedSeconds += delta;
    updateCloth(elapsedSeconds);

    if (cameraTween) {
      const progress = Math.min(1, (now - cameraTween.start) / cameraTween.duration);
      const amount = eased(progress);
      camera.position.lerpVectors(cameraTween.fromPosition, cameraTween.toPosition, amount);
      currentTarget.lerpVectors(cameraTween.fromTarget, cameraTween.toTarget, amount);
      camera.lookAt(currentTarget);
      if (progress >= 1) {
        const callback = cameraTween.onComplete;
        cameraTween = null;
        callback?.();
      }
    }

    renderer.render(scene, camera);
    requestFrame();
  }

  async function initialize() {
    if (started) return;
    started = true;
    try {
      THREE = await import(threeUrl);
      if (!canvas.isConnected || !stage.clientWidth) return;
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: !compact,
        alpha: false,
        powerPreference: "low-power"
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth <= 767 ? 1.1 : 1.45));
      renderer.setSize(stage.clientWidth, stage.clientHeight, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = !compact;
      if (!compact) renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const initialFrame = framing();
      camera = new THREE.PerspectiveCamera(initialFrame.fov, stage.clientWidth / stage.clientHeight, .1, 50);
      camera.position.set(0, 1.68, initialFrame.mobile ? initialFrame.wideZ : 12.4);
      currentTarget = new THREE.Vector3(0, initialFrame.mobile ? initialFrame.wideTargetY : 1.55, -2.05);
      camera.lookAt(currentTarget);
      raycaster = new THREE.Raycaster();
      pointer = new THREE.Vector2(0, 0);
      buildRoom(THREE);
      setActive(0);
      stage.classList.add("is-ready");
      canvas.addEventListener("pointermove", onPointerMove, { passive: true });
      canvas.addEventListener("pointerleave", onPointerLeave, { passive: true });
      canvas.addEventListener("click", (event) => {
        const index = getDisplayAtEvent(event);
        if (index >= 0) focusCurtain(index);
      });
      canvas.addEventListener("keydown", (event) => {
        if (event.key === "ArrowLeft") focusCurtain(activeIndex - 1);
        if (event.key === "ArrowRight") focusCurtain(activeIndex + 1);
      });
      ui.previous?.addEventListener("click", () => focusCurtain(activeIndex - 1));
      ui.next?.addEventListener("click", () => focusCurtain(activeIndex + 1));
      ui.tour?.addEventListener("click", startTour);
      canvas.addEventListener("webglcontextlost", (event) => {
        event.preventDefault();
        disposed = true;
        window.cancelAnimationFrame(frameId);
        renderer?.dispose();
        stage.classList.remove("is-ready");
      }, { once: true });
      resize();
      requestFrame();
      if (!reducedMotion) tourTimer = window.setTimeout(startTour, 450);
    } catch (error) {
      console.warn("3D curtain showroom unavailable; using the room image fallback.", error?.message || error);
      renderer?.dispose();
      renderer = null;
      stage.classList.remove("is-ready");
    }
  }

  const visibilityObserver = "IntersectionObserver" in window ? new IntersectionObserver(([entry]) => {
    isInView = entry.isIntersecting;
    if (isInView) requestFrame();
    else if (frameId) {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
    }
  }, { threshold: .01 }) : null;
  if (visibilityObserver) visibilityObserver.observe(stage);
  else isInView = true;

  if (visibilityObserver) {
    const lazyObserver = new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      initialize();
    }, { rootMargin: "240px 0px" });
    lazyObserver.observe(stage);
  } else {
    initialize();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") requestFrame();
    else if (frameId) {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
    }
  });
  window.addEventListener("resize", resize, { passive: true });
  window.addEventListener("pagehide", () => {
    disposed = true;
    window.clearTimeout(tourTimer);
    window.cancelAnimationFrame(frameId);
    visibilityObserver?.disconnect();
    renderer?.dispose();
  }, { once: true });
}
